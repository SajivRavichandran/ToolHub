# ToolHub Overlay (Tauri 2 desktop shell)

A frameless, transparent, always-on-top window for Windows 10/11 that lives as a
small **acrylic pill** docked top-centre on the monitor under your cursor and
**expands to the full ToolHub UI on hover**, collapsing when you leave.

It does **not** reimplement ToolHub — it embeds your existing local server at
`http://localhost:3000` (the one that already auto-starts at logon). So the Next
server must be running for the tools to work; the overlay shows a "connecting / retry"
card when it isn't.

## Features

| Spec | How |
| --- | --- |
| Frameless, transparent, always-on-top | `tauri.conf.json` window: `decorations:false`, `transparent:true`, `alwaysOnTop:true`, `shadow:false` |
| Acrylic pill | `window-vibrancy` `apply_acrylic` + frosted CSS on the pill/panel |
| Docked top-centre on the monitor under the cursor | `dock_to_cursor_monitor()` picks the monitor containing the cursor and centres the window |
| Expand on hover / collapse on leave | Rust polling loop hit-tests the cursor against the pill/panel rects and emits `overlay:state` |
| Click-through on transparent areas | loop toggles `set_ignore_cursor_events()` based on whether the cursor is over the opaque region |
| Global hotkey to pin open | `Ctrl+Shift+Space` → `tauri-plugin-global-shortcut` → `toggle_pin` |
| Tray icon | `TrayIconBuilder` with Show/Hide, Pin, Launch-at-login, Quit |
| Launch at login | `tauri-plugin-autostart` (enabled on first run; toggle in the tray) |
| Single instance | `tauri-plugin-single-instance` (second launch focuses the running one) |
| Auto-hide on fullscreen app | loop checks the foreground window via Win32 and hides while a fullscreen app is focused |

> **Why a Rust polling loop instead of DOM hover events?** Once a window is
> click-through (`set_ignore_cursor_events(true)`) it stops receiving mouse
> events, so the page can't tell when the cursor comes back. Polling the global
> cursor position and hit-testing it in Rust is the only reliable approach.

## Prerequisites (Windows)

1. **WebView2 runtime** — already present on this machine (ships with Win11 / Edge).
2. **Rust** (installed): `rustc`/`cargo` live in `%USERPROFILE%\.cargo\bin`.
   This was installed with `--no-modify-path`, so add that folder to PATH:
   ```powershell
   [Environment]::SetEnvironmentVariable("Path", $env:Path + ";$env:USERPROFILE\.cargo\bin", "User")
   ```
   (or prefix commands with it for one session: `$env:Path = "$env:USERPROFILE\.cargo\bin;" + $env:Path`)
3. **Visual Studio C++ Build Tools** (the MSVC linker). Install the
   **"Desktop development with C++"** workload:
   ```bash
   winget install --id Microsoft.VisualStudio.2022.BuildTools -e --override "--quiet --wait --add Microsoft.VisualStudio.Workload.VCTools --includeRecommended"
   ```
   This needs admin (approve the UAC prompt). Without it, `cargo` can't link and
   the build fails with a `link.exe not found` error.

## Run / build

From the repo root (`C:\Claude Codebase`), with `cargo` on PATH:

```bash
npm install
```

```bash
npm run desktop:dev
```

That starts the overlay in dev (it serves `desktop/` as the frontend — no bundler
needed — and compiles the Rust binary). Make sure the ToolHub server on `:3000`
is running first (it normally auto-starts at logon; otherwise `npm run start`).

To produce an installer (NSIS `.exe` in `src-tauri/target/release/bundle/`):

```bash
npm run desktop:build
```

## Project layout

```
desktop/                 the overlay frontend (pill + expanding panel + iframe)
  index.html
  shell.css              geometry mirrors the Rust constants
  shell.js               state wiring, lazy iframe load, offline/retry, pin
src-tauri/
  Cargo.toml
  build.rs
  tauri.conf.json        window flags, CSP (allows framing localhost:3000)
  capabilities/default.json
  icons/                 generated placeholder icons (npm run desktop:icons)
  src/main.rs            window/dock/acrylic/tray/hotkey/autostart/single-instance,
                         the polling loop (hit-test, click-through, fullscreen hide)
```

## Tuning

- **Window / pill / panel size**: edit the `const` block at the top of
  `src-tauri/src/main.rs` **and** the matching `:root` vars in `desktop/shell.css`
  (keep them in sync — Rust hit-tests those rectangles).
- **Hotkey**: `HOTKEY` in `main.rs`.
- **Collapse delay**: `COLLAPSE_GRACE` in `main.rs`.
- **Acrylic tint/strength**: the `apply_acrylic(&window, Some((r,g,b,a)))` call.
- **Real icons**: replace the placeholders with `npm run tauri icon path/to/1024.png`.

## Troubleshooting

- **`cargo` can't reach crates.io: `CRYPT_E_NO_REVOCATION_CHECK` / "download of
  config.json failed"** — this machine's proxy blocks the certificate-revocation
  check that cargo's TLS performs (the same thing that made us pass
  `--ssl-no-revoke` to curl). Pick one (both are a deliberate weakening of the
  revocation check, so it's your call):
  - Per-session env var: `setx` is not needed — just
    `$env:CARGO_HTTP_CHECK_REVOKE = "false"` before building, or
  - Persist it in `%USERPROFILE%\.cargo\config.toml`:
    ```toml
    [http]
    check-revoke = false
    ```
- **`error: linker 'link.exe' not found`** — the MSVC C++ Build Tools aren't
  installed (see Prerequisites #3).
- **`cargo` / `tauri` "not recognized"** — `%USERPROFILE%\.cargo\bin` isn't on
  PATH (see Prerequisites #2).
- **Overlay is blank / shows the retry card** — the ToolHub server on `:3000`
  isn't running. Start it (`npm run start`) or wait for the logon autostart.

## Notes / limitations

- This build **attaches** to the `:3000` server; it is not a self-contained
  installer. (A bundled-sidecar variant that launches its own Next server is a
  larger change — ask if you want it.)
- `transparent:true` + acrylic is Windows-specific; the crate has non-Windows
  stubs only so it type-checks elsewhere — it's meant to ship on Windows.
