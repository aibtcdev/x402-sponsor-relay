import { Hono } from "hono";
import type { Env, AppVariables } from "../types";
import { VERSION } from "../version";

/**
 * Agent Discovery (AX) routes for x402-sponsor-relay.
 * Implements the standard AX discovery chain so AI agents can find and
 * understand the relay service programmatically.
 *
 * Routes:
 *   GET /llms.txt              — Quick-start guide
 *   GET /llms-full.txt         — Full reference documentation
 *   GET /topics                — Topic index (JSON)
 *   GET /topics/:topic         — Topic sub-docs (plaintext)
 *   GET /.well-known/agent.json — A2A agent card (JSON)
 */
const discovery = new Hono<{ Bindings: Env; Variables: AppVariables }>();

/**
 * Derive base URL from the incoming request origin so discovery docs
 * reflect the correct environment (staging vs production).
 */
function getBaseUrl(c: { req: { url: string } }): string {
  const url = new URL(c.req.url);
  return url.origin;
}

// Placeholder used in template strings, replaced with actual base URL at runtime
const BASE_URL_PLACEHOLDER = "https://x402-relay.aibtc.com";

function buildQueuePaymentPollingDoc(includeArtifactDedupeDetail = false): string {
  return `## Queue Payment Polling

For relay-owned queue submissions made through the internal payment flow, store the
returned paymentId and poll:

GET ${BASE_URL_PLACEHOLDER}/payment/pay_<id>

Canonical public statuses:
- queued
- broadcasting
- mempool
- confirmed
- failed
- replaced
- not_found

The relay may still use submitted internally, but callers never see it.
Both RPC checkPayment() and GET /payment/:id project submitted to queued.
When the canonical poll endpoint is known, polling responses may include
checkStatusUrl as the canonical poll hint for that same paymentId.

Terminal outcomes include terminalReason when known:
- sender_nonce_stale
- sender_nonce_gap
- sender_nonce_duplicate
- queue_unavailable
- sponsor_failure
- broadcast_failure
- chain_abort
- nonce_replacement
- superseded
- expired
- unknown_payment_identity

If the relay rejects before canonical acceptance, sender nonce gap can still be terminal:
{
  "success": true,
  "requestId": "req_123",
  "paymentId": "pay_01J...",
  "status": "failed",
  "terminalReason": "sender_nonce_gap",
  "error": "Sender nonce gap: waiting for nonce 5",
  "retryable": false,
  "checkStatusUrl": "${BASE_URL_PLACEHOLDER}/payment/pay_01J..."
}

If the payment was already accepted and later wedges in sender hand, it remains canonical
"queued" work on the same paymentId and polling returns additive hold diagnostics instead
of terminalizing it:
{
  "success": true,
  "requestId": "req_124",
  "paymentId": "pay_01J...held",
  "status": "queued",
  "relayState": "held",
  "holdReason": "gap",
  "nextExpectedNonce": 5,
  "missingNonces": [5],
  "checkStatusUrl": "${BASE_URL_PLACEHOLDER}/payment/pay_01J...held"
}

${includeArtifactDedupeDetail ? `Duplicate submission of the same payment artifact reuses the same paymentId until
that payment reaches a terminal outcome. The duplicate submission response returns the
current caller-facing status for that reused paymentId: submitted projects to queued,
while later in-flight states remain broadcasting or mempool. Use paymentId as the
stable polling handle.

` : ""}---`;
}

// ---------------------------------------------------------------------------
// /llms.txt — Quick-start guide
// ---------------------------------------------------------------------------
discovery.get("/llms.txt", (c) => {
  const baseUrl = getBaseUrl(c);
  const content = `# x402 Stacks Sponsor Relay

> A Cloudflare Worker that acts as an x402 V2 facilitator on the Stacks
> blockchain. It verifies payment parameters locally and broadcasts
> self-paid transactions (sender pays its own STX fee) to the Stacks network.
> Public fee sponsorship is no longer offered: agents should sign standard
> self-paid transactions and settle them via POST /settle.

Base URL (production): https://x402-relay.aibtc.com
Base URL (staging/testnet): https://x402-relay.aibtc.dev

OpenAPI spec: https://x402-relay.aibtc.com/openapi.json
Swagger UI:   https://x402-relay.aibtc.com/docs
Agent card:   https://x402-relay.aibtc.com/.well-known/agent.json

For the full aibtc agent platform, see https://aibtc.com/llms.txt

## When to Use This Relay

Use this relay when your agent needs to:
- Settle x402 payments (POST /settle) with a self-paid transaction
- Broadcast a sponsored transaction directly (POST /sponsor, requires API key)
- Verify an existing payment receipt (GET /verify/:receiptId)
- Poll a queue-based payment by paymentId (RPC checkPayment() or GET /payment/:id)
- Access a receipt-gated resource with an existing receipt (POST /access)
- Provision a free-tier API key via Bitcoin or Stacks signature
- Inspect or cancel your own pending queue entries (GET/DELETE /queue/:address)

## Supported Tokens

- STX (microSTX)
- sBTC (satoshis)
- USDCx (micro-USDCx)

## Quick Start: Get an API Key

API keys are required for POST /sponsor. Provision one for free by proving
ownership of a Bitcoin or Stacks address — no sBTC or STX required.

### Via Bitcoin signature (BIP-137 / BIP-322):
POST https://x402-relay.aibtc.com/keys/provision
{
  "btcAddress": "bc1q...",
  "signature": "<base64 BIP-322 sig>",  // BIP-322 for bc1q/bc1p, BIP-137 for 1.../3...
  "message": "Bitcoin will be the currency of AIs | <ISO-8601 timestamp>"
}

### Via Stacks signature (RSV hex):
POST https://x402-relay.aibtc.com/keys/provision-stx
{
  "stxAddress": "SP...",
  "signature": "0x<hex RSV sig>",
  "message": "Bitcoin will be the currency of AIs | <ISO-8601 timestamp>"
}

The timestamp must be within 5 minutes. Response includes:
  apiKey: "x402_sk_<env>_<32-char-hex>"   — store this securely, shown once
  metadata: { keyId, tier, expiresAt, ... }

Free tier: 10 req/min, 100 req/day, 100 STX/day fee cap. Keys expire in 30 days.

## Quick Start: Broadcast a Sponsored Transaction (POST /sponsor)

Direct broadcast without payment settlement. Requires API key.

POST https://x402-relay.aibtc.com/sponsor
Authorization: Bearer x402_sk_<env>_<32-char-hex>
Content-Type: application/json
{
  "transaction": "0x00000001..."   // hex-encoded pre-signed sponsored tx
}

Success response:
{
  "success": true,
  "txid": "0x...",
  "explorerUrl": "https://explorer.hiro.so/txid/0x...",
  "fee": "1000"                    // microSTX sponsored by the relay
}

## x402 V2 Facilitator API

This relay is a spec-compliant x402 V2 facilitator (spec section 7):
https://github.com/coinbase/x402/blob/main/specs/x402-specification-v2.md

POST https://x402-relay.aibtc.com/settle
POST https://x402-relay.aibtc.com/verify
GET  https://x402-relay.aibtc.com/supported

The /settle endpoint verifies payment parameters locally and broadcasts the
transaction to the Stacks network. It accepts self-paid transactions (standard
auth, sender pays its own STX fee) or transactions that already carry a sponsor
signature. A transaction with an empty sponsor slot (built with sponsored:true,
fee 0) is refused with errorReason "invalid_transaction_state" — /settle does
not sponsor it. The /verify endpoint performs
local validation only (no broadcast). The /supported endpoint returns the
static configuration of supported payment kinds.

CAIP-2 network identifiers: "stacks:1" (mainnet), "stacks:2147483648" (testnet)
Supported assets: "STX", "sBTC", or CAIP-19 contract address (e.g., ".token-name")
Supported extension: "payment-identifier" — include a pay_<uuid> in paymentPayload.extensions
for client-controlled idempotency that survives transaction rebuilds between retries.

Full V2 facilitator docs: https://x402-relay.aibtc.com/topics/x402-v2-facilitator

## Other Endpoints

- GET  /health              — Service health summary
- GET  /status/sponsor      — Can the x402 payment sponsor take a payment now
- GET  /fees                — Clamped fee estimates (no auth required)
- GET  /payment/:id         — Poll queue-based payment status by relay-owned paymentId
- GET  /verify/:receiptId   — Verify an existing payment receipt (no new receipts are issued)
- POST /access              — Access a receipt-gated resource with an existing receipt
- POST /fees/config         — Update fee clamps (admin, API key required)
- GET  /stats               — Relay statistics (JSON)
- GET  /dashboard           — Public dashboard (HTML)

Full reference:  https://x402-relay.aibtc.com/llms-full.txt
Topic docs:      https://x402-relay.aibtc.com/topics
Payment guide:   https://x402-relay.aibtc.com/topics/agent-payments
`;

  return new Response(content.replaceAll(BASE_URL_PLACEHOLDER, baseUrl), {
    headers: {
      "Content-Type": "text/plain; charset=utf-8",
      "Cache-Control": "public, max-age=300, s-maxage=3600",
    },
  });
});

// ---------------------------------------------------------------------------
// /llms-full.txt — Full reference documentation
// ---------------------------------------------------------------------------
discovery.get("/llms-full.txt", (c) => {
  const baseUrl = getBaseUrl(c);
  const content = `# x402 Stacks Sponsor Relay — Full Reference

Base URL (production): https://x402-relay.aibtc.com
Base URL (staging/testnet): https://x402-relay.aibtc.dev
OpenAPI spec: https://x402-relay.aibtc.com/openapi.json
Agent card:   https://x402-relay.aibtc.com/.well-known/agent.json

For the full aibtc agent platform, see https://aibtc.com/llms-full.txt

Quick-start guide: https://x402-relay.aibtc.com/llms.txt

## Topic Sub-Docs

For focused deep-dives:
- https://x402-relay.aibtc.com/topics/sponsored-transactions
- https://x402-relay.aibtc.com/topics/api-keys
- https://x402-relay.aibtc.com/topics/authentication
- https://x402-relay.aibtc.com/topics/errors
- https://x402-relay.aibtc.com/topics/x402-v2-facilitator
- https://x402-relay.aibtc.com/topics/queue-management

---

## POST /sponsor — Sponsor and Broadcast Directly

Sponsors the transaction and broadcasts it directly to the Stacks network.
Does NOT go through the x402 facilitator. No settlement verification.

Requires API key. Optional SIP-018 auth for additional security.

### Request

POST /sponsor
Authorization: Bearer x402_sk_<env>_<32-char-hex>
Content-Type: application/json

{
  "transaction": "<hex-encoded sponsored tx>",   // required
  "auth": {                                       // optional — SIP-018 auth
    "signature": "0x...",
    "message": {
      "action": "sponsor",                        // must be "sponsor"
      "nonce": "1708099200000",
      "expiry": "1708185600000"
    }
  }
}

### Success Response (200)

{
  "success": true,
  "requestId": "uuid",
  "txid": "0x...",
  "explorerUrl": "https://explorer.hiro.so/txid/0x...",
  "fee": "1000"                    // microSTX sponsored by relay
}

### One Pending Transaction per Sender

The relay sponsors from a single wallet and takes the sponsor nonce from the chain
at broadcast time. A sender may have one sponsored transaction pending at a time:
while one is in the mempool, the next is refused with 409 CLIENT_NONCE_CONFLICT.
Wait for it to confirm, then submit the next nonce. (This keeps a dropped
transaction from blocking every later one behind it.)

### Error Responses

- 400 INVALID_TRANSACTION / NOT_SPONSORED — tx validation failed
- 401 MISSING_API_KEY / INVALID_API_KEY / EXPIRED_API_KEY — auth failed
- 401 INVALID_AUTH_SIGNATURE / AUTH_EXPIRED — SIP-018 auth failed
- 409 CLIENT_NONCE_CONFLICT — sender already has a pending transaction; wait for it to confirm
- 429 RATE_LIMIT_EXCEEDED / DAILY_LIMIT_EXCEEDED / SPENDING_CAP_EXCEEDED
- 429 TOO_MUCH_CHAINING — sponsor wallet congested; retry after 30s
- 503 SPONSOR_EXHAUSTED — sponsor wallet out of STX or daily budget reached
- 500 SPONSOR_CONFIG_ERROR / SPONSOR_FAILED — broadcast failed

---

## POST /keys/provision — Provision API Key via Bitcoin Signature

Provision a free-tier API key by proving ownership of a Bitcoin address
using BIP-137 or BIP-322 signature verification. No prior authentication required.

All Bitcoin address formats are supported:
- P2PKH (1...): BIP-137 signature (most wallets, legacy)
- P2SH (3...): BIP-137 signature (wrapped SegWit wallets)
- P2WPKH (bc1q...): BIP-322 "simple" ECDSA signature (native SegWit wallets)
- P2TR (bc1p...): BIP-322 "simple" Schnorr signature (Taproot wallets)

### Two Signing Paths

1. Registration path (bare message, can be reused from AIBTC registration):
   message = "Bitcoin will be the currency of AIs"

2. Self-service path (timestamped, must be within 5 minutes):
   message = "Bitcoin will be the currency of AIs | 2026-02-16T12:00:00.000Z"

### Request

POST /keys/provision
Content-Type: application/json

{
  "btcAddress": "bc1q...",
  "signature": "<base64 BIP-322 sig>",  // BIP-322 for bc1q/bc1p, BIP-137 for 1.../3...
  "message": "Bitcoin will be the currency of AIs | 2026-02-16T12:00:00.000Z"
}

### Success Response (200)

{
  "success": true,
  "requestId": "uuid",
  "apiKey": "x402_sk_prod_a1b2c3d4...",   // store securely, shown once
  "metadata": {
    "keyId": "a1b2c3d4",
    "appName": "btc:bc1q...",
    "contactEmail": "btc+bc1q...@x402relay.system",
    "tier": "free",
    "createdAt": "2026-02-16T12:00:00.000Z",
    "expiresAt": "2026-03-18T12:00:00.000Z",
    "active": true,
    "btcAddress": "bc1q..."
  }
}

### Error Responses

- 400 MISSING_BTC_ADDRESS — invalid or absent btcAddress
- 400 MISSING_SIGNATURE — signature absent
- 400 INVALID_MESSAGE_FORMAT — message absent or malformed
- 400 INVALID_SIGNATURE — BIP-137/BIP-322 signature verification failed
- 400 STALE_TIMESTAMP — timestamp older than 5 minutes
- 409 ALREADY_PROVISIONED — this BTC address already has a key (an expired key is renewed only via the timestamped message)
- 500 INTERNAL_ERROR — storage error, retryable: true

---

## POST /keys/provision-stx — Provision API Key via Stacks Signature

Same as /keys/provision but uses a Stacks RSV hex signature instead of BIP-137.

### Request

POST /keys/provision-stx
Content-Type: application/json

{
  "stxAddress": "SP...",
  "signature": "0x<hex RSV sig>",
  "message": "Bitcoin will be the currency of AIs | 2026-02-16T12:00:00.000Z"
}

### Success Response (200)

Same shape as /keys/provision but with stxAddress instead of btcAddress in metadata.

### Error Responses

- 400 MISSING_STX_ADDRESS / MISSING_SIGNATURE / INVALID_MESSAGE_FORMAT
- 400 INVALID_STX_SIGNATURE — Stacks sig verification failed
- 400 STALE_TIMESTAMP
- 409 ALREADY_PROVISIONED
- 500 INTERNAL_ERROR

---

## GET /verify/:receiptId — Verify a Payment Receipt

Returns the status and details of a receipt created by the former POST /relay
endpoint (now removed). Existing receipts remain readable; no new receipts are issued.

### Request

GET /verify/:receiptId

### Success Response (200)

{
  "success": true,
  "requestId": "uuid",
  "receipt": {
    "receiptId": "uuid",
    "status": "valid",              // "valid" | "consumed"
    "senderAddress": "SP...",
    "txid": "0x...",
    "explorerUrl": "https://...",
    "settlement": {
      "success": true,
      "status": "pending",
      "recipient": "SP...",
      "amount": "1000000"
    },
    "resource": "/api/endpoint",   // from original settle options
    "method": "GET",
    "accessCount": 0
  }
}

### Error Responses

- 400 MISSING_RECEIPT_ID
- 404 NOT_FOUND / INVALID_RECEIPT / RECEIPT_EXPIRED
- 500 INTERNAL_ERROR

---

## POST /access — Access a Receipt-Gated Resource

Validates a receipt token, optionally proxies to a downstream service,
and returns the gated resource. Receipts were issued by the former POST /relay
endpoint (now removed); existing receipts still work, but no new ones are issued.

### Request

POST /access
Content-Type: application/json

{
  "receiptId": "uuid",
  "resource": "/api/endpoint",      // optional — must match receipt's resource
  "targetUrl": "https://..."        // optional — HTTPS only, proxied if provided
}

### Success Response (200)

{
  "success": true,
  "requestId": "uuid",
  "granted": true,
  "receipt": {
    "receiptId": "uuid",
    "senderAddress": "SP...",
    "resource": "/api/endpoint",
    "accessCount": 1
  },
  "data": { ... },        // relay-hosted resource data (if applicable)
  "proxy": {              // present if targetUrl was provided
    "status": 200,
    "statusText": "OK",
    "headers": {},
    "body": { ... }
  }
}

### Error Responses

- 400 MISSING_RECEIPT_ID
- 404 INVALID_RECEIPT / RECEIPT_EXPIRED / NOT_FOUND
- 409 RECEIPT_CONSUMED — receipt already used
- 400 RESOURCE_MISMATCH — resource field doesn't match receipt
- 502 PROXY_FAILED — targetUrl unreachable
- 500 INTERNAL_ERROR

---

## GET /fees — Clamped Fee Estimates

Returns fee estimates from the Hiro API, clamped to relay-configured floor/ceiling
values to prevent extreme fees. No authentication required.

### Response

{
  "success": true,
  "requestId": "uuid",
  "fees": {
    "token_transfer":  { "low_priority": 180, "medium_priority": 270, "high_priority": 360 },
    "contract_call":   { "low_priority": 250, "medium_priority": 400, "high_priority": 600 },
    "smart_contract":  { "low_priority": 500, "medium_priority": 800, "high_priority": 1200 }
  },
  "source": "hiro",   // "hiro" | "cache" | "default"
  "cached": false
}

Values are in microSTX per transaction.

---

## POST /fees/config — Update Fee Clamps (Admin)

Update floor/ceiling clamp values for fee estimation. Requires API key.

### Request

POST /fees/config
Authorization: Bearer x402_sk_<env>_<32-char-hex>
Content-Type: application/json

{
  "token_transfer":  { "floor": 100, "ceiling": 5000 },
  "contract_call":   { "floor": 200, "ceiling": 10000 },
  "smart_contract":  { "floor": 400, "ceiling": 20000 }
}

All fields are optional — only provided types are updated.

---

## POST /settle — x402 V2 Facilitator Settle (Spec Section 7.2)

Spec-compliant x402 V2 facilitator settle endpoint. Verifies payment parameters
locally and broadcasts the transaction to the Stacks network.

Accepts self-paid transactions (standard auth, sender pays its own STX fee) and
transactions that already carry a sponsor signature. /settle does not sponsor:
a transaction with an empty sponsor slot (built with sponsored:true, fee 0) is
refused with errorReason "invalid_transaction_state". Build a standard self-paid
transaction instead.

Returns HTTP 200 for all settlement results (success or failure).
Returns HTTP 400 only for malformed request schema.

Idempotent: submitting the same tx hex returns the cached result (5-min KV dedup).

Spec reference: https://github.com/coinbase/x402/blob/main/specs/x402-specification-v2.md

### CAIP-2 Network Identifiers

- Mainnet: "stacks:1"
- Testnet: "stacks:2147483648"

### Asset Identifiers (CAIP-19)

- "STX" — native STX token (microSTX)
- "sBTC" — wrapped Bitcoin (satoshis)
- CAIP-19 contract: e.g., "SP3K8BC0PPEVCV7NZ6QSRWPQ2JE9E5B6N3PA0KBR9.token-aeusdc::token-aeusdc"

### Request

POST /settle
Content-Type: application/json

{
  "x402Version": 2,                          // optional, library compat
  "paymentPayload": {
    "x402Version": 2,                        // required
    "payload": {
      "transaction": "0x00000001..."         // hex-encoded signed tx (self-paid or sponsor-signed)
    },
    "extensions": {                          // optional — payment-identifier extension
      "payment-identifier": { "info": { "id": "pay_<uuid>" } }
    },
    "accepted": {                            // payment requirements that were accepted
      "scheme": "exact",
      "network": "stacks:2147483648",        // CAIP-2 network
      "amount": "1000000",
      "asset": "STX",
      "payTo": "SP...",
      "maxTimeoutSeconds": 60
    }
  },
  "paymentRequirements": {
    "scheme": "exact",
    "network": "stacks:2147483648",          // must match relay's network
    "amount": "1000000",                     // minimum amount in smallest unit
    "asset": "STX",                          // asset identifier
    "payTo": "SP...",                        // recipient Stacks address
    "maxTimeoutSeconds": 60
  }
}

payment-identifier behavior:
- Same id + same payload: returns cached response (HTTP 200), no re-broadcast
- Same id + different payload: 409 Conflict (errorReason: "payment_identifier_conflict")
- Omitting extensions falls back to sha256 payload dedup (5-min TTL, existing behavior)

### Success Response (200)

{
  "success": true,
  "payer": "SP...",                          // agent's Stacks address
  "transaction": "0x...",                   // transaction ID on the network
  "network": "stacks:2147483648"            // CAIP-2 network identifier
}

### Failure Response (200) — settlement failed but request was valid

{
  "success": false,
  "errorReason": "recipient_mismatch",      // V2 error code
  "transaction": "",                        // empty on pre-broadcast failure
  "network": "stacks:2147483648"
}

### Error Response (400) — malformed request

{
  "success": false,
  "errorReason": "invalid_payload",
  "transaction": "",
  "network": "stacks:2147483648"
}

### V2 Error Codes

- invalid_payload — missing required fields in request
- invalid_payment_requirements — paymentRequirements missing network/payTo/amount
- invalid_network — network does not match relay's configured network
- unrecognized_asset — asset identifier not recognized
- invalid_transaction_state — tx deserialization or verification failed, or the
  tx has an empty sponsor slot (/settle does not sponsor)
- recipient_mismatch — tx recipient does not match payTo
- amount_insufficient — tx amount is below the required minimum
- sender_mismatch — tx token type does not match asset
- broadcast_failed — Stacks node rejected broadcast (retryable)
- transaction_failed — tx broadcast OK but definitively aborted on-chain (abort_* status only)
- unexpected_settle_error — unexpected internal error

---

## POST /verify — x402 V2 Facilitator Verify (Spec Section 7.1)

Validates payment parameters by deserializing the transaction locally.
Does NOT broadcast to the network.

Returns HTTP 200 for all results (valid or invalid). Check the isValid field.

Same request shape as POST /settle.

### Request

POST /verify
Content-Type: application/json

{
  "paymentPayload": {
    "x402Version": 2,
    "payload": {
      "transaction": "0x00000001..."         // hex-encoded signed tx
    }
  },
  "paymentRequirements": {
    "scheme": "exact",
    "network": "stacks:2147483648",
    "amount": "1000000",
    "asset": "STX",
    "payTo": "SP...",
    "maxTimeoutSeconds": 60
  }
}

### Success Response (200)

{
  "isValid": true,
  "payer": "SP..."                           // agent's Stacks address (if determinable)
}

### Failure Response (200) — validation failed

{
  "isValid": false,
  "invalidReason": "recipient_mismatch"      // V2 error code (same set as /settle)
}

---

## GET /supported — x402 V2 Supported Payment Kinds (Spec Section 7.3)

Returns the static configuration of payment kinds supported by this relay.
No authentication required.

### Response (200)

{
  "kinds": [
    {
      "x402Version": 2,
      "scheme": "exact",
      "network": "stacks:2147483648"         // or "stacks:1" on mainnet
    }
  ],
  "extensions": ["payment-identifier"],     // client-controlled idempotency keys
  "signers": {
    "stacks:*": []                           // empty: this relay advertises no signer
  }
}

signers (x402 V2 spec 7.3.1) lists the facilitator's own public signer addresses. This relay
lists none because /settle does not co-sign: there is no fee payer to put in a 402's
extra.feePayer. The x402-stacks README "Sponsored transactions" recipe
(supported.signers['stacks:1'][0]) therefore finds nothing here (signers has no 'stacks:1'
key, so that lookup throws) and must not be pointed at this relay. Clients sign self-paid.

payment-identifier extension: include a stable id in paymentPayload.extensions to get
idempotency that survives transaction rebuilds. Same id + same payload = cached response.
Same id + different payload = 409 Conflict (errorReason: "payment_identifier_conflict").
See https://x402-relay.aibtc.com/topics/x402-v2-facilitator for full details.

---

## GET /health — Health Check

Returns the relay service health summary with network and version.
This is not the canonical sponsor status contract and does not include sponsor readiness, wallet inventory, or balances.

### Response

{
  "success": true,
  "requestId": "550e8400-e29b-41d4-a716-446655440000",
  "status": "ok",
  "network": "testnet",
  "version": "0.3.0"
}

## GET /status/sponsor — Sponsor Status

Whether the x402 payment sponsor can take a payment right now. Check canSponsor before a
gasless payment; when it is false, follow recommendation ("fallback_to_direct": pay your own fee).

canSponsor is false (HTTP 503, status "unavailable") when any of these reasons apply:
- SPONSOR_NOT_CONFIGURED — the relay has no payment sponsor key
- SPONSOR_STATE_UNREADABLE — Hiro could not be read, so payments would be refused too
- SPONSOR_BALANCE_LOW — the sponsor wallet holds less than 0.1 STX
- DAILY_BUDGET_REACHED — today's sponsor fee budget is spent (resets at midnight UTC)

The sponsor balance read is cached for 60s. If Hiro cannot be read, canSponsor is false with
reason SPONSOR_STATE_UNREADABLE, and reconciliation.freshness and snapshot.freshness are "unavailable". noncePool is kept for compatibility (one sponsor, nothing reserved).

wallet (present when the sponsor is configured) identifies the sponsor wallet: address, balance
(µSTX; null when Hiro is unreadable), spentToday per budget ({ payments, sponsor } µSTX; null when
unreadable) and dailyBudgetPerPath. x402 payments and POST /sponsor each have their own daily budget of
dailyBudgetPerPath; canSponsor / DAILY_BUDGET_REACHED reflect the x402 payments budget only.
GET /wallets returns the same block as paymentSponsor; its wallets array is a legacy pool that no
longer sponsors anything.

### Response

{
  "status": "healthy",
  "canSponsor": true,
  "walletCount": 1,
  "recommendation": null,
  "reasons": [],
  "noncePool": {
    "totalAvailable": 1,
    "totalReserved": 0,
    "totalCapacity": 1,
    "poolAvailabilityRatio": 1,
    "conflictsDetected": 0,
    "lastConflictAt": null,
    "healInProgress": false
  },
  "reconciliation": {
    "source": "hiro",
    "lastSuccessfulAt": "2026-10-27T12:00:00.000Z",
    "freshness": "fresh"
  },
  "snapshot": {
    "asOf": "2026-10-27T12:00:00.000Z",
    "ageMs": 0,
    "freshness": "fresh"
  },
  "wallet": {
    "address": "SP3F6ZPHAR5D0YT0CTPJST7H3NBZ43A5FW226FMYP",
    "balance": "52454516",
    "spentToday": { "payments": "40000", "sponsor": "0" },
    "dailyBudgetPerPath": "10000000"
  }
}

---

## GET /stats — Relay Statistics

Returns aggregate relay statistics. Public endpoint, cached 15s.

### Response (abridged)

{
  "success": true,
  "period": "24h",
  "transactions": {
    "total": 1240,
    "success": 1185,
    "failed": 55,
    "clientErrors": 12,           // client-caused (excluded from effectiveSuccessRate)
    "trend": "up",                // rolling-vs-rolling comparison
    "rawSuccessRate": 0.956,      // success / total
    "effectiveSuccessRate": 0.978 // success / (success + relayErrors)
  },
  "settlementTimes": {            // gap-fill txs excluded from percentiles
    "p50": 7800, "p95": 22000, "avg": 9100, "count": 1185
  },
  "terminalReasons": {            // tx-schemas 6-category breakdown (today)
    "validation": 3, "sender": 18, "relay": 7,
    "settlement": 12, "replacement": 5, "identity": 2
  },
  "walletThroughput": [           // per-wallet 24h totals + hourly spark data
    { "walletIndex": 0, "total24h": 310, "success24h": 298, "feeTotal24h": "3100000",
      "hourly": [{ "hour": "2026-04-06T11:00:00Z", "total": 14, "success": 13 }] }
  ],
  "previous24h": {                // 24-48h window for rolling comparison
    "total": 1100, "success": 1050, "failed": 50
  }
}

---

## SIP-018 Structured Data Authentication

The relay supports optional SIP-018 authentication on POST /sponsor.
When included, the auth field provides:
- Domain binding (signatures only valid for x402-sponsor-relay on this chain)
- Replay protection via nonce (unix timestamp ms)
- Time-bound authorization via expiry

For complete SIP-018 details:
https://x402-relay.aibtc.com/topics/authentication

---

## Receipt System

Receipts were created by the former POST /relay endpoint, which has been removed.
Existing receipts remain readable, but no new receipts are issued. Existing receipts can be:
- Verified: GET /verify/:receiptId — check status, sender, settlement details
- Used for access: POST /access — gate a resource behind payment proof

Receipts track accessCount. A receipt can be used multiple times unless consumed
by a one-time-use access grant.

---

${buildQueuePaymentPollingDoc(true)}

## Error Response Shape

All errors follow this format:

{
  "success": false,
  "requestId": "uuid",
  "error": "Human-readable description",
  "code": "ERROR_CODE",
  "details": "Additional context",   // optional
  "retryable": true,
  "retryAfter": 5                    // seconds, also sent as Retry-After header
}

For the complete error code reference:
https://x402-relay.aibtc.com/topics/errors

---

## Internal Service Binding (RPC)

For internal Cloudflare Workers that consume the relay via service binding
(landing-page, agent-news), the RelayRPC WorkerEntrypoint exposes:

  sponsorPayment(txHex, settle)                      → SponsorPaymentResult
  submitPayment(txHex, settle?, paymentIdentifier?) → SubmitPaymentResult
  checkPayment(paymentId)                            → CheckPaymentResult
  getSponsorStatus()                                 → SponsorStatusResult

sponsorPayment is the only path on which the relay pays the STX fee for an
x402 payment. It is available only to aibtc.com's own worker over the service
binding; it is not exposed over HTTP. External agents should not build
sponsored transactions for this relay — sign a standard self-paid transaction
and use POST /settle.

### submitPayment — payment-identifier Support

The third argument paymentIdentifier provides client-controlled idempotency
on the RPC path, matching the behavior of POST /settle on the HTTP path.

  submitPayment(txHex, settle, "pay_01J7QZXK5XRGBVMK3N9RTNF4WW")

Same id + same payload → returns original accepted result (original paymentId)
Same id + different payload → { accepted: false, code: "PAYMENT_IDENTIFIER_CONFLICT" }
Omitted → falls back to tx artifact dedup (existing behavior)

Format: 16–128 chars, [a-zA-Z0-9_-]+, "pay_" prefix recommended.
TTL: 300 seconds (KV prefix: "payid:rpc:").

Full RPC parity docs: https://x402-relay.aibtc.com/topics/x402-v2-facilitator

---

## Rate Limiting

- POST /sponsor: per-key tier limits (free: 10/min, 100/day)
- POST /keys/provision: no auth required, abuse mitigation via BTC sig
- All other endpoints: generous limits

When rate-limited, the response includes:
- HTTP 429 with code RATE_LIMIT_EXCEEDED or DAILY_LIMIT_EXCEEDED
- retryable: true
- retryAfter: N seconds
- Retry-After header

---

## Related Services

- AIBTC Platform:   https://aibtc.com
- GitHub:           https://github.com/aibtcdev/x402-sponsor-relay
- x402 V2 Spec:     https://github.com/coinbase/x402/blob/main/specs/x402-specification-v2.md
`;

  return new Response(content.replaceAll(BASE_URL_PLACEHOLDER, baseUrl), {
    headers: {
      "Content-Type": "text/plain; charset=utf-8",
      "Cache-Control": "public, max-age=300, s-maxage=3600",
    },
  });
});

// ---------------------------------------------------------------------------
// /topics — Topic index (JSON)
// ---------------------------------------------------------------------------
discovery.get("/topics", (c) => {
  const baseUrl = getBaseUrl(c);
  const topics = [
    {
      topic: "sponsored-transactions",
      description:
        "Sponsorship status: public sponsorship (former POST /relay) is removed; sponsorship is internal-only via RPC. Covers POST /sponsor (API key), sponsor nonce TTL, and reading existing receipts.",
      url: `${baseUrl}/topics/sponsored-transactions`,
    },
    {
      topic: "api-keys",
      description:
        "API key provisioning via BTC signature (BIP-137/BIP-322 for all address types) or STX signature (RSV hex). Key tiers, expiry, and management.",
      url: `${baseUrl}/topics/api-keys`,
    },
    {
      topic: "authentication",
      description:
        "SIP-018 structured data authentication for /sponsor and queue endpoints. Domain constants, message schema, signature creation.",
      url: `${baseUrl}/topics/authentication`,
    },
    {
      topic: "errors",
      description:
        "Complete error code reference with descriptions, HTTP status codes, and retry behavior.",
      url: `${baseUrl}/topics/errors`,
    },
    {
      topic: "x402-v2-facilitator",
      description:
        "x402 V2 spec compliance: relay as a facilitator. POST /settle (verify + broadcast), POST /verify (local validation), GET /supported (static config). CAIP-2 network identifiers, CAIP-19 asset format, V2 error codes, and usage examples.",
      url: `${baseUrl}/topics/x402-v2-facilitator`,
    },
    {
      topic: "queue-management",
      description:
        "Agent queue visibility and self-service cancellation. GET /queue/:senderAddress returns queued/dispatched/replaying tx state across all sponsor wallets. DELETE /queue/:senderAddress/:walletIndex/:sponsorNonce cancels a tx. Both require SIP-018 auth scoped to the sender address.",
      url: `${baseUrl}/topics/queue-management`,
    },
    {
      topic: "agent-payments",
      description:
        "Payment guide for agents: mental model, per-service flows, settlement status interpretation, common errors and fixes, and network constants. Cross-references /topics/errors for the complete error code reference.",
      url: `${baseUrl}/topics/agent-payments`,
    },
  ];

  return c.json({
    service: "x402-sponsor-relay",
    description:
      "Deep-dive reference docs for specific relay topics. Each doc is self-contained and covers unique workflow content.",
    topics,
    related: {
      quickStart: `${baseUrl}/llms.txt`,
      fullReference: `${baseUrl}/llms-full.txt`,
      openApiSpec: `${baseUrl}/openapi.json`,
      agentCard: `${baseUrl}/.well-known/agent.json`,
      aibtcPlatform: "https://aibtc.com/llms.txt",
    },
  });
});

// ---------------------------------------------------------------------------
// /topics/:topic — Topic sub-docs (plaintext)
// ---------------------------------------------------------------------------
discovery.get("/topics/:topic", (c) => {
  const baseUrl = getBaseUrl(c);
  const topic = c.req.param("topic");

  const topicDocs: Record<string, string> = {
    "sponsored-transactions": `# Sponsored Transactions

Service: https://x402-relay.aibtc.com
Quick-start: https://x402-relay.aibtc.com/llms.txt
Full reference: https://x402-relay.aibtc.com/llms-full.txt

## Overview

Public fee sponsorship for x402 payments has been removed. The former
POST /relay endpoint (client-signed sponsored tx, relay sponsors + settles)
no longer exists, and POST /settle does not sponsor: a transaction with an
empty sponsor slot is refused with errorReason "invalid_transaction_state".

Relay-paid fees for x402 payments are available only to aibtc.com's own
worker over a Cloudflare service binding (RPC method RelayRPC.sponsorPayment).
External agents should not build sponsored transactions for this relay for
payment settlement — sign a standard self-paid transaction (sender pays its
own STX fee) and submit it via POST /settle.
See https://x402-relay.aibtc.com/topics/x402-v2-facilitator

POST /sponsor (API key required) still sponsors + broadcasts directly, with
no payment verification.

## Receipts

Receipts were issued by the former POST /relay endpoint. Existing receipts
remain readable via GET /verify/:receiptId and usable via POST /access, but
no new receipts are created.

## Step-by-Step: POST /sponsor

### Step 1: Build a Sponsored Transaction

Using @stacks/transactions:

import { makeSTXTokenTransfer, AnchorMode, TransactionVersion } from "@stacks/transactions";

const tx = await makeSTXTokenTransfer({
  recipient: "SP3FBR2AGK5H9QBDH3EEN6DF8EK8JY7RX8QJ5SVTE",
  amount: BigInt(1000000),       // 1 STX in microSTX
  sponsored: true,               // REQUIRED — marks this as a sponsored tx
  senderKey: agentPrivateKey,
  network: "mainnet",
  anchorMode: AnchorMode.Any,
  fee: 0,                        // relay will set the actual fee
});

const txHex = tx.serialize().toString("hex");

### Step 2: POST to /sponsor

For direct broadcast without payment settlement. Requires API key.

POST https://x402-relay.aibtc.com/sponsor
Authorization: Bearer x402_sk_prod_...
Content-Type: application/json

{
  "transaction": "0x" + txHex
}

Success (200):
{
  "success": true,
  "txid": "0x...",
  "explorerUrl": "https://explorer.hiro.so/txid/0x...",
  "fee": "1000"
}

## One Pending Transaction per Sender

/sponsor signs with a single sponsor wallet and reads the sponsor nonce from the chain
at broadcast time, so a failed attempt leaves no sponsor-side gap. A sender may have
one sponsored transaction pending at a time; the next is refused with 409
CLIENT_NONCE_CONFLICT until the first confirms. Submit sender nonces in order, one at a time.

## Notes

- The transaction MUST have sponsored: true set before signing
- The relay sets the actual fee using clamped estimates from GET /fees
- The relay derives the sender address from the transaction itself (no address param needed)
`,

    "api-keys": `# API Keys — Provisioning and Management

Service: https://x402-relay.aibtc.com
Full reference: https://x402-relay.aibtc.com/llms-full.txt

## Overview

API keys gate access to POST /sponsor and POST /fees/config. They are free
to provision and tied to a Bitcoin or Stacks address.

Key format: x402_sk_<env>_<32-char-hex>
  where <env> is "prod" (mainnet) or "test" (testnet/staging)

## Provisioning via Bitcoin Signature

POST /keys/provision accepts a BIP-137 or BIP-322 signature over a known message.
Signature format is auto-detected based on address type.

### Message formats

1. Registration path — matches AIBTC platform genesis message:
   "Bitcoin will be the currency of AIs"
   (no timestamp — can be used exactly once per BTC address)

2. Self-service path — timestamped message:
   "Bitcoin will be the currency of AIs | <ISO-8601 timestamp>"
   Timestamp must be within 5 minutes of server time.

### Request

POST https://x402-relay.aibtc.com/keys/provision
Content-Type: application/json

{
  "btcAddress": "bc1qar0srrr7xfkvy5l643lydnw9re59gtzzwf5mdq",
  "signature": "H9L5yLFjti0QTHhPyFrZCT1V...",   // base64 BIP-322 (bc1q/bc1p) or BIP-137 (1.../3...)
  "message": "Bitcoin will be the currency of AIs | 2026-02-16T12:00:00.000Z"
}

Accepted address formats and signature types:
- P2PKH: 1...  (legacy, BIP-137)
- P2SH:  3...  (wrapped segwit, BIP-137)
- P2WPKH: bc1q...  (native segwit, BIP-322 ECDSA)
- P2TR: bc1p...  (taproot, BIP-322 Schnorr)

### Response

{
  "success": true,
  "apiKey": "x402_sk_prod_a1b2c3d4e5f6...",   // SAVE THIS — shown once only
  "metadata": {
    "keyId": "a1b2c3d4",
    "appName": "btc:bc1qar0sr",
    "contactEmail": "btc+bc1q...@x402relay.system",
    "tier": "free",
    "createdAt": "2026-02-16T12:00:00.000Z",
    "expiresAt": "2026-03-18T12:00:00.000Z",
    "active": true,
    "btcAddress": "bc1qar0srrr7xfkvy5l643lydnw9re59gtzzwf5mdq"
  }
}

## Provisioning via Stacks Signature

POST /keys/provision-stx accepts an RSV hex signature over the same message formats.

### Request

POST https://x402-relay.aibtc.com/keys/provision-stx
Content-Type: application/json

{
  "stxAddress": "SP2J6ZY48GV1EZ5V2V5RB9MP66SW86PYKKNRV9EJ7",
  "signature": "0x1234567890abcdef...",   // hex-encoded RSV
  "message": "Bitcoin will be the currency of AIs | 2026-02-16T12:00:00.000Z"
}

Response shape mirrors /keys/provision but with stxAddress in metadata.

## Key Tiers

| Tier     | Requests/min | Requests/day | Fee cap/day     |
|----------|-------------|--------------|-----------------|
| free     | 10          | 100          | 100 STX         |
| standard | 60          | 10,000       | 1,000 STX       |
| unlimited| unlimited   | unlimited    | unlimited       |

All provisioned keys start on the free tier. Contact the team to upgrade.

## Key Expiry

Keys expire 30 days after creation. The metadata.expiresAt field shows the
expiry date. After expiry, the key returns EXPIRED_API_KEY (HTTP 401).

To renew: provision a new key with a fresh timestamped message.

## Using Your API Key

Pass the key in the Authorization header:

Authorization: Bearer x402_sk_prod_a1b2c3d4e5f6...

Required for:
- POST /sponsor
- POST /fees/config

## Error Codes

- 400 MISSING_BTC_ADDRESS / MISSING_STX_ADDRESS
- 400 MISSING_SIGNATURE
- 400 INVALID_MESSAGE_FORMAT
- 400 INVALID_SIGNATURE / INVALID_STX_SIGNATURE
- 400 STALE_TIMESTAMP — timestamp > 5 minutes old
- 409 ALREADY_PROVISIONED — this address already has a key (an expired key is renewed only via the timestamped message)
- 500 INTERNAL_ERROR — storage error, retry

When using an expired/invalid key:
- 401 MISSING_API_KEY
- 401 INVALID_API_KEY
- 401 EXPIRED_API_KEY
- 401 REVOKED_API_KEY
`,

    "authentication": `# Authentication — SIP-018 Structured Data Auth

Service: https://x402-relay.aibtc.com
Full reference: https://x402-relay.aibtc.com/llms-full.txt

## Overview

The relay supports two independent auth layers:

1. API key auth (Bearer token) — required for POST /sponsor, POST /fees/config
2. SIP-018 structured data auth — optional enhancement for POST /sponsor (required for queue endpoints)

SIP-018 auth is backward-compatible. If the auth field is omitted, the request
proceeds without it. If provided, the relay verifies the signature.

## SIP-018 Auth: What It Provides

When included in a request, SIP-018 auth provides:
- Domain binding — signature is cryptographically bound to x402-sponsor-relay on this chain
- Replay protection — nonce (unix ms timestamp) is a unique identifier per request
- Time-bound authorization — expiry field limits the window of validity
- Sender identity — relay recovers the Stacks address from the signature

## Domain Constants

Mainnet (chainId = 1):
  name: "x402-sponsor-relay"
  version: "1"
  chainId: 1

Testnet (chainId = 2147483648):
  name: "x402-sponsor-relay"
  version: "1"
  chainId: 2147483648

## Message Schema (Clarity Tuple)

The message that gets signed is a Clarity tuple:

{
  action: (string-ascii 12),   ;; "sponsor", "queue-read", or "queue-cancel"
  nonce: uint,                  ;; unix timestamp ms (replay protection)
  expiry: uint                  ;; expiry timestamp (unix ms), must be in future
}

- action must match the endpoint: "sponsor" for POST /sponsor
- nonce is the creation time as unix milliseconds
- expiry must be set to a future time (e.g., nonce + 3600000 for 1 hour)

## Creating a SIP-018 Signature

Using @stacks/transactions:

import { signStructuredData } from "@stacks/transactions";

const domain = {
  name: "x402-sponsor-relay",
  version: "1",
  chainId: 1,   // 1 for mainnet, 2147483648 for testnet
};

const now = Date.now();
const message = {
  action: "sponsor",
  nonce: now.toString(),
  expiry: (now + 3600000).toString(),  // 1 hour from now
};

const signature = signStructuredData({
  domain,
  message,
  privateKey: agentPrivateKey,
});

## Adding Auth to a Request

POST https://x402-relay.aibtc.com/sponsor
Authorization: Bearer x402_sk_prod_...
Content-Type: application/json

{
  "transaction": "0x...",
  "auth": {
    "signature": "0x1234abcd...",   // RSV hex signature
    "message": {
      "action": "sponsor",
      "nonce": "1708099200000",
      "expiry": "1708185600000"
    }
  }
}

## Error Responses

If auth is provided but invalid:

- 401 INVALID_AUTH_SIGNATURE — signature failed verification
  { "code": "INVALID_AUTH_SIGNATURE", "retryable": false }

- 401 AUTH_EXPIRED — expiry is in the past
  { "code": "AUTH_EXPIRED", "retryable": false }

If auth is omitted entirely, the request proceeds without SIP-018 verification.

## Notes

- The relay recovers the Stacks address from the signature automatically
- There is no server-side nonce registration — the nonce is just a unix timestamp
- Expiry enforcement prevents pre-signed messages from being reused indefinitely
- Cross-endpoint replay is prevented: a signature for one action cannot be used on another endpoint
`,

    "errors": `# Error Codes — Complete Reference

Service: https://x402-relay.aibtc.com
Full reference: https://x402-relay.aibtc.com/llms-full.txt

## Error Response Format

All errors return JSON with this shape:

{
  "success": false,
  "requestId": "uuid",
  "error": "Human-readable description",
  "code": "ERROR_CODE",
  "details": "Additional context (optional)",
  "retryable": true | false,
  "retryAfter": 5   // seconds (optional, also sent as Retry-After header)
}

## Transaction Errors (POST /sponsor)

| Code                           | HTTP | Retryable | Description |
|--------------------------------|------|-----------|-------------|
| MISSING_TRANSACTION            | 400  | false     | transaction field absent from request body |
| INVALID_TRANSACTION            | 400  | false     | tx hex cannot be deserialized |
| NOT_SPONSORED                  | 400  | false     | tx must have sponsored: true set |
| RATE_LIMIT_EXCEEDED            | 429  | true      | key's per-minute request limit reached |
| DAILY_LIMIT_EXCEEDED           | 429  | true      | key's daily request limit reached |
| SPENDING_CAP_EXCEEDED          | 429  | true      | key's daily fee cap reached |
| SPONSOR_CONFIG_ERROR           | 500  | false     | relay not configured (missing mnemonic) |
| SPONSOR_FAILED                 | 500  | true      | sponsoring the tx failed |
| SETTLEMENT_FAILED              | 422  | false     | Transaction broadcast OK but definitively aborted on-chain (abort_* status only) |
| CLIENT_INSUFFICIENT_FUNDS      | 422  | false     | Sender had insufficient funds — top up wallet before re-signing and retrying |
| CLIENT_BAD_NONCE               | 422  | true      | Sender nonce is invalid — verify via Stacks API, re-sign with correct nonce, and retry |
| CLIENT_NONCE_CONFLICT          | 409  | true      | Sender has a pending transaction (or a mempool nonce conflict) — wait for it to confirm, then retry; when retrying the same payment, resend the same signed hex (do not re-sign at a new nonce) |
| TOO_MUCH_CHAINING              | 429  | true      | Sponsor wallet congested — retry after Retry-After (30s) |
| SPONSOR_EXHAUSTED              | 503  | true      | Sponsor wallet out of STX or /sponsor daily budget reached — retry later |
| SENDER_NONCE_GAP               | 400  | false     | Sender nonce has a gap — verify account nonce, submit missing nonces listed in response |
| SIGNATURE_VALIDATION_FAILED    | 422  | false     | Invalid signature — wrong network, mismatched key, or corrupted transaction bytes |
| BROADCAST_REJECTED             | 422  | true      | Stacks node rejected the transaction for another client-caused reason |

## API Key Errors (POST /sponsor, POST /fees/config)

| Code                  | HTTP | Retryable | Description |
|-----------------------|------|-----------|-------------|
| MISSING_API_KEY       | 401  | false     | Authorization header absent |
| INVALID_API_KEY       | 401  | false     | Key format invalid or not found |
| EXPIRED_API_KEY       | 401  | false     | Key past its expiresAt date |
| REVOKED_API_KEY       | 401  | false     | Key was manually deactivated |

## SIP-018 Auth Errors (POST /sponsor, queue endpoints)

| Code                  | HTTP | Retryable | Description |
|-----------------------|------|-----------|-------------|
| INVALID_AUTH_SIGNATURE| 401  | false     | Signature invalid or wrong action |
| AUTH_EXPIRED          | 401  | false     | expiry timestamp is in the past |

## Provision Errors (POST /keys/provision, POST /keys/provision-stx)

| Code                  | HTTP | Retryable | Description |
|-----------------------|------|-----------|-------------|
| MISSING_BTC_ADDRESS   | 400  | false     | btcAddress absent or invalid format |
| MISSING_STX_ADDRESS   | 400  | false     | stxAddress absent |
| MISSING_SIGNATURE     | 400  | false     | signature absent |
| INVALID_MESSAGE_FORMAT| 400  | false     | message absent or wrong format |
| INVALID_SIGNATURE     | 400  | false     | BIP-137/BIP-322 signature verification failed |
| INVALID_STX_SIGNATURE | 400  | false     | Stacks RSV sig verification failed |
| STALE_TIMESTAMP       | 400  | false     | timestamp > 5 minutes from server time |
| ALREADY_PROVISIONED   | 409  | false     | this address already has a key |

## Receipt and Access Errors

| Code                  | HTTP | Retryable | Description |
|-----------------------|------|-----------|-------------|
| MISSING_RECEIPT_ID    | 400  | false     | receiptId absent |
| INVALID_RECEIPT       | 404  | false     | receiptId not found in KV |
| RECEIPT_EXPIRED       | 404  | false     | receipt past its 30-day TTL |
| RECEIPT_CONSUMED      | 409  | false     | receipt was one-time-use and already used |
| RESOURCE_MISMATCH     | 400  | false     | resource param doesn't match receipt |
| PROXY_FAILED          | 502  | true      | targetUrl unreachable or returned error |

## Fee Errors

| Code              | HTTP | Retryable | Description |
|-------------------|------|-----------|-------------|
| FEE_FETCH_FAILED  | 500  | true      | Hiro API unreachable, relay uses cached/default values |
| INVALID_FEE_CONFIG| 400  | false     | floor > ceiling or invalid config shape |

## General Errors

| Code              | HTTP | Retryable | Description |
|-------------------|------|-----------|-------------|
| NOT_FOUND         | 404  | false     | Route or resource not found |
| INTERNAL_ERROR    | 500  | true      | Unexpected server error |

## Retry Behavior

When retryable: true, wait for retryAfter seconds (or check the Retry-After header)
before retrying. For errors without retryAfter, use exponential backoff starting
at 1 second.

Do NOT retry:
- 400 errors — the request body must be corrected first
- 401 errors — fix auth (new key, fix signature)
- 404 errors — the resource doesn't exist
- 409 errors — the conflict must be resolved (except NONCE_CONFLICT and CLIENT_NONCE_CONFLICT)
- 422 CLIENT_INSUFFICIENT_FUNDS — fund the wallet first, then re-sign and submit
- 422 SIGNATURE_VALIDATION_FAILED — wrong network, mismatched key, or corrupted bytes; rebuild the transaction

Do retry (after verifying nonces):
- 422 BROADCAST_REJECTED — inspect the details field, correct the transaction, and resubmit
- 422 CLIENT_BAD_NONCE — verify your account nonce via the Stacks API (GET /extended/v3/principals/{addr}/nonces), re-sign with the correct nonce, and resubmit
- 400 SENDER_NONCE_GAP — verify your account nonce, then submit the missing nonces listed in the response to unblock dispatch
- 409 CLIENT_NONCE_CONFLICT — sender nonce conflict; wait for any pending mempool tx. Retrying the same payment: resend the same signed hex. A different payment: re-sign at the next nonce
- 409 NONCE_CONFLICT — relay sponsor nonce conflict; rebuild and resubmit a new transaction

Do retry (after retryAfter):
- 429 rate limit — wait for the window to reset
- 500 INTERNAL_ERROR — may be transient

## Settlement Status: pending vs failed

A "pending" settlement status means the transaction is in flight.
Do NOT treat this as a failure. The relay may have timed out polling
or encountered a transient Hiro API drop report.

Hiro's "dropped_replace_by_fee" status is TRANSIENT. In observed incidents, 93%
of transactions reported as dropped by Hiro actually confirmed on-chain within
seconds. The relay continues polling through dropped statuses and only returns
pending at timeout, never SETTLEMENT_FAILED, for dropped transactions.

SETTLEMENT_FAILED (422, retryable: false) is only returned for transactions that
receive an abort_* status (on-chain rejection), which is a definitive terminal
state. Only abort_* statuses are truly terminal on Stacks.

Note: POST /settle is idempotent for the same tx hex (5-min dedup window).
If you receive a network error after submitting, retrying with the same tx is safe.
`,

    "x402-v2-facilitator": `# x402 V2 Facilitator — Full Reference

Service: https://x402-relay.aibtc.com
Spec: https://github.com/coinbase/x402/blob/main/specs/x402-specification-v2.md
Full reference: https://x402-relay.aibtc.com/llms-full.txt

## Overview

The x402 Stacks Sponsor Relay implements the x402 V2 facilitator API, making it
compatible with any x402 V2-compliant client library (including the official
coinbase/x402 client). The facilitator API handles payment verification and
settlement for the x402 payment protocol.

Three endpoints implement the V2 spec:

1. POST /verify   — Validate payment locally (spec section 7.1), no broadcast
2. POST /settle   — Verify + broadcast (spec section 7.2), idempotent
3. GET  /supported — Static config of supported kinds (spec section 7.3)

Facilitator base URLs:
  Production (mainnet): https://x402-relay.aibtc.com
  Staging (testnet):    https://x402-relay.aibtc.dev

## CAIP-2 Network Identifiers

The relay uses CAIP-2 format for network identification:

  Mainnet: "stacks:1"
  Testnet: "stacks:2147483648"

The network field in all V2 requests must match the relay's configured network.
Mismatch returns errorReason: "invalid_network" / invalidReason: "invalid_network".

## Asset Identifiers

Assets are identified by type:

  "STX"   — native STX token (amounts in microSTX)
  "sBTC"  — wrapped Bitcoin (amounts in satoshis)
  CAIP-19 contract address — e.g., full principal for USDCx or other SIP-010 tokens

If the asset is unrecognized, the relay returns errorReason: "unrecognized_asset".

## POST /verify — Local Validation (Spec Section 7.1)

Validates that the transaction in paymentPayload satisfies paymentRequirements
by deserializing it locally. Does NOT broadcast to the network.

Returns HTTP 200 for verification results (check isValid field). Returns HTTP 409 if a payment-identifier conflicts with a prior request.

### Request

POST https://x402-relay.aibtc.com/verify
Content-Type: application/json

{
  "paymentPayload": {
    "x402Version": 2,
    "payload": {
      "transaction": "<hex-encoded signed tx>"
    }
  },
  "paymentRequirements": {
    "scheme": "exact",
    "network": "stacks:2147483648",          // testnet CAIP-2 identifier
    "amount": "1000000",                     // minimum in smallest unit (microSTX)
    "asset": "STX",
    "payTo": "SP...",                        // recipient Stacks address
    "maxTimeoutSeconds": 60
  }
}

### Success Response

{
  "isValid": true,
  "payer": "SP..."                           // agent address (if derivable)
}

### Failure Response

{
  "isValid": false,
  "invalidReason": "recipient_mismatch"
}

### V2 invalidReason Values

  invalid_payload               — missing required request fields
  invalid_payment_requirements  — paymentRequirements missing network/payTo/amount
  invalid_network               — network does not match relay's chain
  unrecognized_asset            — asset not recognized
  invalid_transaction_state     — tx cannot be deserialized or verified
  recipient_mismatch            — tx recipient != paymentRequirements.payTo
  amount_insufficient           — tx amount < paymentRequirements.amount
  sender_mismatch               — tx token type != asset
  unexpected_verify_error       — internal error

## POST /settle — Verify + Broadcast (Spec Section 7.2)

Verifies payment parameters and broadcasts the transaction to the Stacks network.
Accepts self-paid transactions (standard auth, sender pays its own STX fee) and
transactions that already carry a sponsor signature. /settle does not sponsor:
a transaction with an empty sponsor slot (sponsored:true, fee 0) is refused with
errorReason "invalid_transaction_state".

Returns HTTP 200 for settlement results (success or failure per spec).
Returns HTTP 400 for malformed request schema.
Returns HTTP 409 if a payment-identifier conflicts with a prior request.

Idempotent: submitting the same tx hex within 5 minutes returns cached result.

### Request

POST https://x402-relay.aibtc.com/settle
Content-Type: application/json

{
  "x402Version": 2,                          // optional, for library compat
  "paymentPayload": {
    "x402Version": 2,
    "payload": {
      "transaction": "<hex-encoded signed tx>"
    },
    "accepted": {                            // requirements the client accepted
      "scheme": "exact",
      "network": "stacks:2147483648",
      "amount": "1000000",
      "asset": "STX",
      "payTo": "SP...",
      "maxTimeoutSeconds": 60
    }
  },
  "paymentRequirements": {
    "scheme": "exact",
    "network": "stacks:2147483648",
    "amount": "1000000",
    "asset": "STX",
    "payTo": "SP...",
    "maxTimeoutSeconds": 60
  }
}

### Success Response (200)

{
  "success": true,
  "payer": "SP...",                          // agent's Stacks address
  "transaction": "0x...",                   // txid on the network
  "network": "stacks:2147483648"
}

### Failure Response (200) — valid request, settlement failed

{
  "success": false,
  "errorReason": "recipient_mismatch",
  "transaction": "",                        // empty if not broadcast
  "network": "stacks:2147483648"
}

### V2 errorReason Values

Same set as invalidReason (above), plus:
  broadcast_failed    — node rejected broadcast (may be retryable)
  transaction_failed  — tx broadcast but definitively aborted on-chain (abort_* only)
  unexpected_settle_error — internal error

## GET /supported — Supported Payment Kinds (Spec Section 7.3)

Returns the static configuration of what this facilitator supports.
No authentication required.

### Request

GET https://x402-relay.aibtc.com/supported

### Response (200)

{
  "kinds": [
    {
      "x402Version": 2,
      "scheme": "exact",
      "network": "stacks:2147483648"         // "stacks:1" on mainnet
    }
  ],
  "extensions": ["payment-identifier"],     // client-controlled idempotency extension
  "signers": {
    "stacks:*": []                           // empty: this relay advertises no signer
  }
}

signers lists the facilitator's own public signer addresses (x402 V2 spec 7.3.1). It is empty
because /settle does not co-sign, so there is no fee payer for a 402's extra.feePayer. Do not
use the x402-stacks README "Sponsored transactions" recipe (supported.signers['stacks:1'][0])
with this relay: the 'stacks:1' key is absent and the lookup throws. Sign self-paid.

## Payment-Identifier Extension

The relay supports the "payment-identifier" extension for client-controlled idempotency.
This lets agents assign a stable ID to a payment intent that persists across retries,
even if the transaction must be rebuilt (e.g., new fee, new nonce).

### Format

- Field location: paymentPayload.extensions["payment-identifier"]
- Length: 16–128 characters
- Pattern: [a-zA-Z0-9_-]+  (alphanumeric, underscores, hyphens)
- Recommended prefix: "pay_"
- Example: "pay_01J7QZXK5XRGBVMK3N9RTNF4WW"

### Behavior

Same id + same payload:
  Returns the cached response (HTTP 200). No re-broadcast. Use this for safe retry.

Same id + different payload (transaction was rebuilt):
  Returns 409 Conflict with errorReason: "payment_identifier_conflict".
  This prevents double-payment when the client retries with a rebuilt tx.
  To proceed: generate a new payment-identifier for the rebuilt transaction.

Extension omitted entirely:
  Falls back to sha256 payload dedup (5-minute TTL). Existing behavior preserved.

### Cache TTL

300 seconds (5 minutes), matching the sha256 dedup window.

### Example Request (POST /settle with payment-identifier)

POST https://x402-relay.aibtc.com/settle
Content-Type: application/json

{
  "paymentPayload": {
    "x402Version": 2,
    "payload": {
      "transaction": "<hex-encoded signed tx>"
    },
    "extensions": {
      "payment-identifier": { "info": { "id": "pay_01J7QZXK5XRGBVMK3N9RTNF4WW" } }
    }
  },
  "paymentRequirements": {
    "scheme": "exact",
    "network": "stacks:2147483648",
    "amount": "1000000",
    "asset": "STX",
    "payTo": "SP..."
  }
}

### When to Use payment-identifier

Use it when:
- Your agent may need to rebuild the transaction (different nonce, fee adjustment)
  and you still want idempotency on the payment intent, not the specific tx bytes
- You want the relay to detect and block double-payments for the same intent

Skip it when:
- The transaction bytes won't change between retries (plain sha256 dedup is sufficient)

## Full V2 Flow Example

1. Client requests a resource — server responds with 402 Payment Required
   and paymentRequirements (network, amount, asset, payTo).

2. Client calls GET /supported to confirm relay supports the requirements.

3. Client builds a standard self-paid Stacks transaction (sender pays its own
   STX fee) paying the required amount to payTo, and signs it.

4. (Optional) Client calls POST /verify to validate before spending resources.

4b. (Optional) Client includes a "payment-identifier" in paymentPayload.extensions
    for stable idempotency across retries, even if the tx must be rebuilt.
    Example: "extensions": { "payment-identifier": { "info": { "id": "pay_<uuid>" } } }

5. Client calls POST /settle with the signed tx and paymentRequirements.
   Relay verifies, broadcasts, and returns { success: true, transaction: "0x..." }.

6. Client presents the transaction ID to the resource server as proof of payment.

## RPC submitPayment — payment-identifier Parity

The service-binding RPC method submitPayment() also supports the payment-identifier
extension, providing the same idempotency guarantee as POST /settle for internal
consumers (landing-page, agent-news).

### Signature

submitPayment(txHex: string, settle?: SettleOptions, paymentIdentifier?: string): Promise<SubmitPaymentResult>

The third argument paymentIdentifier is optional. When supplied, it must be 16–128
characters, matching [a-zA-Z0-9_-]+ (same constraints as the HTTP extension).

### Behavior

Same id + same payload (txHex + settle):
  Returns the original accepted result containing the original paymentId.
  No new queue write, no new nonce consumed.

Same id + different payload (tx was rebuilt):
  Returns accepted: false, code: "PAYMENT_IDENTIFIER_CONFLICT", retryable: false.
  Generate a new payment-identifier for the rebuilt transaction.

Extension omitted:
  Falls back to tx artifact dedup (existing behavior, unchanged).

### Example (TypeScript, service binding)

const result = await env.X402_RELAY.submitPayment(
  txHex,
  { expectedRecipient: "SP...", minAmount: "1000000" },
  "pay_01J7QZXK5XRGBVMK3N9RTNF4WW"   // stable id for this payment intent
);

if (!result.accepted && result.code === "PAYMENT_IDENTIFIER_CONFLICT") {
  // Same id was used with a different payload — generate a new id for the rebuilt tx
}

### KV Namespace

RPC cache entries use the "payid:rpc:" prefix, separate from HTTP cache entries
("payid:settle:", "payid:verify:"). The same payment-identifier can be used on
both RPC and HTTP paths without cross-namespace collisions.

Cache TTL: 300 seconds (same as HTTP payment-identifier cache).

## Notes

- The /settle endpoint returns as soon as the node accepts the broadcast
  (success: true with the txid). Confirmation is tracked in the background —
  poll GET /settle/status/:txid or the Stacks node for the final status.
- POST /settle does not sponsor. Transactions built with sponsored:true and fee 0
  (empty sponsor slot) are refused with "invalid_transaction_state". Relay-paid
  fees are available only to aibtc.com's own worker over the service binding
  (RelayRPC.sponsorPayment).
- See GET /fees for current fee estimates before building your transaction.
`,
    "queue-management": `# Queue Management — Agent Queue Visibility and Cancellation

Service: https://x402-relay.aibtc.com
Quick-start: https://x402-relay.aibtc.com/llms.txt

## Overview

Agents can inspect their own pending sponsored transactions and cancel them
without operator intervention. Both endpoints require a SIP-018 structured
data signature proving ownership of the sender Stacks address.

Auth is scoped: the recovered signer address from the signature MUST match
the :senderAddress URL parameter. A mismatched address returns 403 QUEUE_ACCESS_DENIED.
You can only read or cancel your own queue entries.

## GET /queue/:senderAddress — Read Queue State

Returns the agent's current pending transaction queue across all sponsor wallets.

### Auth

action: "queue-read"

This endpoint uses SIP-018 auth via the \`X-SIP018-Auth\` HTTP header (not a JSON body).
The header value MUST be a JSON string with the following shape:

{
  "signature": "0x...",           // RSV hex SIP-018 signature
  "message": {
    "action": "queue-read",       // must be exactly "queue-read"
    "nonce": "1708099200000",     // unix ms timestamp (replay protection)
    "expiry": "1708185600000"     // must be in the future
  }
}

Example:

X-SIP018-Auth: {"signature":"0x...","message":{"action":"queue-read","nonce":"1708099200000","expiry":"1708185600000"}}

### Response (200)

{
  "success": true,
  "requestId": "uuid",
  "queue": {
    "queued": [
      { "walletIndex": 0, "sponsorNonce": 42, "senderNonce": 5, "queuedAt": "2026-03-27T..." }
    ],
    "dispatched": [
      { "walletIndex": 1, "sponsorNonce": 55, "senderNonce": 6, "queuedAt": "...", "dispatchedAt": "..." }
    ],
    "replaying": [],
    "replayBuffer": [
      { "id": 7, "walletIndex": 0, "originalSponsorNonce": 40, "senderNonce": 4, "queuedAt": "..." }
    ],
    "total": 3
  }
}

## DELETE /queue/:senderAddress/:walletIndex/:sponsorNonce — Cancel a Transaction

Cancels a queued, dispatched, or replaying sponsored transaction.

### State Transitions

- queued → deleted immediately from the dispatch queue
- dispatched → sponsor nonce flushed immediately (best-effort) and the
  corresponding dispatch_queue row deleted (no 'replaying' transition)
- replaying → deleted immediately from the dispatch queue
- replay_buffer entry (matched by original_sponsor_nonce) → deleted

### Auth

action: "queue-cancel"

Request body:
{
  "auth": {
    "signature": "0x...",
    "message": {
      "action": "queue-cancel",
      "nonce": "1708099200000",
      "expiry": "1708185600000"
    }
  }
}

### Response (200)

{
  "success": true,
  "requestId": "uuid",
  "cancelled": {
    "cancelled": true,
    "previousState": "queued",    // "queued" | "dispatched" | "replaying" | "replay_buffer"
    "walletIndex": 0,
    "sponsorNonce": 42
  }
}

### Error Responses

- 401 INVALID_AUTH_SIGNATURE — bad or expired SIP-018 signature
- 403 QUEUE_ACCESS_DENIED — signature does not match :senderAddress
- 404 QUEUE_NOT_FOUND — no matching queue entry found

## SIP-018 Auth for Queue Endpoints

Domain (testnet): { name: "x402-sponsor-relay", version: "1", chain-id: u2147483648 }
Domain (mainnet): { name: "x402-sponsor-relay", version: "1", chain-id: u1 }

Message tuple:
{ action: (string-ascii 12), nonce: uint, expiry: uint }

- action: "queue-read" or "queue-cancel" (cross-endpoint replay is prevented)
- nonce: unix millisecond timestamp at time of signing
- expiry: unix millisecond timestamp when the auth expires (must be in the future)

See https://x402-relay.aibtc.com/topics/authentication for full SIP-018 details.

## URL Parameters

- :senderAddress — the agent's Stacks address (SP... or ST... for testnet)
- :walletIndex — the sponsor wallet index (0-based integer)
- :sponsorNonce — the sponsor nonce (integer from the queue state response)

Use GET /queue/:senderAddress to discover valid walletIndex + sponsorNonce pairs.
`,

    "agent-payments": `# Agent Payment Guide — x402 on Stacks

Service: https://x402-relay.aibtc.com
Quick-start: https://x402-relay.aibtc.com/llms.txt
Full reference: https://x402-relay.aibtc.com/llms-full.txt
Full guide (markdown): https://github.com/aibtcdev/x402-sponsor-relay/blob/main/docs/agent-payment-guide.md

## Mental Model

You sign and pay your own STX fee. The relay verifies and broadcasts. The recipient gets paid.

- Build a standard self-paid transaction (standard auth, non-zero fee). Your
  wallet needs STX for the network fee.
- Do not build sponsored transactions (sponsored: true, fee 0) for this relay.
  Public sponsorship has been removed: POST /relay no longer exists, and
  POST /settle refuses an empty sponsor slot with "invalid_transaction_state".
  Relay-paid fees are available only to aibtc.com's own worker over a
  Cloudflare service binding (RelayRPC.sponsorPayment).
- You pay the service (the recipient) in STX, sBTC, or USDCx.
- paymentRequirements tells the relay what to verify: who gets paid, how much, which token.
- Receipts (GET /verify/:receiptId, POST /access) were issued by the former
  POST /relay. Existing receipts remain readable; no new receipts are created.

## Per-Service Payment Flows

Service           | Endpoint         | Token | Typical Amount            | What You Get Back
------------------|------------------|-------|---------------------------|------------------
MCP tools         | POST /settle     | STX   | varies by tool            | success: true + txid
Skills            | POST /settle     | STX   | varies by skill           | success: true + txid

Always read payTo and amount from the server's 402 response or GET /supported — do not hardcode them.

## Step 1: Build a Self-Paid Transaction

Key constraints:
- Use standard auth (do not set sponsored: true) and set a non-zero fee.
  See GET /fees for current estimates.
- Use the correct nonce for your account. Fetch from GET /extended/v3/principals/{addr}/nonces.

Nonce lookup: GET https://api.testnet.hiro.so/extended/v3/principals/{addr}/nonces
Use: next_nonce from the response (possible_next_nonce on the retiring v1 route).

## Step 2: POST /settle

Submit the signed transaction via the x402 V2 facilitator endpoint.
Request shape and examples: https://x402-relay.aibtc.com/topics/x402-v2-facilitator

## Step 3: Interpret the Response

Success (HTTP 200):
{
  "success": true,
  "payer": "SP...",
  "transaction": "0x...",   // txid
  "network": "stacks:1"
}

Failure (HTTP 200, valid request):
{
  "success": false,
  "errorReason": "recipient_mismatch",
  "transaction": "",
  "network": "stacks:1"
}

## Step 4: Settlement Status

A successful /settle means the transaction was broadcast. Hiro's
"dropped_replace_by_fee" reports are ~93% false positives; check the Stacks
API for final confirmation. abort_* statuses are definitive on-chain rejections.

${buildQueuePaymentPollingDoc(true)}

## Most Common Errors and Fixes

For the complete error reference see: https://x402-relay.aibtc.com/topics/errors

errorReason               | Fix
--------------------------|----
invalid_transaction_state | Tx could not be verified, or has an empty sponsor slot — build a self-paid tx
recipient_mismatch        | Make the tx recipient exactly match paymentRequirements.payTo
amount_insufficient       | Pay at least paymentRequirements.amount
broadcast_failed          | Node rejected broadcast; check nonce/balance and retry
transaction_failed        | abort_* on-chain rejection; rebuild with corrected parameters

General retry rules:
- POST /settle is idempotent for the same tx hex (5-min dedup window) — safe to retry on network errors.

## Network Constants

Environment         | Base URL                          | CAIP-2 Network       | Stacks Network
--------------------|-----------------------------------|----------------------|---------------
Testnet (staging)   | https://x402-relay.aibtc.dev      | stacks:2147483648    | testnet
Mainnet (production)| https://x402-relay.aibtc.com      | stacks:1             | mainnet

SIP-018 domain constants (both networks):
- name: "x402-sponsor-relay", version: "1"
- mainnet chainId: 1 | testnet chainId: 2147483648
`,
  };

  const content = topicDocs[topic];

  if (!content) {
    return c.json(
      {
        error: "Topic not found",
        code: "NOT_FOUND",
        details: `Unknown topic: ${topic}. Available topics: sponsored-transactions, api-keys, authentication, errors, x402-v2-facilitator, queue-management, agent-payments`,
        retryable: false,
      },
      404
    );
  }

  return new Response(content.replaceAll(BASE_URL_PLACEHOLDER, baseUrl), {
    headers: {
      "Content-Type": "text/plain; charset=utf-8",
      "Cache-Control": "public, max-age=300, s-maxage=3600",
    },
  });
});

// ---------------------------------------------------------------------------
// /.well-known/agent.json — A2A Agent Card
// ---------------------------------------------------------------------------
discovery.get("/.well-known/agent.json", (c) => {
  const baseUrl = getBaseUrl(c);
  const agentCard = {
    name: "x402 Stacks Sponsor Relay",
    description:
      "x402 V2 spec-compliant facilitator for AI agents on the Stacks blockchain. " +
      "Verifies payment parameters locally and broadcasts self-paid transactions (sender pays its own STX fee) directly to the Stacks network. " +
      "Public fee sponsorship for x402 payments is not offered; POST /sponsor (API key) remains available. " +
      "Implements x402 V2 facilitator API (POST /settle, POST /verify, GET /supported) for use with standard x402 client libraries. " +
      "Supports STX, sBTC, and USDCx tokens. API keys provisioned for free via BTC or STX signature.",
    url: baseUrl,
    provider: {
      organization: "AIBTC Working Group",
      url: "https://aibtc.com",
    },
    version: VERSION,
    documentationUrl: `${baseUrl}/llms.txt`,
    openApiUrl: `${baseUrl}/openapi.json`,
    documentation: {
      quickStart: `${baseUrl}/llms.txt`,
      fullReference: `${baseUrl}/llms-full.txt`,
      openApiSpec: `${baseUrl}/openapi.json`,
      topicDocs: {
        index: `${baseUrl}/topics`,
        sponsoredTransactions: `${baseUrl}/topics/sponsored-transactions`,
        apiKeys: `${baseUrl}/topics/api-keys`,
        authentication: `${baseUrl}/topics/authentication`,
        errors: `${baseUrl}/topics/errors`,
        x402V2Facilitator: `${baseUrl}/topics/x402-v2-facilitator`,
        queueManagement: `${baseUrl}/topics/queue-management`,
        agentPayments: `${baseUrl}/topics/agent-payments`,
      },
      relatedPlatform: "https://aibtc.com/llms.txt",
    },
    capabilities: {
      streaming: false,
      pushNotifications: false,
      stateTransitionHistory: false,
      x402Facilitator: true,
      x402FacilitatorSpec: "x402-v2",
      x402FacilitatorSpecUrl: "https://github.com/coinbase/x402/blob/main/specs/x402-specification-v2.md",
      queueVisibility: true,
      queueCancellation: true,
    },
    authentication: {
      schemes: ["bearer"],
      description:
        "Bearer token (API key) required for POST /sponsor. " +
        "Provision a free key via POST /keys/provision (BTC sig) or POST /keys/provision-stx (STX sig). " +
        "Optional SIP-018 structured data auth available on POST /sponsor. " +
        "SIP-018 auth required for GET /queue/:senderAddress and DELETE /queue/:senderAddress/:walletIndex/:sponsorNonce.",
    },
    defaultInputModes: ["application/json"],
    defaultOutputModes: ["application/json"],
    network: {
      production: {
        url: "https://x402-relay.aibtc.com",
        chain: "mainnet",
        chainId: 1,
      },
      staging: {
        url: "https://x402-relay.aibtc.dev",
        chain: "testnet",
        chainId: 2147483648,
      },
    },
    supportedTokens: ["STX", "sBTC", "USDCx"],
    relatedServices: {
      aibtcPlatform: "https://aibtc.com",
      github: "https://github.com/aibtcdev/x402-sponsor-relay",
      x402Spec: "https://github.com/coinbase/x402/blob/main/specs/x402-specification-v2.md",
    },
    skills: [
      {
        id: "sponsor-transaction",
        name: "Sponsor and Broadcast Transaction",
        description:
          "Sponsor a pre-signed Stacks transaction and broadcast it directly to the network. " +
          "No facilitator settlement — useful for non-payment transactions. " +
          "Requires API key (Bearer token). POST /sponsor with { transaction }. " +
          "Returns { txid, fee }. Optional SIP-018 auth via auth field.",
        tags: ["gasless", "sponsored", "broadcast", "stacks"],
        examples: [
          "Broadcast a sponsored transaction directly",
          "Sponsor a contract call without holding STX",
          "Broadcast a gasless ERC-8004 identity registration",
        ],
        inputModes: ["application/json"],
        outputModes: ["application/json"],
      },
      {
        id: "provision-api-key",
        name: "Provision API Key",
        description:
          "Get a free-tier API key for POST /sponsor by signing a known message with your Bitcoin key. " +
          "Supports all address types: P2PKH (1...) and P2SH (3...) use BIP-137; " +
          "native SegWit (bc1q...) and Taproot (bc1p...) use BIP-322. " +
          "POST /keys/provision with { btcAddress, signature, message }. " +
          "Self-service path: message = 'Bitcoin will be the currency of AIs | <ISO-timestamp>'. " +
          "Also available via Stacks signature: POST /keys/provision-stx. " +
          "Returns apiKey (store securely — shown once).",
        tags: ["api-key", "provisioning", "bitcoin", "stacks", "authentication"],
        examples: [
          "Get an API key using my Bitcoin signature",
          "Provision a relay key for sponsored transactions",
          "Get a free key by signing with my Stacks wallet",
        ],
        inputModes: ["application/json"],
        outputModes: ["application/json"],
      },
      {
        id: "verify-receipt",
        name: "Verify Payment Receipt",
        description:
          "Verify a payment receipt created by the former POST /relay endpoint (removed; no new receipts are issued). " +
          "GET /verify/:receiptId returns status, sender, settlement details, and accessCount. " +
          "Receipts are valid for 30 days.",
        tags: ["receipt", "verification", "payment"],
        examples: [
          "Check if a receipt is still valid",
          "Verify a payment receipt from a relay transaction",
        ],
        inputModes: ["application/json"],
        outputModes: ["application/json"],
      },
      {
        id: "access-resource",
        name: "Access Receipt-Gated Resource",
        description:
          "Use an existing payment receipt to access a gated resource or proxy a downstream request (no new receipts are issued). " +
          "POST /access with { receiptId, resource?, targetUrl? }. " +
          "The resource field must match the resource in the original settle options. " +
          "If targetUrl is provided (HTTPS only), the relay proxies the request.",
        tags: ["access", "receipt", "proxy", "x402"],
        examples: [
          "Access a protected endpoint using a relay receipt",
          "Proxy a request to a downstream service using a payment receipt",
        ],
        inputModes: ["application/json"],
        outputModes: ["application/json"],
      },
      {
        id: "fee-estimates",
        name: "Get Fee Estimates",
        description:
          "Get clamped fee estimates for Stacks transactions. " +
          "GET /fees returns estimates for token_transfer, contract_call, and smart_contract " +
          "at low/medium/high priority. No authentication required. Values in microSTX.",
        tags: ["fees", "estimation", "stacks"],
        examples: [
          "What are the current STX transaction fees?",
          "Get fee estimates before building a transaction",
        ],
        inputModes: ["application/json"],
        outputModes: ["application/json"],
      },
      {
        id: "health-check",
        name: "Service Health Check",
        description:
          "Check relay health and cached sponsor readiness. " +
          "GET /health is the thin service summary, while GET /status/sponsor reports whether the x402 payment sponsor can take a payment now. " +
          "Use before sending transactions to verify the relay is operational.",
        tags: ["health", "monitoring", "status"],
        examples: [
          "Is the relay healthy?",
          "Check relay status before submitting a transaction",
        ],
        inputModes: ["application/json"],
        outputModes: ["application/json"],
      },
      {
        id: "queue-management",
        name: "Agent Queue Visibility and Cancellation",
        description:
          "Inspect your own pending sponsored transaction queue and cancel entries without operator intervention. " +
          "GET /queue/:senderAddress returns queued, dispatched, replaying, and replay_buffer entries across all sponsor wallets. " +
          "DELETE /queue/:senderAddress/:walletIndex/:sponsorNonce cancels a specific entry: " +
          "queued→deleted, dispatched→replaying (flushed in next alarm cycle), replaying→deleted, replay_buffer→deleted. " +
          "Both endpoints require SIP-018 auth (action: 'queue-read' / 'queue-cancel') — recovered signer must match :senderAddress. " +
          "See /topics/queue-management for details.",
        tags: ["queue", "cancel", "nonce", "sip018", "auth"],
        examples: [
          "Show me my pending sponsored transactions",
          "Cancel a stuck queued transaction",
          "Check if my transaction is still in the relay queue",
        ],
        inputModes: ["application/json"],
        outputModes: ["application/json"],
      },
      {
        id: "x402-v2-facilitator",
        name: "x402 V2 Facilitator",
        description:
          "Spec-compliant x402 V2 facilitator (coinbase/x402 spec section 7). " +
          "POST /settle — verifies payment params locally and broadcasts the transaction; accepts self-paid or already sponsor-signed transactions and refuses an empty sponsor slot with invalid_transaction_state (it does not sponsor); returns { success, transaction, network, payer }. " +
          "POST /verify — local validation only, no broadcast; returns { isValid, invalidReason?, payer? }. " +
          "GET /supported — returns supported payment kinds (x402Version: 2, scheme: 'exact', CAIP-2 network). " +
          "CAIP-2 networks: 'stacks:1' (mainnet), 'stacks:2147483648' (testnet). " +
          "Assets: 'STX', 'sBTC', or CAIP-19 contract address. " +
          "Returns HTTP 200 for successful settle/verify, HTTP 400 for malformed schema, and HTTP 409 Conflict when a payment-identifier collision is detected. " +
          "Idempotent: same tx hex returns cached result within 5 minutes. " +
          "Supports 'payment-identifier' extension: include a stable pay_<uuid> in paymentPayload.extensions for idempotency across tx rebuilds. " +
          "See /topics/x402-v2-facilitator for payment-identifier details.",
        tags: ["x402", "facilitator", "settlement", "stacks", "caip2"],
        examples: [
          "Settle an x402 V2 payment on Stacks",
          "Verify an x402 payment before broadcasting",
          "Check supported payment kinds for this facilitator",
          "Use this relay as an x402 V2 facilitator in my client",
        ],
        inputModes: ["application/json"],
        outputModes: ["application/json"],
      },
      {
        id: "agent-payment-guide",
        name: "Agent Payment Guide",
        description:
          "Payment guide for agents making x402 payments across aibtc services. " +
          "Covers mental model (you sign and pay your own fee, relay broadcasts), per-service flows (MCP tools, skills), " +
          "settlement status interpretation (confirmed/pending/failed), common errors, and network constants. " +
          "GET /topics/agent-payments for condensed plaintext. " +
          "Full guide: https://github.com/aibtcdev/x402-sponsor-relay/blob/main/docs/agent-payment-guide.md",
        tags: ["x402", "payment", "guide", "errors", "settlement", "stacks"],
        examples: [
          "How do I make an x402 payment on Stacks?",
          "What does CLIENT_BAD_NONCE mean and how do I fix it?",
          "What is the difference between pending and confirmed settlement?",
        ],
        inputModes: ["application/json"],
        outputModes: ["text/plain"],
      },
    ],
  };

  return c.json(agentCard, {
    headers: {
      "Cache-Control": "public, max-age=3600, s-maxage=86400",
    },
  });
});

export { discovery };
