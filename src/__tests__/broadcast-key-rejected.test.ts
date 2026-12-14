import { afterEach, describe, expect, it, vi } from "vitest";
import { makeSTXTokenTransfer } from "@stacks/transactions";
import { SettlementService } from "../services/settlement";
import type { Env, Logger } from "../types";

/**
 * A rejected HIRO_API_KEY must not fail every broadcast. Hiro's gateway answers
 * 401/403 before the node sees the tx; the relay retries the primary once
 * without the key and logs the key problem.
 */

const TXID = "0x" + "ab".repeat(32);
const KEY = "4f".repeat(32) + "01";

function makeService(logger: Logger, apiKey: string | undefined) {
  const env: Partial<Env> = { STACKS_NETWORK: "testnet", HIRO_API_KEY: apiKey };
  return new SettlementService(env as Env, logger);
}

async function makeTx() {
  return makeSTXTokenTransfer({
    recipient: "ST2CY5V39NHDPWSXMW9QDT3HC3GD6Q6XX4CFRK9AG",
    amount: 1000n,
    senderKey: KEY,
    network: "testnet",
    fee: 1000n,
    nonce: 0n,
  });
}

const forbidden = () => new Response('{"message":"Forbidden"}', { status: 403 });
const accepted = () => new Response(JSON.stringify(TXID), { status: 200 });

function makeLogger() {
  return { info: vi.fn(), warn: vi.fn(), error: vi.fn(), debug: vi.fn() };
}

afterEach(() => vi.unstubAllGlobals());

describe("broadcast with a rejected Hiro API key", () => {
  it("retries the primary once without the key and succeeds", async () => {
    const fetchMock = vi.fn().mockImplementationOnce(async () => forbidden()).mockImplementationOnce(async () => accepted());
    vi.stubGlobal("fetch", fetchMock);
    const logger = makeLogger();

    const result = await makeService(logger, "bad-key").broadcastOnly(await makeTx());

    expect(result).toEqual({ txid: TXID });
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(fetchMock.mock.calls[0][1].headers["x-api-key"]).toBe("bad-key");
    expect(fetchMock.mock.calls[1][1].headers["x-api-key"]).toBeUndefined();
    expect(logger.error).toHaveBeenCalledWith("hiro_api_key_rejected", expect.objectContaining({ status: 403 }));
  });

  it("drops the key only once: a 403 without the key is not retried again", async () => {
    const fetchMock = vi.fn(async () => forbidden());
    vi.stubGlobal("fetch", fetchMock);

    const result = await makeService(makeLogger(), "bad-key").broadcastOnly(await makeTx());

    expect("error" in result).toBe(true);
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it("does not retry a 403 when no key was sent", async () => {
    const fetchMock = vi.fn(async () => forbidden());
    vi.stubGlobal("fetch", fetchMock);
    const logger = makeLogger();

    const result = await makeService(logger, undefined).broadcastOnly(await makeTx());

    expect("error" in result).toBe(true);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(logger.error).not.toHaveBeenCalledWith("hiro_api_key_rejected", expect.anything());
  });
});
