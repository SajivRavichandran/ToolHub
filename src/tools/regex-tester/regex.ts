// Regex testing helpers built on the platform RegExp. Pure and testable.

export interface RegexMatch {
  index: number;
  match: string;
  groups: string[];
  namedGroups: Record<string, string>;
}

export interface RegexResult {
  matches: RegexMatch[];
  error: string | null;
}

/** Compile a RegExp, surfacing a readable error instead of throwing. */
export function compileRegex(pattern: string, flags: string): RegExp | string {
  try {
    return new RegExp(pattern, flags);
  } catch (e) {
    return (e as Error).message;
  }
}

/**
 * Run `pattern`/`flags` against `text`. Global matching is forced internally so
 * every match is returned even if the user omitted the `g` flag. Guards against
 * zero-width infinite loops.
 */
export function runRegex(pattern: string, flags: string, text: string): RegexResult {
  if (!pattern) return { matches: [], error: null };
  const gFlags = flags.includes("g") ? flags : flags + "g";
  let re: RegExp;
  try {
    re = new RegExp(pattern, gFlags);
  } catch (e) {
    return { matches: [], error: (e as Error).message };
  }

  const matches: RegexMatch[] = [];
  let m: RegExpExecArray | null;
  let guard = 0;
  while ((m = re.exec(text)) !== null) {
    matches.push({
      index: m.index,
      match: m[0],
      groups: m.slice(1).map((g) => g ?? ""),
      namedGroups: { ...(m.groups ?? {}) },
    });
    if (m.index === re.lastIndex) re.lastIndex++; // advance past zero-width
    if (++guard > 100000) break; // safety valve
  }
  return { matches, error: null };
}

/** Apply a replacement, returning the rewritten text (or an error). */
export function replaceRegex(
  pattern: string,
  flags: string,
  text: string,
  replacement: string,
): { output: string; error: string | null } {
  if (!pattern) return { output: text, error: null };
  const gFlags = flags.includes("g") ? flags : flags + "g";
  try {
    return { output: text.replace(new RegExp(pattern, gFlags), replacement), error: null };
  } catch (e) {
    return { output: "", error: (e as Error).message };
  }
}
