/**
 * Hiro v1 /extended/v1/tx/{txid}[/raw] -> v3 /extended/v3/transactions/{tx_id}[/raw] (#505).
 *
 * Fixtures were recorded from api.hiro.so on 2026-12-12: a confirmed sbtc transfer sponsored by the
 * relay's payment sponsor, and an unsponsored mempool tx. expected-v1-tx.json holds the v1 answers
 * for the same txids at the same time, so these tests check that callers get what v1 returned.
 */
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { HiroSponsorTxViewSchema } from "@aibtc/tx-schemas";
import { hiroRawTxPath, hiroTxPath, rawTxFromV3, v1TxFromV3 } from "../utils";

const fixture = (name: string) =>
  JSON.parse(readFileSync(new URL(`./fixtures/hiro-v3/${name}`, import.meta.url), "utf8"));

const expected = fixture("expected-v1-tx.json") as {
  sponsored: Record<string, unknown>;
  mempool: Record<string, unknown>;
  sponsored_raw: string;
};

/** v1 sends null for absent fields; the mapping leaves them undefined. */
const v1 = (o: Record<string, unknown>) =>
  Object.fromEntries(Object.entries(o).map(([k, v]) => [k, v ?? undefined]));

describe("Hiro v3 transactions", () => {
  it("uses the v3 routes", () => {
    expect(hiroTxPath("0xab")).toBe("/extended/v3/transactions/0xab");
    expect(hiroRawTxPath("0xab")).toBe("/extended/v3/transactions/0xab/raw");
  });

  it("maps a confirmed sponsored tx to the v1 fields", () => {
    expect(v1TxFromV3(fixture("v3-tx-sponsored.json"))).toEqual(v1(expected.sponsored));
  });

  it("maps a pending unsponsored mempool tx to the v1 fields (no block height)", () => {
    const mapped = v1TxFromV3(fixture("v3-tx-mempool.json"));
    expect(mapped).toEqual(v1(expected.mempool));
    expect(mapped.block_height).toBeUndefined();
    expect(mapped.sponsored).toBe(false);
  });

  it("passes the sponsor-occupant schema NonceDO validates against", () => {
    expect(HiroSponsorTxViewSchema.safeParse(v1TxFromV3(fixture("v3-tx-sponsored.json"))).success).toBe(true);
    expect(HiroSponsorTxViewSchema.safeParse(v1TxFromV3(fixture("v3-tx-mempool.json"))).success).toBe(true);
  });

  it("leaves an error body without a status or sponsored flag, so it is not taken for a tx", () => {
    const mapped = v1TxFromV3({ statusCode: 404, error: "Not Found", message: "Transaction not found" });
    expect(mapped.tx_status).toBeUndefined();
    expect(mapped.sponsored).toBeUndefined();
    expect(HiroSponsorTxViewSchema.safeParse(mapped).success).toBe(false);
    expect(v1TxFromV3(null).tx_status).toBeUndefined();
  });

  it("reads the raw hex from v3's `raw` field (v1 called it `raw_tx`)", () => {
    expect(rawTxFromV3(fixture("v3-tx-sponsored-raw.json"))).toBe(expected.sponsored_raw);
    expect(rawTxFromV3({ raw_tx: "0xbeef" })).toBeNull();
    expect(rawTxFromV3({ raw: "" })).toBeNull();
    expect(rawTxFromV3(null)).toBeNull();
  });
});
