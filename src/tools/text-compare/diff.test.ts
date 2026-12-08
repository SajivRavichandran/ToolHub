import { describe, it, expect } from "vitest";
import {
  diffLines,
  diffWords,
  diffSeq,
  splitLines,
  tokenizeWords,
} from "./diff";

describe("diffSeq (generic LCS)", () => {
  it("all equal when identical", () => {
    const ops = diffSeq([1, 2, 3], [1, 2, 3], (a, b) => a === b);
    expect(ops.every((o) => o.t === "equal")).toBe(true);
    expect(ops).toHaveLength(3);
  });

  it("detects a single insertion", () => {
    const ops = diffSeq([1, 3], [1, 2, 3], (a, b) => a === b);
    expect(ops.map((o) => o.t)).toEqual(["equal", "ins", "equal"]);
  });

  it("detects a single deletion", () => {
    const ops = diffSeq([1, 2, 3], [1, 3], (a, b) => a === b);
    expect(ops.map((o) => o.t)).toEqual(["equal", "del", "equal"]);
  });

  it("handles empty sides", () => {
    expect(diffSeq([], [], (a, b) => a === b)).toEqual([]);
    expect(diffSeq([1, 2], [], (a, b) => a === b).map((o) => o.t)).toEqual([
      "del",
      "del",
    ]);
    expect(diffSeq([], [1, 2], (a, b) => a === b).map((o) => o.t)).toEqual([
      "ins",
      "ins",
    ]);
  });
});

describe("splitLines / tokenizeWords", () => {
  it("splits on all newline styles", () => {
    expect(splitLines("a\nb\r\nc\rd")).toEqual(["a", "b", "c", "d"]);
  });
  it("empty string is no lines", () => {
    expect(splitLines("")).toEqual([]);
  });
  it("keeps whitespace runs as tokens", () => {
    expect(tokenizeWords("a  b")).toEqual(["a", "  ", "b"]);
  });
});

describe("diffLines", () => {
  it("identical text → all unchanged", () => {
    const r = diffLines("one\ntwo", "one\ntwo");
    expect(r.stats).toEqual({ added: 0, removed: 0, changed: 0, unchanged: 2 });
    expect(r.rows.every((row) => row.type === "equal")).toBe(true);
  });

  it("pure addition", () => {
    const r = diffLines("one", "one\ntwo");
    expect(r.stats.added).toBe(1);
    expect(r.stats.unchanged).toBe(1);
    const ins = r.rows.find((x) => x.type === "insert");
    expect(ins?.right).toBe("two");
    expect(ins?.rightNo).toBe(2);
  });

  it("pure deletion", () => {
    const r = diffLines("one\ntwo", "one");
    expect(r.stats.removed).toBe(1);
    const del = r.rows.find((x) => x.type === "delete");
    expect(del?.left).toBe("two");
    expect(del?.leftNo).toBe(2);
  });

  it("a modified line becomes a replace row with word segments", () => {
    const r = diffLines("the quick brown fox", "the slow brown fox");
    expect(r.stats.changed).toBe(1);
    const row = r.rows[0];
    expect(row.type).toBe("replace");
    // "quick" removed on the left, "slow" added on the right.
    expect(row.leftSegs?.some((s) => s.changed && s.text.includes("quick"))).toBe(
      true,
    );
    expect(row.rightSegs?.some((s) => s.changed && s.text.includes("slow"))).toBe(
      true,
    );
    // Unchanged words are not flagged.
    expect(row.leftSegs?.some((s) => !s.changed && s.text.includes("brown"))).toBe(
      true,
    );
  });

  it("line numbers track each side independently", () => {
    const r = diffLines("a\nb\nc", "a\nx\nc");
    const replace = r.rows.find((x) => x.type === "replace");
    expect(replace?.leftNo).toBe(2);
    expect(replace?.rightNo).toBe(2);
    const last = r.rows[r.rows.length - 1];
    expect(last.type).toBe("equal");
    expect(last.left).toBe("c");
  });

  it("ignoreCase treats case-only changes as equal", () => {
    const strict = diffLines("Hello", "hello");
    expect(strict.stats.changed).toBe(1);
    const loose = diffLines("Hello", "hello", { ignoreCase: true });
    expect(loose.stats.unchanged).toBe(1);
    expect(loose.stats.changed).toBe(0);
  });

  it("ignoreWhitespace treats spacing-only changes as equal", () => {
    const loose = diffLines("a   b", "a b", { ignoreWhitespace: true });
    expect(loose.stats.unchanged).toBe(1);
  });

  it("trimLines ignores leading/trailing whitespace", () => {
    const loose = diffLines("  hi  ", "hi", { trimLines: true });
    expect(loose.stats.unchanged).toBe(1);
  });

  it("both empty → no rows", () => {
    const r = diffLines("", "");
    expect(r.rows).toHaveLength(0);
  });
});

describe("diffWords", () => {
  it("marks only the changed word", () => {
    const { left, right } = diffWords("a b c", "a X c", {});
    const leftChanged = left.filter((s) => s.changed).map((s) => s.text.trim());
    const rightChanged = right.filter((s) => s.changed).map((s) => s.text.trim());
    expect(leftChanged).toContain("b");
    expect(rightChanged).toContain("X");
  });
});
