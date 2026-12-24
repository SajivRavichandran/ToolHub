// URL encode/decode, parsing, and query-string building. Pure and testable.
// Uses the platform URL / URLSearchParams and encodeURIComponent APIs.

export type UrlEncodeMode = "component" | "full";

/** Percent-encode text. "component" encodes reserved chars; "full" keeps URL structure. */
export function encodeUrl(text: string, mode: UrlEncodeMode = "component"): string {
  return mode === "component" ? encodeURIComponent(text) : encodeURI(text);
}

/** Decode percent-encoded text. Throws a clear error on malformed sequences. */
export function decodeUrl(text: string): string {
  try {
    return decodeURIComponent(text);
  } catch {
    throw new Error("Malformed percent-encoding (e.g. a stray % or bad %XX).");
  }
}

export interface ParsedQueryParam {
  key: string;
  value: string;
}

export interface ParsedUrl {
  protocol: string;
  host: string;
  hostname: string;
  port: string;
  pathname: string;
  hash: string;
  origin: string;
  params: ParsedQueryParam[];
}

/** Parse an absolute URL into its parts and decoded query params. */
export function parseUrl(input: string): ParsedUrl {
  let url: URL;
  try {
    url = new URL(input.trim());
  } catch {
    throw new Error("Not a valid absolute URL (include a scheme, e.g. https://).");
  }
  const params: ParsedQueryParam[] = [];
  url.searchParams.forEach((value, key) => params.push({ key, value }));
  return {
    protocol: url.protocol,
    host: url.host,
    hostname: url.hostname,
    port: url.port,
    pathname: url.pathname,
    hash: url.hash,
    origin: url.origin,
    params,
  };
}

/**
 * Build a query string from key/value pairs (blank keys are skipped). Returns
 * the string WITHOUT a leading "?". With `base`, returns a full URL.
 */
export function buildQuery(
  pairs: ParsedQueryParam[],
  base?: string,
): string {
  const sp = new URLSearchParams();
  for (const { key, value } of pairs) {
    if (key.trim() === "") continue;
    sp.append(key, value);
  }
  const qs = sp.toString();
  if (base && base.trim()) {
    const sep = base.includes("?") ? "&" : "?";
    return qs ? `${base}${sep}${qs}` : base;
  }
  return qs;
}
