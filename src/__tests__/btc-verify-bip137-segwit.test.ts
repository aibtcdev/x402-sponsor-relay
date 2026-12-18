import { describe, expect, it, vi } from "vitest";
import { secp256k1 } from "@noble/curves/secp256k1.js";
import { p2pkh, p2sh, p2tr, p2wpkh, TEST_NETWORK } from "@scure/btc-signer";
import { hashSha256Sync } from "@stacks/encryption";
import { BtcVerifyService, BTC_MESSAGES } from "../services/btc-verify";
import type { Logger } from "../types";

const info = vi.fn();
const warn = vi.fn();
const logger = { debug() {}, info, warn, error() {} } as unknown as Logger;

function bip137Hash(message: string): Uint8Array {
  const prefix = new TextEncoder().encode("\x18Bitcoin Signed Message:\n");
  const msg = new TextEncoder().encode(message);
  const buf = new Uint8Array(prefix.length + 1 + msg.length);
  buf.set(prefix, 0);
  buf[prefix.length] = msg.length;
  buf.set(msg, prefix.length + 1);
  return hashSha256Sync(hashSha256Sync(buf));
}

function signBip137(
  priv: Uint8Array,
  message: string,
  headerBase: 27 | 31 | 35 | 39
): string {
  const rec = secp256k1.sign(bip137Hash(message), priv, {
    prehash: false,
    format: "recovered",
  });
  const out = new Uint8Array(65);
  out[0] = headerBase + rec[0];
  out.set(rec.slice(1), 1);
  return Buffer.from(out).toString("base64");
}

const svc = new BtcVerifyService(logger);

describe("BIP-137 SegWit headers 31-34 and failure reasons (#502)", () => {
  // Exact independent test vector from issue #502 (private key 0x0b * 32)
  const priv0b = new Uint8Array(32).fill(0x0b);
  const pub0b = secp256k1.getPublicKey(priv0b, true);
  const bc1qAddr = p2wpkh(pub0b).address!;
  const p2shAddr = p2sh(p2wpkh(pub0b)).address!;

  const otherPriv = new Uint8Array(32).fill(0x0c);
  const otherPub = secp256k1.getPublicKey(otherPriv, true);

  it("matches the issue #502 derived SegWit vector addresses", () => {
    expect(bc1qAddr).toBe("bc1qmvlsp4pf7fc48q7vt9p93mq36m09ye5httefcq");
    expect(p2shAddr).toBe("3EoZybrSpC7doim5L8H7xvXqMhN6B6B1AE");
  });

  it("accepts a header 31-34 signature for a native SegWit P2WPKH (bc1q) address and logs info", () => {
    info.mockClear();
    const sig = signBip137(priv0b, BTC_MESSAGES.BASE, 31);
    const res = svc.verify(bc1qAddr, BTC_MESSAGES.BASE, sig);
    expect(res.valid, `bc1q header 31 failed: ${!res.valid && res.error}`).toBe(true);
    expect(info).toHaveBeenCalledWith(
      expect.stringContaining("header (31-34) accepted for SegWit"),
      expect.objectContaining({ btcAddress: bc1qAddr, addressType: "P2WPKH" })
    );
  });

  it("accepts a header 31-34 signature for a wrapped SegWit P2SH-P2WPKH (3...) address and logs info", () => {
    info.mockClear();
    const sig = signBip137(priv0b, BTC_MESSAGES.BASE, 31);
    const res = svc.verify(p2shAddr, BTC_MESSAGES.BASE, sig);
    expect(res.valid, `p2sh header 31 failed: ${!res.valid && res.error}`).toBe(true);
    expect(info).toHaveBeenCalledWith(
      expect.stringContaining("header (31-34) accepted for SegWit"),
      expect.objectContaining({ btcAddress: p2shAddr, addressType: "P2SH" })
    );
  });

  it("accepts header 39-42 for P2WPKH and header 35-38 for P2SH-P2WPKH without fallback log", () => {
    info.mockClear();
    expect(svc.verify(bc1qAddr, BTC_MESSAGES.BASE, signBip137(priv0b, BTC_MESSAGES.BASE, 39)).valid).toBe(true);
    expect(svc.verify(p2shAddr, BTC_MESSAGES.BASE, signBip137(priv0b, BTC_MESSAGES.BASE, 35)).valid).toBe(true);
    expect(info).not.toHaveBeenCalledWith(
      expect.stringContaining("header (31-34) accepted for SegWit"),
      expect.anything()
    );
  });

  it("supports testnet tb1q and 2... SegWit addresses signed with header 31-34", () => {
    const tb1q = p2wpkh(pub0b, TEST_NETWORK).address!;
    const p2shTest = p2sh(p2wpkh(pub0b, TEST_NETWORK), TEST_NETWORK).address!;
    const sig = signBip137(priv0b, BTC_MESSAGES.BASE, 31);
    expect(svc.verify(tb1q, BTC_MESSAGES.BASE, sig).valid).toBe(true);
    expect(svc.verify(p2shTest, BTC_MESSAGES.BASE, sig).valid).toBe(true);
  });

  it("rejects uncompressed header 27-30 for SegWit addresses with a self-explanatory reason", () => {
    warn.mockClear();
    const sig27 = signBip137(priv0b, BTC_MESSAGES.BASE, 27);
    const res = svc.verify(bc1qAddr, BTC_MESSAGES.BASE, sig27);
    expect(res.valid).toBe(false);
    if (!res.valid) {
      expect(res.code).toBe("INVALID_SIGNATURE");
      expect(res.error).toContain("P2PKH uncompressed");
      expect(res.error).toContain(bc1qAddr);
    }
    expect(warn).toHaveBeenCalledWith(
      "registration signature verification failed",
      expect.objectContaining({
        btcAddress: bc1qAddr,
        reason: expect.stringContaining("P2PKH uncompressed"),
      })
    );
  });

  it("rejects BIP-137 signatures for Taproot (bc1p) addresses with a BIP-322 Schnorr reason", () => {
    warn.mockClear();
    const bc1p = p2tr(pub0b.slice(1)).address!;
    const sig31 = signBip137(priv0b, BTC_MESSAGES.BASE, 31);
    const res = svc.verify(bc1p, BTC_MESSAGES.BASE, sig31);
    expect(res.valid).toBe(false);
    if (!res.valid) {
      expect(res.code).toBe("INVALID_SIGNATURE");
      expect(res.error).toContain("BIP-322 Schnorr");
    }
    expect(warn).toHaveBeenCalledWith(
      "registration signature verification failed",
      expect.objectContaining({
        reason: expect.stringContaining("BIP-322 Schnorr"),
      })
    );
  });

  it("surfaces derived-vs-expected address mismatch reason on wrong-key BIP-137 signatures", () => {
    warn.mockClear();
    const wrongKeyP2wpkh = p2wpkh(otherPub).address!;
    const sig39 = signBip137(priv0b, BTC_MESSAGES.BASE, 39);
    const res = svc.verify(wrongKeyP2wpkh, BTC_MESSAGES.BASE, sig39);
    expect(res.valid).toBe(false);
    if (!res.valid) {
      expect(res.code).toBe("INVALID_SIGNATURE");
      expect(res.error).toContain(`derived ${bc1qAddr}, expected ${wrongKeyP2wpkh}`);
    }
    expect(warn).toHaveBeenCalledWith(
      "registration signature verification failed",
      expect.objectContaining({
        reason: expect.stringContaining(`derived ${bc1qAddr}, expected ${wrongKeyP2wpkh}`),
      })
    );
  });

  it("surfaces bad header and recovery failures with explicit reasons instead of undefined", () => {
    warn.mockClear();
    const p2pkhAddr = p2pkh(pub0b).address!;

    // Out-of-range header byte (43) on a 65-byte signature
    const badHeaderBytes = new Uint8Array(65);
    badHeaderBytes[0] = 43;
    const badHeaderRes = svc.verify(
      p2pkhAddr,
      BTC_MESSAGES.BASE,
      Buffer.from(badHeaderBytes).toString("base64")
    );
    expect(badHeaderRes.valid).toBe(false);
    if (!badHeaderRes.valid) {
      expect(badHeaderRes.code).toBe("INVALID_SIGNATURE");
      expect(badHeaderRes.error).toContain("invalid BIP-137 header byte 43");
    }
    expect(warn).toHaveBeenCalledWith(
      "registration signature verification failed",
      expect.objectContaining({
        reason: expect.stringContaining("invalid BIP-137 header byte 43"),
      })
    );

    // Valid header byte (31) with zeroed r/s (recovery failure)
    warn.mockClear();
    const zeroRS = new Uint8Array(65);
    zeroRS[0] = 31;
    const zeroRes = svc.verify(
      p2pkhAddr,
      BTC_MESSAGES.BASE,
      Buffer.from(zeroRS).toString("base64")
    );
    expect(zeroRes.valid).toBe(false);
    if (!zeroRes.valid) {
      expect(zeroRes.code).toBe("INVALID_SIGNATURE");
      expect(zeroRes.error).toContain("BIP-137 key recovery failed");
    }
    expect(warn).toHaveBeenCalledWith(
      "registration signature verification failed",
      expect.objectContaining({
        reason: expect.stringContaining("BIP-137 key recovery failed"),
      })
    );
  });
});
