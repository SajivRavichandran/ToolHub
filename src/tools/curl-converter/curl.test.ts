import { describe, it, expect } from "vitest";
import { tokenize, parseCurl, toFetch, toPython, CurlParseError } from "./curl";

describe("tokenize", () => {
  it("splits on whitespace", () => {
    expect(tokenize("curl http://x")).toEqual(["curl", "http://x"]);
  });
  it("honours single and double quotes", () => {
    expect(tokenize(`curl -H 'A: b c' -d "x=1"`)).toEqual([
      "curl",
      "-H",
      "A: b c",
      "-d",
      "x=1",
    ]);
  });
  it("joins backslash-newline continuations", () => {
    expect(tokenize("curl \\\n  http://x")).toEqual(["curl", "http://x"]);
  });
  it("throws on an unterminated quote", () => {
    expect(() => tokenize(`curl "oops`)).toThrow(CurlParseError);
  });
});

describe("parseCurl", () => {
  it("parses a bare GET", () => {
    const r = parseCurl("curl https://api.test/users");
    expect(r.method).toBe("GET");
    expect(r.url).toBe("https://api.test/users");
  });
  it("defaults to POST when data is present", () => {
    const r = parseCurl(`curl https://api.test -d "a=1"`);
    expect(r.method).toBe("POST");
    expect(r.data).toEqual(["a=1"]);
  });
  it("respects an explicit method and headers", () => {
    const r = parseCurl(`curl -X PUT https://api.test -H "Content-Type: application/json" -d '{"a":1}'`);
    expect(r.method).toBe("PUT");
    expect(r.headers).toContainEqual({ name: "Content-Type", value: "application/json" });
    expect(r.data).toEqual(['{"a":1}']);
  });
  it("captures basic auth and cookies", () => {
    const r = parseCurl(`curl -u me:secret -b "s=1" https://api.test`);
    expect(r.user).toBe("me:secret");
    expect(r.headers).toContainEqual({ name: "Cookie", value: "s=1" });
  });
  it("--json adds a content-type header", () => {
    const r = parseCurl(`curl --json '{"a":1}' https://api.test`);
    expect(r.headers).toContainEqual({ name: "Content-Type", value: "application/json" });
  });
  it("-G turns data into a query and forces GET", () => {
    const r = parseCurl(`curl -G https://api.test -d q=term`);
    expect(r.asQuery).toBe(true);
    expect(r.method).toBe("GET");
  });
  it("ignores boolean flags like -s and -L", () => {
    const r = parseCurl(`curl -sL https://api.test`);
    expect(r.url).toBe("https://api.test");
  });
  it("throws when no URL is present", () => {
    expect(() => parseCurl("curl -X POST")).toThrow(/No URL/);
  });
});

describe("toFetch", () => {
  it("emits a fetch call with method, headers and body", () => {
    const code = toFetch(parseCurl(`curl -X POST https://api.test -H "Content-Type: application/json" -d '{"a":1}'`));
    expect(code).toContain('fetch("https://api.test"');
    expect(code).toContain('method: "POST"');
    expect(code).toContain('"Content-Type": "application/json"');
    expect(code).toContain('body: "{\\"a\\":1}"');
  });
  it("expands basic auth with btoa", () => {
    const code = toFetch(parseCurl("curl -u me:secret https://api.test"));
    expect(code).toContain('btoa("me:secret")');
  });
  it("builds a query string for -G", () => {
    const code = toFetch(parseCurl("curl -G https://api.test -d q=term"));
    expect(code).toContain('fetch("https://api.test?q=term"');
    expect(code).not.toContain("body:");
  });
});

describe("toPython", () => {
  it("emits a requests call", () => {
    const code = toPython(parseCurl(`curl -X POST https://api.test -d "a=1"`));
    expect(code).toContain("import requests");
    expect(code).toContain("requests.post(");
    expect(code).toContain('data = "a=1"');
  });
  it("passes auth as a tuple", () => {
    const code = toPython(parseCurl("curl -u me:secret https://api.test"));
    expect(code).toContain('auth=("me", "secret")');
  });
});
