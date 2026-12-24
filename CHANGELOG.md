# Changelog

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
