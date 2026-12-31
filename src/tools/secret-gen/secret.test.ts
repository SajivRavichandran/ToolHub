import { describe, it, expect } from "vitest";
import {
  generateSecret,
  generatePassword,
  base32Decode,
  totp,
} from "./secret";

describe("generateSecret", () => {
  it("hex length is 2x bytes", () => {
    expect(generateSecret("hex", 16)).toMatch(/^[0-9a-f]{32}$/);
  });
  it("base64url has no +/= chars", () => {
    const s = generateSecret("base64url", 32);
    expect(s).not.toMatch(/[+/=]/);
  });
  it("two secrets differ", () => {
    expect(generateSecret("hex", 16)).not.toBe(generateSecret("hex", 16));
  });
});

describe("generatePassword", () => {
  it("respects length and charset", () => {
    const p = generatePassword({ length: 20, lower: false, upper: false, digits: true, symbols: false });
    expect(p).toHaveLength(20);
    expect(p).toMatch(/^\d{20}$/);
  });
  it("throws with no charset selected", () => {
    expect(() =>
      generatePassword({ length: 8, lower: false, upper: false, digits: false, symbols: false }),
    ).toThrow(/character set/);
  });
});

describe("base32Decode", () => {
  it("decodes the RFC test secret to ASCII", () => {
    const bytes = base32Decode("GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ");
    expect(new TextDecoder().decode(bytes)).toBe("12345678901234567890");
  });
  it("throws on invalid chars", () => {
    expect(() => base32Decode("0189!")).toThrow(/Invalid base32/);
  });
});

describe("totp (RFC 6238 SHA-1 vectors)", () => {
  // Secret "12345678901234567890" in base32.
  const SECRET = "GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ";
  const vectors: [number, string][] = [
    [59, "94287082"],
    [1111111109, "07081804"],
    [1111111111, "14050471"],
    [1234567890, "89005924"],
    [2000000000, "69279037"],
  ];
  for (const [t, expected] of vectors) {
    it(`T=${t} -> ${expected}`, async () => {
      const { code } = await totp(SECRET, { timeMs: t * 1000, digits: 8, algo: "SHA-1" });
      expect(code).toBe(expected);
    });
  }
  it("reports seconds remaining in the 30s window", async () => {
    const { secondsRemaining } = await totp(SECRET, { timeMs: 10_000 });
    expect(secondsRemaining).toBe(20);
  });
});
