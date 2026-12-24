// UTF-8-safe Base64 encode/decode with standard & URL-safe variants, PEM
// stripping, and direction auto-detection. Pure and testable.
//
// btoa/atob are latin1-only, so we go through TextEncoder/TextDecoder for
// correct Unicode handling.

export type B64Variant = "standard" | "urlsafe";
export type B64Mode = "auto" | "encode" | "decode";

const B64_CHARSET = /^[A-Za-z0-9+/_=-]*$/;

export function encodeBase64(
  text: string,
  variant: B64Variant = "standard",
): string {
  const bytes = new TextEncoder().encode(text);
  let binary = "";
  bytes.forEach((b) => (binary += String.fromCharCode(b)));
  let out = btoa(binary);
  if (variant === "urlsafe") {
    out = out.replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
  }
  return out;
}

/** Remove PEM armor (BEGIN/END lines) and all whitespace. */
export function stripPem(s: string): string {
  return s
    .replace(/-----BEGIN[^-]+-----/g, "")
    .replace(/-----END[^-]+-----/g, "")
    .replace(/\s+/g, "");
}

/**
 * Decode standard OR URL-safe Base64 to a UTF-8 string. Whitespace is ignored;
 * with `pemStrip`, PEM armor is removed first. Throws a clear error on bad
 * input or non-UTF-8 bytes.
 */
export function decodeBase64(
  input: string,
  opts: { pemStrip?: boolean } = {},
): string {
  let s = opts.pemStrip ? stripPem(input) : input.replace(/\s+/g, "");
  // Normalise URL-safe alphabet to standard, then pad.
  s = s.replace(/-/g, "+").replace(/_/g, "/");
  const padNeeded = s.length % 4;
  if (padNeeded === 1) {
    throw new Error("Not valid Base64 (incorrect length).");
  }
  if (padNeeded) s += "=".repeat(4 - padNeeded);

  let binary: string;
  try {
    binary = atob(s);
  } catch {
    throw new Error("Not valid Base64 (unexpected characters).");
  }
  const bytes = Uint8Array.from(binary, (c) => c.charCodeAt(0));
  try {
    return new TextDecoder("utf-8", { fatal: true }).decode(bytes);
  } catch {
    throw new Error("Decoded bytes are not valid UTF-8 text.");
  }
}

/** True if every (non-whitespace) char is in the Base64 / URL-safe alphabet. */
export function isBase64Charset(input: string, pemStrip = false): boolean {
  const s = pemStrip ? stripPem(input) : input.replace(/\s+/g, "");
  return s.length > 0 && B64_CHARSET.test(s);
}

/**
 * Guess whether the input should be decoded (it is valid Base64 text) or
 * encoded (anything else). Plain words that aren't valid Base64 encode.
 */
export function autoDetectMode(
  input: string,
  pemStrip = false,
): "encode" | "decode" {
  if (!input.trim()) return "encode";
  if (!isBase64Charset(input, pemStrip)) return "encode";
  try {
    decodeBase64(input, { pemStrip });
    return "decode";
  } catch {
    return "encode";
  }
}
