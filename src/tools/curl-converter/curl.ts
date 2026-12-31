// Parse a `curl` command line into a structured request, then emit JavaScript
// (fetch) and Python (requests) code. Pure and testable.

export interface Header {
  name: string;
  value: string;
}

export interface ParsedCurl {
  method: string;
  url: string;
  headers: Header[];
  data: string[]; // raw data pieces (joined with & by curl)
  form: { name: string; value: string }[];
  user?: string; // basic auth "user:pass"
  asQuery: boolean; // -G / --get
}

export class CurlParseError extends Error {}

// Flags that consume the following token as their value.
const VALUE_FLAGS = new Set([
  "-X", "--request",
  "-H", "--header",
  "-d", "--data", "--data-raw", "--data-ascii", "--data-binary", "--data-urlencode",
  "--json",
  "-F", "--form",
  "-u", "--user",
  "-b", "--cookie",
  "-A", "--user-agent",
  "-e", "--referer",
  "--url",
]);

/** Split a command line into tokens, honouring quotes and line continuations. */
export function tokenize(input: string): string[] {
  const s = input.replace(/\\\r?\n/g, " "); // backslash-newline => space
  const tokens: string[] = [];
  let i = 0;
  const n = s.length;
  while (i < n) {
    while (i < n && /\s/.test(s[i])) i++;
    if (i >= n) break;
    let tok = "";
    while (i < n && !/\s/.test(s[i])) {
      const c = s[i];
      if (c === "'") {
        i++;
        while (i < n && s[i] !== "'") tok += s[i++];
        if (i >= n) throw new CurlParseError("Unterminated single quote.");
        i++; // closing '
      } else if (c === '"') {
        i++;
        while (i < n && s[i] !== '"') {
          if (s[i] === "\\" && i + 1 < n && /["\\$`]/.test(s[i + 1])) {
            tok += s[i + 1];
            i += 2;
          } else {
            tok += s[i++];
          }
        }
        if (i >= n) throw new CurlParseError("Unterminated double quote.");
        i++; // closing "
      } else if (c === "\\" && i + 1 < n) {
        tok += s[i + 1];
        i += 2;
      } else {
        tok += c;
        i++;
      }
    }
    tokens.push(tok);
  }
  return tokens;
}

/** Parse a curl command string into a structured request. */
export function parseCurl(input: string): ParsedCurl {
  const tokens = tokenize(input.trim());
  if (tokens.length === 0) throw new CurlParseError("Empty command.");
  let start = 0;
  if (tokens[0] === "curl") start = 1;

  const req: ParsedCurl = {
    method: "",
    url: "",
    headers: [],
    data: [],
    form: [],
    asQuery: false,
  };

  for (let i = start; i < tokens.length; i++) {
    const t = tokens[i];
    const takesValue = VALUE_FLAGS.has(t);
    const value = takesValue ? tokens[++i] : undefined;
    if (takesValue && value === undefined) {
      throw new CurlParseError(`Flag ${t} expects a value.`);
    }

    switch (t) {
      case "-X":
      case "--request":
        req.method = value!.toUpperCase();
        break;
      case "-H":
      case "--header": {
        const idx = value!.indexOf(":");
        if (idx === -1) {
          req.headers.push({ name: value!.trim(), value: "" });
        } else {
          req.headers.push({
            name: value!.slice(0, idx).trim(),
            value: value!.slice(idx + 1).trim(),
          });
        }
        break;
      }
      case "-d":
      case "--data":
      case "--data-raw":
      case "--data-ascii":
      case "--data-binary":
      case "--data-urlencode":
        req.data.push(value!);
        break;
      case "--json":
        req.data.push(value!);
        if (!req.headers.some((h) => h.name.toLowerCase() === "content-type")) {
          req.headers.push({ name: "Content-Type", value: "application/json" });
        }
        break;
      case "-F":
      case "--form": {
        const eq = value!.indexOf("=");
        req.form.push({
          name: eq === -1 ? value! : value!.slice(0, eq),
          value: eq === -1 ? "" : value!.slice(eq + 1),
        });
        break;
      }
      case "-u":
      case "--user":
        req.user = value!;
        break;
      case "-b":
      case "--cookie":
        req.headers.push({ name: "Cookie", value: value! });
        break;
      case "-A":
      case "--user-agent":
        req.headers.push({ name: "User-Agent", value: value! });
        break;
      case "-e":
      case "--referer":
        req.headers.push({ name: "Referer", value: value! });
        break;
      case "--url":
        req.url = value!;
        break;
      case "-G":
      case "--get":
        req.asQuery = true;
        break;
      default:
        // Bare argument (not a flag) is the URL; ignore other boolean flags.
        if (!t.startsWith("-") && !req.url) req.url = t;
        break;
    }
  }

  if (!req.url) throw new CurlParseError("No URL found in the command.");

  // Resolve method: explicit wins, else POST when there is a body, else GET.
  if (!req.method) {
    req.method = req.data.length || req.form.length ? "POST" : "GET";
  }
  if (req.asQuery) req.method = "GET";
  return req;
}

function joinedData(req: ParsedCurl): string {
  return req.data.join("&");
}

function urlWithQuery(req: ParsedCurl): string {
  if (req.asQuery && req.data.length) {
    const sep = req.url.includes("?") ? "&" : "?";
    return req.url + sep + joinedData(req);
  }
  return req.url;
}

function headersObject(req: ParsedCurl): Header[] {
  const headers = [...req.headers];
  if (req.user) {
    // Represented symbolically; code generators expand it per language.
    headers.push({ name: "Authorization", value: `Basic <${req.user}>` });
  }
  return headers;
}

/** Generate JavaScript fetch() code. */
export function toFetch(req: ParsedCurl): string {
  const url = urlWithQuery(req);
  const headerPairs = req.headers.map(
    (h) => `    ${JSON.stringify(h.name)}: ${JSON.stringify(h.value)},`,
  );
  if (req.user) {
    headerPairs.push(
      `    "Authorization": "Basic " + btoa(${JSON.stringify(req.user)}),`,
    );
  }

  const opts: string[] = [`  method: ${JSON.stringify(req.method)},`];
  if (headerPairs.length) {
    opts.push(`  headers: {\n${headerPairs.join("\n")}\n  },`);
  }
  if (req.form.length) {
    const lines = req.form.map(
      (f) => `  form.append(${JSON.stringify(f.name)}, ${JSON.stringify(f.value)});`,
    );
    const pre = `const form = new FormData();\n${lines.join("\n")}\n\n`;
    opts.push(`  body: form,`);
    return (
      pre +
      `const res = await fetch(${JSON.stringify(url)}, {\n${opts.join("\n")}\n});\n` +
      `const data = await res.json();`
    );
  }
  if (!req.asQuery && req.data.length) {
    opts.push(`  body: ${JSON.stringify(joinedData(req))},`);
  }
  return (
    `const res = await fetch(${JSON.stringify(url)}, {\n${opts.join("\n")}\n});\n` +
    `const data = await res.json();`
  );
}

function pyStr(s: string): string {
  return JSON.stringify(s); // valid Python string literal for plain text
}

/** Generate Python requests code. */
export function toPython(req: ParsedCurl): string {
  const url = urlWithQuery(req);
  const lines: string[] = ["import requests", ""];

  if (req.headers.length) {
    lines.push("headers = {");
    for (const h of req.headers) lines.push(`    ${pyStr(h.name)}: ${pyStr(h.value)},`);
    lines.push("}");
  }
  if (req.form.length) {
    lines.push("files = {");
    for (const f of req.form) lines.push(`    ${pyStr(f.name)}: (None, ${pyStr(f.value)}),`);
    lines.push("}");
  } else if (!req.asQuery && req.data.length) {
    lines.push(`data = ${pyStr(joinedData(req))}`);
  }

  const args: string[] = [pyStr(url)];
  if (req.headers.length) args.push("headers=headers");
  if (req.form.length) args.push("files=files");
  else if (!req.asQuery && req.data.length) args.push("data=data");
  if (req.user) {
    const [u, ...rest] = req.user.split(":");
    args.push(`auth=(${pyStr(u)}, ${pyStr(rest.join(":"))})`);
  }

  const fn = req.method.toLowerCase();
  const method = ["get", "post", "put", "delete", "patch", "head", "options"].includes(fn)
    ? fn
    : `request(${pyStr(req.method)}, `;
  if (method.startsWith("request")) {
    lines.push("", `response = requests.${method}${args.join(", ")})`);
  } else {
    lines.push("", `response = requests.${method}(${args.join(", ")})`);
  }
  lines.push("print(response.json())");
  return lines.join("\n");
}

export { headersObject };
