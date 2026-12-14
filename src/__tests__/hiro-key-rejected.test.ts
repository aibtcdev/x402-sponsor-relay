import { afterEach, describe, expect, it, vi } from "vitest";
import { makeSTXTokenTransfer } from "@stacks/transactions";
import { SettlementService } from "../services/settlement";
import { SettlementHealthService } from "../services/settlement-health";
import { MemoryKV } from "./helpers/memory-kv";
import type { Env, Logger } from "../types";

/**
 * A rejected HIRO_API_KEY is a relay configuration error. Broadcasts report it
 * as a relay-side, retryable failure (never as the agent's tx being bad), and
 * the settlement health check reports "down" naming the key. There is no
 * fallback to keyless requests: the failure is meant to be seen and fixed.
 */

const TXID = "0x" + "ab".repeat(32);

function makeLogger() {
  return { info: vi.fn(), warn: vi.fn(), error: vi.fn(), debug: vi.fn() };
}

const makeTx = () =>
  makeSTXTokenTransfer({
    recipient: "ST2CY5V39NHDPWSXMW9QDT3HC3GD6Q6XX4CFRK9AG",
    amount: 1000n,
    senderKey: "4f".repeat(32) + "01",
    network: "testnet",
    fee: 1000n,
    nonce: 0n,
  });

const forbidden = async () => new Response('{"message":"Forbidden"}', { status: 403 });

afterEach(() => vi.unstubAllGlobals());

describe("broadcast with a rejected Hiro API key", () => {
  it("fails once, relay-side and retryable, with no keyless retry", async () => {
    const fetchMock = vi.fn(forbidden);
    vi.stubGlobal("fetch", fetchMock);
    const logger = makeLogger();
    const env = { STACKS_NETWORK: "testnet", HIRO_API_KEY: "bad-key" } as Partial<Env>;

    const result = await new SettlementService(env as Env, logger as Logger).broadcastOnly(await makeTx());

    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(result).toMatchObject({ error: "Broadcast failed", retryable: true, httpStatus: 403 });
    expect(result).not.toHaveProperty("clientRejection");
    expect(result).not.toHaveProperty("responsible");
    expect(logger.error).toHaveBeenCalledWith("hiro_api_key_rejected", expect.objectContaining({ status: 403 }));
  });

  it("leaves a 403 to a request without a key on the normal 4xx path", async () => {
    vi.stubGlobal("fetch", vi.fn(forbidden));
    const logger = makeLogger();
    const env = { STACKS_NETWORK: "testnet" } as Partial<Env>;

    const result = await new SettlementService(env as Env, logger as Logger).broadcastOnly(await makeTx());

    expect(result).toMatchObject({ retryable: false, httpStatus: 403 });
    expect(logger.error).not.toHaveBeenCalledWith("hiro_api_key_rejected", expect.anything());
  });

  it("still succeeds normally with a good key", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => new Response(JSON.stringify(TXID), { status: 200 })));
    const env = { STACKS_NETWORK: "testnet", HIRO_API_KEY: "good-key" } as Partial<Env>;

    const result = await new SettlementService(env as Env, makeLogger() as Logger).broadcastOnly(await makeTx());

    expect(result).toEqual({ txid: TXID });
  });
});

describe("settlement health check with a rejected Hiro API key", () => {
  const healthEnv = (apiKey?: string) =>
    ({
      STACKS_NETWORK: "testnet",
      SPONSOR_PRIVATE_KEY: "k",
      HIRO_API_KEY: apiKey,
      RELAY_KV: new MemoryKV() as unknown as KVNamespace,
    }) as Partial<Env> as Env;

  it("reports down, naming the key, on a 403 with a key", async () => {
    const fetchMock = vi.fn(forbidden);
    vi.stubGlobal("fetch", fetchMock);
    const service = new SettlementHealthService(healthEnv("bad-key"), makeLogger() as Logger);

    expect(await service.checkHealth()).toBe(false);
    const status = await service.getStatus();
    expect(status.status).toBe("down");
    expect(status.recentChecks[0].error).toContain("HIRO_API_KEY");
  });

  it("bypasses Cloudflare's cache so a cached 200 cannot hide a bad key", async () => {
    const fetchMock = vi.fn(async () => new Response("{}", { status: 200 }));
    vi.stubGlobal("fetch", fetchMock);
    const service = new SettlementHealthService(healthEnv("k"), makeLogger() as Logger);

    await service.checkHealth();
    await service.checkHealth();

    const [first, second] = fetchMock.mock.calls.map((c) => String(c[0]));
    expect(first).toMatch(/\/extended\?nocache=/);
    expect(first).not.toBe(second);
  });

  it("keeps a 403 without a key as degraded, not a key error", async () => {
    vi.stubGlobal("fetch", vi.fn(forbidden));
    const service = new SettlementHealthService(healthEnv(undefined), makeLogger() as Logger);

    await service.checkHealth();
    const status = await service.getStatus();
    expect(status.recentChecks[0].error).not.toContain("HIRO_API_KEY");
  });
});
