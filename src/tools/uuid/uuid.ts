// UUID generation (v4 random + v7 time-ordered) using Web Crypto. Pure/testable.

export type UuidVersion = "v4" | "v7";

export interface UuidFormat {
  uppercase?: boolean;
  hyphens?: boolean; // default true
}

function randomBytes(n: number): Uint8Array {
  const b = new Uint8Array(n);
  crypto.getRandomValues(b);
  return b;
}

const hex: string[] = Array.from({ length: 256 }, (_, i) =>
  i.toString(16).padStart(2, "0"),
);

function bytesToUuid(b: Uint8Array): string {
  return (
    hex[b[0]] + hex[b[1]] + hex[b[2]] + hex[b[3]] + "-" +
    hex[b[4]] + hex[b[5]] + "-" +
    hex[b[6]] + hex[b[7]] + "-" +
    hex[b[8]] + hex[b[9]] + "-" +
    hex[b[10]] + hex[b[11]] + hex[b[12]] + hex[b[13]] + hex[b[14]] + hex[b[15]]
  );
}

/** RFC 4122 v4 (random). */
export function uuidV4(): string {
  if (typeof crypto.randomUUID === "function") return crypto.randomUUID();
  const b = randomBytes(16);
  b[6] = (b[6] & 0x0f) | 0x40;
  b[8] = (b[8] & 0x3f) | 0x80;
  return bytesToUuid(b);
}

/** RFC 9562 v7 (unix-ms timestamp prefix + random, time-ordered). */
export function uuidV7(nowMs: number = Date.now()): string {
  const b = randomBytes(16);
  const ts = Math.floor(nowMs);
  // 48-bit big-endian timestamp in bytes 0..5
  b[0] = (ts / 2 ** 40) & 0xff;
  b[1] = (ts / 2 ** 32) & 0xff;
  b[2] = (ts / 2 ** 24) & 0xff;
  b[3] = (ts / 2 ** 16) & 0xff;
  b[4] = (ts / 2 ** 8) & 0xff;
  b[5] = ts & 0xff;
  b[6] = (b[6] & 0x0f) | 0x70; // version 7
  b[8] = (b[8] & 0x3f) | 0x80; // variant
  return bytesToUuid(b);
}

export function formatUuid(id: string, fmt: UuidFormat = {}): string {
  let out = id;
  if (fmt.hyphens === false) out = out.replace(/-/g, "");
  if (fmt.uppercase) out = out.toUpperCase();
  return out;
}

/** Generate `count` UUIDs of the given version, formatted. */
export function generateUuids(
  version: UuidVersion,
  count: number,
  fmt: UuidFormat = {},
): string[] {
  const n = Math.max(1, Math.min(1000, Math.floor(count) || 1));
  const out: string[] = [];
  for (let i = 0; i < n; i++) {
    const raw = version === "v7" ? uuidV7() : uuidV4();
    out.push(formatUuid(raw, fmt));
  }
  return out;
}
