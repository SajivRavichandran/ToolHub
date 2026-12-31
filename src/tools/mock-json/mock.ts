// Generate mock JSON from a small template. Template is JSON whose string
// values may contain {{token}} placeholders. Pure; RNG is injectable so tests
// are deterministic.

export type Rng = () => number;

const FIRST = ["Alice", "Bob", "Carol", "Dave", "Eve", "Frank", "Grace", "Heidi", "Ivan", "Judy"];
const LAST = ["Smith", "Jones", "Lee", "Patel", "Garcia", "Khan", "Nguyen", "Brown", "Wilson", "Clark"];
const CITIES = ["London", "Paris", "Tokyo", "Berlin", "Austin", "Oslo", "Lima", "Cairo", "Delhi", "Perth"];
const COMPANIES = ["Acme", "Globex", "Initech", "Umbrella", "Soylent", "Stark", "Wayne", "Hooli"];
const WORDS = ["lorem", "ipsum", "dolor", "sit", "amet", "consectetur", "adipiscing", "elit", "sed", "do"];

function pick<T>(arr: T[], rng: Rng): T {
  return arr[Math.floor(rng() * arr.length)];
}
function intIn(min: number, max: number, rng: Rng): number {
  return Math.floor(rng() * (max - min + 1)) + min;
}

function uuid(rng: Rng): string {
  const hex = "0123456789abcdef";
  let out = "";
  for (let i = 0; i < 36; i++) {
    if (i === 8 || i === 13 || i === 18 || i === 23) out += "-";
    else if (i === 14) out += "4";
    else if (i === 19) out += hex[(Math.floor(rng() * 16) & 0x3) | 0x8];
    else out += hex[Math.floor(rng() * 16)];
  }
  return out;
}

function isoDate(rng: Rng, which?: string): string {
  const now = Date.now();
  const span = 365 * 24 * 3600 * 1000;
  let t: number;
  if (which === "past") t = now - Math.floor(rng() * span);
  else if (which === "future") t = now + Math.floor(rng() * span);
  else t = now - span / 2 + Math.floor(rng() * span);
  return new Date(t).toISOString().slice(0, 10);
}

/** Resolve a single token (without braces) to a typed value. */
export function resolveToken(token: string, rng: Rng): string | number | boolean {
  const sep = token.indexOf(":");
  const name = (sep === -1 ? token : token.slice(0, sep)).trim();
  const arg = sep === -1 ? "" : token.slice(sep + 1).trim();

  switch (name) {
    case "uuid":
      return uuid(rng);
    case "firstName":
      return pick(FIRST, rng);
    case "lastName":
      return pick(LAST, rng);
    case "fullName":
    case "name":
      return `${pick(FIRST, rng)} ${pick(LAST, rng)}`;
    case "email":
      return `${pick(FIRST, rng).toLowerCase()}.${pick(LAST, rng).toLowerCase()}@example.com`;
    case "city":
      return pick(CITIES, rng);
    case "company":
      return pick(COMPANIES, rng);
    case "word":
      return pick(WORDS, rng);
    case "bool":
      return rng() < 0.5;
    case "int": {
      const [min, max] = arg.includes("..")
        ? arg.split("..").map((x) => parseInt(x, 10))
        : [0, 1000];
      return intIn(min, max, rng);
    }
    case "float": {
      const [min, max] = arg.includes("..")
        ? arg.split("..").map((x) => parseFloat(x))
        : [0, 1];
      return Math.round((rng() * (max - min) + min) * 100) / 100;
    }
    case "date":
      return isoDate(rng, arg);
    case "lorem": {
      const count = arg ? Math.max(1, parseInt(arg, 10) || 1) : 5;
      return Array.from({ length: count }, () => pick(WORDS, rng)).join(" ");
    }
    case "pick": {
      const opts = arg.split("|").map((s) => s.trim()).filter(Boolean);
      return opts.length ? pick(opts, rng) : "";
    }
    default:
      return `{{${token}}}`; // unknown token left as-is
  }
}

const EXACT = /^\{\{\s*([^}]+?)\s*\}\}$/;
const INLINE = /\{\{\s*([^}]+?)\s*\}\}/g;

function substitute(s: string, rng: Rng): string | number | boolean {
  const exact = s.match(EXACT);
  if (exact) return resolveToken(exact[1], rng); // keep the value's type
  return s.replace(INLINE, (_, tok) => String(resolveToken(tok, rng)));
}

function build(node: unknown, rng: Rng): unknown {
  if (typeof node === "string") return substitute(node, rng);
  if (Array.isArray(node)) return node.map((n) => build(n, rng));
  if (node && typeof node === "object") {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(node as Record<string, unknown>)) {
      out[k] = build(v, rng);
    }
    return out;
  }
  return node;
}

/**
 * Generate `count` records from a JSON template string. Returns pretty JSON:
 * a single object when count === 1, otherwise an array.
 */
export function generateMock(template: string, count = 1, rng: Rng = Math.random): string {
  let parsed: unknown;
  try {
    parsed = JSON.parse(template);
  } catch (e) {
    throw new Error(`Template is not valid JSON: ${(e as Error).message}`);
  }
  const n = Math.max(1, Math.min(1000, Math.floor(count) || 1));
  if (n === 1) return JSON.stringify(build(parsed, rng), null, 2);
  const arr = Array.from({ length: n }, () => build(parsed, rng));
  return JSON.stringify(arr, null, 2);
}
