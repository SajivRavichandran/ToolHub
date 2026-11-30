// Prevent a console window on Windows release builds.
#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

//! ToolHub Overlay — a frameless, transparent, always-on-top window that lives
//! as a small acrylic pill docked top-centre on the monitor under the cursor and
//! expands to the full ToolHub web UI (served by the local Next.js server on
//! :3000) on hover.
//!
//! Almost all behaviour is driven by a single polling loop in Rust
//! (`spawn_overlay_loop`) rather than DOM events, because once a window is made
//! click-through (`set_ignore_cursor_events(true)`) it stops receiving mouse
//! events — so the only reliable way to know when the cursor returns to an
//! opaque region is to poll the global cursor position and hit-test it against
//! the pill/panel rectangles ourselves.

use std::sync::{
    atomic::{AtomicBool, AtomicI64, Ordering},
    Arc, Mutex,
};
use std::time::{Duration, Instant};

use serde::Serialize;
use tauri::{
    menu::{CheckMenuItemBuilder, MenuBuilder, MenuItemBuilder, PredefinedMenuItem},
    tray::{MouseButton, MouseButtonState, TrayIconBuilder, TrayIconEvent},
    AppHandle, Emitter, Manager, PhysicalPosition, PhysicalSize, WebviewWindow,
};
use tauri_plugin_autostart::ManagerExt;
use tauri_plugin_global_shortcut::ShortcutState;
use window_vibrancy::apply_acrylic;

// ---------------------------------------------------------------------------
// Geometry (logical pixels). The frontend CSS in desktop/shell.css mirrors
// these exact values so the opaque pill/panel line up with the hit-test rects.
// ---------------------------------------------------------------------------
const WINDOW_W: f64 = 920.0;
const WINDOW_H: f64 = 720.0;
const TOP_GAP: f64 = 8.0; // gap between the screen top and the window/pill

const PILL_W: f64 = 248.0;
const PILL_H: f64 = 44.0;
const PILL_X: f64 = (WINDOW_W - PILL_W) / 2.0;
const PILL_Y: f64 = TOP_GAP;

const PANEL_W: f64 = 900.0;
const PANEL_H: f64 = 700.0;
const PANEL_X: f64 = (WINDOW_W - PANEL_W) / 2.0;
const PANEL_Y: f64 = TOP_GAP;

const POLL_INTERVAL: Duration = Duration::from_millis(24);
const COLLAPSE_GRACE: Duration = Duration::from_millis(280);
const HOTKEY: &str = "Ctrl+Shift+Space";
const WINDOW_LABEL: &str = "overlay";

/// Shared overlay state, read and written by the polling loop, commands, the
/// tray and the global hotkey.
#[derive(Default)]
struct Overlay {
    pinned: bool,
    expanded: bool,
    hidden_for_fullscreen: bool,
    /// Last `set_ignore_cursor_events` value we applied (to avoid redundant calls).
    ignoring: Option<bool>,
    /// When the cursor first left the panel while expanded (for the collapse grace).
    outside_since: Option<Instant>,
    /// Top-left physical origin of the monitor the window is currently docked on.
    dock_origin: Option<(i32, i32)>,
}

type SharedOverlay = Arc<Mutex<Overlay>>;

/// Payload mirrored to the frontend whenever expanded/pinned changes.
#[derive(Clone, Serialize)]
struct StatePayload {
    expanded: bool,
    pinned: bool,
}

/// HWND of our own overlay window, stored as an i64 so it is `Send` for the loop.
static OUR_HWND: AtomicI64 = AtomicI64::new(0);
static LOOP_STARTED: AtomicBool = AtomicBool::new(false);

fn main() {
    tauri::Builder::default()
        // Single instance MUST be the first plugin registered.
        .plugin(tauri_plugin_single_instance::init(|app, _argv, _cwd| {
            if let Some(w) = app.get_webview_window(WINDOW_LABEL) {
                let _ = w.show();
                let _ = w.set_focus();
            }
        }))
        .plugin(
            tauri_plugin_global_shortcut::Builder::new()
                .with_handler(|app, _shortcut, event| {
                    if event.state() == ShortcutState::Pressed {
                        toggle_pin(app);
                    }
                })
                .build(),
        )
        .plugin(tauri_plugin_autostart::init(
            tauri_plugin_autostart::MacosLauncher::LaunchAgent,
            Some(vec![]),
        ))
        .manage(SharedOverlay::default())
        .invoke_handler(tauri::generate_handler![cmd_toggle_pin, cmd_quit])
        .setup(|app| {
            let handle = app.handle().clone();
            let window = handle
                .get_webview_window(WINDOW_LABEL)
                .expect("overlay window missing");

            // Remember our own HWND for fullscreen self-exclusion.
            #[cfg(windows)]
            if let Ok(hwnd) = window.hwnd() {
                OUR_HWND.store(hwnd.0 as i64, Ordering::SeqCst);
            }

            // Subtle acrylic blur behind the whole (transparent) window. The pill
            // and panel are drawn on top in CSS; the surround stays click-through.
            let _ = apply_acrylic(&window, Some((16, 16, 20, 90)));

            // Dock top-centre on the monitor under the cursor, then reveal.
            dock_to_cursor_monitor(&window);
            let _ = window.show();
            let _ = window.set_ignore_cursor_events(true);

            // Register the pin hotkey.
            if let Err(e) = app.global_shortcut().register(HOTKEY) {
                eprintln!("failed to register hotkey {HOTKEY}: {e}");
            }

            // Enable launch-at-login (idempotent).
            let _ = app.autolaunch().enable();

            build_tray(&handle)?;
            spawn_overlay_loop(handle);
            Ok(())
        })
        .run(tauri::generate_context!())
        .expect("error while running ToolHub Overlay");
}

// ---------------------------------------------------------------------------
// Commands
// ---------------------------------------------------------------------------
#[tauri::command]
fn cmd_toggle_pin(app: AppHandle) {
    toggle_pin(&app);
}

#[tauri::command]
fn cmd_quit(app: AppHandle) {
    app.exit(0);
}

// ---------------------------------------------------------------------------
// State helpers
// ---------------------------------------------------------------------------
fn emit_state(app: &AppHandle, expanded: bool, pinned: bool) {
    let _ = app.emit("overlay:state", StatePayload { expanded, pinned });
}

fn toggle_pin(app: &AppHandle) {
    let state = app.state::<SharedOverlay>();
    let (expanded, pinned) = {
        let mut o = state.lock().unwrap();
        o.pinned = !o.pinned;
        if o.pinned {
            o.expanded = true;
            o.outside_since = None;
        }
        (o.expanded, o.pinned)
    };
    if let Some(w) = app.get_webview_window(WINDOW_LABEL) {
        if pinned {
            let _ = w.show();
            let _ = w.set_ignore_cursor_events(false);
            let _ = w.set_focus();
        }
    }
    set_ignoring(app, false);
    emit_state(app, expanded, pinned);
}

/// Apply `set_ignore_cursor_events` only when it actually changes.
fn set_ignoring(app: &AppHandle, ignore: bool) {
    let state = app.state::<SharedOverlay>();
    let mut o = state.lock().unwrap();
    if o.ignoring != Some(ignore) {
        o.ignoring = Some(ignore);
        drop(o);
        if let Some(w) = app.get_webview_window(WINDOW_LABEL) {
            let _ = w.set_ignore_cursor_events(ignore);
        }
    }
}

// ---------------------------------------------------------------------------
// Monitors / docking
// ---------------------------------------------------------------------------
struct MonitorRect {
    x: i32,
    y: i32,
    w: i32,
    h: i32,
    scale: f64,
}

/// Find the monitor whose bounds contain the given physical point.
fn monitor_at(window: &WebviewWindow, px: i32, py: i32) -> Option<MonitorRect> {
    let monitors = window.available_monitors().ok()?;
    let mut fallback: Option<MonitorRect> = None;
    for m in monitors {
        let pos = m.position();
        let size = m.size();
        let rect = MonitorRect {
            x: pos.x,
            y: pos.y,
            w: size.width as i32,
            h: size.height as i32,
            scale: m.scale_factor(),
        };
        let inside = px >= rect.x && px < rect.x + rect.w && py >= rect.y && py < rect.y + rect.h;
        if inside {
            return Some(rect);
        }
        if fallback.is_none() {
            fallback = Some(rect);
        }
    }
    fallback
}

/// Position the window top-centre on the monitor currently under the cursor.
fn dock_to_cursor_monitor(window: &WebviewWindow) {
    let (cx, cy) = cursor_pos().unwrap_or((0, 0));
    let Some(mon) = monitor_at(window, cx, cy) else {
        return;
    };
    let win_w = (WINDOW_W * mon.scale).round() as i32;
    let win_h = (WINDOW_H * mon.scale).round() as i32;
    let x = mon.x + (mon.w - win_w) / 2;
    let y = mon.y + (TOP_GAP * mon.scale).round() as i32;

    let _ = window.set_size(PhysicalSize::new(win_w.max(1) as u32, win_h.max(1) as u32));
    let _ = window.set_position(PhysicalPosition::new(x, y));

    if let Some(w) = window.app_handle().get_webview_window(WINDOW_LABEL) {
        let state = w.app_handle().state::<SharedOverlay>();
        state.lock().unwrap().dock_origin = Some((mon.x, mon.y));
    }
}

/// Physical-pixel rect (left, top, right, bottom) of the pill or panel, given
/// the window's current outer position and the monitor scale.
fn rect_phys(
    win_x: i32,
    win_y: i32,
    scale: f64,
    lx: f64,
    ly: f64,
    lw: f64,
    lh: f64,
) -> (i32, i32, i32, i32) {
    let left = win_x + (lx * scale).round() as i32;
    let top = win_y + (ly * scale).round() as i32;
    let right = left + (lw * scale).round() as i32;
    let bottom = top + (lh * scale).round() as i32;
    (left, top, right, bottom)
}

fn contains(rect: (i32, i32, i32, i32), x: i32, y: i32) -> bool {
    x >= rect.0 && x < rect.2 && y >= rect.1 && y < rect.3
}

// ---------------------------------------------------------------------------
// The polling loop
// ---------------------------------------------------------------------------
fn spawn_overlay_loop(app: AppHandle) {
    if LOOP_STARTED.swap(true, Ordering::SeqCst) {
        return;
    }
    std::thread::spawn(move || loop {
        std::thread::sleep(POLL_INTERVAL);
        tick(&app);
    });
}

fn tick(app: &AppHandle) {
    let Some(window) = app.get_webview_window(WINDOW_LABEL) else {
        return;
    };

    // 1) Auto-hide while a fullscreen app owns the foreground.
    let fullscreen = foreground_is_fullscreen();
    {
        let state = app.state::<SharedOverlay>();
        let mut o = state.lock().unwrap();
        if fullscreen && !o.hidden_for_fullscreen {
            o.hidden_for_fullscreen = true;
            drop(o);
            let _ = window.hide();
            return;
        } else if !fullscreen && o.hidden_for_fullscreen {
            o.hidden_for_fullscreen = false;
            drop(o);
            dock_to_cursor_monitor(&window);
            let _ = window.show();
            return;
        } else if o.hidden_for_fullscreen {
            return;
        }
    }

    // 2) Where is the cursor, and on which monitor?
    let Some((cx, cy)) = cursor_pos() else {
        return;
    };
    let Some(mon) = monitor_at(&window, cx, cy) else {
        return;
    };

    // Snapshot state.
    let (pinned, expanded, dock_origin) = {
        let state = app.state::<SharedOverlay>();
        let o = state.lock().unwrap();
        (o.pinned, o.expanded, o.dock_origin)
    };

    // 3) Re-dock the pill to follow the cursor's monitor while collapsed.
    if !expanded && !pinned && dock_origin != Some((mon.x, mon.y)) {
        dock_to_cursor_monitor(&window);
        return; // position changed; re-evaluate next tick
    }

    // 4) Current window origin + hit rects.
    let Ok(pos) = window.outer_position() else {
        return;
    };
    let pill = rect_phys(pos.x, pos.y, mon.scale, PILL_X, PILL_Y, PILL_W, PILL_H);
    let panel = rect_phys(pos.x, pos.y, mon.scale, PANEL_X, PANEL_Y, PANEL_W, PANEL_H);

    let active = if expanded || pinned { panel } else { pill };
    let inside_active = contains(active, cx, cy);

    // 5) Click-through everywhere except the opaque active region.
    set_ignoring(app, !inside_active);

    // 6) Expand / collapse transitions.
    if !expanded {
        if contains(pill, cx, cy) {
            let state = app.state::<SharedOverlay>();
            {
                let mut o = state.lock().unwrap();
                o.expanded = true;
                o.outside_since = None;
            }
            emit_state(app, true, pinned);
        }
    } else if !pinned {
        let inside_panel = contains(panel, cx, cy);
        let state = app.state::<SharedOverlay>();
        let should_collapse = {
            let mut o = state.lock().unwrap();
            if inside_panel {
                o.outside_since = None;
                false
            } else {
                match o.outside_since {
                    None => {
                        o.outside_since = Some(Instant::now());
                        false
                    }
                    Some(since) => since.elapsed() >= COLLAPSE_GRACE,
                }
            }
        };
        if should_collapse {
            {
                let mut o = state.lock().unwrap();
                o.expanded = false;
                o.outside_since = None;
            }
            emit_state(app, false, pinned);
        }
    }
}

// ---------------------------------------------------------------------------
// Tray
// ---------------------------------------------------------------------------
fn build_tray(app: &AppHandle) -> tauri::Result<()> {
    let autostart_on = app.autolaunch().is_enabled().unwrap_or(false);

    let show = MenuItemBuilder::new("Show / hide").id("toggle").build(app)?;
    let pin = MenuItemBuilder::new("Pin open (Ctrl+Shift+Space)")
        .id("pin")
        .build(app)?;
    let autostart = CheckMenuItemBuilder::new("Launch at login")
        .id("autostart")
        .checked(autostart_on)
        .build(app)?;
    let quit = MenuItemBuilder::new("Quit ToolHub Overlay")
        .id("quit")
        .build(app)?;
    let sep = PredefinedMenuItem::separator(app)?;

    let menu = MenuBuilder::new(app)
        .items(&[&show, &pin, &autostart, &sep, &quit])
        .build()?;

    let icon = app
        .default_window_icon()
        .cloned()
        .expect("bundle icon missing");

    TrayIconBuilder::with_id("toolhub-tray")
        .icon(icon)
        .tooltip("ToolHub Overlay")
        .menu(&menu)
        .on_menu_event(|app, event| match event.id().as_ref() {
            "toggle" => toggle_visibility(app),
            "pin" => toggle_pin(app),
            "autostart" => {
                let mgr = app.autolaunch();
                let enabled = mgr.is_enabled().unwrap_or(false);
                let _ = if enabled { mgr.disable() } else { mgr.enable() };
            }
            "quit" => app.exit(0),
            _ => {}
        })
        .on_tray_icon_event(|tray, event| {
            if let TrayIconEvent::Click {
                button: MouseButton::Left,
                button_state: MouseButtonState::Up,
                ..
            } = event
            {
                toggle_visibility(tray.app_handle());
            }
        })
        .build(app)?;

    Ok(())
}

fn toggle_visibility(app: &AppHandle) {
    if let Some(w) = app.get_webview_window(WINDOW_LABEL) {
        if w.is_visible().unwrap_or(false) {
            let _ = w.hide();
        } else {
            dock_to_cursor_monitor(&w);
            let _ = w.show();
        }
    }
}

// ---------------------------------------------------------------------------
// Win32: cursor position + foreground-fullscreen detection
// ---------------------------------------------------------------------------
#[cfg(windows)]
fn cursor_pos() -> Option<(i32, i32)> {
    use windows::Win32::Foundation::POINT;
    use windows::Win32::UI::WindowsAndMessaging::GetCursorPos;
    let mut p = POINT::default();
    unsafe { GetCursorPos(&mut p).ok()? };
    Some((p.x, p.y))
}

#[cfg(windows)]
fn foreground_is_fullscreen() -> bool {
    use windows::Win32::Foundation::{HWND, RECT};
    use windows::Win32::Graphics::Gdi::{
        GetMonitorInfoW, MonitorFromWindow, MONITORINFO, MONITOR_DEFAULTTONEAREST,
    };
    use windows::Win32::UI::WindowsAndMessaging::{
        GetClassNameW, GetForegroundWindow, GetWindowRect,
    };

    unsafe {
        let fg = GetForegroundWindow();
        if fg.0.is_null() {
            return false;
        }
        // Never treat our own overlay as fullscreen.
        if fg.0 as i64 == OUR_HWND.load(Ordering::SeqCst) {
            return false;
        }
        // Ignore the desktop / shell windows (Progman, WorkerW, Shell_TrayWnd).
        let mut class_buf = [0u16; 256];
        let len = GetClassNameW(fg, &mut class_buf);
        if len > 0 {
            let class = String::from_utf16_lossy(&class_buf[..len as usize]);
            if matches!(class.as_str(), "Progman" | "WorkerW" | "Shell_TrayWnd") {
                return false;
            }
        }

        let mut wr = RECT::default();
        if GetWindowRect(fg, &mut wr).is_err() {
            return false;
        }
        let mon = MonitorFromWindow(fg, MONITOR_DEFAULTTONEAREST);
        let mut mi = MONITORINFO {
            cbSize: std::mem::size_of::<MONITORINFO>() as u32,
            ..Default::default()
        };
        if !GetMonitorInfoW(mon, &mut mi).as_bool() {
            return false;
        }
        let mr = mi.rcMonitor;
        // Foreground window covers (or exceeds) the whole monitor.
        let _ = HWND::default();
        wr.left <= mr.left && wr.top <= mr.top && wr.right >= mr.right && wr.bottom >= mr.bottom
    }
}

// Non-Windows stubs so the crate still type-checks off-Windows (it only ships on Windows).
#[cfg(not(windows))]
fn cursor_pos() -> Option<(i32, i32)> {
    None
}
#[cfg(not(windows))]
fn foreground_is_fullscreen() -> bool {
    false
}
