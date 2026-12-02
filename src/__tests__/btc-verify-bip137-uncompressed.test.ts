import { describe, expect, it, vi } from "vitest";
import { secp256k1 } from "@noble/curves/secp256k1.js";
import { p2pkh } from "@scure/btc-signer";
import { hashSha256Sync } from "@stacks/encryption";
import { BtcVerifyService, BTC_MESSAGES } from "../services/btc-verify";
import type { Logger } from "../types";

const warn = vi.fn();
const logger = { debug() {}, info() {}, warn, error() {} } as unknown as Logger;

// BIP-137 message hash: dsha256("\x18Bitcoin Signed Message:\n" || varint(len) || msg)
function bip137Hash(message: string): Uint8Array {
  const prefix = new TextEncoder().encode("\x18Bitcoin Signed Message:\n");
  const msg = new TextEncoder().encode(message);
  const buf = new Uint8Array(prefix.length + 1 + msg.length);
  buf.set(prefix, 0);
  buf[prefix.length] = msg.length; // < 0xfd
  buf.set(msg, prefix.length + 1);
  return hashSha256Sync(hashSha256Sync(buf));
}

// Sign the way a legacy wallet does: header = base + recovery id.
function signBip137(priv: Uint8Array, message: string, headerBase: 27 | 31): string {
  const rec = secp256k1.sign(bip137Hash(message), priv, { prehash: false, format: "recovered" });
  const out = new Uint8Array(65);
  out[0] = headerBase + rec[0];
  out.set(rec.slice(1), 1);
  return Buffer.from(out).toString("base64");
}

const priv = new Uint8Array(32).fill(7);
const svc = new BtcVerifyService(logger);

describe("BIP-137 P2PKH signatures (header 27-34)", () => {
  it("accepts a compressed-key P2PKH signature (header 31-34) [control]", () => {
    const address = p2pkh(secp256k1.getPublicKey(priv, true)).address!;
    const sig = signBip137(priv, BTC_MESSAGES.BASE, 31);
    const res = svc.verify(address, BTC_MESSAGES.BASE, sig);
    expect(res.valid, `compressed control failed: ${!res.valid && res.error}`).toBe(true);
  });

  it("accepts an uncompressed-key P2PKH signature (header 27-30)", () => {
    const address = p2pkh(secp256k1.getPublicKey(priv, false)).address!;
    const sig = signBip137(priv, BTC_MESSAGES.BASE, 27);
    const res = svc.verify(address, BTC_MESSAGES.BASE, sig);
    expect(res.valid, `valid uncompressed sig rejected: ${!res.valid && res.error}`).toBe(true);
  });

  it("still accepts a header-27 signature for the compressed-key address, with a warning", () => {
    // Non-standard, but some signers use 27-30 for compressed keys; the signature still proves
    // control of the key, so rejecting it would only lock those wallets out.
    warn.mockClear();
    const compressedAddress = p2pkh(secp256k1.getPublicKey(priv, true)).address!;
    const sig = signBip137(priv, BTC_MESSAGES.BASE, 27);
    const res = svc.verify(compressedAddress, BTC_MESSAGES.BASE, sig);
    expect(res.valid, `compressed fallback rejected: ${!res.valid && res.error}`).toBe(true);
    expect(warn).toHaveBeenCalledWith(expect.stringContaining("other key encoding"), expect.anything());
  });

  it("still accepts a header-31 signature for the uncompressed-key address, with a warning", () => {
    warn.mockClear();
    const uncompressedAddress = p2pkh(secp256k1.getPublicKey(priv, false)).address!;
    const sig = signBip137(priv, BTC_MESSAGES.BASE, 31);
    const res = svc.verify(uncompressedAddress, BTC_MESSAGES.BASE, sig);
    expect(res.valid, `uncompressed fallback rejected: ${!res.valid && res.error}`).toBe(true);
    expect(warn).toHaveBeenCalledWith(expect.stringContaining("other key encoding"), expect.anything());
  });

  it("does not warn when the header names the address's own encoding", () => {
    warn.mockClear();
    const address = p2pkh(secp256k1.getPublicKey(priv, false)).address!;
    expect(svc.verify(address, BTC_MESSAGES.BASE, signBip137(priv, BTC_MESSAGES.BASE, 27)).valid).toBe(true);
    expect(warn).not.toHaveBeenCalledWith(expect.stringContaining("other key encoding"), expect.anything());
  });

  it("rejects a header-27 signature for an unrelated address", () => {
    const other = p2pkh(secp256k1.getPublicKey(new Uint8Array(32).fill(8), true)).address!;
    const sig = signBip137(priv, BTC_MESSAGES.BASE, 27);
    expect(svc.verify(other, BTC_MESSAGES.BASE, sig).valid).toBe(false);
  });
});
