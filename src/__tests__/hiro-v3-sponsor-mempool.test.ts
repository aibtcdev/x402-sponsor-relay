/**
 * Sponsor mempool snapshot: v1 /extended/v1/address/{sponsor}/mempool -> one scan of
 * v3 /extended/v3/mempool/transactions filtered by sponsor (#505).
 *
 * v3-mempool-page.json is the whole mainnet mempool recorded from api.hiro.so on 2026-12-12:
 * 34 txs, 15 of them sponsored (10 by SP1N10…, 5 by SP1NQM…). The fake Hiro below serves it
 * split into cursor pages, so the scan is exercised across pages.
 */
import { readFileSync } from "node:fs";
import { afterEach, describe, expect, it, vi } from "vitest";
import { HiroSponsorTxViewSchema } from "@aibtc/tx-schemas";
import { fetchSponsorMempoolSnapshots, HIRO_V3_MEMPOOL_TXS_PATH } from "../utils";

const page = JSON.parse(
  readFileSync(new URL("./fixtures/hiro-v3/v3-mempool-page.json", import.meta.url), "utf8")
) as { results: Array<{ tx_id: string; sponsor: { address: string; nonce: number } | null }> };

const SPONSOR_A = "SP1N10FVMT9909NGG7AYPD5RZWZP60FYRQRZSGS3Z";
const SPONSOR_B = "SP1NQMYBRDA83B768X195ZSHV2GTP8N7AYQFYYEAJ";
const NOT_SPONSORING = "SP3F6ZPHAR5D0YT0CTPJST7H3NBZ43A5FW226FMYP";
const BASE = "https://api.hiro.so";

/** Fake Hiro: serves the recorded mempool in pages of `size`, cursor = next start index. */
function serveMempool(size: number) {
  const calls: string[] = [];
  vi.stubGlobal("fetch", vi.fn(async (url: string) => {
    calls.push(url);
    const u = new URL(url);
    expect(u.pathname).toBe(HIRO_V3_MEMPOOL_TXS_PATH);
    const start = Number(u.searchParams.get("cursor") ?? "0");
    const results = page.results.slice(start, start + size);
    const next = start + size < page.results.length ? String(start + size) : null;
    return new Response(JSON.stringify({ total: page.results.length, results, cursor: { next } }), { status: 200 });
  }));
  return calls;
}

const sponsoredBy = (address: string) =>
  page.results.filter((t) => t.sponsor?.address === address);

afterEach(() => vi.unstubAllGlobals());

describe("fetchSponsorMempoolSnapshots", () => {
  it("keeps each sponsor's mempool txs keyed by sponsor nonce, across cursor pages", async () => {
    const calls = serveMempool(7);
    const scan = await fetchSponsorMempoolSnapshots(BASE, [SPONSOR_A, SPONSOR_B, NOT_SPONSORING], {});

    expect(calls.length).toBe(Math.ceil(page.results.length / 7));
    expect(scan).toMatchObject({ scanned: page.results.length, truncated: false });

    for (const address of [SPONSOR_A, SPONSOR_B]) {
      const expected = sponsoredBy(address);
      const got = scan.bySponsor.get(address)!;
      expect(Object.keys(got).map(Number).sort((a, b) => a - b)).toEqual(
        expected.map((t) => t.sponsor!.nonce).sort((a, b) => a - b)
      );
      for (const t of expected) {
        const tx = got[t.sponsor!.nonce];
        expect(tx.tx_id).toBe(t.tx_id);
        expect(tx.sponsor_address).toBe(address);
        expect(tx.sponsored).toBe(true);
        // NonceDO validates each entry with this schema before reconcile().
        expect(HiroSponsorTxViewSchema.safeParse(tx).success).toBe(true);
      }
    }
    // A wallet with nothing in the mempool gets an empty map, not a missing one.
    expect(scan.bySponsor.get(NOT_SPONSORING)).toEqual({});
  });

  it("ignores unsponsored txs and other sponsors' txs", async () => {
    serveMempool(50);
    const scan = await fetchSponsorMempoolSnapshots(BASE, [SPONSOR_B], {});
    expect([...scan.bySponsor.keys()]).toEqual([SPONSOR_B]);
    expect(Object.keys(scan.bySponsor.get(SPONSOR_B)!).length).toBe(sponsoredBy(SPONSOR_B).length);
  });

  it("stops at the page cap and reports the snapshot as truncated", async () => {
    const calls = serveMempool(5);
    const scan = await fetchSponsorMempoolSnapshots(BASE, [SPONSOR_A], {}, 2);
    expect(calls.length).toBe(2);
    expect(scan).toMatchObject({ pages: 2, scanned: 10, truncated: true });
  });

  it("throws on a non-2xx page so the alarm skips the snapshot (fail-open)", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => new Response("Please update to new endpoint", { status: 429 })));
    await expect(fetchSponsorMempoolSnapshots(BASE, [SPONSOR_A], {})).rejects.toThrow(/429/);
  });

  it("throws on an answer without a results array", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => new Response(JSON.stringify({ error: "x" }), { status: 200 })));
    await expect(fetchSponsorMempoolSnapshots(BASE, [SPONSOR_A], {})).rejects.toThrow(/results/);
  });
});
