import { describe, it, expect } from "vitest";
import { resolveToken, generateMock, type Rng } from "./mock";

// Deterministic RNG: a simple LCG so tests are stable.
function seeded(seed: number): Rng {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 0x100000000;
  };
}

describe("resolveToken", () => {
  it("int respects a range", () => {
    const rng = seeded(1);
    for (let i = 0; i < 50; i++) {
      const v = resolveToken("int:1..6", rng) as number;
      expect(v).toBeGreaterThanOrEqual(1);
      expect(v).toBeLessThanOrEqual(6);
      expect(Number.isInteger(v)).toBe(true);
    }
  });
  it("bool is a boolean", () => {
    expect(typeof resolveToken("bool", seeded(2))).toBe("boolean");
  });
  it("uuid looks like a v4 uuid", () => {
    expect(resolveToken("uuid", seeded(3))).toMatch(
      /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/,
    );
  });
  it("pick chooses one of the options", () => {
    const v = resolveToken("pick:red|green|blue", seeded(4));
    expect(["red", "green", "blue"]).toContain(v);
  });
  it("email ends with the sample domain", () => {
    expect(String(resolveToken("email", seeded(5)))).toMatch(/@example\.com$/);
  });
  it("date is an ISO date", () => {
    expect(String(resolveToken("date", seeded(6)))).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  });
  it("unknown token is left intact", () => {
    expect(resolveToken("nope", seeded(7))).toBe("{{nope}}");
  });
});

describe("generateMock", () => {
  it("keeps the type of an exact token", () => {
    const out = JSON.parse(generateMock('{"age":"{{int:5..5}}","ok":"{{bool}}"}', 1, seeded(1)));
    expect(out.age).toBe(5);
    expect(typeof out.ok).toBe("boolean");
  });
  it("substitutes inline tokens as strings", () => {
    const out = JSON.parse(generateMock('{"greet":"Hi {{firstName}}!"}', 1, seeded(1)));
    expect(out.greet).toMatch(/^Hi \w+!$/);
  });
  it("returns an array when count > 1", () => {
    const out = JSON.parse(generateMock('{"id":"{{uuid}}"}', 3, seeded(1)));
    expect(Array.isArray(out)).toBe(true);
    expect(out).toHaveLength(3);
  });
  it("handles nested objects and arrays", () => {
    const tmpl = '{"user":{"name":"{{name}}"},"tags":["{{word}}","{{word}}"]}';
    const out = JSON.parse(generateMock(tmpl, 1, seeded(9)));
    expect(typeof out.user.name).toBe("string");
    expect(out.tags).toHaveLength(2);
  });
  it("throws on an invalid template", () => {
    expect(() => generateMock("{not json}", 1)).toThrow(/not valid JSON/);
  });
  it("is deterministic for a fixed seed", () => {
    const a = generateMock('{"id":"{{uuid}}","n":"{{int:1..100}}"}', 2, seeded(42));
    const b = generateMock('{"id":"{{uuid}}","n":"{{int:1..100}}"}', 2, seeded(42));
    expect(a).toBe(b);
  });
});
