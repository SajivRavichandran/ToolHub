// Pure JWT decoding (no signature verification). Framework-free and testable.

export interface DecodedJwt {
  header: Record<string, unknown>;
  payload: Record<string, unknown>;
  /** Raw base64url signature segment, as-is (not verified). */
  signature: string;
  parts: { header: string; payload: string; signature: string };
}

/** Decode a base64url segment to a UTF-8 string. */
export function base64UrlToString(segment: string): string {
  const norm = segment.replace(/-/g, "+").replace(/_/g, "/");
  const pad = norm.length % 4 === 0 ? "" : "=".repeat(4 - (norm.length % 4));
  let binary: string;
  try {
    binary = atob(norm + pad);
  } catch {
    throw new Error("segment is not valid base64url");
  }
  const bytes = Uint8Array.from(binary, (c) => c.charCodeAt(0));
  return new TextDecoder("utf-8", { fatal: true }).decode(bytes);
}

/** Strip an optional "Bearer " prefix and surrounding whitespace. */
export function normalizeToken(token: string): string {
  return token.trim().replace(/^Bearer\s+/i, "").trim();
}

export function decodeJwt(token: string): DecodedJwt {
  const t = normalizeToken(token);
  if (!t) throw new Error("No token provided.");

  const parts = t.split(".");
  if (parts.length !== 3) {
    throw new Error(
      `A JWT has 3 dot-separated parts (header.payload.signature); found ${parts.length}.`,
    );
  }
  const [h, p, s] = parts;

  const header = parseJsonSegment(h, "Header", 1);
  const payload = parseJsonSegment(p, "Payload", 2);

  return {
    header,
    payload,
    signature: s,
    parts: { header: h, payload: p, signature: s },
  };
}

function parseJsonSegment(
  seg: string,
  label: string,
  index: number,
): Record<string, unknown> {
  let json: string;
  try {
    json = base64UrlToString(seg);
  } catch {
    throw new Error(`${label} (segment ${index}) is not valid base64url.`);
  }
  try {
    const obj = JSON.parse(json);
    if (obj === null || typeof obj !== "object" || Array.isArray(obj)) {
      throw new Error("not an object");
    }
    return obj as Record<string, unknown>;
  } catch {
    throw new Error(`${label} (segment ${index}) is not valid JSON.`);
  }
}

// ------------------------------------------------------------- time analysis
export type TimeStatus = "valid" | "expired" | "not-yet-valid" | "unknown";

export interface TimeClaim {
  name: "iat" | "nbf" | "exp";
  seconds: number;
  date: Date;
}

export interface TimeAnalysis {
  claims: TimeClaim[];
  status: TimeStatus;
  /** exp - now, in seconds (negative once expired). */
  expiresInSec?: number;
  /** nbf - now, in seconds (positive while not yet valid). */
  activeInSec?: number;
}

function numericClaim(payload: Record<string, unknown>, key: string): number | undefined {
  const v = payload[key];
  return typeof v === "number" && Number.isFinite(v) ? v : undefined;
}

export function analyzeTime(
  payload: Record<string, unknown>,
  nowMs: number = Date.now(),
): TimeAnalysis {
  const nowSec = Math.floor(nowMs / 1000);
  const claims: TimeClaim[] = [];
  for (const name of ["iat", "nbf", "exp"] as const) {
    const seconds = numericClaim(payload, name);
    if (seconds !== undefined) {
      claims.push({ name, seconds, date: new Date(seconds * 1000) });
    }
  }

  const exp = numericClaim(payload, "exp");
  const nbf = numericClaim(payload, "nbf");

  let status: TimeStatus = "unknown";
  if (nbf !== undefined && nbf > nowSec) status = "not-yet-valid";
  else if (exp !== undefined && exp <= nowSec) status = "expired";
  else if (exp !== undefined) status = "valid";

  return {
    claims,
    status,
    expiresInSec: exp !== undefined ? exp - nowSec : undefined,
    activeInSec: nbf !== undefined ? nbf - nowSec : undefined,
  };
}

/** Human-readable duration, e.g. 3725 -> "1h 2m 5s" (largest 2–3 units). */
export function humanizeDuration(totalSeconds: number): string {
  const s = Math.abs(Math.floor(totalSeconds));
  if (s === 0) return "0s";
  const units: [string, number][] = [
    ["d", 86400],
    ["h", 3600],
    ["m", 60],
    ["s", 1],
  ];
  const out: string[] = [];
  let rem = s;
  for (const [label, size] of units) {
    const n = Math.floor(rem / size);
    if (n > 0) {
      out.push(`${n}${label}`);
      rem -= n * size;
    }
    if (out.length === 3) break;
  }
  return out.join(" ");
}
