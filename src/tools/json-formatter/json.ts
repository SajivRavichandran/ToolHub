// JSON toolkit: parse with line/column errors, format, minify, sort keys,
// escape/unescape, JSON->TypeScript types, and a structural diff. Pure.

export interface JsonParseError {
  message: string;
  line?: number;
  column?: number;
  position?: number;
}

function posToLineCol(text: string, pos: number): { line: number; column: number } {
  const upto = text.slice(0, pos);
  const line = upto.split("\n").length;
  const lastNl = upto.lastIndexOf("\n");
  const column = pos - lastNl; // 1-based within the line
  return { line, column };
}

/**
 * Deterministic first-error locator. JSON.parse error messages vary by engine
 * (some omit a position), so we scan ourselves to find the offending index.
 * Only used on the error path, so it need not be fast.
 */
function locateJsonError(text: string): number {
  let i = 0;
  const n = text.length;
  const ws = () => {
    while (i < n && (text[i] === " " || text[i] === "\t" || text[i] === "\n" || text[i] === "\r")) i++;
  };
  const isDigit = (c: string) => c >= "0" && c <= "9";
  class Bad {
    constructor(public at: number) {}
  }
  const fail = (): never => {
    throw new Bad(i);
  };
  function str() {
    i++; // opening quote
    while (i < n) {
      const c = text[i++];
      if (c === "\\") {
        if (i >= n) fail();
        const e = text[i++];
        if (e === "u") {
          for (let k = 0; k < 4; k++) {
            if (!/[0-9a-fA-F]/.test(text[i] ?? "")) fail();
            i++;
          }
        } else if (!['"', "\\", "/", "b", "f", "n", "r", "t"].includes(e)) {
          i--;
          fail();
        }
      } else if (c === '"') {
        return;
      } else if (c.charCodeAt(0) < 0x20) {
        i--;
        fail();
      }
    }
    fail();
  }
  function num() {
    const start = i;
    if (text[i] === "-") i++;
    while (i < n && isDigit(text[i])) i++;
    if (text[i] === ".") {
      i++;
      while (i < n && isDigit(text[i])) i++;
    }
    if (text[i] === "e" || text[i] === "E") {
      i++;
      if (text[i] === "+" || text[i] === "-") i++;
      while (i < n && isDigit(text[i])) i++;
    }
    if (i === start) fail();
  }
  function obj() {
    i++;
    ws();
    if (text[i] === "}") {
      i++;
      return;
    }
    for (;;) {
      ws();
      if (text[i] !== '"') fail();
      str();
      ws();
      if (text[i] !== ":") fail();
      i++;
      value();
      ws();
      if (text[i] === ",") {
        i++;
        continue;
      }
      if (text[i] === "}") {
        i++;
        return;
      }
      fail();
    }
  }
  function arr() {
    i++;
    ws();
    if (text[i] === "]") {
      i++;
      return;
    }
    for (;;) {
      value();
      ws();
      if (text[i] === ",") {
        i++;
        continue;
      }
      if (text[i] === "]") {
        i++;
        return;
      }
      fail();
    }
  }
  function value() {
    ws();
    if (i >= n) fail();
    const c = text[i];
    if (c === "{") return obj();
    if (c === "[") return arr();
    if (c === '"') return str();
    if (c === "-" || isDigit(c)) return num();
    if (text.startsWith("true", i)) {
      i += 4;
      return;
    }
    if (text.startsWith("false", i)) {
      i += 5;
      return;
    }
    if (text.startsWith("null", i)) {
      i += 4;
      return;
    }
    fail();
  }
  try {
    value();
    ws();
    return i < n ? i : n;
  } catch (e) {
    return e instanceof Bad ? e.at : n;
  }
}

/** Parse JSON; on failure throws an Error whose message names line & column. */
export function parseJson(text: string): unknown {
  try {
    return JSON.parse(text);
  } catch (e) {
    const raw = (e as Error).message;
    // Use the engine's own coordinates when present (e.g. Chrome's V8).
    const lineCol = raw.match(/line (\d+) column (\d+)/i);
    if (lineCol) {
      throw new Error(`${raw} — line ${lineCol[1]}, column ${lineCol[2]}`);
    }
    const posMatch = raw.match(/position (\d+)/i);
    const pos = posMatch ? Number(posMatch[1]) : locateJsonError(text);
    const { line, column } = posToLineCol(text, pos);
    throw new Error(`${raw} — line ${line}, column ${column}`);
  }
}

export function formatJson(text: string, indent: number = 2): string {
  return JSON.stringify(parseJson(text), null, indent);
}

export function minifyJson(text: string): string {
  return JSON.stringify(parseJson(text));
}

/** Recursively sort object keys alphabetically (arrays keep their order). */
export function sortKeysDeep(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(sortKeysDeep);
  if (value && typeof value === "object") {
    const obj = value as Record<string, unknown>;
    const sorted: Record<string, unknown> = {};
    for (const key of Object.keys(obj).sort()) {
      sorted[key] = sortKeysDeep(obj[key]);
    }
    return sorted;
  }
  return value;
}

export function sortJson(text: string, indent: number = 2): string {
  return JSON.stringify(sortKeysDeep(parseJson(text)), null, indent);
}

/** Turn raw text into a JSON string literal (with surrounding quotes). */
export function escapeJson(raw: string): string {
  return JSON.stringify(raw);
}

/** Parse a JSON string literal back to raw text. Accepts input with or
 *  without surrounding double quotes. */
export function unescapeJson(input: string): string {
  const trimmed = input.trim();
  // If already a quoted literal, parse as-is; otherwise treat the input as the
  // CONTENTS of a JSON string so escape sequences like \n and \t are applied.
  const toParse =
    trimmed.startsWith('"') && trimmed.endsWith('"') ? trimmed : `"${trimmed}"`;
  const result = JSON.parse(toParse);
  if (typeof result !== "string") {
    throw new Error("Not a JSON string literal.");
  }
  return result;
}

// ---- JSON -> TypeScript -----------------------------------------------------

function pascalCase(s: string): string {
  const cleaned = s.replace(/[^A-Za-z0-9]+/g, " ").trim();
  if (!cleaned) return "Item";
  return cleaned
    .split(/\s+/)
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join("");
}

function tsTypeOf(
  value: unknown,
  name: string,
  interfaces: Map<string, string>,
): string {
  if (value === null) return "null";
  if (Array.isArray(value)) {
    if (value.length === 0) return "unknown[]";
    const elemTypes = new Set(
      value.map((v) => tsTypeOf(v, singular(name), interfaces)),
    );
    const union = [...elemTypes].join(" | ");
    return elemTypes.size > 1 ? `(${union})[]` : `${union}[]`;
  }
  switch (typeof value) {
    case "string":
      return "string";
    case "number":
      return "number";
    case "boolean":
      return "boolean";
    case "object": {
      const typeName = pascalCase(name);
      const obj = value as Record<string, unknown>;
      const lines = Object.keys(obj).map((k) => {
        const t = tsTypeOf(obj[k], k, interfaces);
        const safeKey = /^[A-Za-z_$][A-Za-z0-9_$]*$/.test(k) ? k : JSON.stringify(k);
        return `  ${safeKey}: ${t};`;
      });
      const body = lines.length ? `{\n${lines.join("\n")}\n}` : "{}";
      interfaces.set(typeName, `export interface ${typeName} ${body}`);
      return typeName;
    }
    default:
      return "unknown";
  }
}

function singular(name: string): string {
  return name.endsWith("s") ? name.slice(0, -1) : name;
}

/** Generate TypeScript type declarations from a JSON document. */
export function jsonToTypeScript(text: string, rootName = "Root"): string {
  const value = parseJson(text);
  const interfaces = new Map<string, string>();
  const rootType = tsTypeOf(value, rootName, interfaces);
  const blocks = [...interfaces.values()];
  if (interfaces.has(pascalCase(rootName))) {
    return blocks.join("\n\n");
  }
  // Root is not an object (array/primitive): emit a type alias.
  return [`export type ${pascalCase(rootName)} = ${rootType};`, ...blocks].join(
    "\n\n",
  );
}

// ---- JSON diff --------------------------------------------------------------

export type DiffKind = "added" | "removed" | "changed";
export interface DiffEntry {
  kind: DiffKind;
  path: string;
  from?: unknown;
  to?: unknown;
}

function isObj(v: unknown): v is Record<string, unknown> {
  return !!v && typeof v === "object" && !Array.isArray(v);
}

function diffValues(a: unknown, b: unknown, path: string, out: DiffEntry[]): void {
  if (a === b) return;
  if (isObj(a) && isObj(b)) {
    const keys = new Set([...Object.keys(a), ...Object.keys(b)]);
    for (const k of [...keys].sort()) {
      const childPath = path ? `${path}.${k}` : k;
      if (!(k in a)) out.push({ kind: "added", path: childPath, to: b[k] });
      else if (!(k in b)) out.push({ kind: "removed", path: childPath, from: a[k] });
      else diffValues(a[k], b[k], childPath, out);
    }
    return;
  }
  if (Array.isArray(a) && Array.isArray(b)) {
    const len = Math.max(a.length, b.length);
    for (let i = 0; i < len; i++) {
      const childPath = `${path}[${i}]`;
      if (i >= a.length) out.push({ kind: "added", path: childPath, to: b[i] });
      else if (i >= b.length) out.push({ kind: "removed", path: childPath, from: a[i] });
      else diffValues(a[i], b[i], childPath, out);
    }
    return;
  }
  out.push({ kind: "changed", path: path || "(root)", from: a, to: b });
}

/** Structural diff of two JSON documents. */
export function diffJson(leftText: string, rightText: string): DiffEntry[] {
  const a = parseJson(leftText);
  const b = parseJson(rightText);
  const out: DiffEntry[] = [];
  diffValues(a, b, "", out);
  return out;
}
