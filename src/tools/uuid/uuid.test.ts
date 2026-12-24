import { describe, it, expect } from "vitest";
import { uuidV4, uuidV7, formatUuid, generateUuids } from "./uuid";

const V4_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
const V7_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-7[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;

describe("uuidV4", () => {
  it("matches the v4 shape and is unique", () => {
    const a = uuidV4();
    const b = uuidV4();
    expect(a).toMatch(V4_RE);
    expect(a).not.toBe(b);
  });
});

describe("uuidV7", () => {
  it("matches the v7 shape", () => {
    expect(uuidV7()).toMatch(V7_RE);
  });
  it("encodes the timestamp in the first 48 bits (time-ordered)", () => {
    const early = uuidV7(1000);
    const late = uuidV7(2 ** 40);
    const prefix = (s: string) => s.replace(/-/g, "").slice(0, 12);
    expect(prefix(early) < prefix(late)).toBe(true);
  });
  it("embeds a known timestamp in the first 48 bits", () => {
    const ts = 0x16abcde;
    const id = uuidV7(ts);
    expect(id.replace(/-/g, "").slice(0, 12)).toBe(ts.toString(16).padStart(12, "0"));
  });
});

describe("formatUuid", () => {
  const sample = "0189d8f0-1a2b-7c3d-8e4f-50617283a4b5";
  it("strips hyphens", () => {
    expect(formatUuid(sample, { hyphens: false })).toBe(
      "0189d8f01a2b7c3d8e4f50617283a4b5",
    );
  });
  it("uppercases", () => {
    expect(formatUuid(sample, { uppercase: true })).toBe(sample.toUpperCase());
  });
  it("combines both", () => {
    expect(formatUuid(sample, { uppercase: true, hyphens: false })).toBe(
      "0189D8F01A2B7C3D8E4F50617283A4B5",
    );
  });
});

describe("generateUuids", () => {
  it("returns the requested count", () => {
    expect(generateUuids("v4", 5)).toHaveLength(5);
  });
  it("clamps count to >= 1 and applies format", () => {
    const out = generateUuids("v4", 0, { hyphens: false });
    expect(out).toHaveLength(1);
    expect(out[0]).not.toContain("-");
  });
  it("generates valid v7 ids", () => {
    for (const id of generateUuids("v7", 3)) expect(id).toMatch(V7_RE);
  });
});
