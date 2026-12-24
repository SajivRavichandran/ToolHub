import { describe, it, expect } from "vitest";
import { encodeUrl, decodeUrl, parseUrl, buildQuery } from "./url";

describe("encodeUrl / decodeUrl", () => {
  it("component mode encodes reserved chars", () => {
    expect(encodeUrl("a b&c=d", "component")).toBe("a%20b%26c%3Dd");
  });
  it("full mode preserves URL structure", () => {
    expect(encodeUrl("https://x.com/a b?q=1 2", "full")).toBe(
      "https://x.com/a%20b?q=1%202",
    );
  });
  it("round-trips unicode", () => {
    const s = "café/naïve 🌍";
    expect(decodeUrl(encodeUrl(s))).toBe(s);
  });
  it("throws on malformed encoding", () => {
    expect(() => decodeUrl("%")).toThrow(/percent-encoding/);
    expect(() => decodeUrl("%zz")).toThrow(/percent-encoding/);
  });
});

describe("parseUrl", () => {
  it("breaks down a full URL", () => {
    const p = parseUrl("https://user.example.com:8443/a/b?x=1&y=two#frag");
    expect(p.protocol).toBe("https:");
    expect(p.hostname).toBe("user.example.com");
    expect(p.port).toBe("8443");
    expect(p.pathname).toBe("/a/b");
    expect(p.hash).toBe("#frag");
    expect(p.params).toEqual([
      { key: "x", value: "1" },
      { key: "y", value: "two" },
    ]);
  });
  it("decodes query values", () => {
    const p = parseUrl("https://x.com/?q=a%20b%26c");
    expect(p.params).toEqual([{ key: "q", value: "a b&c" }]);
  });
  it("throws on a relative or invalid URL", () => {
    expect(() => parseUrl("/just/a/path")).toThrow(/valid absolute URL/);
  });
});

describe("buildQuery", () => {
  it("builds and encodes", () => {
    expect(buildQuery([{ key: "q", value: "a b" }, { key: "n", value: "1&2" }])).toBe(
      "q=a+b&n=1%262",
    );
  });
  it("skips blank keys", () => {
    expect(buildQuery([{ key: "", value: "x" }, { key: "a", value: "1" }])).toBe("a=1");
  });
  it("appends to a base URL", () => {
    expect(buildQuery([{ key: "a", value: "1" }], "https://x.com/path")).toBe(
      "https://x.com/path?a=1",
    );
  });
  it("uses & when base already has a query", () => {
    expect(buildQuery([{ key: "b", value: "2" }], "https://x.com/?a=1")).toBe(
      "https://x.com/?a=1&b=2",
    );
  });
});
