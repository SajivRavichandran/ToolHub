// Pure XML pretty-printer / minifier / well-formedness checker. No DOMParser,
// so it is identical in the browser and in Node tests. Not a full XML 1.0
// validator — it checks tag balance and basic structure.

type TokenType =
  | "open"
  | "close"
  | "selfclose"
  | "text"
  | "comment"
  | "cdata"
  | "pi"
  | "doctype";

interface Token {
  type: TokenType;
  raw: string;
  name?: string; // for open/close/selfclose
}

export class XmlError extends Error {}

function tagName(raw: string): string {
  const m = raw.match(/^<\/?\s*([^\s/>]+)/);
  return m ? m[1] : "";
}

function tokenize(xml: string): Token[] {
  const tokens: Token[] = [];
  let i = 0;
  const n = xml.length;
  while (i < n) {
    if (xml[i] === "<") {
      if (xml.startsWith("<!--", i)) {
        const end = xml.indexOf("-->", i + 4);
        if (end === -1) throw new XmlError("Unterminated comment (<!-- …).");
        tokens.push({ type: "comment", raw: xml.slice(i, end + 3) });
        i = end + 3;
      } else if (xml.startsWith("<![CDATA[", i)) {
        const end = xml.indexOf("]]>", i + 9);
        if (end === -1) throw new XmlError("Unterminated CDATA section.");
        tokens.push({ type: "cdata", raw: xml.slice(i, end + 3) });
        i = end + 3;
      } else if (xml.startsWith("<?", i)) {
        const end = xml.indexOf("?>", i + 2);
        if (end === -1) throw new XmlError("Unterminated processing instruction (<? …).");
        tokens.push({ type: "pi", raw: xml.slice(i, end + 2) });
        i = end + 2;
      } else if (xml.startsWith("<!", i)) {
        const end = xml.indexOf(">", i + 2);
        if (end === -1) throw new XmlError("Unterminated declaration (<! …).");
        tokens.push({ type: "doctype", raw: xml.slice(i, end + 1) });
        i = end + 1;
      } else {
        // Ordinary tag — find the closing '>' not inside a quoted attribute.
        let j = i + 1;
        let quote: string | null = null;
        while (j < n) {
          const c = xml[j];
          if (quote) {
            if (c === quote) quote = null;
          } else if (c === '"' || c === "'") {
            quote = c;
          } else if (c === ">") {
            break;
          }
          j++;
        }
        if (j >= n) throw new XmlError("Unterminated tag (missing '>').");
        const raw = xml.slice(i, j + 1);
        const isClose = raw.startsWith("</");
        const isSelf = /\/\s*>$/.test(raw);
        tokens.push({
          type: isClose ? "close" : isSelf ? "selfclose" : "open",
          raw,
          name: tagName(raw),
        });
        i = j + 1;
      }
    } else {
      const next = xml.indexOf("<", i);
      const end = next === -1 ? n : next;
      tokens.push({ type: "text", raw: xml.slice(i, end) });
      i = end;
    }
  }
  return tokens;
}

/** Check tag balance; throws XmlError on the first problem. */
export function validateXml(xml: string): true {
  const tokens = tokenize(xml);
  const stack: string[] = [];
  for (const t of tokens) {
    if (t.type === "open") stack.push(t.name!);
    else if (t.type === "close") {
      if (stack.length === 0)
        throw new XmlError(`Unexpected closing tag </${t.name}> — nothing is open.`);
      const top = stack.pop();
      if (top !== t.name)
        throw new XmlError(`Mismatched tag: expected </${top}> but found </${t.name}>.`);
    }
  }
  if (stack.length) throw new XmlError(`Unclosed tag <${stack[stack.length - 1]}>.`);
  return true;
}

/** Pretty-print XML with the given indent. Validates structure first. */
export function formatXml(xml: string, indentSize = 2): string {
  validateXml(xml);
  const tokens = tokenize(xml).filter(
    (t) => !(t.type === "text" && t.raw.trim() === ""),
  );
  const pad = (d: number) => " ".repeat(indentSize * d);
  const out: string[] = [];
  let depth = 0;

  for (let k = 0; k < tokens.length; k++) {
    const t = tokens[k];
    if (t.type === "open") {
      // Leaf shortcut: <tag>text</tag> on one line.
      const next = tokens[k + 1];
      const after = tokens[k + 2];
      if (
        next &&
        next.type === "text" &&
        after &&
        after.type === "close" &&
        after.name === t.name
      ) {
        out.push(`${pad(depth)}${t.raw}${next.raw.trim()}${after.raw}`);
        k += 2;
        continue;
      }
      out.push(`${pad(depth)}${t.raw}`);
      depth++;
    } else if (t.type === "close") {
      depth = Math.max(0, depth - 1);
      out.push(`${pad(depth)}${t.raw}`);
    } else if (t.type === "text") {
      out.push(`${pad(depth)}${t.raw.trim()}`);
    } else {
      out.push(`${pad(depth)}${t.raw}`);
    }
  }
  return out.join("\n");
}

/** Collapse inter-tag whitespace to produce a single compact line. */
export function minifyXml(xml: string): string {
  validateXml(xml);
  return tokenize(xml)
    .map((t) => (t.type === "text" ? (t.raw.trim() === "" ? "" : t.raw.trim()) : t.raw))
    .join("");
}
