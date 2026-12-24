import { describe, it, expect } from "vitest";
import {
  encodeBase64,
  decodeBase64,
  stripPem,
  isBase64Charset,
  autoDetectMode,
} from "./base64";

describe("encode / decode round-trip", () => {
  it("round-trips UTF-8 incl. emoji", () => {
    const s = "Hello, 🌍 café —";
    expect(decodeBase64(encodeBase64(s))).toBe(s);
  });

  it("standard encoding matches a known vector", () => {
    expect(encodeBase64("Hello")).toBe("SGVsbG8=");
  });

  it("url-safe uses -/_ and drops padding", () => {
    const s = "<<???>>"; // 7 bytes -> standard has a trailing "=" and + /
    const std = encodeBase64(s, "standard");
    const url = encodeBase64(s, "urlsafe");
    expect(std).toMatch(/[+/]/); // standard uses + or /
    expect(std).toContain("="); // 7 bytes -> one pad char
    expect(url).not.toContain("=");
    expect(url).not.toMatch(/[+/]/);
    // both decode back to the same text
    expect(decodeBase64(std)).toBe(s);
    expect(decodeBase64(url)).toBe(s);
  });

  it("decode accepts url-safe input without padding", () => {
    expect(decodeBase64("SGVsbG8")).toBe("Hello");
  });
});

describe("decode errors", () => {
  it("rejects a bad length", () => {
    expect(() => decodeBase64("SGVsbG")).not.toThrow(); // len 6 -> pad to 8 ok
    expect(() => decodeBase64("A")).toThrow(/length/);
  });
  it("rejects non-UTF-8 bytes with a clear message", () => {
    // "////" decodes to 0xFF 0xFF 0xFF which is not valid UTF-8
    expect(() => decodeBase64("////")).toThrow(/UTF-8/);
  });
});

describe("stripPem", () => {
  it("removes armor and whitespace", () => {
    const pem = "-----BEGIN CERTIFICATE-----\nSGVs\nbG8=\n-----END CERTIFICATE-----\n";
    expect(stripPem(pem)).toBe("SGVsbG8=");
    expect(decodeBase64(pem, { pemStrip: true })).toBe("Hello");
  });
});

describe("isBase64Charset", () => {
  it("true for base64-looking text", () => {
    expect(isBase64Charset("SGVsbG8=")).toBe(true);
  });
  it("false for text with spaces-as-content or symbols", () => {
    expect(isBase64Charset("hello world!")).toBe(false);
  });
});

describe("autoDetectMode", () => {
  it("decodes valid base64", () => {
    expect(autoDetectMode("SGVsbG8=")).toBe("decode");
  });
  it("encodes plain prose", () => {
    expect(autoDetectMode("Hello world!")).toBe("encode");
  });
  it("encodes a short word that is not valid utf-8 base64", () => {
    // "test" is valid base64 chars but decodes to non-UTF-8 bytes
    expect(autoDetectMode("test")).toBe("encode");
  });
  it("empty input encodes", () => {
    expect(autoDetectMode("")).toBe("encode");
  });
});
