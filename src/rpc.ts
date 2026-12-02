/**
 * RPC Entrypoint for Service Bindings
 *
 * Provides type-safe RPC methods for same-account workers (landing-page, agent-news).
 * No auth required — service binding = trusted caller.
 *
 * Public methods:
 * - sponsorPayment(txHex, settle) — sponsor + broadcast an x402 payment now, or fail with a reason
 * - submitPayment(txHex, settle) — validate tx, check sender nonce, enqueue, return paymentId
 * - checkPayment(paymentId)      — return current payment status from KV
 * - getSponsorStatus()           — return whether the x402 payment sponsor can take a payment now
 */

import { WorkerEntrypoint } from "cloudflare:workers";
import {
  deserializeTransaction,
  AuthType,
  AddressHashMode,
  addressHashModeToVersion,
  addressFromVersionHash,
  addressToString,
} from "@stacks/transactions";
import { STACKS_MAINNET, STACKS_TESTNET } from "@stacks/network";
import type {
  RpcCheckPaymentResult as CheckPaymentResult,
  RpcSubmitPaymentResult as SubmitPaymentResult,
} from "@aibtc/tx-schemas/rpc";
import { RPC_ERROR_CODES } from "@aibtc/tx-schemas/rpc";
import { PaymentIdService } from "./services/payment-identifier";
import type { Env, SettleOptions, SponsorStatusResult } from "./types";
import { SPONSOR_SHORT_RETRY_AFTER_S } from "./types";
import {
  buildPaymentCheckStatusUrl,
  createWorkerLogger,
  emitPaymentLifecycleEvent,
  emitProjectedPaymentPollEvents,
  stripHexPrefix,
} from "./utils";
import {
  buildNotFoundPaymentRecord,
  computePaymentArtifactHash,
  generatePaymentId,
  createPaymentRecord,
  getPaymentRecord,
  getReusablePaymentRecord,
  projectPaymentRecord,
  projectReusablePaymentStatus,
  type PaymentQueueMessage,
  type SenderNonceInfo,
  putPaymentArtifact,
  putPaymentRecord,
  selfHealMempoolRecord,
  transitionPayment,
} from "./services/payment-status";
import {
  checkSenderNonce,
  clearInFlight,
  markInFlight,
  seedSenderNonceFromHiro,
} from "./services/sender-nonce";
import { SettlementService, SponsorService } from "./services";
import { getPaymentSponsorStatus } from "./services/payment-sponsor-status";

export type { SubmitPaymentResult, CheckPaymentResult };

type RelayCheckPaymentResult = CheckPaymentResult & {
  relayState?: "held" | "queued" | "broadcasting" | "mempool";
  holdReason?: "gap" | "capacity";
  nextExpectedNonce?: number;
  missingNonces?: number[];
  holdExpiresAt?: string;
};

type PublicRpcErrorCode = (typeof RPC_ERROR_CODES)[number];

function projectRpcErrorCode(errorCode?: string): PublicRpcErrorCode | undefined {
  if (!errorCode) {
    return undefined;
  }

  return (RPC_ERROR_CODES as readonly string[]).includes(errorCode)
    ? (errorCode as PublicRpcErrorCode)
    : undefined;
}

/**
 * RelayRPC WorkerEntrypoint — service binding interface for internal workers.
 *
 * Usage in consuming workers:
 * ```ts
 * // wrangler.jsonc: "services": [{ "binding": "X402_RELAY", "service": "x402-sponsor-relay", "entrypoint": "RelayRPC" }]
 * const result = await env.X402_RELAY.submitPayment(txHex, settle);
 * const status = await env.X402_RELAY.checkPayment(result.paymentId);
 * const sponsorStatus = await env.X402_RELAY.getSponsorStatus();
 * ```
 */
/** Result of RelayRPC.sponsorPayment(). */
export type SponsorPaymentResult =
  | {
      success: true;
      txid: string;
      payer: string;
      fee: string;
      /** This tx was already sponsored earlier; nothing new was broadcast. Dedupe on txid. */
      replayed?: boolean;
    }
  | {
      success: false;
      code:
        | "INVALID_TRANSACTION"
        | "PAYMENT_MISMATCH"
        | "RATE_LIMITED"
        | "INSUFFICIENT_FUNDS"
        | "SPONSOR_EXHAUSTED"
        | "SENDER_NONCE_CONFLICT"
        | "SENDER_NONCE_DUPLICATE"
        | "SENDER_NONCE_STALE"
        | "SENDER_NONCE_GAP"
        | "BROADCAST_FAILED";
      error: string;
      retryable: boolean;
      /** Seconds to wait before retrying, when known (e.g. the relay's sponsor wallet is short). */
      retryAfter?: number;
    };

export class RelayRPC extends WorkerEntrypoint<Env> {
  /**
   * Sponsor and broadcast an x402 payment, then return the txid — or fail with a reason.
   *
   * Sponsorship is offered only through this service binding (aibtc.com); the public HTTP
   * /settle never sponsors. Checks run cheapest first so spam is rejected before any Hiro
   * call or sponsor signature: validate → verify recipient/amount → per-payer rate limit →
   * sender/sponsor balance preflight → SponsorWalletDO (daily budget, serial nonce, broadcast).
   */
  async sponsorPayment(txHex: string, settle: SettleOptions): Promise<SponsorPaymentResult> {
    const logger = createWorkerLogger(this.env.LOGS, this.ctx, {
      component: "rpc",
      route: "rpc.sponsorPayment",
    });
    const sponsorService = new SponsorService(this.env, logger);

    const validation = sponsorService.validateTransaction(txHex);
    if (!validation.valid) {
      return { success: false, code: "INVALID_TRANSACTION", error: validation.details ?? validation.error, retryable: false };
    }
    const verify = new SettlementService(this.env, logger).verifyPaymentParams(txHex, settle);
    if (!verify.valid) {
      return { success: false, code: "PAYMENT_MISMATCH", error: verify.error, retryable: false };
    }
    const payer = validation.senderAddress;
    // A SIP-010 transfer to yourself fails on-chain ((err u2)) — the sponsor would pay for nothing.
    if (payer === settle.expectedRecipient) {
      return { success: false, code: "PAYMENT_MISMATCH", error: "Sender and recipient are the same address", retryable: false };
    }

    // A resubmit of a tx already sponsored and landed (e.g. after a failure answer to a
    // broadcast the node in fact took) gets that txid back. Checked before the rate limit and
    // balance preflight: once the payment has landed, the sender may no longer pass either.
    const prior = await sponsorService.findSponsored(validation.transaction);
    if (prior) {
      logger.info("Sponsored payment already broadcast, returning its txid", { txid: prior.txid, payer });
      return { success: true, txid: prior.txid, payer, fee: prior.fee, replayed: true };
    }

    if (this.env.SPONSOR_RATE_LIMIT) {
      const { success } = await this.env.SPONSOR_RATE_LIMIT.limit({ key: payer });
      if (!success) {
        logger.warn("Sponsored payment rate limited", { payer });
        return { success: false, code: "RATE_LIMITED", error: "Too many sponsored payments from this sender — retry in a minute", retryable: true };
      }
    }

    const paymentSponsorKey = this.env.PAYMENT_SPONSOR_PRIVATE_KEY;
    const preflight = await sponsorService.preflightSponsoredPayment(
      validation.transaction,
      paymentSponsorKey ? [paymentSponsorKey] : []
    );
    if (preflight) {
      return { success: false, code: preflight.code, error: preflight.error, retryable: preflight.retryable };
    }

    const sent = await sponsorService.sponsorAndBroadcast(validation.transaction);
    if (!sent.ok) {
      const senderFault = sent.responsible === "sender" || sent.clientRejection !== undefined;
      // The node said the fee payer (our sponsor wallet) is short: relay-side, retry later.
      const sponsorShort = sent.insufficientFundsPayer === "sponsor";
      return {
        success: false,
        code: sent.senderNonceCode ? sent.senderNonceCode
          : sent.nonceConflict && senderFault ? "SENDER_NONCE_CONFLICT"
          : sent.error === "Daily sponsor budget reached" || sponsorShort ? "SPONSOR_EXHAUSTED"
          : sent.insufficientFundsPayer === "sender" ? "INSUFFICIENT_FUNDS"
          : "BROADCAST_FAILED",
        error: `${sent.error}: ${sent.details}`,
        retryable: sent.retryable || sponsorShort,
        ...(sponsorShort && { retryAfter: SPONSOR_SHORT_RETRY_AFTER_S }),
      };
    }
    logger.info("Sponsored payment broadcast", { txid: sent.txid, payer, fee: sent.fee, sponsorNonce: sent.sponsorNonce });
    return { success: true, txid: sent.txid, payer, fee: sent.fee, ...(sent.replayed && { replayed: true }) };
  }

  /**
   * Submit a payment for queue-based processing.
   *
   * 1. Deserializes and validates the transaction
   * 2. Checks sender nonce health against KV cache
   * 3. Generates paymentId and writes initial status to KV
   * 4. Enqueues to PAYMENT_QUEUE — the consumer sponsors through the payment sponsor
   *    (SponsorWalletDO), the same wallet as sponsorPayment()
   * 5. Returns immediately with paymentId + sender nonce info
   */
  async submitPayment(
    txHex: string,
    settle?: SettleOptions,
    paymentIdentifier?: string
  ): Promise<SubmitPaymentResult> {
    const logger = createWorkerLogger(this.env.LOGS, this.ctx, {
      component: "rpc",
      route: "rpc.submitPayment",
    });
    const network = this.env.STACKS_NETWORK;
    const kv = this.env.RELAY_KV;

    // Validate KV is available
    if (!kv) {
      return {
        accepted: false,
        error: "Relay storage not configured",
        code: "INTERNAL_ERROR",
        retryable: true,
      };
    }

    // Validate and deserialize the transaction
    const cleanHex = stripHexPrefix(txHex);
    if (!/^[0-9a-fA-F]+$/.test(cleanHex)) {
      return {
        accepted: false,
        error: "Invalid transaction hex",
        code: "INVALID_TRANSACTION",
        retryable: false,
      };
    }

    let transaction;
    try {
      transaction = deserializeTransaction(cleanHex);
    } catch {
      return {
        accepted: false,
        error: "Could not deserialize transaction",
        code: "INVALID_TRANSACTION",
        retryable: false,
      };
    }

    const txArtifactHash = await computePaymentArtifactHash(cleanHex);

    // Payment-identifier cache check — lookup before nonce check so a retry with
    // the same id + same payload does not re-enter the nonce validation path.
    const paymentIdService = new PaymentIdService(kv, logger);
    let payloadHash: string | undefined;
    if (paymentIdentifier) {
      payloadHash = await paymentIdService.computePayloadHash(cleanHex, settle ?? null);
      const cacheResult = await paymentIdService.checkPaymentId(paymentIdentifier, payloadHash, "rpc");
      if (cacheResult.status === "hit") {
        logger.info("payment-identifier cache hit, returning cached RPC response", {
          id: paymentIdentifier,
        });
        return cacheResult.response as SubmitPaymentResult;
      }
      if (cacheResult.status === "conflict") {
        logger.warn("payment-identifier conflict on RPC submitPayment", { id: paymentIdentifier });
        return {
          accepted: false,
          error: "Payment identifier already used with a different transaction",
          code: "PAYMENT_IDENTIFIER_CONFLICT",
          retryable: false,
        };
      }
    }

    const existingRecord = await getReusablePaymentRecord(kv, txArtifactHash);
    if (existingRecord) {
      const reusedStatus = projectReusablePaymentStatus(existingRecord.status);
      const projected = projectPaymentRecord(existingRecord);
      const checkStatusUrl = buildPaymentCheckStatusUrl(this.env, projected.paymentId);

      emitPaymentLifecycleEvent(logger, "payment.accepted", {
        route: "rpc.submitPayment",
        paymentId: projected.paymentId,
        status: projected.status,
        terminalReason: projected.terminalReason,
        action: "reuse_active_payment",
        checkStatusUrlPresent: true,
        compatShimUsed: false,
      });

      return {
        accepted: true,
        paymentId: projected.paymentId,
        status: reusedStatus,
        senderNonce: projected.senderNonceInfo,
        checkStatusUrl,
      };
    }

    // Must be a sponsored transaction
    if (transaction.auth.authType !== AuthType.Sponsored) {
      return {
        accepted: false,
        error: "Transaction must be sponsored (build with sponsored: true)",
        code: "NOT_SPONSORED",
        retryable: false,
      };
    }

    // Balance preflight: refuse payments the sender can't cover, and stop accepting
    // when every sponsor wallet is out of STX, before any nonce or queue state is touched.
    // The queue consumer sponsors with the payment sponsor: refuse now if it is not set up,
    // rather than accept a payment that can only fail later, and check that wallet's balance.
    const paymentSponsorKey = this.env.PAYMENT_SPONSOR_PRIVATE_KEY;
    if (!paymentSponsorKey || !this.env.SPONSOR_WALLET_DO) {
      logger.error("submitPayment refused: payment sponsor not configured");
      return { accepted: false, error: "Payment sponsor not configured", code: "INTERNAL_ERROR", retryable: false };
    }
    const preflight = await new SponsorService(this.env, logger).preflightSponsoredPayment(
      transaction,
      paymentSponsorKey ? [paymentSponsorKey] : []
    );
    if (preflight) {
      return { accepted: false, error: preflight.error, code: preflight.code, retryable: preflight.retryable };
    }

    // Extract sender info from spending condition
    const { hashMode, signer, nonce } = transaction.auth.spendingCondition;
    const senderNonce = Number(nonce);
    const signerHash = signer; // 40-char hex hash160

    // Derive human-readable sender address
    const stacksNetwork =
      network === "mainnet" ? STACKS_MAINNET : STACKS_TESTNET;
    const version = addressHashModeToVersion(
      hashMode as AddressHashMode,
      stacksNetwork
    );
    const senderAddress = addressToString(
      addressFromVersionHash(version, signerHash)
    );

    // Check sender nonce against cache
    let nonceCheck = await checkSenderNonce(
      kv,
      signerHash,
      senderNonce,
      senderAddress,
      network
    );
    let seededSenderNonce = false;

    // Cold cache — seed from Hiro and re-check
    if (nonceCheck.outcome === "unknown") {
      await seedSenderNonceFromHiro(
        kv,
        signerHash,
        senderAddress,
        network,
        this.env.HIRO_API_KEY
      );
      seededSenderNonce = true;
      nonceCheck = await checkSenderNonce(
        kv,
        signerHash,
        senderNonce,
        senderAddress,
        network
      );
    }

    // Stale-low frontier — refresh from Hiro once before treating this as a real gap.
    // This mirrors the cold-cache path for senders who advanced outside the relay.
    if (nonceCheck.outcome === "gap" && !seededSenderNonce) {
      await seedSenderNonceFromHiro(
        kv,
        signerHash,
        senderAddress,
        network,
        this.env.HIRO_API_KEY
      );
      nonceCheck = await checkSenderNonce(
        kv,
        signerHash,
        senderNonce,
        senderAddress,
        network
      );
    }

    // Stale nonce — reject immediately, no sponsor slot wasted
    if (nonceCheck.outcome === "stale") {
      return {
        accepted: false,
        error: `Your transaction uses nonce ${nonceCheck.provided}, which is already confirmed on-chain. Re-sign with the current nonce.`,
        code: "SENDER_NONCE_STALE",
        retryable: true,
        help: nonceCheck.help,
        action: nonceCheck.action,
        senderNonce: {
          provided: nonceCheck.provided,
          expected: nonceCheck.currentNonce,
          healthy: false,
        },
      };
    }

    // Duplicate nonce — reject to avoid wasting a sponsor slot
    if (nonceCheck.outcome === "duplicate") {
      return {
        accepted: false,
        error: `Your transaction uses nonce ${nonceCheck.provided}, which is already in-flight (last seen: ${nonceCheck.lastSeen}). Wait for the previous transaction to confirm or expire before resubmitting.`,
        code: "SENDER_NONCE_DUPLICATE",
        retryable: false,
        senderNonce: {
          provided: nonceCheck.provided,
          expected: nonceCheck.lastSeen + 1,
          healthy: false,
        },
      };
    }

    // Build sender nonce info for the response
    let senderNonceInfo: SenderNonceInfo;
    let warning: Extract<SubmitPaymentResult, { accepted: true }>["warning"];

    if (nonceCheck.outcome === "gap") {
      senderNonceInfo = {
        provided: nonceCheck.provided,
        expected: nonceCheck.expected,
        healthy: false,
        warning: `Nonce gap detected: sent ${nonceCheck.provided}, expected ${nonceCheck.expected}`,
      };
      warning = {
        code: "SENDER_NONCE_GAP",
        detail: `Your account has a nonce gap. You sent nonce ${nonceCheck.provided} but nonce ${nonceCheck.expected} hasn't been seen yet. Verify your account nonce via the Stacks API and submit the missing nonce to unblock dispatch.`,
        senderNonce: {
          provided: nonceCheck.provided,
          expected: nonceCheck.expected,
          lastSeen: nonceCheck.lastSeen,
        },
        help: nonceCheck.help,
        action: nonceCheck.action,
      };
    } else if (nonceCheck.outcome === "healthy") {
      senderNonceInfo = {
        provided: nonceCheck.provided,
        expected: nonceCheck.expected,
        healthy: true,
      };
    } else {
      // unknown — first contact, no cache data
      senderNonceInfo = {
        provided: senderNonce,
        expected: senderNonce,
        healthy: true,
      };
    }

    // Write in-flight marker before enqueuing so concurrent requests for the
    // same sender/nonce are rejected by checkSenderNonce() (#234).
    // TTL of 5 minutes is self-healing if the consumer crashes.
    await markInFlight(kv, signerHash, senderNonce);

    // Generate paymentId and write initial status
    const paymentId = generatePaymentId();
    let record = createPaymentRecord(paymentId, network, senderNonceInfo);
    record.senderAddress = senderAddress;
    record.senderNonce = senderNonce;

    // Transition to queued
    record = transitionPayment(record, "queued");
    await putPaymentRecord(kv, record);
    await putPaymentArtifact(kv, txArtifactHash, paymentId);

    // Enqueue to PAYMENT_QUEUE
    const queue = this.env.PAYMENT_QUEUE;
    if (!queue) {
      // Queue not configured — clear in-flight marker so the sender can retry immediately
      await clearInFlight(kv, signerHash, senderNonce).catch(() => {});
      record = transitionPayment(record, "failed", {
        error: "Payment queue not configured",
        errorCode: "INTERNAL_ERROR",
        terminalReason: "queue_unavailable",
        retryable: true,
      });
      await putPaymentRecord(kv, record);
      return {
        accepted: false,
        error: "Payment queue not available",
        code: "INTERNAL_ERROR",
        retryable: true,
      };
    }

    const message: PaymentQueueMessage = {
      paymentId,
      txHex: cleanHex,
      settle,
      network,
      attempt: 1,
    };

    try {
      await queue.send(message);
    } catch (err) {
      const errorMessage =
        err instanceof Error ? err.message : "Failed to enqueue payment";

      // Enqueue failed — clear in-flight marker so the sender can retry immediately
      await clearInFlight(kv, signerHash, senderNonce).catch(() => {});

      // Queue send failed — mark payment as failed so status reflects reality
      record = transitionPayment(record, "failed", {
        error: `Payment queue send failed: ${errorMessage}`,
        errorCode: "INTERNAL_ERROR",
        terminalReason: "queue_unavailable",
        retryable: true,
      });
      await putPaymentRecord(kv, record);

      return {
        accepted: false,
        error: "Failed to enqueue payment",
        code: "INTERNAL_ERROR",
        retryable: true,
      };
    }

    const checkStatusUrl = buildPaymentCheckStatusUrl(this.env, paymentId);
    const acceptedStatus = warning ? "queued_with_warning" : "queued";

    emitPaymentLifecycleEvent(logger, "payment.accepted", {
      route: "rpc.submitPayment",
      paymentId,
      status: acceptedStatus,
      action: warning ? "accepted_with_warning" : "accepted_new_payment",
      checkStatusUrlPresent: true,
      compatShimUsed: Boolean(warning),
    });

    if (warning) {
      emitPaymentLifecycleEvent(logger, "payment.fallback_used", {
        route: "rpc.submitPayment",
        paymentId,
        status: acceptedStatus,
        action: "queued_with_warning_projection",
        checkStatusUrlPresent: true,
        compatShimUsed: true,
        warningCode: warning.code,
      }, "warn");
    }

    const acceptedResult: SubmitPaymentResult = {
      accepted: true,
      paymentId,
      status: acceptedStatus,
      senderNonce: senderNonceInfo,
      warning,
      checkStatusUrl,
    };

    if (paymentIdentifier && payloadHash) {
      this.ctx.waitUntil(
        paymentIdService.recordPaymentId(paymentIdentifier, payloadHash, acceptedResult, "rpc").catch(() => {})
      );
    }

    return acceptedResult;
  }

  /**
   * Check the status of a previously submitted payment.
   */
  async checkPayment(paymentId: string): Promise<RelayCheckPaymentResult> {
    const logger = createWorkerLogger(this.env.LOGS, this.ctx, {
      component: "rpc",
      route: "rpc.checkPayment",
      paymentId,
    });
    const kv = this.env.RELAY_KV;
    const checkStatusUrl = buildPaymentCheckStatusUrl(this.env, paymentId);
    if (!kv) {
      return {
        paymentId,
        status: "failed",
        error: "Storage not configured",
        terminalReason: "internal_error",
        retryable: true,
        checkStatusUrl,
      };
    }

    const record = await getPaymentRecord(kv, paymentId);
    if (!record) {
      const notFound = buildNotFoundPaymentRecord(paymentId);
      emitPaymentLifecycleEvent(logger, "payment.poll", {
        route: "rpc.checkPayment",
        paymentId,
        status: notFound.status,
        terminalReason: notFound.terminalReason,
        action: "return_not_found",
        checkStatusUrlPresent: true,
        compatShimUsed: false,
      });
      return {
        ...notFound,
        checkStatusUrl,
      };
    }

    let refreshedRecord = record;

    // Self-healing: check on-chain status for payments stuck in mempool
    refreshedRecord = await selfHealMempoolRecord(
      refreshedRecord, kv, this.env, logger, "rpc.checkPayment"
    );

    const projected = projectPaymentRecord(refreshedRecord);
    const compatShimUsed = refreshedRecord.status === "submitted";

    emitProjectedPaymentPollEvents(
      logger,
      "rpc.checkPayment",
      projected,
      compatShimUsed
    );

    return {
      paymentId: projected.paymentId,
      status: projected.status,
      terminalReason: projected.terminalReason,
      txid: projected.txid,
      blockHeight: projected.blockHeight,
      confirmedAt: projected.confirmedAt,
      explorerUrl: projected.explorerUrl,
      error: projected.error,
      errorCode: projectRpcErrorCode(projected.errorCode),
      retryable: projected.retryable,
      senderNonceInfo: projected.senderNonceInfo,
      ...(projected.relayState && { relayState: projected.relayState }),
      ...(projected.holdReason && { holdReason: projected.holdReason }),
      ...(projected.nextExpectedNonce !== undefined && {
        nextExpectedNonce: projected.nextExpectedNonce,
      }),
      ...(projected.missingNonces && { missingNonces: projected.missingNonces }),
      ...(projected.holdExpiresAt && { holdExpiresAt: projected.holdExpiresAt }),
      checkStatusUrl,
    };
  }

  /**
   * Readiness of the x402 payment sponsor that sponsorPayment() uses (SponsorWalletDO):
   * configured, funded and under today's budget. Balance is KV-cached for 60s.
   */
  async getSponsorStatus(): Promise<SponsorStatusResult> {
    const logger = createWorkerLogger(this.env.LOGS, this.ctx, {
      component: "rpc",
      route: "rpc.getSponsorStatus",
    });
    return getPaymentSponsorStatus(this.env, logger);
  }
}
