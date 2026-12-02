/**
 * Regression guard: a sponsored payment's fee is charged to the API key's daily spending cap
 * exactly once (#494), and in the same KV write as the request counters and volume, so a stale
 * read between two sequential writes for one request cannot drop it from the cap. Concurrent
 * requests on the same key can still race (KV read-modify-write is not atomic).
 */

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { AuthService } from "../services/auth";
import { MemoryKV } from "./helpers/memory-kv";
import type { Logger } from "../types";

const noopLogger: Logger = {
  info: () => {},
  warn: () => {},
  error: () => {},
  debug: () => {},
};

const KEY_ID = "0f1e2d3c4b5a6978";
const FEE = 3000n; // µSTX, a SIP-010 transfer at the clamp ceiling

/** What src/endpoints/sponsor.ts records after a successful broadcast. */
async function bookSponsoredFee(auth: AuthService, fee: bigint): Promise<void> {
  await auth.recordUsage(KEY_ID, { success: true, tokenType: "sBTC", amount: "1000", fee });
}

// Pin the clock so recordUsage and the read below agree on the UTC date.
const NOW = new Date("2026-06-15T12:00:00Z");
const today = () => NOW.toISOString().split("T")[0];
beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(NOW);
});
afterEach(() => {
  vi.useRealTimers();
});

describe("sponsor fee accounting", () => {
  it("books one sponsored payment's fee once", async () => {
    const auth = new AuthService(new MemoryKV(), noopLogger);

    await bookSponsoredFee(auth, FEE);

    const usage = await auth.getUsage(KEY_ID, today());
    expect(usage).toMatchObject({ feesPaid: FEE.toString(), requests: 1, success: 1 });
    expect(usage?.volume.sBTC).toBe("1000");
  });

  it("books the fee, counters and volume in a single KV write", async () => {
    const kv = new MemoryKV();
    const put = vi.spyOn(kv, "put");
    const auth = new AuthService(kv, noopLogger);

    await bookSponsoredFee(auth, FEE);

    expect(put).toHaveBeenCalledTimes(1);
  });

  it("does not halve the free tier's daily cap by double-counting", async () => {
    const auth = new AuthService(new MemoryKV(), noopLogger);

    // The free tier's daily fee cap is 100_000_000 µSTX (100 STX). Spend a
    // quarter of it in two payments and the remaining capacity must be 50%.
    const cap = 100_000_000n;
    await bookSponsoredFee(auth, cap / 4n);
    await bookSponsoredFee(auth, cap / 4n);

    const remaining = await auth.getRemainingSpendingCap(KEY_ID, "free");

    expect(remaining).toBe(cap / 2n);
  });
});
