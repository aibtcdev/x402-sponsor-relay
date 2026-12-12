import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { AuthService } from "../services/auth.js";

/**
 * Minimal in-memory stand-in for the Cloudflare KV binding the service uses.
 * Only get/put are exercised by the fee-accounting path.
 */
function makeKv() {
  const store = new Map<string, string>();
  return {
    store,
    async get(key: string, type?: string) {
      const raw = store.get(key);
      if (raw === undefined) return null;
      return type === "json" ? JSON.parse(raw) : raw;
    },
    async put(key: string, value: string) {
      store.set(key, value);
    },
  };
}

const logger = {
  debug() {}, info() {}, warn() {}, error() {},
  child() { return logger; },
} as unknown as ConstructorParameters<typeof AuthService>[1];

function readUsage(kv: ReturnType<typeof makeKv>, keyId: string) {
  const date = new Date().toISOString().split("T")[0];
  return JSON.parse(kv.store.get(`usage:daily:${keyId}:${date}`)!) as {
    feesPaid: string;
    requests: number;
  };
}

describe("sponsor fee accounting", () => {
  it("books one sponsored payment's fee exactly once", async () => {
    const kv = makeKv();
    const svc = new AuthService(kv as never, logger);
    const fee = 1_000n;

    // The single call the /sponsor endpoint makes for a successful sponsorship.
    await svc.recordUsage("key-1", { success: true, tokenType: "STX", amount: "500", fee });

    const usage = readUsage(kv, "key-1");
    expect(usage.feesPaid).toBe(fee.toString());
    expect(usage.requests).toBe(1);
  });

  it("accumulates the fee once per payment across payments", async () => {
    const kv = makeKv();
    const svc = new AuthService(kv as never, logger);
    const fee = 750n;

    for (let i = 0; i < 2; i++) {
      await svc.recordUsage("key-2", { success: true, tokenType: "STX", amount: "1", fee });
    }

    expect(readUsage(kv, "key-2").feesPaid).toBe((fee * 2n).toString());
  });

  it("/sponsor books the fee in one write, not a separate fee write", () => {
    // Two read-modify-writes of the same daily KV record let a stale read in
    // the second write erase the fee booked by the first, so the spend cap
    // under-counts. The endpoint must book the fee only through recordUsage.
    const src = readFileSync(
      fileURLToPath(new URL("../endpoints/sponsor.ts", import.meta.url)),
      "utf8"
    );
    expect(src).not.toMatch(/recordFeeSpent/);
    expect(src.match(/authService\.recordUsage\(/g)?.length).toBe(1);
  });
});
