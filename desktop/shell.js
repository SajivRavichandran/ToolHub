// ToolHub Overlay — frontend shell logic.
//
// The Rust polling loop owns all hit-testing, click-through, hover
// expand/collapse, docking and fullscreen auto-hide. This script only:
//   • reflects state changes (expanded / pinned) emitted from Rust onto <body>,
//   • lazily loads the ToolHub web UI (http://localhost:3000) on first expand,
//   • shows an offline/retry card when the local server isn't reachable,
//   • invokes `cmd_toggle_pin` from the Pin button.

const SERVER = "http://localhost:3000";

const body = document.body;
const panel = document.getElementById("panel");
const iframe = document.getElementById("app");
const statusEl = document.getElementById("status");
const statusMsg = document.getElementById("status-msg");
const retryBtn = document.getElementById("retry");
const pinBtn = document.getElementById("pin");
const collapseBtn = document.getElementById("collapse");

// window.__TAURI__ is injected because app.withGlobalTauri = true.
const tauri = window.__TAURI__;
const invoke = tauri?.core?.invoke ?? (async () => {});
const listen = tauri?.event?.listen ?? (async () => () => {});

let appLoaded = false;
let probing = false;

/** Reflect expanded/pinned state from Rust onto the DOM. */
function applyState(expanded, pinned) {
  body.classList.toggle("expanded", !!expanded);
  body.classList.toggle("collapsed", !expanded);
  body.classList.toggle("pinned", !!pinned);
  panel.setAttribute("aria-hidden", expanded ? "false" : "true");
  if (expanded) ensureAppLoaded();
}

/** Is the local ToolHub server reachable? (opaque no-cors probe) */
async function serverUp() {
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), 2500);
  try {
    await fetch(`${SERVER}/api/health`, {
      mode: "no-cors",
      cache: "no-store",
      signal: ctrl.signal,
    });
    return true;
  } catch {
    return false;
  } finally {
    clearTimeout(t);
  }
}

function showStatus(message) {
  statusMsg.textContent = message;
  statusEl.hidden = false;
}
function hideStatus() {
  statusEl.hidden = true;
}

/** Load the iframe once the server is confirmed up; otherwise show offline. */
async function ensureAppLoaded() {
  if (appLoaded || probing) return;
  probing = true;
  showStatus("Connecting to the ToolHub server…");

  const up = await serverUp();
  if (up) {
    iframe.src = SERVER;
    iframe.addEventListener(
      "load",
      () => {
        appLoaded = true;
        hideStatus();
      },
      { once: true },
    );
    // Safety: if the load event never fires, hide the spinner anyway.
    setTimeout(() => {
      if (iframe.src) hideStatus();
    }, 4000);
  } else {
    showStatus("ToolHub server not reachable at localhost:3000.");
  }
  probing = false;
}

retryBtn.addEventListener("click", () => {
  appLoaded = false;
  ensureAppLoaded();
});

pinBtn.addEventListener("click", () => invoke("cmd_toggle_pin"));

// The collapse button just unpins; the Rust loop then collapses on leave.
collapseBtn.addEventListener("click", () => {
  if (body.classList.contains("pinned")) invoke("cmd_toggle_pin");
  body.classList.remove("expanded");
  body.classList.add("collapsed");
});

// Receive state from Rust.
listen("overlay:state", (event) => {
  const { expanded, pinned } = event.payload || {};
  applyState(expanded, pinned);
});

// Initial state: collapsed, unpinned.
applyState(false, false);
