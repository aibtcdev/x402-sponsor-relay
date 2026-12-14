import { DatabaseSync } from "node:sqlite";
import { describe, expect, it } from "vitest";
import { reconcile, type SponsorLedger, type WalletCapacity } from "@aibtc/tx-schemas";
import { NonceDO } from "../durable-objects/nonce-do";

/**
 * buildSponsorLedger must hold a wallet's newest nonces. nonce_intents is never
 * pruned, so a wallet past 200 sponsored txs would otherwise get a ledger of
 * long-mined nonces 0..199, and every live tx in the mempool snapshot would be
 * classified as a sponsor_owned_orphan by reconcile().
 */

const SPONSOR = "SP2J6ZY48GV1EZ5V2V5RB9MP66SW86PYKKNRV9EJ7";
const SENDER = "SP3FBR2AGK5H9QBDH3EEN6DF8EK8JY7RX8QJ5SVTE";
const txid = (n: number) => "0x" + n.toString(16).padStart(64, "0");

function makeDouble(intentCount: number) {
  const db = new DatabaseSync(":memory:");
  db.exec(`
    CREATE TABLE nonce_intents (
      wallet_index INTEGER NOT NULL, nonce INTEGER NOT NULL, state TEXT NOT NULL,
      txid TEXT, status TEXT, broadcast_at TEXT, broadcasted_at TEXT,
      assigned_at TEXT NOT NULL, gap_fill_attempts INTEGER,
      PRIMARY KEY (wallet_index, nonce)
    );
    CREATE TABLE dispatch_queue (
      wallet_index INTEGER NOT NULL, sponsor_nonce INTEGER NOT NULL, original_fee TEXT
    );
  `);
  const insert = db.prepare(
    `INSERT INTO nonce_intents (wallet_index, nonce, state, txid, status, assigned_at)
     VALUES (?, ?, 'confirmed', ?, 'broadcast_sent', '2026-12-01T00:00:00.000Z')`
  );
  for (let n = 0; n < intentCount; n++) insert.run(0, n, txid(n));
  // Another wallet's rows must not leak in.
  insert.run(1, 9999, txid(9999));

  return {
    sql: {
      exec: (query: string, ...args: unknown[]) => ({
        toArray: () => db.prepare(query).all(...(args as never[])),
      }),
    },
  };
}

const buildLedger = (double: unknown): SponsorLedger =>
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  (NonceDO as any).prototype.buildSponsorLedger.call(double, 0, SPONSOR);

describe("buildSponsorLedger window", () => {
  it("keeps the 200 highest nonces once a wallet has more than 200 intents", () => {
    const ledger = buildLedger(makeDouble(250));
    const nonces = Object.keys(ledger.entries).map(Number).sort((a, b) => a - b);
    expect(nonces).toHaveLength(200);
    expect(nonces[0]).toBe(50);
    expect(nonces[199]).toBe(249);
    expect(ledger.entries["9999"]).toBeUndefined();
  });

  it("does not treat a live pending tx above nonce 200 as an orphan", () => {
    const ledger = buildLedger(makeDouble(250));
    const wallet: WalletCapacity = {
      walletIndex: 0,
      sponsorAddress: SPONSOR,
      chainFrontier: 249,
      assignmentHead: 250,
      inFlightCount: 1,
      chainingLimit: 20,
      available: 19,
      occupiedNonces: [],
      recentFailures: 0,
      recentFailureWindow: 300,
    };
    // No fee_rate: if this were an orphan it would land in unpriceableOrphans
    // and the slot would be quarantined.
    const snapshot = {
      249: { tx_id: txid(249), sender_address: SENDER, sponsored: true, sponsor_address: SPONSOR, sponsor_nonce: 249 },
    };
    const result = reconcile(wallet, ledger, snapshot, SPONSOR, { justBroadcastGraceSeconds: 30 });
    expect(result.adopted).toEqual([]);
    expect(result.unpriceableOrphans).toEqual([]);
  });
});
