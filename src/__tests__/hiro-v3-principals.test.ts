/**
 * Hiro v1 address endpoints -> v3 principal endpoints.
 *
 * The fake Hiro below serves answers recorded from api.hiro.so on 2026-12-04 for a mainnet
 * stacker (locked STX, two FTs, 44 txs) and an unlocked principal. Like Hiro after the
 * retirement, it answers every /extended/v1/address/ route with 429 "Please update to new
 * endpoint". The expected values come from the v1 answers recorded for the same principals at
 * the same time (fixtures/hiro-v3/expected-v1.json), so these tests check that callers get
 * what v1 returned.
 */
import { readFileSync } from "node:fs";
import { afterEach, describe, expect, it, vi } from "vitest";
import { makeRandomPrivKey } from "@stacks/transactions";
import { NonceDO } from "../durable-objects/nonce-do";
import { SponsorService } from "../services/sponsor";
import { checkSponsorAlerts } from "../services/sponsor-alerts";
import { seedSenderNonceFromHiro } from "../services/sender-nonce";
import { v1NoncesFromV3 } from "../utils";
import type { Env, Logger } from "../types";
import { MemoryKV } from "./helpers/memory-kv";

const fixture = (name: string) =>
  JSON.parse(readFileSync(new URL(`./fixtures/hiro-v3/${name}`, import.meta.url), "utf8"));

const expected = fixture("expected-v1.json") as {
  stacker: string;
  unlocked: string;
  stacker_nonces: {
    possible_next_nonce: number;
    last_executed_tx_nonce: number | null;
    last_mempool_tx_nonce: number | null;
    detected_missing_nonces: number[];
    detected_mempool_nonces: number[];
  };
  stacker_stx: { balance: string; locked: string };
  unlocked_stx: { balance: string; locked: string };
  stacker_fungible_tokens: Record<string, string>;
  stacker_transactions: Array<{ tx_id: string; tx_status: string; nonce: number; sender_address: string }>;
};
const STACKER = expected.stacker;
const UNLOCKED = expected.unlocked;
const SBTC = "SM3VDXK3WZZSA84XXFKAFAF15NNZX32CTSG82JFQ4.sbtc-token";
const STSTXBTC = "SP4SZE494VC2YC5JYG7AYFQ44F5Q4PYV7DVMDPBG.ststxbtc-token-v2";

const logger: Logger = { info: () => {}, warn: () => {}, error: () => {}, debug: () => {} };

afterEach(() => {
  vi.restoreAllMocks();
});

/** Fake Hiro: v3 principal routes from the recordings, v1 address routes retired (429). */
function fakeHiro(opts: { stxFor?: (principal: string) => unknown } = {}) {
  const ftPage1 = fixture("v3-stacker-ft-page1.json");
  const ftPage2 = fixture("v3-stacker-ft-page2.json");
  const urls: string[] = [];
  const telegram: string[] = [];
  vi.spyOn(globalThis, "fetch").mockImplementation(async (input, init) => {
    const url = new URL(String(input));
    if (url.hostname === "api.telegram.org") {
      telegram.push(JSON.parse(String(init?.body)).text);
      return Response.json({ ok: true });
    }
    urls.push(url.toString());
    if (url.pathname.startsWith("/extended/v1/address/")) {
      return Response.json(
        { message: "Please update to new endpoint https://docs.hiro.so/en/apis/stacks-blockchain-api/v1-to-v3-migration" },
        { status: 429 }
      );
    }
    const m = url.pathname.match(/^\/extended\/v3\/principals\/([^/]+)\/(.+)$/);
    if (!m) return new Response("not found", { status: 404 });
    const [, principal, route] = m;
    if (route === "nonces" && principal === STACKER) return Response.json(fixture("v3-stacker-nonces.json"));
    if (route === "balances/stx") {
      if (opts.stxFor) return Response.json(opts.stxFor(principal));
      if (principal === STACKER) return Response.json(fixture("v3-stacker-stx.json"));
      if (principal === UNLOCKED) return Response.json(fixture("v3-unlocked-stx.json"));
    }
    if (route === "balances/ft" && principal === STACKER) {
      const cursor = url.searchParams.get("cursor");
      if (cursor === null) return Response.json(ftPage1);
      if (cursor === ftPage1.cursor.next) return Response.json(ftPage2);
      return Response.json({ error: "bad cursor" }, { status: 400 });
    }
    if (route === "transactions" && principal === STACKER) {
      return Response.json(fixture("v3-stacker-transactions.json"));
    }
    return new Response("not found", { status: 404 });
  });
  return { urls, telegram };
}

const mainnetThis = { env: { STACKS_NETWORK: "mainnet" } as Env, logger };

describe("nonces (v3 /principals/{p}/nonces)", () => {
  it("NonceDO.fetchNonceInfo returns the v1 nonce fields", async () => {
    const { urls } = fakeHiro();
    const info = await (NonceDO as any).prototype.fetchNonceInfo.call(mainnetThis, STACKER);
    expect(info).toEqual(expected.stacker_nonces);
    expect(urls).toEqual([`https://api.hiro.so/extended/v3/principals/${STACKER}/nonces`]);
  });

  it("seeds the sender nonce cache from v3 nonces", async () => {
    fakeHiro();
    const kv = new MemoryKV();
    const seeded = await seedSenderNonceFromHiro(kv as unknown as KVNamespace, "signer", STACKER, "mainnet");
    const lastConfirmed = expected.stacker_nonces.last_executed_tx_nonce ?? -1;
    expect(seeded).toEqual({
      lastSeen: Math.max(lastConfirmed, expected.stacker_nonces.possible_next_nonce - 1),
      lastConfirmed,
      lastTxid: undefined,
      updatedAt: expect.any(String),
    });
  });

  it("does not seed the sender cache from an answer without a next nonce", async () => {
    vi.spyOn(globalThis, "fetch").mockResolvedValue(Response.json({ message: "unexpected body" }));
    const kv = new MemoryKV();
    const seeded = await seedSenderNonceFromHiro(kv as unknown as KVNamespace, "signer", STACKER, "mainnet");
    expect(seeded).toBeNull();
    expect(await kv.get("sender_nonce:signer")).toBeNull();
  });

  it("maps the v3 mempool block to the v1 mempool fields", () => {
    // Shape from Hiro's v1 -> v3 migration guide (no live account with a mempool gap was at hand).
    expect(
      v1NoncesFromV3({
        next_nonce: 9,
        last_confirmed_nonce: 4,
        mempool: { last_nonce: 8, pending_nonces: [5, 6, 8], missing_nonces: [7] },
      })
    ).toEqual({
      possible_next_nonce: 9,
      last_executed_tx_nonce: 4,
      last_mempool_tx_nonce: 8,
      detected_mempool_nonces: [5, 6, 8],
      detected_missing_nonces: [7],
    });
    expect(v1NoncesFromV3({ next_nonce: 0, last_confirmed_nonce: null, mempool: null })).toEqual({
      possible_next_nonce: 0,
      last_executed_tx_nonce: null,
      last_mempool_tx_nonce: null,
      detected_mempool_nonces: [],
      detected_missing_nonces: [],
    });
  });
});

describe("balances (v3 /principals/{p}/balances/stx and /balances/ft)", () => {
  const senderBalance = (address: string, asset: string): Promise<bigint | null> =>
    (SponsorService as any).prototype.fetchSenderBalance.call(mainnetThis, address, asset);

  it("sponsor preflight reads unlocked STX (balance minus locked) as v1 did", async () => {
    const { urls } = fakeHiro();
    expect(await senderBalance(STACKER, "STX")).toBe(
      BigInt(expected.stacker_stx.balance) - BigInt(expected.stacker_stx.locked)
    );
    expect(await senderBalance(UNLOCKED, "STX")).toBe(
      BigInt(expected.unlocked_stx.balance) - BigInt(expected.unlocked_stx.locked)
    );
    expect(urls.every((u) => u.includes("/extended/v3/principals/") && u.includes("/balances/stx"))).toBe(true);
  });

  it("sponsor preflight follows the FT cursor to a token on the second page", async () => {
    const { urls } = fakeHiro();
    const page1 = fixture("v3-stacker-ft-page1.json");
    expect(page1.results.some((r: { asset_identifier: string }) => r.asset_identifier.startsWith(`${SBTC}::`))).toBe(false);

    expect(await senderBalance(STACKER, SBTC)).toBe(
      BigInt(expected.stacker_fungible_tokens[`${SBTC}::sbtc-token`])
    );
    expect(urls).toHaveLength(2);
    expect(new URL(urls[1]).searchParams.get("cursor")).toBe(page1.cursor.next);

    expect(await senderBalance(STACKER, STSTXBTC)).toBe(
      BigInt(expected.stacker_fungible_tokens[`${STSTXBTC}::ststxbtc`])
    );
  });

  it("sponsor preflight answers 0 for a token the sender does not hold, as v1 did", async () => {
    fakeHiro();
    const notHeld = "SP000000000000000000002Q6VF78.not-a-token";
    expect(Object.keys(expected.stacker_fungible_tokens).some((k) => k.startsWith(`${notHeld}::`))).toBe(false);
    expect(await senderBalance(STACKER, notHeld)).toBe(0n);
  });

  it("sponsor alert reads the payment sponsor's unlocked STX from v3", async () => {
    // The sponsor address comes from a random key, so serve the stacker's recording for it.
    const { urls, telegram } = fakeHiro({ stxFor: () => fixture("v3-stacker-stx.json") });
    const kv = new MemoryKV();
    const env = {
      STACKS_NETWORK: "mainnet",
      PAYMENT_SPONSOR_PRIVATE_KEY: makeRandomPrivKey(),
      TELEGRAM_BOT_TOKEN: "123:abc",
      TELEGRAM_CHAT_ID: "-100200",
      SPONSOR_ALERT_MIN_USTX: "100000000000000",
      RELAY_KV: kv as unknown as KVNamespace,
      SPONSOR_WALLET_DO: {
        idFromName: () => "id",
        get: () => ({ fetch: async () => Response.json({ day: "x", spent: "0" }) }),
      } as unknown as DurableObjectNamespace,
    } as unknown as Env;
    await checkSponsorAlerts(env, logger);

    expect(urls).toHaveLength(1);
    expect(urls[0]).toMatch(/^https:\/\/api\.hiro\.so\/extended\/v3\/principals\/SP[0-9A-Z]+\/balances\/stx$/);
    const unlocked = BigInt(expected.stacker_stx.balance) - BigInt(expected.stacker_stx.locked);
    expect(telegram).toHaveLength(1);
    expect(telegram[0]).toContain(`${(Number(unlocked) / 1e6).toFixed(2)} STX left`);
  });
});

describe("transactions (v3 /principals/{p}/transactions)", () => {
  const lookup = (nonce: number): Promise<{ txId: string; txStatus: string } | null> =>
    (NonceDO as any).prototype.lookupSenderNonceTxid.call(mainnetThis, STACKER, nonce);

  it("finds the sender's own tx at a nonce", async () => {
    const { urls } = fakeHiro();
    const own = expected.stacker_transactions.find((t) => t.sender_address === STACKER && t.nonce === 12)!;
    expect(await lookup(12)).toEqual({ txId: own.tx_id, txStatus: own.tx_status });
    expect(urls).toEqual([`https://api.hiro.so/extended/v3/principals/${STACKER}/transactions?limit=50`]);
  });

  it("skips txs from other senders that touch the address with the same nonce", async () => {
    fakeHiro();
    // In this history, other accounts' txs at nonces 0, 1, 3, 4 and 5 come before the
    // stacker's own txs at those nonces (newest first).
    for (const nonce of [0, 1, 3, 4, 5]) {
      const first = expected.stacker_transactions.find((t) => t.nonce === nonce)!;
      const own = expected.stacker_transactions.find((t) => t.sender_address === STACKER && t.nonce === nonce)!;
      expect(first.sender_address).not.toBe(STACKER);
      expect(await lookup(nonce)).toEqual({ txId: own.tx_id, txStatus: own.tx_status });
    }
  });

  it("returns null when the sender has no tx at that nonce in the newest page", async () => {
    fakeHiro();
    expect(await lookup(99)).toBeNull();
  });
});
