import { describe, expect, it } from "vitest";
import { getBroadcastTargets, getHiroHeaders } from "../utils/hiro";

describe("getHiroHeaders", () => {
  it("sends the key in x-api-key, the header Hiro reads (#506)", () => {
    expect(getHiroHeaders("k")).toEqual({ "x-api-key": "k" });
  });

  it("sends no key header without a key", () => {
    expect(getHiroHeaders(undefined)).toEqual({});
    expect(getHiroHeaders("")).toEqual({});
  });

  it("gives the key to the primary Hiro broadcast target only", () => {
    const [primary, fallback] = getBroadcastTargets("mainnet", "k", "https://node.example");
    expect(primary.headers).toEqual({ "x-api-key": "k" });
    expect(fallback.headers).toEqual({});
  });
});
