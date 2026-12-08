// Framework-free text diffing for the Text Compare tool.
//
// Two layers:
//   • a generic LCS sequence diff (`diffSeq`) reused for lines and for words,
//   • `diffLines` which aligns the two texts into display rows, pairing adjacent
//     delete/insert runs into "replace" rows and computing word-level segments
//     for those pairs.
//
// Pure and deterministic — unit-tested in diff.test.ts.

export type OpKind = "equal" | "del" | "ins";

export interface SeqOp {
  t: OpKind;
  ai?: number; // index into the "a" sequence
  bi?: number; // index into the "b" sequence
}

export interface Seg {
  text: string;
  changed: boolean;
}

export type RowType = "equal" | "insert" | "delete" | "replace";

export interface DiffRow {
  type: RowType;
  left?: string;
  right?: string;
  leftNo?: number; // 1-based line number in the original
  rightNo?: number; // 1-based line number in the changed text
  leftSegs?: Seg[]; // word segments (replace rows only)
  rightSegs?: Seg[];
}

export interface DiffStats {
  added: number;
  removed: number;
  changed: number;
  unchanged: number;
}

export interface DiffResult {
  rows: DiffRow[];
  stats: DiffStats;
}

export interface DiffOptions {
  ignoreCase?: boolean;
  ignoreWhitespace?: boolean; // collapse all runs of whitespace to compare
  trimLines?: boolean; // ignore leading/trailing whitespace per line
}

/** Guard: skip the O(n*m) DP table above this product and fall back to a zip. */
const MAX_CELLS = 4_000_000;

/** Generic longest-common-subsequence diff over two arrays. */
export function diffSeq<T>(
  a: T[],
  b: T[],
  eq: (x: T, y: T) => boolean,
): SeqOp[] {
  const n = a.length;
  const m = b.length;
  const ops: SeqOp[] = [];

  // Trim common prefix / suffix to shrink the DP problem.
  let lo = 0;
  while (lo < n && lo < m && eq(a[lo], b[lo])) lo++;
  let hiA = n;
  let hiB = m;
  while (hiA > lo && hiB > lo && eq(a[hiA - 1], b[hiB - 1])) {
    hiA--;
    hiB--;
  }

  for (let i = 0; i < lo; i++) ops.push({ t: "equal", ai: i, bi: i });

  const N = hiA - lo;
  const M = hiB - lo;

  if (N > 0 || M > 0) {
    if (N > 0 && M > 0 && N * M > MAX_CELLS) {
      // Too large for the DP table: pair positionally (replace), then tail.
      const k = Math.min(N, M);
      for (let i = 0; i < k; i++) {
        ops.push({ t: "del", ai: lo + i });
        ops.push({ t: "ins", bi: lo + i });
      }
      for (let i = k; i < N; i++) ops.push({ t: "del", ai: lo + i });
      for (let j = k; j < M; j++) ops.push({ t: "ins", bi: lo + j });
    } else {
      // dp[i][j] = LCS length of a[lo+i..] vs b[lo+j..]
      const dp: Int32Array[] = Array.from(
        { length: N + 1 },
        () => new Int32Array(M + 1),
      );
      for (let i = N - 1; i >= 0; i--) {
        for (let j = M - 1; j >= 0; j--) {
          dp[i][j] = eq(a[lo + i], b[lo + j])
            ? dp[i + 1][j + 1] + 1
            : Math.max(dp[i + 1][j], dp[i][j + 1]);
        }
      }
      let i = 0;
      let j = 0;
      while (i < N && j < M) {
        if (eq(a[lo + i], b[lo + j])) {
          ops.push({ t: "equal", ai: lo + i, bi: lo + j });
          i++;
          j++;
        } else if (dp[i + 1][j] >= dp[i][j + 1]) {
          ops.push({ t: "del", ai: lo + i });
          i++;
        } else {
          ops.push({ t: "ins", bi: lo + j });
          j++;
        }
      }
      while (i < N) {
        ops.push({ t: "del", ai: lo + i });
        i++;
      }
      while (j < M) {
        ops.push({ t: "ins", bi: lo + j });
        j++;
      }
    }
  }

  for (let k = 0; k < n - hiA; k++) {
    ops.push({ t: "equal", ai: hiA + k, bi: hiB + k });
  }
  return ops;
}

function normalizeLine(s: string, opts: DiffOptions): string {
  let out = s;
  if (opts.trimLines) out = out.trim();
  if (opts.ignoreWhitespace) out = out.replace(/\s+/g, " ").trim();
  if (opts.ignoreCase) out = out.toLowerCase();
  return out;
}

/** Split text into lines (no trailing empty line for a final newline). */
export function splitLines(text: string): string[] {
  if (text === "") return [];
  const lines = text.split(/\r\n|\r|\n/);
  return lines;
}

/** Tokenise into words and whitespace runs for word-level diffing. */
export function tokenizeWords(s: string): string[] {
  return s.match(/\s+|[^\s]+/g) ?? [];
}

/** Word-level diff of two strings into aligned segment lists. */
export function diffWords(
  left: string,
  right: string,
  opts: DiffOptions,
): { left: Seg[]; right: Seg[] } {
  const a = tokenizeWords(left);
  const b = tokenizeWords(right);
  const norm = (t: string) => {
    let x = t;
    if (opts.ignoreWhitespace && /^\s+$/.test(x)) return " ";
    if (opts.ignoreCase) x = x.toLowerCase();
    return x;
  };
  const ops = diffSeq(a, b, (x, y) => norm(x) === norm(y));

  const leftSegs: Seg[] = [];
  const rightSegs: Seg[] = [];
  const push = (arr: Seg[], text: string, changed: boolean) => {
    const last = arr[arr.length - 1];
    if (last && last.changed === changed) last.text += text;
    else arr.push({ text, changed });
  };
  for (const op of ops) {
    if (op.t === "equal") {
      push(leftSegs, a[op.ai!], false);
      push(rightSegs, b[op.bi!], false);
    } else if (op.t === "del") {
      push(leftSegs, a[op.ai!], true);
    } else {
      push(rightSegs, b[op.bi!], true);
    }
  }
  return { left: leftSegs, right: rightSegs };
}

/** Diff two texts into aligned display rows plus summary stats. */
export function diffLines(
  leftText: string,
  rightText: string,
  opts: DiffOptions = {},
): DiffResult {
  const a = splitLines(leftText);
  const b = splitLines(rightText);
  const ops = diffSeq(
    a,
    b,
    (x, y) => normalizeLine(x, opts) === normalizeLine(y, opts),
  );

  const rows: DiffRow[] = [];
  const stats: DiffStats = { added: 0, removed: 0, changed: 0, unchanged: 0 };

  // Walk ops, buffering consecutive del/ins runs so we can pair them as replaces.
  let i = 0;
  while (i < ops.length) {
    const op = ops[i];
    if (op.t === "equal") {
      rows.push({
        type: "equal",
        left: a[op.ai!],
        right: b[op.bi!],
        leftNo: op.ai! + 1,
        rightNo: op.bi! + 1,
      });
      stats.unchanged++;
      i++;
      continue;
    }

    // Gather the run of dels then ins (ops come grouped: dels, then ins).
    const dels: number[] = [];
    const ins: number[] = [];
    while (i < ops.length && ops[i].t === "del") dels.push(ops[i++].ai!);
    while (i < ops.length && ops[i].t === "ins") ins.push(ops[i++].bi!);

    const paired = Math.min(dels.length, ins.length);
    for (let k = 0; k < paired; k++) {
      const lText = a[dels[k]];
      const rText = b[ins[k]];
      const w = diffWords(lText, rText, opts);
      rows.push({
        type: "replace",
        left: lText,
        right: rText,
        leftNo: dels[k] + 1,
        rightNo: ins[k] + 1,
        leftSegs: w.left,
        rightSegs: w.right,
      });
      stats.changed++;
    }
    for (let k = paired; k < dels.length; k++) {
      rows.push({ type: "delete", left: a[dels[k]], leftNo: dels[k] + 1 });
      stats.removed++;
    }
    for (let k = paired; k < ins.length; k++) {
      rows.push({ type: "insert", right: b[ins[k]], rightNo: ins[k] + 1 });
      stats.added++;
    }
  }

  return { rows, stats };
}
