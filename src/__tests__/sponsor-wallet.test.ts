import { afterEach, describe, expect, it, vi } from "vitest";
import {
  deserializeTransaction,
  getAddressFromPrivateKey,
  makeContractCall,
  makeRandomPrivKey,
  noneCV,
  principalCV,
  uintCV,
} from "@stacks/transactions";
import { SPENDABLE_REVALIDATE_MS, SponsorWallet, type BudgetStore, type SentRecord, type SentStore, type SpendableLookup, type TxStatusLookup } from "../durable-objects/sponsor-wallet-do";
import type { BroadcastOnlyResult, Env, Logger } from "../types";

const logger: Logger = { info: () => {}, warn: () => {}, error: () => {}, debug: () => {} };
const env = { STACKS_NETWORK: "testnet" } as Env;
const sponsorKey = makeRandomPrivKey();
const sponsorAddress = getAddressFromPrivateKey(sponsorKey, "testnet");
const senderKey = makeRandomPrivKey();
const senderAddress = getAddressFromPrivateKey(senderKey, "testnet");

/** Hiro nonce lookup: the sponsor gets `sponsor`, any sender gets a clean account at `senderNext`. */
function nonces(sponsor: { possible_next_nonce: number; detected_missing_nonces?: number[] }, senderNext = 0) {
  return vi.fn(async (address: string) =>
    address === sponsorAddress
      ? sponsor
      : { possible_next_nonce: senderNext, last_executed_tx_nonce: senderNext - 1, last_mempool_tx_nonce: null }
  );
}

async function sponsoredTxHex(key = senderKey, nonce = 0n): Promise<string> {
  const tx = await makeContractCall({
    contractAddress: "ST1PQHQKV0RJXZFY1DGX8MNSNYVE3VGZJSRTPGZGM",
    contractName: "sbtc-token",
    functionName: "transfer",
    functionArgs: [
      uintCV(100),
      principalCV("ST2CY5V39NHDPWSXMW9QDT3HC3GD6Q6XX4CFRK9AG"),
      principalCV("ST2JHG361ZXG51QTKY2NQCVBPPRRE2KZB1HR05NNC"),
      noneCV(),
    ],
    senderKey: key,
    network: "testnet",
    nonce,
    fee: 0n,
    sponsored: true,
  });
  return tx.serialize();
}

type Spend = { day: string; spent: string };

/** In-memory budget store; `value` is the x402 payments' "budget" counter. */
function memoryBudget(initial?: Spend): BudgetStore & { value?: Spend; all: Map<string, Spend> } {
  const all = new Map<string, Spend>(initial ? [["budget", initial]] : []);
  return {
    all,
    get value() { return all.get("budget"); },
    get: async (name) => all.get(name),
    put: async (name, v) => { all.set(name, v); },
  };
}

type WalletArgs = ConstructorParameters<typeof SponsorWallet>;

/** SponsorWallet that never really sleeps; Hiro sees no txid unless `txStatus` says otherwise. */
class TestWallet extends SponsorWallet {
  constructor(
    e: WalletArgs[0], l: WalletArgs[1], b: WalletArgs[2], f: WalletArgs[3], bud: WalletArgs[4],
    txStatus: TxStatusLookup = async () => null,
    sent?: SentStore,
    spendable?: SpendableLookup
  ) {
    super(e, l, b, f, bud, txStatus, sent, async () => {}, spendable);
  }
}

function memorySent(): SentStore & { all: Map<string, SentRecord> } {
  const all = new Map<string, SentRecord>();
  return { all, get: async (k) => all.get(k), put: async (k, v) => { all.set(k, v); } };
}

const sponsorNonceOf = (tx: unknown) =>
  Number((tx as { auth: { sponsorSpendingCondition: { nonce: bigint } } }).auth.sponsorSpendingCondition.nonce);

describe("SponsorWallet", () => {
  it("takes the first sponsor nonce from Hiro, then counts up locally without re-reading", async () => {
    const fetchNonces = nonces({ possible_next_nonce: 7 });
    const used: number[] = [];
    const broadcast = vi.fn(async (tx): Promise<BroadcastOnlyResult> => {
      used.push(sponsorNonceOf(tx));
      return { txid: `tx${used.length}` };
    });
    const wallet = new TestWallet(env, logger, broadcast, fetchNonces, memoryBudget());
    const senders = [makeRandomPrivKey(), makeRandomPrivKey(), makeRandomPrivKey()];

    const results = await Promise.all(senders.map(async (key) => wallet.sponsorAndBroadcast({
      txHex: await sponsoredTxHex(key), sponsorKey, fee: "3000", senderAddress: getAddressFromPrivateKey(key, "testnet"),
    })));

    expect(results.every((r) => r.ok)).toBe(true);
    expect(used).toEqual([7, 8, 9]);
    expect(fetchNonces.mock.calls.filter(([a]) => a === sponsorAddress)).toHaveLength(1);
  });

  it("refuses a sender's second payment while the first is in flight, even before Hiro sees it", async () => {
    const broadcast = vi.fn(async (): Promise<BroadcastOnlyResult> => ({ txid: "t" }));
    const wallet = new TestWallet(env, logger, broadcast, nonces({ possible_next_nonce: 0 }, 5), memoryBudget());

    const first = await wallet.sponsorAndBroadcast({ txHex: await sponsoredTxHex(senderKey, 5n), sponsorKey, fee: "3000", senderAddress });
    // Hiro still reports the sender at next=5 with an empty mempool (lag) — the in-memory guard holds.
    const second = await wallet.sponsorAndBroadcast({ txHex: await sponsoredTxHex(senderKey, 6n), sponsorKey, fee: "3000", senderAddress });

    expect(first.ok).toBe(true);
    expect(second).toMatchObject({ ok: false, senderNonceCode: "SENDER_NONCE_DUPLICATE", retryable: true });
    expect(broadcast).toHaveBeenCalledTimes(1);
  });

  it("refuses a sender with a pending mempool tx, and nonces that are not the sender's next", async () => {
    const broadcast = vi.fn();
    const busy = new TestWallet(env, logger, broadcast, vi.fn(async (a: string) => a === sponsorAddress
      ? { possible_next_nonce: 0 }
      : { possible_next_nonce: 4, last_executed_tx_nonce: 2, last_mempool_tx_nonce: 3 }), memoryBudget());
    const clean = new TestWallet(env, logger, broadcast, nonces({ possible_next_nonce: 0 }, 4), memoryBudget());

    expect(await busy.sponsorAndBroadcast({ txHex: await sponsoredTxHex(senderKey, 4n), sponsorKey, fee: "3000", senderAddress }))
      .toMatchObject({ ok: false, senderNonceCode: "SENDER_NONCE_DUPLICATE" });
    expect(await clean.sponsorAndBroadcast({ txHex: await sponsoredTxHex(senderKey, 3n), sponsorKey, fee: "3000", senderAddress }))
      .toMatchObject({ ok: false, senderNonceCode: "SENDER_NONCE_STALE", retryable: false });
    expect(await clean.sponsorAndBroadcast({ txHex: await sponsoredTxHex(senderKey, 6n), sponsorKey, fee: "3000", senderAddress }))
      .toMatchObject({ ok: false, senderNonceCode: "SENDER_NONCE_GAP" });
    expect(broadcast).not.toHaveBeenCalled();
  });

  it("fills the lowest missing nonce before anything else", async () => {
    const broadcast = vi.fn(async (): Promise<BroadcastOnlyResult> => ({ txid: "t" }));
    const wallet = new TestWallet(
      env, logger, broadcast,
      nonces({ possible_next_nonce: 12, detected_missing_nonces: [10, 9] }),
      memoryBudget()
    );

    const result = await wallet.sponsorAndBroadcast({ txHex: await sponsoredTxHex(), sponsorKey, fee: "3000", senderAddress });

    expect(result).toMatchObject({ ok: true, sponsorNonce: 9 });
  });

  it("re-reads the chain and retries once when the node rejects the sponsor nonce", async () => {
    const sponsorReads = [{ possible_next_nonce: 3 }, { possible_next_nonce: 5 }];
    const fetchNonces = vi.fn(async (a: string) => a === sponsorAddress
      ? sponsorReads.shift()!
      : { possible_next_nonce: 0, last_executed_tx_nonce: null, last_mempool_tx_nonce: null });
    const broadcast = vi.fn()
      .mockResolvedValueOnce({ error: "ConflictingNonceInMempool", details: "", retryable: true, nonceConflict: true, responsible: "sponsor" })
      .mockResolvedValueOnce({ txid: "ok" });
    const wallet = new TestWallet(env, logger, broadcast, fetchNonces, memoryBudget());

    const result = await wallet.sponsorAndBroadcast({ txHex: await sponsoredTxHex(), sponsorKey, fee: "3000", senderAddress });

    expect(result).toMatchObject({ ok: true, txid: "ok", sponsorNonce: 5 });
    expect(fetchNonces.mock.calls.filter(([a]) => a === sponsorAddress)).toHaveLength(2);
  });

  it("does not retry a sender-side nonce conflict, holds that sender, and re-reads the chain next time", async () => {
    const fetchNonces = nonces({ possible_next_nonce: 3 });
    const broadcast = vi.fn(async (): Promise<BroadcastOnlyResult> => ({
      error: "ConflictingNonceInMempool", details: "", retryable: false, nonceConflict: true, responsible: "sender", httpStatus: 400,
    }));
    const wallet = new TestWallet(env, logger, broadcast, fetchNonces, memoryBudget());
    const other = makeRandomPrivKey();

    const first = await wallet.sponsorAndBroadcast({ txHex: await sponsoredTxHex(), sponsorKey, fee: "3000", senderAddress });
    // The conflict may be with our own earlier send of this tx: the sender stays in flight.
    const again = await wallet.sponsorAndBroadcast({ txHex: await sponsoredTxHex(), sponsorKey, fee: "3000", senderAddress });
    await wallet.sponsorAndBroadcast({ txHex: await sponsoredTxHex(other), sponsorKey, fee: "3000", senderAddress: getAddressFromPrivateKey(other, "testnet") });

    expect(first).toMatchObject({ ok: false, responsible: "sender" });
    expect(again).toMatchObject({ ok: false, senderNonceCode: "SENDER_NONCE_DUPLICATE", retryable: true });
    expect(broadcast).toHaveBeenCalledTimes(2);
    expect(fetchNonces.mock.calls.filter(([a]) => a === sponsorAddress)).toHaveLength(2);
  });

  it("refuses once the daily budget would be exceeded, without signing or broadcasting", async () => {
    const day = new Date().toISOString().slice(0, 10);
    const broadcast = vi.fn();
    const wallet = new TestWallet(
      { ...env, SPONSOR_DAILY_BUDGET_USTX: "10000" } as Env,
      logger, broadcast,
      nonces({ possible_next_nonce: 0 }),
      memoryBudget({ day, spent: "8000" })
    );

    const result = await wallet.sponsorAndBroadcast({ txHex: await sponsoredTxHex(), sponsorKey, fee: "3000", senderAddress });

    expect(result).toMatchObject({ ok: false, error: "Daily sponsor budget reached" });
    expect(broadcast).not.toHaveBeenCalled();
  });

  it("refuses before signing when pending txs leave the sponsor less than the fee (#492)", async () => {
    const broadcast = vi.fn();
    const budget = memoryBudget();
    const spendable = vi.fn(async () => 2999n);
    const wallet = new TestWallet(env, logger, broadcast, nonces({ possible_next_nonce: 0 }), budget, undefined, undefined, spendable);

    const result = await wallet.sponsorAndBroadcast({ txHex: await sponsoredTxHex(), sponsorKey, fee: "3000", senderAddress });

    expect(spendable).toHaveBeenCalledWith(sponsorAddress);
    expect(result).toMatchObject({ ok: false, retryable: true, responsible: "sponsor", insufficientFundsPayer: "sponsor" });
    expect(broadcast).not.toHaveBeenCalled();
    expect(budget.value).toBeUndefined();
  });

  it("sponsors when the spendable balance covers the fee exactly, or cannot be read", async () => {
    for (const value of [3000n, null]) {
      const broadcast = vi.fn(async (): Promise<BroadcastOnlyResult> => ({ txid: "t" }));
      const wallet = new TestWallet(
        env, logger, broadcast, nonces({ possible_next_nonce: 0 }), memoryBudget(), undefined, undefined, async () => value
      );

      const result = await wallet.sponsorAndBroadcast({ txHex: await sponsoredTxHex(), sponsorKey, fee: "3000", senderAddress });

      expect(result).toMatchObject({ ok: true, txid: "t" });
      expect(broadcast).toHaveBeenCalledTimes(1);
    }
  });

  it("reads the spendable balance once, then counts each sponsored fee locally until it is stale (#492)", async () => {
    vi.useFakeTimers({ now: new Date("2026-12-14T00:00:00Z"), toFake: ["Date"] });
    try {
      const broadcast = vi.fn(async (): Promise<BroadcastOnlyResult> => ({ txid: `t${broadcast.mock.calls.length}` }));
      const spendable = vi.fn(async () => 7000n);
      const wallet = new TestWallet(
        env, logger, broadcast, nonces({ possible_next_nonce: 0 }), memoryBudget(), undefined, undefined, spendable
      );
      // A new sender each time: one payment per sender may be in flight.
      const pay = async () => {
        const key = makeRandomPrivKey();
        return wallet.sponsorAndBroadcast({
          txHex: await sponsoredTxHex(key),
          sponsorKey,
          fee: "3000",
          senderAddress: getAddressFromPrivateKey(key, "testnet"),
        });
      };

      // 7000 covers two 3000 fees from one read; the third is refused on the local count, before Hiro shows either.
      expect(await pay()).toMatchObject({ ok: true });
      expect(await pay()).toMatchObject({ ok: true });
      expect(await pay()).toMatchObject({ ok: false, responsible: "sponsor", insufficientFundsPayer: "sponsor" });
      expect(spendable).toHaveBeenCalledTimes(1);
      expect(broadcast).toHaveBeenCalledTimes(2);

      // Once the count is stale it is read again, which picks up a refill.
      spendable.mockResolvedValue(10_000n);
      vi.setSystemTime(Date.now() + SPENDABLE_REVALIDATE_MS);
      expect(await pay()).toMatchObject({ ok: true });
      expect(spendable).toHaveBeenCalledTimes(2);
    } finally {
      vi.useRealTimers();
    }
  });

  it("logs a short wallet once per short stretch, at warn level", async () => {
    const warn = vi.fn();
    const quiet: Logger = { ...logger, warn };
    const spendable = vi.fn(async () => 0n);
    const wallet = new TestWallet(
      env, quiet, vi.fn(), nonces({ possible_next_nonce: 0 }), memoryBudget(), undefined, undefined, spendable
    );

    for (let i = 0; i < 3; i++) {
      await wallet.sponsorAndBroadcast({ txHex: await sponsoredTxHex(), sponsorKey, fee: "3000", senderAddress });
    }

    expect(warn.mock.calls.filter(([event]) => event === "sponsor_wallet_short")).toHaveLength(1);
  });

  it("adds each successful fee to today's spend and resets on a new day", async () => {
    const budget = memoryBudget({ day: "2000-01-01", spent: "999999" });
    const wallet = new TestWallet(
      env, logger,
      async () => ({ txid: "t" }),
      nonces({ possible_next_nonce: 0 }),
      budget
    );

    await wallet.sponsorAndBroadcast({ txHex: await sponsoredTxHex(), sponsorKey, fee: "3000", senderAddress });

    expect(budget.value).toEqual({ day: new Date().toISOString().slice(0, 10), spent: "3000" });
  });

  it("counts /sponsor fees against their own budget, not the x402 payments' one", async () => {
    const day = new Date().toISOString().slice(0, 10);
    const budget = memoryBudget({ day, spent: "9000" });
    const wallet = new TestWallet(
      { ...env, SPONSOR_DAILY_BUDGET_USTX: "10000" } as Env,
      logger, async () => ({ txid: "t" }), nonces({ possible_next_nonce: 0 }), budget
    );

    const result = await wallet.sponsorAndBroadcast({
      txHex: await sponsoredTxHex(), sponsorKey, fee: "3000", senderAddress, budget: "budget:sponsor",
    });

    expect(result).toMatchObject({ ok: true });
    expect(budget.all.get("budget:sponsor")).toEqual({ day, spent: "3000" });
    expect(budget.value).toEqual({ day, spent: "9000" });
  });

  it("keeps the sponsor nonce after a node rejection that is not a nonce conflict", async () => {
    const fetchNonces = nonces({ possible_next_nonce: 7 });
    const broadcast = vi.fn()
      .mockResolvedValueOnce({ txid: "a" })
      .mockResolvedValueOnce({ error: "Broadcast failed", details: "", retryable: false, clientRejection: "NotEnoughFunds", httpStatus: 400, responsible: "sender" })
      .mockResolvedValueOnce({ txid: "b" });
    const wallet = new TestWallet(env, logger, broadcast, fetchNonces, memoryBudget());
    const other = makeRandomPrivKey();
    const third = makeRandomPrivKey();

    await wallet.sponsorAndBroadcast({ txHex: await sponsoredTxHex(), sponsorKey, fee: "3000", senderAddress });
    await wallet.sponsorAndBroadcast({ txHex: await sponsoredTxHex(other), sponsorKey, fee: "3000", senderAddress: getAddressFromPrivateKey(other, "testnet") });
    const result = await wallet.sponsorAndBroadcast({ txHex: await sponsoredTxHex(third), sponsorKey, fee: "3000", senderAddress: getAddressFromPrivateKey(third, "testnet") });

    expect(result).toMatchObject({ ok: true, txid: "b", sponsorNonce: 8 });
    expect(fetchNonces.mock.calls.filter(([a]) => a === sponsorAddress)).toHaveLength(1);
  });

  it("re-reads the chain after a broadcast with no node answer", async () => {
    const fetchNonces = nonces({ possible_next_nonce: 7 });
    const broadcast = vi.fn()
      .mockResolvedValueOnce({ error: "Broadcast failed", details: "timeout", retryable: true })
      .mockResolvedValueOnce({ txid: "b" });
    const wallet = new TestWallet(env, logger, broadcast, fetchNonces, memoryBudget());
    const other = makeRandomPrivKey();

    await wallet.sponsorAndBroadcast({ txHex: await sponsoredTxHex(), sponsorKey, fee: "3000", senderAddress });
    await wallet.sponsorAndBroadcast({ txHex: await sponsoredTxHex(other), sponsorKey, fee: "3000", senderAddress: getAddressFromPrivateKey(other, "testnet") });

    expect(fetchNonces.mock.calls.filter(([a]) => a === sponsorAddress)).toHaveLength(2);
  });

  it("keeps the client's origin signature intact", async () => {
    const txHex = await sponsoredTxHex();
    let sent: unknown;
    const wallet = new TestWallet(
      env, logger,
      async (tx) => { sent = tx; return { txid: "t" }; },
      nonces({ possible_next_nonce: 0 }),
      memoryBudget()
    );

    await wallet.sponsorAndBroadcast({ txHex, sponsorKey, fee: "3000", senderAddress });

    const origin = deserializeTransaction(txHex).auth.spendingCondition;
    expect((sent as { auth: { spendingCondition: unknown } }).auth.spendingCondition).toEqual(origin);
  });
  it("reports success when a broadcast had no answer but Hiro shows the tx (the node took it)", async () => {
    const txHex = await sponsoredTxHex();
    let sentTxid = "";
    const broadcast = vi.fn(async (tx: { txid(): string }): Promise<BroadcastOnlyResult> => {
      sentTxid = tx.txid();
      return { error: "Broadcast failed", details: "timeout", retryable: true };
    });
    const budget = memoryBudget();
    const wallet = new TestWallet(
      env, logger, broadcast as never, nonces({ possible_next_nonce: 4 }), budget,
      async (txid) => (txid === sentTxid ? "pending" : null)
    );

    const result = await wallet.sponsorAndBroadcast({ txHex, sponsorKey, fee: "3000", senderAddress });

    expect(result).toMatchObject({ ok: true, sponsorNonce: 4, fee: "3000" });
    expect((result as { txid: string }).txid).toBe(sentTxid);
    expect(budget.value?.spent).toBe("3000");
  });

  it("reports success when a retried send conflicts with its own first copy", async () => {
    // First copy reached the node; the retry (same bytes) is refused as a nonce conflict.
    let sentTxid = "";
    const broadcast = vi.fn(async (tx: { txid(): string }): Promise<BroadcastOnlyResult> => {
      sentTxid = tx.txid();
      return { error: "Nonce conflict", details: "ConflictingNonceInMempool", retryable: true, nonceConflict: true, responsible: "sender", httpStatus: 400 };
    });
    const wallet = new TestWallet(
      env, logger, broadcast as never, nonces({ possible_next_nonce: 4 }), memoryBudget(),
      async (txid) => (txid === sentTxid ? "pending" : null)
    );

    const result = await wallet.sponsorAndBroadcast({ txHex: await sponsoredTxHex(), sponsorKey, fee: "3000", senderAddress });

    expect(result).toMatchObject({ ok: true, txid: sentTxid, sponsorNonce: 4 });
    expect(broadcast).toHaveBeenCalledTimes(1);
  });

  it("holds the sender after an unclear send Hiro has not seen, so a retry is not sponsored twice", async () => {
    const broadcast = vi.fn(async (): Promise<BroadcastOnlyResult> => ({ error: "Broadcast failed", details: "HTTP 502", retryable: true }));
    const budget = memoryBudget();
    const wallet = new TestWallet(env, logger, broadcast, nonces({ possible_next_nonce: 4 }), budget);
    const txHex = await sponsoredTxHex();

    const first = await wallet.sponsorAndBroadcast({ txHex, sponsorKey, fee: "3000", senderAddress });
    const retry = await wallet.sponsorAndBroadcast({ txHex, sponsorKey, fee: "3000", senderAddress });

    expect(first).toMatchObject({ ok: false, retryable: true });
    expect(retry).toMatchObject({ ok: false, senderNonceCode: "SENDER_NONCE_DUPLICATE", retryable: true });
    expect(broadcast).toHaveBeenCalledTimes(1);
    expect(budget.value).toBeUndefined();
  });

  it("returns the landed txid when the same client tx is resubmitted, without broadcasting again", async () => {
    const txHex = await sponsoredTxHex();
    let sentTxid = "";
    const broadcast = vi.fn(async (tx: { txid(): string }): Promise<BroadcastOnlyResult> => {
      sentTxid = tx.txid();
      return { error: "Broadcast failed", details: "timeout", retryable: true };
    });
    let hiroSees = false;
    const sent = memorySent();
    const budget = memoryBudget();
    // Hiro has not indexed the tx during the post-broadcast check, then shows it mined.
    const wallet = new TestWallet(
      env, logger, broadcast as never, nonces({ possible_next_nonce: 4 }), budget,
      async (txid) => (hiroSees && txid === sentTxid ? "success" : null), sent
    );

    const first = await wallet.sponsorAndBroadcast({ txHex, sponsorKey, fee: "3000", senderAddress });
    hiroSees = true;
    const resubmit = await wallet.sponsorAndBroadcast({ txHex, sponsorKey, fee: "3000", senderAddress });
    const lookup = await wallet.findSent(txHex);

    expect(first).toMatchObject({ ok: false });
    expect(resubmit).toMatchObject({ ok: true, txid: sentTxid, sponsorNonce: 4, fee: "3000", replayed: true });
    expect(lookup).toMatchObject({ ok: true, txid: sentTxid });
    expect(broadcast).toHaveBeenCalledTimes(1);
    expect(budget.value).toBeUndefined();
  });

  it("finds nothing for a resubmit whose earlier send aborted, or that was never sponsored", async () => {
    const txHex = await sponsoredTxHex();
    const wallet = new TestWallet(
      env, logger, async () => ({ txid: "t1" }), nonces({ possible_next_nonce: 0 }), memoryBudget(),
      async () => "abort_by_response", memorySent()
    );

    expect(await wallet.findSent(txHex)).toBeNull();
    await wallet.sponsorAndBroadcast({ txHex, sponsorKey, fee: "3000", senderAddress });
    expect(await wallet.findSent(txHex)).toBeNull();
  });
});

describe("SponsorWallet nonce cache revalidation (#434)", () => {
  type SponsorRead = { possible_next_nonce: number; detected_missing_nonces?: number[] };

  /** A wallet whose sponsor-side Hiro read is `read.current` (or throws when null), with a controllable clock. */
  function setup(first: SponsorRead) {
    const read: { current: SponsorRead | null } = { current: first };
    const fetchNonces = vi.fn(async (a: string) => {
      if (a !== sponsorAddress) return { possible_next_nonce: 0, last_executed_tx_nonce: null, last_mempool_tx_nonce: null };
      if (!read.current) throw new Error("Hiro nonces responded 503");
      return read.current;
    });
    const used: number[] = [];
    const broadcast = vi.fn(async (tx): Promise<BroadcastOnlyResult> => {
      used.push(sponsorNonceOf(tx));
      return { txid: `tx${used.length}` };
    });
    const wallet = new TestWallet(env, logger, broadcast, fetchNonces, memoryBudget());
    let now = 1_000_000;
    vi.spyOn(Date, "now").mockImplementation(() => now);
    const send = async () => {
      const key = makeRandomPrivKey();
      return wallet.sponsorAndBroadcast({
        txHex: await sponsoredTxHex(key), sponsorKey, fee: "3000", senderAddress: getAddressFromPrivateKey(key, "testnet"),
      });
    };
    const sponsorReads = () => fetchNonces.mock.calls.filter(([a]) => a === sponsorAddress).length;
    return { read, used, send, sponsorReads, broadcast, advance: (ms: number) => { now += ms; } };
  }

  afterEach(() => vi.restoreAllMocks());

  it("does not re-read the sponsor nonce while the cache is under a minute old", async () => {
    const t = setup({ possible_next_nonce: 7 });
    await t.send();
    t.advance(59_000);
    await t.send();
    expect(t.used).toEqual([7, 8]);
    expect(t.sponsorReads()).toBe(1);
  });

  it("fills the hole left by an accepted tx that later dropped, then re-reads the chain", async () => {
    const t = setup({ possible_next_nonce: 7 });
    await t.send(); await t.send(); await t.send(); // 7, 8, 9 accepted; cache = 10
    // The tx at 8 was dropped (e.g. replaced by its sender). The node still accepts 10, 11, ...
    // behind the hole; without a re-check none of them could ever mine.
    t.read.current = { possible_next_nonce: 10, detected_missing_nonces: [8] };
    t.advance(61_000);

    expect(await t.send()).toMatchObject({ ok: true, sponsorNonce: 8 });
    // 9 is still ours and pending: the next call asks the chain instead of counting up from 8.
    t.read.current = { possible_next_nonce: 10 };
    expect(await t.send()).toMatchObject({ ok: true, sponsorNonce: 10 });
    expect(t.used).toEqual([7, 8, 9, 8, 10]);
  });

  it("ignores a missing nonce we broadcast within the Hiro indexing grace", async () => {
    const t = setup({ possible_next_nonce: 7 });
    await t.send(); // 7 at t=0
    t.advance(50_000);
    await t.send(); // 8 at t=50s, cache = 9
    t.read.current = { possible_next_nonce: 9, detected_missing_nonces: [8] }; // Hiro has not indexed 8 yet
    t.advance(11_000);

    expect(await t.send()).toMatchObject({ ok: true, sponsorNonce: 9 });
  });

  it("treats a 'missing' nonce the node says is taken as a ghost: resumes from the cache and skips it after", async () => {
    const t = setup({ possible_next_nonce: 7 });
    const conflict: BroadcastOnlyResult = {
      error: "ConflictingNonceInMempool", details: "", retryable: true, nonceConflict: true, responsible: "sponsor",
    } as BroadcastOnlyResult;
    await t.send(); await t.send(); // 7, 8; cache = 9
    // Hiro calls 5 missing, but the node holds a tx there that Hiro cannot see.
    t.read.current = { possible_next_nonce: 9, detected_missing_nonces: [5] };
    t.advance(61_000);
    t.broadcast.mockImplementationOnce(async (tx) => { t.used.push(sponsorNonceOf(tx)); return conflict; });

    expect(await t.send()).toMatchObject({ ok: true, sponsorNonce: 9 });
    t.advance(61_000);
    expect(await t.send()).toMatchObject({ ok: true, sponsorNonce: 10 });
    expect(t.used).toEqual([7, 8, 5, 9, 10]);
  });

  it("moves up to the chain when it has passed the cached nonce", async () => {
    const t = setup({ possible_next_nonce: 7 });
    await t.send(); // cache = 8
    t.read.current = { possible_next_nonce: 12 };
    t.advance(61_000);

    expect(await t.send()).toMatchObject({ ok: true, sponsorNonce: 12 });
  });

  it("keeps using the cache when the re-check cannot reach Hiro, and tries again next call", async () => {
    const t = setup({ possible_next_nonce: 7 });
    await t.send(); // cache = 8
    t.read.current = null;
    t.advance(61_000);

    expect(await t.send()).toMatchObject({ ok: true, sponsorNonce: 8 });
    t.read.current = { possible_next_nonce: 9 };
    await t.send();
    expect(t.sponsorReads()).toBe(3);
  });
});
