# Changelog

## Batch 3 — Security & integration helpers (2026-12-31)

Everything runs locally in the browser — no network calls, no uploads, no
logging or persistence of inputs. No new dependencies.

### Added

- **Text Redactor** (`redactor`) — detects and masks emails, phone numbers,
  credit cards, SSNs, IPv4/IPv6, JWTs and API keys in a single combined-regex
  pass; per-category toggles, `[LABEL]` or block `████` masking, live counts.
- **cURL Converter** (`curl-converter`) — parses a `curl` command (method, URL,
  headers, data, `--json`, `-F` form, `-u` basic auth, `-G` query, cookies) and
  emits JavaScript `fetch` and Python `requests` code. Quote- and
  continuation-aware tokenizer.
- **Secret & TOTP** (`secret-gen`) — random secrets (hex / base64 / base64url)
  and passwords (configurable character sets, rejection-sampled), plus a live
  RFC 6238 TOTP generator (base32 secret, SHA-1/256/512, 6–8 digits) with a 30s
  countdown. Verified against the RFC 6238 test vectors.
- **HTTP Reference** (`http-reference`) — searchable status-code and
  common-header reference (static data).
- **Mock JSON** (`mock-json`) — generates fake JSON in bulk from a small
  `{{token}}` template (uuid, names, email, int/float ranges, bool, date,
  lorem, pick, …); exact tokens keep their JSON type.

### Internal

- Unit tests (Vitest) for `redact`, `curl`, `secret` (incl. RFC 6238 vectors),
  and `mock` (deterministic via an injected RNG).

## Batch 2 — Data formatters & regex (2026-12-31)

Everything runs locally in the browser — no network calls, no uploads, no
logging or persistence of inputs. One new dependency: `js-yaml` (YAML has no
built-in Web API).

### Added

- **XML Formatter** (`xml-formatter`) — pretty-print, minify, and
  well-formedness check (tag balance, mismatched/unclosed tags) via a pure
  tokenizer (no DOMParser), so behaviour matches in-browser and in tests.
  Handles comments, CDATA, processing instructions, declarations, self-closing
  tags, and quoted `>` in attributes.
- **YAML ↔ JSON** (`yaml-tools`) — convert both directions and validate YAML,
  backed by `js-yaml`.
- **Regex Tester** (`regex-tester`) — live match highlighting, per-match capture
  groups (numbered and named), flag toggles (g/i/m/s/u/y), and a replace preview
  with `$1`/`$<name>` backreferences. Zero-width-match safe.

### Changed

- **JSON Formatter → JSON Tools** (`json-formatter`) — rebuilt as a tabbed tool:
  Format/Minify (now with deterministic `line:column` parse errors), Sort keys
  (recursive), Escape/Unescape, JSON → TypeScript types, and a structural JSON
  Diff. Core logic extracted to a tested `json.ts` module.

### Internal

- Unit tests (Vitest) for every new/changed module: `json`, `xml`, `yaml`,
  `regex`.

## Batch 1 — Core encoders & decoders (2026-12-24)

Developer/integration tools inspired by jellykit.org. Everything runs locally
in the browser — no network calls, no uploads, no logging or persistence of
inputs. No new dependencies (all Web APIs).

### Added

- **JWT Decoder** (`jwt-decoder`) — decode-only (no signature verification).
  Shows header, payload and claims with human-readable `exp`/`iat`/`nbf` in
  local time plus a valid / expired / not-yet-valid indicator. Strips a leading
  `Bearer `. Cross-linked with JWT Creator ("Open in Decoder →" / "Open in
  Creator →") via in-memory handoff (no persistence).
- **URL Tools** (`url-tools`) — three tabs:
  - Encode/Decode (component `encodeURIComponent` vs full-URL `encodeURI`).
  - Parse URL into protocol/host/port/path/hash and a decoded query-param table.
  - Build query string from key/value rows, optionally onto a base URL.
- **UUID Generator** (`uuid`) — v4 (random) and v7 (time-ordered), bulk count
  (1–1000), uppercase and hyphen toggles.
- **Hash (SHA-2)** (`hash`) — SHA-256/384/512 of text or a dropped/chosen file,
  via Web Crypto. Files are read as raw bytes locally and never uploaded.

### Changed

- **Base64** (`base64`) — rewritten to be UTF-8 safe with standard and URL-safe
  variants, an Auto mode that detects encode vs decode, an optional PEM-armor
  strip for decoding, and the shared Copy / Use sample / Reset controls.

### Internal

- New shared UI primitives in `src/components/tool-ui.tsx` (`CopyButton`,
  `SampleResetBar`, `ErrorNote`, `OutputPanel`, `onCtrlEnter`).
- In-memory cross-tool handoff in `src/lib/tool-handoff.ts` + an `openTool` prop
  on tool components (honors the no-persistence rule).
- Unit tests (Vitest) for all core logic: `base64`, `jwt-decode`, `url`,
  `uuid`, `hash`.
