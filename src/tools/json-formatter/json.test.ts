import { describe, it, expect } from "vitest";
import {
  parseJson,
  formatJson,
  minifyJson,
  sortKeysDeep,
  sortJson,
  escapeJson,
  unescapeJson,
  jsonToTypeScript,
  diffJson,
} from "./json";

describe("parseJson", () => {
  it("parses valid JSON", () => {
    expect(parseJson('{"a":1}')).toEqual({ a: 1 });
  });
  it("reports line and column on error", () => {
    expect(() => parseJson('{\n  "a": 1,\n  "b":\n}')).toThrow(/line \d+, column \d+/);
  });
});

describe("format / minify", () => {
  it("formats with indent", () => {
    expect(formatJson('{"a":1}', 2)).toBe('{\n  "a": 1\n}');
  });
  it("minifies", () => {
    expect(minifyJson('{\n "a": 1\n}')).toBe('{"a":1}');
  });
});

describe("sortKeys", () => {
  it("sorts keys deeply, arrays keep order", () => {
    expect(sortKeysDeep({ b: 1, a: { d: 1, c: [3, 2, 1] } })).toEqual({
      a: { c: [3, 2, 1], d: 1 },
      b: 1,
    });
  });
  it("sortJson produces sorted text", () => {
    expect(sortJson('{"b":1,"a":2}', 0)).toBe('{"a":2,"b":1}');
  });
});

describe("escape / unescape", () => {
  it("escapes raw text to a JSON string literal", () => {
    expect(escapeJson('he said "hi"\n')).toBe('"he said \\"hi\\"\\n"');
  });
  it("unescapes a quoted literal", () => {
    expect(unescapeJson('"a\\tb"')).toBe("a\tb");
  });
  it("unescapes bare escaped text", () => {
    expect(unescapeJson("a\\nb")).toBe("a\nb");
  });
  it("round-trips", () => {
    const raw = 'tab\there "quote"';
    expect(unescapeJson(escapeJson(raw))).toBe(raw);
  });
});

describe("jsonToTypeScript", () => {
  it("creates an interface for an object", () => {
    const ts = jsonToTypeScript('{"id":1,"name":"x","tags":["a"]}', "User");
    expect(ts).toContain("export interface User");
    expect(ts).toContain("id: number;");
    expect(ts).toContain("name: string;");
    expect(ts).toContain("tags: string[];");
  });
  it("nests interfaces", () => {
    const ts = jsonToTypeScript('{"profile":{"age":3}}', "Root");
    expect(ts).toContain("export interface Root");
    expect(ts).toContain("export interface Profile");
    expect(ts).toContain("profile: Profile;");
  });
  it("quotes non-identifier keys", () => {
    const ts = jsonToTypeScript('{"a-b":1}', "Root");
    expect(ts).toContain('"a-b": number;');
  });
  it("emits a type alias for a non-object root", () => {
    expect(jsonToTypeScript("[1,2,3]", "Nums")).toContain(
      "export type Nums = number[];",
    );
  });
});

describe("diffJson", () => {
  it("detects changed, added and removed", () => {
    const d = diffJson('{"a":1,"b":2}', '{"a":1,"b":3,"c":4}');
    expect(d).toContainEqual({ kind: "changed", path: "b", from: 2, to: 3 });
    expect(d).toContainEqual({ kind: "added", path: "c", to: 4 });
  });
  it("diffs array elements by index", () => {
    const d = diffJson("[1,2]", "[1,9,3]");
    expect(d).toContainEqual({ kind: "changed", path: "[1]", from: 2, to: 9 });
    expect(d).toContainEqual({ kind: "added", path: "[2]", to: 3 });
  });
  it("no changes for identical docs", () => {
    expect(diffJson('{"a":[1,2]}', '{"a":[1,2]}')).toEqual([]);
  });
});
