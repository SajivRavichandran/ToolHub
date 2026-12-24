// SHA-2 hashing of text or raw bytes via Web Crypto (crypto.subtle). Async/pure.

export type HashAlgo = "SHA-256" | "SHA-384" | "SHA-512";

export const HASH_ALGOS: HashAlgo[] = ["SHA-256", "SHA-384", "SHA-512"];

function toHex(buf: ArrayBuffer): string {
  const bytes = new Uint8Array(buf);
  let out = "";
  for (const b of bytes) out += b.toString(16).padStart(2, "0");
  return out;
}

/** Hash raw bytes, returning a lowercase hex digest. */
export async function hashBytes(
  data: ArrayBuffer | Uint8Array,
  algo: HashAlgo = "SHA-256",
): Promise<string> {
  const buf = data instanceof Uint8Array ? data : new Uint8Array(data);
  const digest = await crypto.subtle.digest(algo, buf);
  return toHex(digest);
}

/** Hash a UTF-8 string, returning a lowercase hex digest. */
export async function hashText(
  text: string,
  algo: HashAlgo = "SHA-256",
): Promise<string> {
  return hashBytes(new TextEncoder().encode(text), algo);
}

/** Hash the same input with every algorithm at once. */
export async function hashAll(
  data: ArrayBuffer | Uint8Array,
): Promise<Record<HashAlgo, string>> {
  const entries = await Promise.all(
    HASH_ALGOS.map(async (a) => [a, await hashBytes(data, a)] as const),
  );
  return Object.fromEntries(entries) as Record<HashAlgo, string>;
}
