// Detect and mask PII / secrets in free text. Single-pass combined regex so
// each position is classified once. Pure and testable.

export type RedactType =
  | "email"
  | "creditCard"
  | "ssn"
  | "phone"
  | "ipv4"
  | "ipv6"
  | "jwt"
  | "apiKey";

export type MaskMode = "label" | "block";

export interface Redactor {
  type: RedactType;
  label: string;
  source: string; // regex source, no flags, no capture groups at top level
}

// Order matters: more specific / longer patterns first so they win in the
// alternation (regex alternation is left-to-right at a given position).
export const REDACTORS: Redactor[] = [
  {
    type: "jwt",
    label: "JWT",
    source: "eyJ[A-Za-z0-9_-]+\\.[A-Za-z0-9_-]+\\.[A-Za-z0-9_-]+",
  },
  {
    type: "email",
    label: "EMAIL",
    source: "[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\\.[A-Za-z]{2,}",
  },
  {
    type: "apiKey",
    label: "API_KEY",
    // AWS access key ids, or long hex/base64-ish secrets (>=24 chars).
    source: "AKIA[0-9A-Z]{16}|(?:sk|pk|ghp|xox[baprs])[-_][A-Za-z0-9]{16,}|[A-Za-z0-9_-]{32,}",
  },
  {
    type: "creditCard",
    label: "CARD",
    source: "\\b(?:\\d[ -]?){13,16}\\b",
  },
  {
    type: "ssn",
    label: "SSN",
    source: "\\b\\d{3}-\\d{2}-\\d{4}\\b",
  },
  {
    type: "ipv6",
    label: "IPV6",
    source: "\\b(?:[0-9a-fA-F]{1,4}:){2,7}[0-9a-fA-F]{1,4}\\b",
  },
  {
    type: "ipv4",
    label: "IPV4",
    source: "\\b(?:\\d{1,3}\\.){3}\\d{1,3}\\b",
  },
  {
    type: "phone",
    label: "PHONE",
    source: "(?:\\+?\\d{1,3}[ .-]?)?(?:\\(\\d{2,4}\\)[ .-]?)?\\d{3}[ .-]?\\d{3,4}(?:[ .-]?\\d{2,4})?",
  },
];

export interface RedactResult {
  output: string;
  counts: Record<RedactType, number>;
  total: number;
}

function emptyCounts(): Record<RedactType, number> {
  return {
    email: 0,
    creditCard: 0,
    ssn: 0,
    phone: 0,
    ipv4: 0,
    ipv6: 0,
    jwt: 0,
    apiKey: 0,
  };
}

/**
 * Redact the enabled categories from `text`. Each match is replaced with either
 * a `[LABEL]` token or a block of █ the same length as the match.
 */
export function redactText(
  text: string,
  enabled: RedactType[],
  mode: MaskMode = "label",
): RedactResult {
  const counts = emptyCounts();
  const active = REDACTORS.filter((r) => enabled.includes(r.type));
  if (active.length === 0 || !text) {
    return { output: text, counts, total: 0 };
  }
  const combined = new RegExp(
    active.map((r) => `(?<${r.type}>${r.source})`).join("|"),
    "g",
  );
  let total = 0;
  const output = text.replace(combined, (...args) => {
    const groups = args[args.length - 1] as Record<string, string | undefined>;
    const matched = args[0] as string;
    const hit = active.find((r) => groups[r.type] !== undefined);
    if (!hit) return matched;
    counts[hit.type]++;
    total++;
    return mode === "label" ? `[${hit.label}]` : "█".repeat(matched.length);
  });
  return { output, counts, total };
}
