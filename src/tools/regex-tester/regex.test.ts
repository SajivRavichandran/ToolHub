import { describe, it, expect } from "vitest";
import { compileRegex, runRegex, replaceRegex } from "./regex";

describe("compileRegex", () => {
  it("returns a RegExp for a valid pattern", () => {
    expect(compileRegex("\\d+", "g")).toBeInstanceOf(RegExp);
  });
  it("returns an error string for an invalid pattern", () => {
    expect(typeof compileRegex("(", "")).toBe("string");
  });
});

describe("runRegex", () => {
  it("finds all matches even without the g flag", () => {
    const r = runRegex("\\d+", "", "a1 b22 c333");
    expect(r.matches.map((m) => m.match)).toEqual(["1", "22", "333"]);
    expect(r.matches[1].index).toBe(4);
  });
  it("captures numbered groups", () => {
    const r = runRegex("(\\w)(\\d)", "", "a1 b2");
    expect(r.matches[0].groups).toEqual(["a", "1"]);
    expect(r.matches[1].groups).toEqual(["b", "2"]);
  });
  it("captures named groups", () => {
    const r = runRegex("(?<letter>\\w)(?<num>\\d)", "", "x9");
    expect(r.matches[0].namedGroups).toEqual({ letter: "x", num: "9" });
  });
  it("handles zero-width matches without looping forever", () => {
    const r = runRegex("a*", "", "aa b");
    expect(r.matches.length).toBeGreaterThan(0);
    expect(r.matches[0].match).toBe("aa");
  });
  it("returns an error for an invalid pattern", () => {
    expect(runRegex("(", "", "x").error).toBeTruthy();
  });
  it("respects the case-insensitive flag", () => {
    expect(runRegex("abc", "i", "ABC").matches).toHaveLength(1);
  });
  it("returns no matches for empty pattern", () => {
    expect(runRegex("", "", "anything").matches).toEqual([]);
  });
});

describe("replaceRegex", () => {
  it("replaces with backreferences", () => {
    const { output } = replaceRegex("(\\w+)@(\\w+)", "g", "a@b c@d", "$2.$1");
    expect(output).toBe("b.a d.c");
  });
  it("surfaces errors", () => {
    expect(replaceRegex("(", "", "x", "y").error).toBeTruthy();
  });
});
