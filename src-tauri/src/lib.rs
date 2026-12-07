#![recursion_limit = "256"]

mod config;
mod fullscreen;
mod input_hook;
mod privacy;
mod trash;
mod tray;

use config::{
    load_settings, normalize_keyboard_layout, normalize_keyboard_orientation, save_settings,
    set_windows_autostart, AppSettings,
};
use serde::Serialize;
use std::sync::atomic::{AtomicBool, AtomicU64, Ordering};
use std::sync::{Arc, Mutex};
use std::time::{Duration, Instant};
use tauri::{
    AppHandle, Emitter, LogicalSize, Manager, PhysicalPosition, Size, State, WebviewUrl,
    WebviewWindowBuilder,
};

pub const BASE_WIDTH: f64 = 420.0;
pub const BASE_HEIGHT: f64 = 440.0;
pub const BASE_WIDTH_108: f64 = 540.0;
pub const BASE_HEIGHT_108: f64 = 456.0;
pub const MIN_WINDOW_WIDTH: f64 = 260.0;
pub const MIN_WINDOW_HEIGHT: f64 = 410.0;

pub fn base_dimensions(layout: &str) -> (f64, f64) {
    if layout == "108" {
        (BASE_WIDTH_108, BASE_HEIGHT_108)
    } else {
        (BASE_WIDTH, BASE_HEIGHT)
    }
}

pub fn window_dimensions(layout: &str, scale: f64) -> (f64, f64) {
    let (bw, bh) = base_dimensions(layout);
    let s = scale.clamp(0.20, 1.50);
    (
        (bw * s).round().max(MIN_WINDOW_WIDTH),
        (bh * s).round().max(MIN_WINDOW_HEIGHT),
    )
}

fn resize_window_anchored_bottom_right(
    win: &tauri::WebviewWindow,
    layout: &str,
    scale: f64,
) -> Option<(i32, i32)> {
    let (new_w, new_h) = window_dimensions(layout, scale);
    let sf = win.scale_factor().unwrap_or(1.0);

    let old_pos = win.outer_position().ok();
    let old_size = win.outer_size().ok();
    let _ = win.set_size(Size::Logical(LogicalSize::new(new_w, new_h)));

    if let (Some(pos), Some(sz)) = (old_pos, old_size) {
        let new_pw = (new_w * sf).round() as i32;
        let new_ph = (new_h * sf).round() as i32;
        let new_x = (pos.x + sz.width as i32 - new_pw).max(0);
        let new_y = (pos.y + sz.height as i32 - new_ph).max(0);
        if new_x != pos.x || new_y != pos.y {
            let _ = win.set_position(PhysicalPosition::new(new_x, new_y));
        }
        return Some((new_x, new_y));
    }
    None
}

pub fn is_pet_visible(app: &AppHandle) -> bool {
    app.get_webview_window("main")
        .and_then(|w| w.is_visible().ok())
        .unwrap_or(true)
}

pub fn set_pet_visible(app: &AppHandle, visible: bool) {
    let state = app.state::<AppState>();
    state.manual_hidden.store(!visible, Ordering::Relaxed);
    if visible {
        state.fs_hidden.store(false, Ordering::Relaxed);
    }
    let on_top = state.settings.lock().unwrap().always_on_top;

    if let Some(win) = app.get_webview_window("main") {
        if visible {
            let _ = win.show();
            #[cfg(target_os = "macos")]
            configure_macos_fullscreen_overlay(&win, on_top);
            #[cfg(windows)]
            if on_top {
                win_gentle_reassert_topmost(&win);
            }
        } else {
            let _ = win.hide();
        }
    }
}

pub fn set_pet_always_on_top(app: &AppHandle, on_top: bool) {
    if let Some(win) = app.get_webview_window("main") {
        let _ = win.set_always_on_top(on_top);
        #[cfg(target_os = "macos")]
        configure_macos_fullscreen_overlay(&win, on_top);
    }
}

pub struct AppState {
    pub settings: Arc<Mutex<AppSettings>>,
    pub menu_open: Arc<AtomicBool>,
    pub dragging: Arc<AtomicBool>,
    pub paused_guard: Arc<AtomicBool>,
    pub manual_hidden: Arc<AtomicBool>,
    pub fs_hidden: Arc<AtomicBool>,
    pub throw_gen: Arc<AtomicU64>,
}

#[derive(Clone, Serialize)]
#[serde(rename_all = "camelCase")]
struct PetPhysicsEvent {
    kind: String,
}

#[derive(Clone, Serialize)]
#[serde(rename_all = "camelCase")]
struct WindowCursorInfo {
    rel_x: f64,
    rel_y: f64,
    inside_window: bool,
    over_cat: bool,
    alt_override: bool,
}

#[tauri::command]
fn get_settings(state: State<'_, AppState>) -> AppSettings {
    state.settings.lock().unwrap().clone()
}

#[tauri::command]
fn update_settings(app: AppHandle, state: State<'_, AppState>, mut patch: AppSettings) -> AppSettings {
    patch.scale = patch.scale.clamp(0.20, 1.50);
    patch.keyboard_layout = normalize_keyboard_layout(&patch.keyboard_layout);
    patch.keyboard_orientation = normalize_keyboard_orientation(&patch.keyboard_orientation);

    let (prev_autostart, prev_scale, prev_layout) = {
        let s = state.settings.lock().unwrap();
        (s.autostart, s.scale, s.keyboard_layout.clone())
    };
    if patch.autostart != prev_autostart {
        let _ = set_windows_autostart(patch.autostart);
    }

    let size_changed = (patch.scale - prev_scale).abs() > 0.005 || patch.keyboard_layout != prev_layout;
    set_pet_always_on_top(&app, patch.always_on_top);
    if let Some(win) = app.get_webview_window("main") {
        if size_changed {
            if let Some((nx, ny)) =
                resize_window_anchored_bottom_right(&win, &patch.keyboard_layout, patch.scale)
            {
                patch.x = Some(nx);
                patch.y = Some(ny);
            }
        }
    }

    {
        let mut s = state.settings.lock().unwrap();
        *s = patch.clone();
        save_settings(&s);
    }
    let _ = app.emit("kuro-settings", patch.clone());
    patch
}

#[tauri::command]
fn set_menu_open(state: State<'_, AppState>, open: bool) {
    state.menu_open.store(open, Ordering::Relaxed);
}

#[tauri::command]
fn set_dragging(state: State<'_, AppState>, dragging: bool) {
    state.dragging.store(dragging, Ordering::Relaxed);
}

#[tauri::command]
fn save_window_pos(app: AppHandle, state: State<'_, AppState>) {
    if let Some(win) = app.get_webview_window("main") {
        if let Ok(pos) = win.outer_position() {
            let mut s = state.settings.lock().unwrap();
            s.x = Some(pos.x);
            s.y = Some(pos.y);
            save_settings(&s);
        }
    }
}

#[tauri::command]
fn reset_position(app: AppHandle) {
    reset_window_position(&app);
}

#[tauri::command]
fn create_desktop_shortcut() -> Result<String, String> {
    config::create_desktop_shortcut()
}

#[tauri::command]
async fn pick_file_to_eat() -> Option<String> {
    tauri::async_runtime::spawn_blocking(trash::pick_file_to_eat)
        .await
        .ok()
        .flatten()
}

#[tauri::command]
fn move_to_recycle_bin(path: String) -> Result<(), String> {
    trash::move_to_recycle_bin(&path)
}

#[tauri::command]
fn quit_app(app: AppHandle) {
    app.exit(0);
}

#[tauri::command]
fn move_window_to(app: AppHandle, x: i32, y: i32) {
    if let Some(win) = app.get_webview_window("main") {
        let _ = win.set_position(PhysicalPosition::new(x, y));
    }
}

#[tauri::command]
fn throw_pet_window(app: AppHandle, state: State<'_, AppState>, vx: f64, vy: f64) {
    let my_gen = state.throw_gen.fetch_add(1, Ordering::SeqCst) + 1;
    let throw_gen = state.throw_gen.clone();
    let settings = state.settings.clone();
    let dragging = state.dragging.clone();

    let Some(win) = app.get_webview_window("main") else {
        return;
    };
    let Ok(pos) = win.outer_position() else {
        return;
    };
    let Ok(size) = win.outer_size() else {
        return;
    };
    let (work_left, work_top, work_right, work_bottom) = get_work_area(Some(&win));

    let _ = app.emit(
        "pet-physics",
        PetPhysicsEvent {
            kind: "falling".to_string(),
        },
    );

    let start_x = pos.x;
    let start_y = pos.y;
    let win_w = size.width as i32;
    let win_h = size.height as i32;

    std::thread::spawn(move || {
        const GRAVITY: f64 = 2200.0;
        const DT: f64 = 1.0 / 60.0;

        let mut px = start_x as f64;
        let mut py = start_y as f64;
        let mut vx = vx;
        let mut vy = vy;

        let min_x = work_left as f64;
        let max_x = (work_right - win_w).max(work_left) as f64;
        let min_y = work_top as f64;
        let max_y = (work_bottom - win_h).max(work_top) as f64;
        let mut bounces: u8 = 0;

        for _ in 0..600 {
            if throw_gen.load(Ordering::SeqCst) != my_gen || dragging.load(Ordering::Relaxed) {
                return;
            }

            vy += GRAVITY * DT;
            px += vx * DT;
            py += vy * DT;

            if px < min_x {
                px = min_x;
                vx = -vx * 0.55;
            } else if px > max_x {
                px = max_x;
                vx = -vx * 0.55;
            }

            if py < min_y {
                py = min_y;
                if vy < 0.0 {
                    vy = -vy * 0.4;
                }
            }

            if py >= max_y {
                py = max_y;
                if vy.abs() > 260.0 && bounces < 2 {
                    vy = -vy * 0.42;
                    vx *= 0.72;
                    bounces += 1;
                } else {
                    let fx = px.round() as i32;
                    let fy = py.round() as i32;
                    if let Some(w) = app.get_webview_window("main") {
                        let _ = w.set_position(PhysicalPosition::new(fx, fy));
                    }
                    {
                        let mut s = settings.lock().unwrap();
                        s.x = Some(fx);
                        s.y = Some(fy);
                        save_settings(&s);
                    }
                    let _ = app.emit(
                        "pet-physics",
                        PetPhysicsEvent {
                            kind: "landed-cry".to_string(),
                        },
                    );
                    return;
                }
            }

            if let Some(w) = app.get_webview_window("main") {
                let _ = w.set_position(PhysicalPosition::new(px.round() as i32, py.round() as i32));
            }
            std::thread::sleep(Duration::from_millis(16));
        }

        let fx = px.round() as i32;
        let fy = py.round() as i32;
        {
            let mut s = settings.lock().unwrap();
            s.x = Some(fx);
            s.y = Some(fy);
            save_settings(&s);
        }
        let _ = app.emit(
            "pet-physics",
            PetPhysicsEvent {
                kind: "landed-cry".to_string(),
            },
        );
    });
}

#[tauri::command]
fn set_edge_peek(app: AppHandle, state: State<'_, AppState>, peek: bool) {
    state.throw_gen.fetch_add(1, Ordering::SeqCst);
    let Some(win) = app.get_webview_window("main") else {
        return;
    };
    let Ok(pos) = win.outer_position() else {
        return;
    };
    let Ok(size) = win.outer_size() else {
        return;
    };
    let sf = win.scale_factor().unwrap_or(1.0);
    let (work_left, work_top, work_right, work_bottom) = get_work_area(Some(&win));
    let win_w = size.width as i32;
    let win_h = size.height as i32;

    let target_y = pos.y.clamp(work_top, (work_bottom - win_h).max(work_top));
    let target_x = if peek {
        let visible_px = (80.0 * sf).round() as i32;
        work_right - visible_px
    } else {
        let pad_px = (28.0 * sf).round() as i32;
        (work_right - win_w - pad_px).max(work_left)
    };

    let _ = win.set_position(PhysicalPosition::new(target_x, target_y));
    {
        let mut s = state.settings.lock().unwrap();
        s.x = Some(target_x);
        s.y = Some(target_y);
        save_settings(&s);
    }

    let kind = if peek { "edge-right" } else { "edge-restore" };
    let _ = app.emit(
        "pet-physics",
        PetPhysicsEvent {
            kind: kind.to_string(),
        },
    );
}

#[tauri::command]
fn spawn_crowd_clones(app: AppHandle) {
    for i in 0..6 {
        let label = format!("crowd-{}", i);
        if let Some(existing) = app.get_webview_window(&label) {
            let _ = existing.close();
        }
    }

    let main_win = app.get_webview_window("main");
    let sf = main_win
        .as_ref()
        .and_then(|w| w.scale_factor().ok())
        .unwrap_or(1.0);
    let (work_left, work_top, work_right, work_bottom) = get_work_area(main_win.as_ref());

    let clone_w_phys = (140.0 * sf).round() as i32;
    let clone_h_phys = (180.0 * sf).round() as i32;

    let (origin_x, origin_y) = if let Some(ref w) = main_win {
        if let (Ok(pos), Ok(sz)) = (w.outer_position(), w.outer_size()) {
            (
                pos.x + (sz.width as i32 - clone_w_phys) / 2,
                pos.y + (sz.height as i32 - clone_h_phys) / 2,
            )
        } else {
            (
                (work_left + work_right - clone_w_phys) / 2,
                (work_top + work_bottom - clone_h_phys) / 2,
            )
        }
    } else {
        (
            (work_left + work_right - clone_w_phys) / 2,
            (work_top + work_bottom - clone_h_phys) / 2,
        )
    };

    let avail_w = (work_right - work_left - clone_w_phys).max(100) as f64;
    let span = avail_w * 0.82;
    let start_x_base = work_left as f64 + (avail_w - span) * 0.5;
    let target_y = (work_bottom - clone_h_phys - (12.0 * sf).round() as i32).max(work_top);

    let mut targets: Vec<(String, i32, i32)> = Vec::with_capacity(6);
    for i in 0..6 {
        let label = format!("crowd-{}", i);
        let url = WebviewUrl::App(format!("crowd.html?i={}", i).into());
        if let Ok(win) = WebviewWindowBuilder::new(&app, &label, url)
            .title("crowd")
            .inner_size(140.0, 180.0)
            .decorations(false)
            .transparent(true)
            .shadow(false)
            .always_on_top(true)
            .skip_taskbar(true)
            .resizable(false)
            .focused(false)
            .focusable(false)
            .build()
        {
            let _ = win.set_ignore_cursor_events(true);
            let _ = win.set_position(PhysicalPosition::new(origin_x, origin_y));
            let tx = (start_x_base + (i as f64 / 5.0) * span).round() as i32;
            targets.push((label, tx, target_y));
        }
    }

    if targets.is_empty() {
        return;
    }

    std::thread::spawn(move || {
        let fan_steps = 30;
        for step in 1..=fan_steps {
            let t = step as f64 / fan_steps as f64;
            let ease = 1.0 - (1.0 - t).powi(3);
            for (label, tx, ty) in &targets {
                if let Some(w) = app.get_webview_window(label) {
                    let cx = origin_x as f64 + (*tx - origin_x) as f64 * ease;
                    let cy = origin_y as f64 + (*ty - origin_y) as f64 * ease;
                    let _ = w.set_position(PhysicalPosition::new(cx.round() as i32, cy.round() as i32));
                }
            }
            std::thread::sleep(Duration::from_millis(16));
        }

        std::thread::sleep(Duration::from_millis(5500));

        for (label, _, _) in &targets {
            if let Some(w) = app.get_webview_window(label) {
                let _ = w.close();
            }
        }
    });
}

pub fn apply_scale_and_save(app: &AppHandle, scale: f64) {
    let clamped = scale.clamp(0.20, 1.50);
    let state = app.state::<AppState>();
    let layout = { state.settings.lock().unwrap().keyboard_layout.clone() };
    let new_pos = app
        .get_webview_window("main")
        .and_then(|win| resize_window_anchored_bottom_right(&win, &layout, clamped));
    let updated = {
        let mut s = state.settings.lock().unwrap();
        s.scale = clamped;
        if let Some((nx, ny)) = new_pos {
            s.x = Some(nx);
            s.y = Some(ny);
        }
        save_settings(&s);
        s.clone()
    };
    let _ = app.emit("kuro-settings", updated);
}

pub fn apply_keyboard_layout_and_save(app: &AppHandle, layout: &str) {
    let normalized = normalize_keyboard_layout(layout);
    let state = app.state::<AppState>();
    let cur_scale = { state.settings.lock().unwrap().scale };
    let new_pos = app
        .get_webview_window("main")
        .and_then(|win| resize_window_anchored_bottom_right(&win, &normalized, cur_scale));
    let updated = {
        let mut s = state.settings.lock().unwrap();
        s.keyboard_layout = normalized;
        if let Some((nx, ny)) = new_pos {
            s.x = Some(nx);
            s.y = Some(ny);
        }
        save_settings(&s);
        s.clone()
    };
    let _ = app.emit("kuro-settings", updated);
}

pub fn apply_keyboard_orientation_and_save(app: &AppHandle, orientation: &str) {
    let normalized = normalize_keyboard_orientation(orientation);
    let state = app.state::<AppState>();
    let updated = {
        let mut s = state.settings.lock().unwrap();
        s.keyboard_orientation = normalized;
        save_settings(&s);
        s.clone()
    };
    let _ = app.emit("kuro-settings", updated);
}

pub fn reset_window_position(app: &AppHandle) {
    if let Some(win) = app.get_webview_window("main") {
        let size = win.outer_size().unwrap_or(tauri::PhysicalSize::new(420, 440));
        let sf = win.scale_factor().unwrap_or(1.0);
        let (target_x, target_y) = default_bottom_right_position(size.width as i32, size.height as i32, sf);
        let _ = win.set_position(PhysicalPosition::new(target_x, target_y));

        let state = app.state::<AppState>();
        let mut s = state.settings.lock().unwrap();
        s.x = Some(target_x);
        s.y = Some(target_y);
        save_settings(&s);
    }
}

#[cfg(windows)]
fn get_work_area(win: Option<&tauri::WebviewWindow>) -> (i32, i32, i32, i32) {
    use windows_sys::Win32::Foundation::RECT;
    use windows_sys::Win32::Graphics::Gdi::{
        GetMonitorInfoW, MonitorFromWindow, MONITORINFO, MONITOR_DEFAULTTONEAREST,
    };
    use windows_sys::Win32::UI::WindowsAndMessaging::{
        GetSystemMetrics, SystemParametersInfoW, SM_CXSCREEN, SM_CYSCREEN, SPI_GETWORKAREA,
    };

    unsafe {
        if let Some(w) = win {
            if let Ok(raw_hwnd) = w.hwnd() {
                let hwnd = raw_hwnd.0 as windows_sys::Win32::Foundation::HWND;
                let monitor = MonitorFromWindow(hwnd, MONITOR_DEFAULTTONEAREST);
                if !monitor.is_null() {
                    let mut mi = MONITORINFO {
                        cbSize: std::mem::size_of::<MONITORINFO>() as u32,
                        rcMonitor: RECT {
                            left: 0,
                            top: 0,
                            right: 0,
                            bottom: 0,
                        },
                        rcWork: RECT {
                            left: 0,
                            top: 0,
                            right: 0,
                            bottom: 0,
                        },
                        dwFlags: 0,
                    };
                    if GetMonitorInfoW(monitor, &mut mi) != 0 {
                        return (mi.rcWork.left, mi.rcWork.top, mi.rcWork.right, mi.rcWork.bottom);
                    }
                }
            }
        }
        let mut rect = RECT {
            left: 0,
            top: 0,
            right: 0,
            bottom: 0,
        };
        if SystemParametersInfoW(SPI_GETWORKAREA, 0, (&mut rect as *mut RECT).cast(), 0) != 0 {
            return (rect.left, rect.top, rect.right, rect.bottom);
        }
        let sw = GetSystemMetrics(SM_CXSCREEN);
        let sh = GetSystemMetrics(SM_CYSCREEN);
        (0, 0, sw, sh)
    }
}

#[cfg(not(windows))]
fn get_work_area(win: Option<&tauri::WebviewWindow>) -> (i32, i32, i32, i32) {
    if let Some(w) = win {
        if let Ok(Some(m)) = w.current_monitor() {
            let pos = m.position();
            let sz = m.size();
            return (
                pos.x,
                pos.y,
                pos.x + sz.width as i32,
                pos.y + sz.height as i32,
            );
        }
    }
    (0, 0, 1920, 1080)
}

#[cfg(windows)]
fn default_bottom_right_position(win_w: i32, win_h: i32, _scale_factor: f64) -> (i32, i32) {
    use windows_sys::Win32::UI::WindowsAndMessaging::{GetSystemMetrics, SM_CXSCREEN, SM_CYSCREEN};
    unsafe {
        let sw = GetSystemMetrics(SM_CXSCREEN);
        let sh = GetSystemMetrics(SM_CYSCREEN);
        ((sw - win_w - 28).max(20), (sh - win_h - 68).max(20))
    }
}

#[cfg(target_os = "macos")]
fn default_bottom_right_position(win_w: i32, win_h: i32, scale_factor: f64) -> (i32, i32) {
    let (sw_pt, sh_pt) = input_hook::macos_hook::main_display_size();
    let sw = (sw_pt * scale_factor).round() as i32;
    let sh = (sh_pt * scale_factor).round() as i32;
    let pad_x = (28.0 * scale_factor).round() as i32;
    let pad_y = (84.0 * scale_factor).round() as i32;
    ((sw - win_w - pad_x).max(20), (sh - win_h - pad_y).max(20))
}

#[cfg(target_os = "linux")]
fn default_bottom_right_position(win_w: i32, win_h: i32, _scale_factor: f64) -> (i32, i32) {
    let (sw, sh) = input_hook::linux_hook::primary_screen_size();
    ((sw - win_w - 28).max(20), (sh - win_h - 68).max(20))
}

#[cfg(all(not(windows), not(target_os = "macos"), not(target_os = "linux")))]
fn default_bottom_right_position(_win_w: i32, _win_h: i32, _scale_factor: f64) -> (i32, i32) {
    (900, 500)
}

#[cfg(windows)]
fn get_cursor_pos(_scale_factor: f64) -> Option<(i32, i32)> {
    use windows_sys::Win32::Foundation::POINT;
    use windows_sys::Win32::UI::WindowsAndMessaging::GetCursorPos;
    unsafe {
        let mut pt = POINT { x: 0, y: 0 };
        if GetCursorPos(&mut pt) != 0 {
            Some((pt.x, pt.y))
        } else {
            None
        }
    }
}

#[cfg(target_os = "macos")]
fn get_cursor_pos(scale_factor: f64) -> Option<(i32, i32)> {
    input_hook::macos_hook::cursor_pos_points().map(|(x, y)| {
        (
            (x * scale_factor).round() as i32,
            (y * scale_factor).round() as i32,
        )
    })
}

#[cfg(target_os = "linux")]
fn get_cursor_pos(_scale_factor: f64) -> Option<(i32, i32)> {
    input_hook::linux_hook::cursor_pos()
}

#[cfg(all(not(windows), not(target_os = "macos"), not(target_os = "linux")))]
fn get_cursor_pos(_scale_factor: f64) -> Option<(i32, i32)> {
    None
}

#[cfg(windows)]
fn win_is_click_through(win: &tauri::WebviewWindow) -> Option<bool> {
    use windows_sys::Win32::UI::WindowsAndMessaging::{
        GetWindowLongPtrW, GWL_EXSTYLE, WS_EX_TRANSPARENT,
    };
    let hwnd = win.hwnd().ok()?.0 as windows_sys::Win32::Foundation::HWND;
    let ex = unsafe { GetWindowLongPtrW(hwnd, GWL_EXSTYLE) };
    Some((ex & (WS_EX_TRANSPARENT as isize)) != 0)
}

#[cfg(windows)]
fn win_force_click_through(win: &tauri::WebviewWindow, ignore: bool) {
    use windows_sys::Win32::UI::WindowsAndMessaging::{
        GetWindowLongPtrW, SetWindowLongPtrW, SetWindowPos, GWL_EXSTYLE, SWP_FRAMECHANGED,
        SWP_NOACTIVATE, SWP_NOMOVE, SWP_NOSIZE, SWP_NOZORDER, WS_EX_LAYERED, WS_EX_TRANSPARENT,
    };
    let Ok(raw_hwnd) = win.hwnd() else {
        return;
    };
    let hwnd = raw_hwnd.0 as windows_sys::Win32::Foundation::HWND;
    unsafe {
        let ex = GetWindowLongPtrW(hwnd, GWL_EXSTYLE);
        let new_ex = if ignore {
            ex | (WS_EX_TRANSPARENT as isize) | (WS_EX_LAYERED as isize)
        } else {
            ex & !(WS_EX_TRANSPARENT as isize)
        };
        if new_ex != ex {
            SetWindowLongPtrW(hwnd, GWL_EXSTYLE, new_ex);
            let _ = SetWindowPos(
                hwnd,
                std::ptr::null_mut(),
                0,
                0,
                0,
                0,
                SWP_NOMOVE | SWP_NOSIZE | SWP_NOZORDER | SWP_NOACTIVATE | SWP_FRAMECHANGED,
            );
        }
    }
}

#[cfg(windows)]
fn win_foreground_hwnd() -> windows_sys::Win32::Foundation::HWND {
    use windows_sys::Win32::UI::WindowsAndMessaging::GetForegroundWindow;
    unsafe { GetForegroundWindow() }
}

#[cfg(windows)]
fn win_is_topmost(hwnd: windows_sys::Win32::Foundation::HWND) -> bool {
    use windows_sys::Win32::UI::WindowsAndMessaging::{
        GetWindowLongPtrW, GWL_EXSTYLE, WS_EX_TOPMOST,
    };
    if hwnd.is_null() {
        return false;
    }
    let ex = unsafe { GetWindowLongPtrW(hwnd, GWL_EXSTYLE) };
    (ex & (WS_EX_TOPMOST as isize)) != 0
}

#[cfg(windows)]
fn win_is_iconic(hwnd: windows_sys::Win32::Foundation::HWND) -> bool {
    use windows_sys::Win32::UI::WindowsAndMessaging::IsIconic;
    if hwnd.is_null() {
        return false;
    }
    unsafe { IsIconic(hwnd) != 0 }
}

#[cfg(windows)]
fn win_is_ignored_shell_window(hwnd: windows_sys::Win32::Foundation::HWND) -> bool {
    use windows_sys::Win32::UI::WindowsAndMessaging::GetClassNameW;
    let mut buf = [0u16; 64];
    let len = unsafe { GetClassNameW(hwnd, buf.as_mut_ptr(), buf.len() as i32) };
    if len <= 0 {
        return false;
    }
    let class_name = String::from_utf16_lossy(&buf[..len as usize]);
    matches!(
        class_name.as_str(),
        "Shell_TrayWnd"
            | "Shell_SecondaryTrayWnd"
            | "Progman"
            | "WorkerW"
            | "Windows.UI.Core.CoreWindow"
            | "XamlExplorerHostIslandWindow"
            | "MultitaskingViewFrame"
            | "TaskListThumbnailWnd"
    )
}

#[cfg(windows)]
fn win_rects_overlap(
    a: windows_sys::Win32::Foundation::HWND,
    b: windows_sys::Win32::Foundation::HWND,
) -> bool {
    use windows_sys::Win32::Foundation::RECT;
    use windows_sys::Win32::UI::WindowsAndMessaging::GetWindowRect;
    let mut ra = RECT { left: 0, top: 0, right: 0, bottom: 0 };
    let mut rb = RECT { left: 0, top: 0, right: 0, bottom: 0 };
    unsafe {
        if GetWindowRect(a, &mut ra) == 0 || GetWindowRect(b, &mut rb) == 0 {
            return true;
        }
    }
    ra.left < rb.right && ra.right > rb.left && ra.top < rb.bottom && ra.bottom > rb.top
}

#[cfg(windows)]
fn win_window_is_above(
    candidate: windows_sys::Win32::Foundation::HWND,
    model: windows_sys::Win32::Foundation::HWND,
) -> bool {
    use windows_sys::Win32::Foundation::{BOOL, HWND, LPARAM};
    use windows_sys::Win32::UI::WindowsAndMessaging::EnumWindows;

    if candidate.is_null() || model.is_null() || candidate == model {
        return false;
    }
    if win_is_ignored_shell_window(candidate) || !win_rects_overlap(candidate, model) {
        return false;
    }

    #[repr(C)]
    struct OrderCtx {
        candidate: HWND,
        model: HWND,
        candidate_above: bool,
    }

    unsafe extern "system" fn enum_proc(hwnd: HWND, lparam: LPARAM) -> BOOL {
        let ctx = &mut *(lparam as *mut OrderCtx);
        if hwnd == ctx.candidate {
            ctx.candidate_above = true;
            0
        } else if hwnd == ctx.model {
            0
        } else {
            1
        }
    }

    let mut ctx = OrderCtx {
        candidate,
        model,
        candidate_above: false,
    };
    unsafe {
        let _ = EnumWindows(Some(enum_proc), (&mut ctx as *mut OrderCtx) as LPARAM);
    }
    ctx.candidate_above
}

#[cfg(windows)]
pub fn win_gentle_reassert_topmost(win: &tauri::WebviewWindow) {
    use windows_sys::Win32::UI::WindowsAndMessaging::{
        SetWindowPos, HWND_TOPMOST, SWP_NOACTIVATE, SWP_NOMOVE, SWP_NOSIZE,
    };
    let Ok(raw_hwnd) = win.hwnd() else {
        return;
    };
    let hwnd = raw_hwnd.0 as windows_sys::Win32::Foundation::HWND;
    unsafe {
        let _ = SetWindowPos(
            hwnd,
            HWND_TOPMOST,
            0,
            0,
            0,
            0,
            SWP_NOMOVE | SWP_NOSIZE | SWP_NOACTIVATE,
        );
    }
}

#[cfg(windows)]
pub fn win_is_elevated() -> bool {
    use std::ffi::c_void;
    use windows_sys::Win32::Foundation::{CloseHandle, BOOL, HANDLE};
    use windows_sys::Win32::System::Threading::GetCurrentProcess;

    #[link(name = "advapi32")]
    extern "system" {
        fn OpenProcessToken(
            process_handle: HANDLE,
            desired_access: u32,
            token_handle: *mut HANDLE,
        ) -> BOOL;
        fn GetTokenInformation(
            token_handle: HANDLE,
            token_information_class: u32,
            token_information: *mut c_void,
            token_information_length: u32,
            return_length: *mut u32,
        ) -> BOOL;
    }

    const TOKEN_QUERY: u32 = 0x0008;
    const TOKEN_ELEVATION_CLASS: u32 = 20;

    #[repr(C)]
    struct TokenElevation {
        token_is_elevated: u32,
    }

    unsafe {
        let mut token: HANDLE = std::ptr::null_mut();
        if OpenProcessToken(GetCurrentProcess(), TOKEN_QUERY, &mut token) == 0 || token.is_null() {
            return false;
        }
        let mut elevation = TokenElevation { token_is_elevated: 0 };
        let mut ret_len: u32 = 0;
        let ok = GetTokenInformation(
            token,
            TOKEN_ELEVATION_CLASS,
            (&mut elevation as *mut TokenElevation).cast(),
            std::mem::size_of::<TokenElevation>() as u32,
            &mut ret_len,
        );
        let _ = CloseHandle(token);
        ok != 0 && elevation.token_is_elevated != 0
    }
}

#[cfg(windows)]
pub fn win_restart_as_admin(app: AppHandle) {
    use std::os::windows::ffi::OsStrExt;
    use windows_sys::Win32::Foundation::HWND;
    use windows_sys::Win32::UI::WindowsAndMessaging::SW_SHOWNORMAL;

    #[link(name = "shell32")]
    extern "system" {
        fn ShellExecuteW(
            hwnd: HWND,
            lp_operation: *const u16,
            lp_file: *const u16,
            lp_parameters: *const u16,
            lp_directory: *const u16,
            n_show_cmd: i32,
        ) -> isize;
    }

    let Ok(exe) = std::env::current_exe() else {
        return;
    };
    let current_pid = std::process::id();

    std::thread::spawn(move || {
        let to_wide = |s: &std::ffi::OsStr| -> Vec<u16> {
            s.encode_wide().chain(std::iter::once(0)).collect()
        };
        let verb = to_wide(std::ffi::OsStr::new("runas"));
        let file = to_wide(exe.as_os_str());
        let params_str = format!("--wait-pid {}", current_pid);
        let params = to_wide(std::ffi::OsStr::new(&params_str));
        let dir = exe.parent().map(|p| to_wide(p.as_os_str()));
        let dir_ptr = dir.as_ref().map_or(std::ptr::null(), |v| v.as_ptr());

        let result = unsafe {
            ShellExecuteW(
                std::ptr::null_mut(),
                verb.as_ptr(),
                file.as_ptr(),
                params.as_ptr(),
                dir_ptr,
                SW_SHOWNORMAL,
            )
        };
        if result > 32 {
            crate::input_hook::set_hooks_paused(true);
            app.exit(0);
        }
    });
}

#[cfg(windows)]
fn win_wait_for_previous_pid_if_requested() {
    use windows_sys::Win32::Foundation::CloseHandle;
    use windows_sys::Win32::System::Threading::{OpenProcess, WaitForSingleObject};

    const PROCESS_SYNCHRONIZE: u32 = 0x0010_0000;
    let mut args = std::env::args();
    while let Some(arg) = args.next() {
        if arg == "--wait-pid" {
            if let Some(pid_str) = args.next() {
                if let Ok(pid) = pid_str.parse::<u32>() {
                    if pid != 0 && pid != std::process::id() {
                        unsafe {
                            let handle = OpenProcess(PROCESS_SYNCHRONIZE, 0, pid);
                            if !handle.is_null() {
                                let _ = WaitForSingleObject(handle, 4000);
                                let _ = CloseHandle(handle);
                            }
                        }
                        std::thread::sleep(Duration::from_millis(150));
                    }
                }
            }
            break;
        }
    }
}

#[cfg(target_os = "macos")]
pub fn configure_macos_fullscreen_overlay(win: &tauri::WebviewWindow, always_on_top: bool) {
    use std::ffi::{c_char, c_void};
    #[link(name = "AppKit", kind = "framework")]
    extern "C" {
        static NSAppKitVersionNumber: f64;
    }
    #[link(name = "objc")]
    extern "C" {
        fn sel_registerName(name: *const c_char) -> *mut c_void;
        fn objc_msgSend();
    }
    if let Ok(raw_ns_win) = win.ns_window() {
        if raw_ns_win.is_null() {
            return;
        }
        unsafe {
            let sel_get_behavior =
                sel_registerName(b"collectionBehavior\0".as_ptr() as *const c_char);
            let sel_set_behavior =
                sel_registerName(b"setCollectionBehavior:\0".as_ptr() as *const c_char);
            let sel_set_level = sel_registerName(b"setLevel:\0".as_ptr() as *const c_char);
            let sel_set_hides =
                sel_registerName(b"setHidesOnDeactivate:\0".as_ptr() as *const c_char);

            let get_fn: extern "C" fn(*mut c_void, *mut c_void) -> usize =
                std::mem::transmute(objc_msgSend as *const ());
            let set_usize_fn: extern "C" fn(*mut c_void, *mut c_void, usize) =
                std::mem::transmute(objc_msgSend as *const ());
            let set_isize_fn: extern "C" fn(*mut c_void, *mut c_void, isize) =
                std::mem::transmute(objc_msgSend as *const ());
            let set_bool_fn: extern "C" fn(*mut c_void, *mut c_void, bool) =
                std::mem::transmute(objc_msgSend as *const ());

            let cur = get_fn(raw_ns_win, sel_get_behavior);
            let mut next = (cur & !((1 << 1) | (1 << 7) | (1 << 9)))
                | (1 << 0) | (1 << 4) | (1 << 8);
            if NSAppKitVersionNumber >= 2299.0 {
                next = (next & !((1 << 16) | (1 << 17))) | (1 << 18);
            }
            set_usize_fn(raw_ns_win, sel_set_behavior, next);
            set_bool_fn(raw_ns_win, sel_set_hides, false);
            set_isize_fn(raw_ns_win, sel_set_level, if always_on_top { 25 } else { 0 });
        }
    }
}

fn is_over_interactive_silhouette(rx: f64, ry: f64, is_108: bool) -> (bool, bool) {
    let (cat_cx, cat_rx) = if is_108 { (0.51, 0.21) } else { (0.48, 0.25) };
    let dx_cat = (rx - cat_cx) / cat_rx;
    let dy_cat = (ry - 0.49) / 0.27;
    let over_cat = (dx_cat * dx_cat + dy_cat * dy_cat) <= 1.0;

    let over_desk = if is_108 {
        rx >= 0.04 && rx <= 0.94 && ry >= 0.65 && ry <= 0.94
    } else {
        rx >= 0.06 && rx <= 0.92 && ry >= 0.65 && ry <= 0.91
    };

    (over_cat || over_desk, over_cat)
}

fn start_hit_test_loop(
    app: AppHandle,
    settings: Arc<Mutex<AppSettings>>,
    menu_open: Arc<AtomicBool>,
    dragging: Arc<AtomicBool>,
    paused_guard: Arc<AtomicBool>,
    manual_hidden: Arc<AtomicBool>,
    fs_hidden: Arc<AtomicBool>,
) {
    std::thread::spawn(move || {
        let mut last_ignore: Option<bool> = None;
        let mut last_cursor: (i32, i32) = (i32::MIN, i32::MIN);
        let mut last_alt_override = false;
        let mut last_effective_locked = false;
        #[cfg(windows)]
        let mut fs_check_ticks: u8 = 0;
        #[cfg(windows)]
        let mut drift_ticks: u8 = 0;
        #[cfg(windows)]
        let mut last_fg_hwnd: isize = 0;
        #[cfg(windows)]
        let mut topmost_check_ticks: u8 = 0;
        #[cfg(windows)]
        let mut fg_above_attempts: u8 = 0;
        #[cfg(windows)]
        let mut last_topmost_reassert = Instant::now() - Duration::from_secs(5);

        loop {
            std::thread::sleep(Duration::from_millis(25));

            if paused_guard.load(Ordering::Relaxed) {
                continue;
            }
            let Some(win) = app.get_webview_window("main") else {
                continue;
            };

            #[cfg(windows)]
            {
                fs_check_ticks = fs_check_ticks.saturating_add(1);
                if fs_check_ticks >= 4 {
                    fs_check_ticks = 0;
                    let (fs_auto_hide, always_on_top_cfg) = {
                        let s = settings.lock().unwrap();
                        (s.fullscreen_auto_hide, s.always_on_top)
                    };
                    if fs_auto_hide {
                        if !manual_hidden.load(Ordering::Relaxed) {
                            let is_fs = if let Ok(raw_hwnd) = win.hwnd() {
                                fullscreen::is_fullscreen_foreground(
                                    raw_hwnd.0 as windows_sys::Win32::Foundation::HWND,
                                )
                            } else {
                                false
                            };
                            if is_fs && !fs_hidden.load(Ordering::Relaxed) {
                                fs_hidden.store(true, Ordering::Relaxed);
                                let _ = win.hide();
                            } else if !is_fs && fs_hidden.load(Ordering::Relaxed) {
                                fs_hidden.store(false, Ordering::Relaxed);
                                let _ = win.show();
                                if always_on_top_cfg {
                                    win_gentle_reassert_topmost(&win);
                                }
                            }
                        }
                    } else if fs_hidden.load(Ordering::Relaxed) {
                        fs_hidden.store(false, Ordering::Relaxed);
                        if !manual_hidden.load(Ordering::Relaxed) {
                            let _ = win.show();
                            if always_on_top_cfg {
                                win_gentle_reassert_topmost(&win);
                            }
                        }
                    }
                }
            }

            if !win.is_visible().unwrap_or(false) {
                continue;
            }
            let sf = win.scale_factor().unwrap_or(1.0);
            let Some((cx, cy)) = get_cursor_pos(sf) else {
                continue;
            };

            let Ok(pos) = win.outer_position() else {
                continue;
            };
            let Ok(size) = win.outer_size() else {
                continue;
            };
            let (win_x, win_y, w, h) = (
                pos.x,
                pos.y,
                size.width.max(1) as f64,
                size.height.max(1) as f64,
            );

            let rx = (cx - win_x) as f64 / w;
            let ry = (cy - win_y) as f64 / h;
            let (locked, always_on_top, is_108, cur_scale, layout_str) = {
                let s = settings.lock().unwrap();
                (
                    s.click_through_locked,
                    s.always_on_top,
                    s.keyboard_layout == "108",
                    s.scale.clamp(0.20, 1.50),
                    s.keyboard_layout.clone(),
                )
            };

            let is_menu = menu_open.load(Ordering::Relaxed);
            let is_drag = dragging.load(Ordering::Relaxed);

            #[cfg(windows)]
            if always_on_top && !is_menu && !is_drag {
                let fg_raw = win_foreground_hwnd();
                let fg_id = fg_raw as isize;
                if fg_id != last_fg_hwnd {
                    last_fg_hwnd = fg_id;
                    fg_above_attempts = 0;
                    topmost_check_ticks = 4;
                }
                topmost_check_ticks = topmost_check_ticks.saturating_add(1);
                if topmost_check_ticks >= 6 {
                    topmost_check_ticks = 0;
                    if let Ok(raw_hwnd) = win.hwnd() {
                        let our_hwnd = raw_hwnd.0 as windows_sys::Win32::Foundation::HWND;
                        if !win_is_iconic(our_hwnd) {
                            let lost_topmost = !win_is_topmost(our_hwnd);
                            let fg_above = !lost_topmost
                                && !fg_raw.is_null()
                                && fg_raw != our_hwnd
                                && win_window_is_above(fg_raw, our_hwnd);

                            if !lost_topmost && !fg_above {
                                fg_above_attempts = 0;
                            } else if lost_topmost {
                                if last_topmost_reassert.elapsed() >= Duration::from_millis(250) {
                                    let app_for_top = app.clone();
                                    let _ = app.run_on_main_thread(move || {
                                        if let Some(w) = app_for_top.get_webview_window("main") {
                                            if w.is_visible().unwrap_or(false) {
                                                win_gentle_reassert_topmost(&w);
                                            }
                                        }
                                    });
                                    last_topmost_reassert = Instant::now();
                                }
                            } else if fg_above_attempts < 3 {
                                let cooldown = match fg_above_attempts {
                                    0 => Duration::from_millis(0),
                                    1 => Duration::from_millis(350),
                                    _ => Duration::from_millis(900),
                                };
                                if last_topmost_reassert.elapsed() >= cooldown {
                                    let app_for_top = app.clone();
                                    let _ = app.run_on_main_thread(move || {
                                        if let Some(w) = app_for_top.get_webview_window("main") {
                                            if w.is_visible().unwrap_or(false) {
                                                win_gentle_reassert_topmost(&w);
                                            }
                                        }
                                    });
                                    last_topmost_reassert = Instant::now();
                                    fg_above_attempts = fg_above_attempts.saturating_add(1);
                                }
                            }
                        }
                    }
                }
            } else {
                topmost_check_ticks = 0;
                fg_above_attempts = 0;
            }

            let alt_override = input_hook::is_alt_pressed();
            let effective_locked = locked && !alt_override;

            let (bw, bh) = base_dimensions(&layout_str);
            let win_log_w = (w / sf).max(1.0);
            let win_log_h = (h / sf).max(1.0);
            let pet_w_frac = ((bw * cur_scale) / win_log_w).clamp(0.05, 1.0);
            let pet_h_frac = ((bh * cur_scale) / win_log_h).clamp(0.05, 1.0);
            let pet_x0 = 1.0 - pet_w_frac;
            let pet_y0 = 1.0 - pet_h_frac;
            let pet_rx = (rx - pet_x0) / pet_w_frac;
            let pet_ry = (ry - pet_y0) / pet_h_frac;
            let inside_pet = pet_rx >= 0.0 && pet_rx <= 1.0 && pet_ry >= 0.0 && pet_ry <= 1.0;

            let (over_interactive, raw_over_cat) = if inside_pet {
                is_over_interactive_silhouette(pet_rx, pet_ry, is_108)
            } else {
                (false, false)
            };
            let over_cat = if effective_locked { false } else { raw_over_cat };

            let should_ignore = if is_menu || is_drag {
                false
            } else if effective_locked {
                true
            } else {
                !over_interactive
            };

            if last_ignore != Some(should_ignore) {
                let _ = win.set_ignore_cursor_events(should_ignore);
                last_ignore = Some(should_ignore);
                #[cfg(windows)]
                {
                    drift_ticks = 0;
                }
            } else {
                #[cfg(windows)]
                if let Some(actual_transparent) = win_is_click_through(&win) {
                    if actual_transparent != should_ignore {
                        drift_ticks = drift_ticks.saturating_add(1);
                        if drift_ticks >= 4 {
                            win_force_click_through(&win, should_ignore);
                            let _ = win.set_ignore_cursor_events(should_ignore);
                            drift_ticks = 0;
                        }
                    } else {
                        drift_ticks = 0;
                    }
                }
            }

            if (cx, cy) != last_cursor
                || alt_override != last_alt_override
                || effective_locked != last_effective_locked
            {
                last_cursor = (cx, cy);
                last_alt_override = alt_override;
                last_effective_locked = effective_locked;
                let _ = app.emit(
                    "kuro-cursor",
                    WindowCursorInfo {
                        rel_x: pet_rx,
                        rel_y: pet_ry,
                        inside_window: inside_pet,
                        over_cat,
                        alt_override,
                    },
                );
            }
        }
    });
}

#[cfg(target_os = "linux")]
fn linux_configure_display_env() {
    if std::env::var_os("WEBKIT_DISABLE_DMABUF_RENDERER").is_none() {
        std::env::set_var("WEBKIT_DISABLE_DMABUF_RENDERER", "1");
    }
    if std::env::var_os("WAYLAND_DISPLAY").is_some()
        && std::env::var_os("DISPLAY").map(|v| !v.is_empty()).unwrap_or(false)
        && std::env::var_os("GDK_BACKEND").is_none()
        && std::env::var_os("KUROCAT_WAYLAND").is_none()
    {
        std::env::set_var("GDK_BACKEND", "x11");
    }
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    #[cfg(windows)]
    {
        win_wait_for_previous_pid_if_requested();
    }
    #[cfg(target_os = "linux")]
    {
        linux_configure_display_env();
    }

    let mut initial_settings = load_settings();
    if initial_settings.autostart {
        let _ = set_windows_autostart(true);
    }
    if initial_settings.click_through_locked {
        initial_settings.click_through_locked = false;
        save_settings(&initial_settings);
    }
    let settings_arc = Arc::new(Mutex::new(initial_settings));
    let menu_open = Arc::new(AtomicBool::new(false));
    let dragging = Arc::new(AtomicBool::new(false));
    let paused_guard = Arc::new(AtomicBool::new(false));
    let manual_hidden = Arc::new(AtomicBool::new(false));
    let fs_hidden = Arc::new(AtomicBool::new(false));
    let throw_gen = Arc::new(AtomicU64::new(0));

    let settings_for_setup = settings_arc.clone();
    let menu_for_setup = menu_open.clone();
    let drag_for_setup = dragging.clone();
    let paused_for_setup = paused_guard.clone();
    let manual_hidden_for_setup = manual_hidden.clone();
    let fs_hidden_for_setup = fs_hidden.clone();

    tauri::Builder::default()
        .manage(AppState {
            settings: settings_arc,
            menu_open,
            dragging,
            paused_guard,
            manual_hidden,
            fs_hidden,
            throw_gen,
        })
        .setup(move |app| {
            let handle = app.handle().clone();
            let s = settings_for_setup.lock().unwrap().clone();

            #[cfg(target_os = "macos")]
            {
                let _ = app.set_activation_policy(tauri::ActivationPolicy::Accessory);
            }

            if let Some(win) = app.get_webview_window("main") {
                let (win_w, win_h) = window_dimensions(&s.keyboard_layout, s.scale);
                let _ = win.set_size(Size::Logical(LogicalSize::new(win_w, win_h)));
                let sz = win.outer_size().unwrap_or(tauri::PhysicalSize::new(420, 440));
                let sf = win.scale_factor().unwrap_or(1.0);
                let (target_x, target_y) = if let (Some(x), Some(y)) = (s.x, s.y) {
                    (x, y)
                } else {
                    default_bottom_right_position(sz.width as i32, sz.height as i32, sf)
                };

                let _ = win.set_always_on_top(s.always_on_top);
                #[cfg(target_os = "macos")]
                {
                    let _ = win.set_visible_on_all_workspaces(true);
                    configure_macos_fullscreen_overlay(&win, s.always_on_top);
                }
                #[cfg(target_os = "linux")]
                {
                    let _ = win.set_visible_on_all_workspaces(true);
                    let _ = win.set_skip_taskbar(true);
                }
                let _ = win.set_position(PhysicalPosition::new(target_x, target_y));
            }

            tray::setup_tray(&handle, &s)?;
            input_hook::start_global_hooks(handle.clone());
            privacy::start_password_privacy_watcher(
                handle.clone(),
                settings_for_setup.clone(),
                paused_for_setup.clone(),
            );
            start_hit_test_loop(
                handle.clone(),
                settings_for_setup,
                menu_for_setup,
                drag_for_setup,
                paused_for_setup,
                manual_hidden_for_setup,
                fs_hidden_for_setup,
            );

            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            get_settings,
            update_settings,
            set_menu_open,
            set_dragging,
            save_window_pos,
            reset_position,
            create_desktop_shortcut,
            pick_file_to_eat,
            move_to_recycle_bin,
            move_window_to,
            throw_pet_window,
            set_edge_peek,
            spawn_crowd_clones,
            quit_app,
        ])
        .run(tauri::generate_context!())
        .expect("error while running 练威均桌宠");
}

#[cfg(all(test, windows))]
mod windows_zorder_tests {
    use super::*;
    use windows_sys::Win32::System::LibraryLoader::GetModuleHandleW;
    use windows_sys::Win32::UI::WindowsAndMessaging::{
        CreateWindowExW, DestroyWindow, SetWindowPos, HWND_TOPMOST, SWP_NOACTIVATE, SWP_NOMOVE,
        SWP_NOSIZE, WS_EX_NOACTIVATE, WS_EX_TOOLWINDOW, WS_EX_TOPMOST, WS_POPUP,
    };

    #[test]
    fn detects_and_recovers_topmost_zorder_without_stealing_focus() {
        let class_name: Vec<u16> = "STATIC\0".encode_utf16().collect();
        let title: Vec<u16> = "KuroCatZOrderTest\0".encode_utf16().collect();
        unsafe {
            let hinst = GetModuleHandleW(std::ptr::null());
            let ex = WS_EX_TOPMOST | WS_EX_TOOLWINDOW | WS_EX_NOACTIVATE;
            let model = CreateWindowExW(
                ex,
                class_name.as_ptr(),
                title.as_ptr(),
                WS_POPUP,
                100,
                100,
                200,
                200,
                std::ptr::null_mut(),
                std::ptr::null_mut(),
                hinst,
                std::ptr::null(),
            );
            let fg = CreateWindowExW(
                ex,
                class_name.as_ptr(),
                title.as_ptr(),
                WS_POPUP,
                120,
                120,
                200,
                200,
                std::ptr::null_mut(),
                std::ptr::null_mut(),
                hinst,
                std::ptr::null(),
            );
            assert!(!model.is_null() && !fg.is_null());
            assert!(win_is_topmost(model));
            assert!(win_is_topmost(fg));

            SetWindowPos(
                fg,
                HWND_TOPMOST,
                0,
                0,
                0,
                0,
                SWP_NOMOVE | SWP_NOSIZE | SWP_NOACTIVATE,
            );
            assert!(win_window_is_above(fg, model));

            SetWindowPos(
                model,
                HWND_TOPMOST,
                0,
                0,
                0,
                0,
                SWP_NOMOVE | SWP_NOSIZE | SWP_NOACTIVATE,
            );
            assert!(!win_window_is_above(fg, model));

            SetWindowPos(fg, HWND_TOPMOST, 2000, 2000, 200, 200, SWP_NOACTIVATE);
            assert!(!win_window_is_above(fg, model));

            let _ = DestroyWindow(fg);
            let _ = DestroyWindow(model);
        }

        let _ = win_is_elevated();
    }
}
