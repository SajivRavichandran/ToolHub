// Random secret / password generation and RFC 6238 TOTP, via Web Crypto.
// getRandomValues for randomness; crypto.subtle HMAC for TOTP. Pure-ish
// (reads crypto); testable with the RFC vectors.

export type SecretFormat = "hex" | "base64" | "base64url" | "password";

export interface PasswordOptions {
  length: number;
  lower: boolean;
  upper: boolean;
  digits: boolean;
  symbols: boolean;
}

function randomBytes(n: number): Uint8Array {
  const b = new Uint8Array(n);
  crypto.getRandomValues(b);
  return b;
}

function toHex(bytes: Uint8Array): string {
  let s = "";
  for (const b of bytes) s += b.toString(16).padStart(2, "0");
  return s;
}

function toBase64(bytes: Uint8Array): string {
  let bin = "";
  bytes.forEach((b) => (bin += String.fromCharCode(b)));
  return btoa(bin);
}

/** Uniform integer in [0, max) via rejection sampling. */
function randomInt(max: number): number {
  const limit = Math.floor(256 / max) * max;
  let x = 0;
  do {
    x = randomBytes(1)[0];
  } while (x >= limit);
  return x % max;
}

const SYMBOLS = "!@#$%^&*()-_=+[]{};:,.<>?";

export function generatePassword(opts: PasswordOptions): string {
  let charset = "";
  if (opts.lower) charset += "abcdefghijklmnopqrstuvwxyz";
  if (opts.upper) charset += "ABCDEFGHIJKLMNOPQRSTUVWXYZ";
  if (opts.digits) charset += "0123456789";
  if (opts.symbols) charset += SYMBOLS;
  if (!charset) throw new Error("Select at least one character set.");
  const len = Math.max(1, Math.min(256, Math.floor(opts.length) || 1));
  let out = "";
  for (let i = 0; i < len; i++) out += charset[randomInt(charset.length)];
  return out;
}

/** Generate a random secret in the requested encoding. */
export function generateSecret(format: SecretFormat, byteLength = 32): string {
  const n = Math.max(1, Math.min(1024, Math.floor(byteLength) || 32));
  const bytes = randomBytes(n);
  switch (format) {
    case "hex":
      return toHex(bytes);
    case "base64":
      return toBase64(bytes);
    case "base64url":
      return toBase64(bytes).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
    default:
      throw new Error("Use generatePassword for the password format.");
  }
}

// ---- TOTP (RFC 6238) --------------------------------------------------------

const B32_ALPHABET = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";

/** Decode a base32 (RFC 4648) secret, ignoring spaces and padding. */
export function base32Decode(input: string): Uint8Array {
  const clean = input.toUpperCase().replace(/=+$/g, "").replace(/\s+/g, "");
  let bits = 0;
  let value = 0;
  const out: number[] = [];
  for (const ch of clean) {
    const idx = B32_ALPHABET.indexOf(ch);
    if (idx === -1) throw new Error(`Invalid base32 character: "${ch}"`);
    value = (value << 5) | idx;
    bits += 5;
    if (bits >= 8) {
      bits -= 8;
      out.push((value >>> bits) & 0xff);
    }
  }
  return Uint8Array.from(out);
}

export type TotpAlgo = "SHA-1" | "SHA-256" | "SHA-512";

async function hmac(
  keyBytes: Uint8Array,
  msg: Uint8Array,
  algo: TotpAlgo,
): Promise<Uint8Array> {
  const key = await crypto.subtle.importKey(
    "raw",
    keyBytes,
    { name: "HMAC", hash: algo },
    false,
    ["sign"],
  );
  const sig = await crypto.subtle.sign("HMAC", key, msg);
  return new Uint8Array(sig);
}

/** HOTP for a specific counter (used by TOTP). */
export async function hotp(
  keyBytes: Uint8Array,
  counter: number,
  digits = 6,
  algo: TotpAlgo = "SHA-1",
): Promise<string> {
  const msg = new Uint8Array(8);
  let c = counter;
  for (let i = 7; i >= 0; i--) {
    msg[i] = c & 0xff;
    c = Math.floor(c / 256);
  }
  const h = await hmac(keyBytes, msg, algo);
  const offset = h[h.length - 1] & 0x0f;
  const bin =
    ((h[offset] & 0x7f) << 24) |
    ((h[offset + 1] & 0xff) << 16) |
    ((h[offset + 2] & 0xff) << 8) |
    (h[offset + 3] & 0xff);
  return (bin % 10 ** digits).toString().padStart(digits, "0");
}

export interface TotpOptions {
  digits?: number;
  step?: number; // seconds
  algo?: TotpAlgo;
  timeMs?: number; // defaults to now
}

export interface TotpResult {
  code: string;
  secondsRemaining: number;
}

/** Compute the current TOTP code and how long it stays valid. */
export async function totp(
  base32Secret: string,
  opts: TotpOptions = {},
): Promise<TotpResult> {
  const digits = opts.digits ?? 6;
  const step = opts.step ?? 30;
  const algo = opts.algo ?? "SHA-1";
  const timeMs = opts.timeMs ?? Date.now();
  const key = base32Decode(base32Secret);
  const seconds = Math.floor(timeMs / 1000);
  const counter = Math.floor(seconds / step);
  const code = await hotp(key, counter, digits, algo);
  const secondsRemaining = step - (seconds % step);
  return { code, secondsRemaining };
}
