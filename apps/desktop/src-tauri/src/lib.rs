mod db;
mod fs;
mod platform;
mod watcher;

use base64::Engine as _;
use db::{Database, LayoutRow, NestRootRow, WorkspaceRow};
use serde_json::Value;
use std::sync::Arc;
use tauri::{Emitter, Manager};
use tauri_plugin_global_shortcut::{Code, GlobalShortcutExt, Modifiers, Shortcut, ShortcutState};

#[derive(Clone)]
struct AppState {
    db: Arc<Database>,
    watcher: Arc<watcher::FolderWatcher>,
}

/// Rebuild the folder watch list from the linked folders in the database.
fn sync_folder_watches(state: &AppState) {
    if let Ok(paths) = state.db.list_root_paths() {
        state.watcher.sync(paths.into_iter().map(std::path::PathBuf::from).collect());
    }
}

#[tauri::command]
fn list_workspaces(state: tauri::State<AppState>) -> Result<Vec<WorkspaceRow>, String> {
    state.db.list_workspaces()
}

#[tauri::command]
fn create_workspace(state: tauri::State<AppState>, name: String) -> Result<WorkspaceRow, String> {
    state.db.create_workspace(&name)
}

#[tauri::command]
fn set_active_workspace(state: tauri::State<AppState>, id: String) -> Result<(), String> {
    state.db.set_active_workspace(&id)
}

#[tauri::command]
fn get_active_workspace(state: tauri::State<AppState>) -> Result<String, String> {
    state.db.get_active_workspace()
}

#[tauri::command]
fn list_nests(state: tauri::State<AppState>, workspace_id: String) -> Result<Vec<serde_json::Value>, String> {
    let rows = state.db.list_nests(&workspace_id)?;
    let mut out = Vec::new();
    for (n, roots) in rows {
        let mut obj = serde_json::to_value(&n).unwrap_or_default();
        if let Some(o) = obj.as_object_mut() {
            o.insert("roots".to_string(), serde_json::to_value(&roots).unwrap_or_default());
        }
        out.push(obj);
    }
    Ok(out)
}

#[tauri::command]
fn create_nest(
    state: tauri::State<AppState>,
    workspace_id: String,
    name: String,
    color: String,
    icon: String,
    size: String,
    view_mode: String,
) -> Result<serde_json::Value, String> {
    let n = state.db.create_nest(&workspace_id, &name, &color, &icon, &size, &view_mode)?;
    let mut obj = serde_json::to_value(&n).unwrap_or_default();
    if let Some(o) = obj.as_object_mut() {
        o.insert("roots".to_string(), serde_json::json!([]));
    }
    Ok(obj)
}

#[tauri::command]
fn update_nest(state: tauri::State<AppState>, id: String, patch: Value) -> Result<db::NestRow, String> {
    state.db.update_nest(&id, &patch)
}

#[tauri::command]
fn delete_nest(state: tauri::State<AppState>, id: String) -> Result<(), String> {
    state.db.delete_nest(&id)?;
    sync_folder_watches(&state);
    Ok(())
}

#[tauri::command]
fn add_root_path(
    state: tauri::State<AppState>,
    nest_id: String,
    path: String,
    display_name: Option<String>,
) -> Result<NestRootRow, String> {
    let name = display_name.unwrap_or_else(|| {
        std::path::Path::new(&path)
            .file_name()
            .map(|s| s.to_string_lossy().to_string())
            .unwrap_or_else(|| path.clone())
    });
    let root = state.db.add_root(&nest_id, &path, &name)?;
    sync_folder_watches(&state);
    Ok(root)
}

#[tauri::command]
fn remove_root_path(state: tauri::State<AppState>, id: String) -> Result<(), String> {
    state.db.remove_root(&id)?;
    sync_folder_watches(&state);
    Ok(())
}

#[tauri::command]
fn get_layout(state: tauri::State<AppState>, workspace_id: String, view_mode: String) -> Result<Vec<LayoutRow>, String> {
    state.db.get_layout(&workspace_id, &view_mode)
}

#[tauri::command]
fn save_layout(state: tauri::State<AppState>, item: LayoutRow) -> Result<(), String> {
    state.db.save_layout(&item)
}

#[tauri::command]
fn list_directory(path: String) -> Result<Vec<fs::Entry>, fs::FsError> {
    fs::list_directory(&path)
}

#[tauri::command]
fn get_folder_preview(path: String) -> serde_json::Value {
    match fs::folder_preview(&path, 8) {
        Ok(data) => {
            let state = if data.total_count == 0 { "empty" } else { "ok" };
            serde_json::json!({
                "path": path,
                "entries": data.entries,
                "totalCount": data.total_count,
                "truncated": data.truncated,
                "scanLimited": data.scan_limited,
                "skippedSymlinks": data.skipped_symlinks,
                "state": state,
                "error": null
            })
        }
        Err(err) => serde_json::json!({
            "path": path,
            "entries": [],
            "totalCount": 0,
            "truncated": false,
            "scanLimited": false,
            "skippedSymlinks": 0,
            "state": err.kind,
            "error": err.message
        }),
    }
}

#[tauri::command]
fn open_in_file_manager(path: String) -> Result<(), String> {
    fs::open_in_file_manager(&path)
}

fn broadcast_overlay(app: &tauri::AppHandle, visible: bool) {
    let _ = app.emit(
        "overlay-visibility",
        serde_json::json!({ "visible": visible, "clickThrough": false }),
    );
}

#[tauri::command]
fn toggle_overlay(app: tauri::AppHandle, window: tauri::Window, visible: bool) -> Result<(), String> {
    if visible {
        window.unminimize().map_err(|e| e.to_string())?;
        window.show().map_err(|e| e.to_string())?;
        window.set_focus().map_err(|e| e.to_string())?;
    } else {
        // Turn off click-through while hidden so the window is usable when shown again.
        window.set_ignore_cursor_events(false).map_err(|e| e.to_string())?;
        window.hide().map_err(|e| e.to_string())?;
    }
    broadcast_overlay(&app, visible);
    Ok(())
}

#[tauri::command]
fn set_click_through(window: tauri::Window, enabled: bool) -> Result<(), String> {
    window.set_ignore_cursor_events(enabled).map_err(|e| e.to_string())
}

#[tauri::command]
fn window_minimize(window: tauri::Window) -> Result<(), String> {
    window.minimize().map_err(|e| e.to_string())
}

#[tauri::command]
fn window_close(window: tauri::Window) -> Result<(), String> {
    window.close().map_err(|e| e.to_string())
}

#[tauri::command]
fn set_pinned(window: tauri::Window, state: tauri::State<AppState>, pinned: bool) -> Result<(), String> {
    window.set_always_on_top(pinned).map_err(|e| e.to_string())?;
    state
        .db
        .set_preference("window_always_on_top", if pinned { "true" } else { "false" })
}

#[tauri::command]
fn get_preference(state: tauri::State<AppState>, key: String) -> Result<Option<String>, String> {
    state.db.get_preference(&key)
}

#[tauri::command]
fn set_preference(state: tauri::State<AppState>, key: String, value: String) -> Result<(), String> {
    state.db.set_preference(&key, &value)
}

#[tauri::command]
fn get_platform_capabilities() -> platform::PlatformCapabilities {
    platform::overlay_capabilities()
}

const MAX_BACKGROUND_BYTES: u64 = 10 * 1024 * 1024;

fn nest_data_dir() -> std::path::PathBuf {
    dirs::data_local_dir()
        .unwrap_or_else(|| std::path::PathBuf::from("."))
        .join("nest")
}

fn image_mime(ext: &str) -> Option<&'static str> {
    match ext.to_ascii_lowercase().as_str() {
        "png" => Some("image/png"),
        "jpg" | "jpeg" => Some("image/jpeg"),
        "webp" => Some("image/webp"),
        "gif" => Some("image/gif"),
        "bmp" => Some("image/bmp"),
        _ => None,
    }
}

fn remove_background_files(dir: &std::path::Path) {
    if let Ok(entries) = std::fs::read_dir(dir) {
        for entry in entries.flatten() {
            if entry.file_name().to_string_lossy().starts_with("background.") {
                let _ = std::fs::remove_file(entry.path());
            }
        }
    }
}

fn read_background_data_url(db: &Database) -> Option<String> {
    let name = db.get_preference("background_image").ok().flatten()?;
    if name.is_empty() {
        return None;
    }
    let path = nest_data_dir().join(&name);
    let ext = path.extension()?.to_string_lossy().to_string();
    let mime = image_mime(&ext)?;
    let bytes = std::fs::read(&path).ok()?;
    Some(format!(
        "data:{};base64,{}",
        mime,
        base64::engine::general_purpose::STANDARD.encode(bytes)
    ))
}

#[tauri::command]
fn get_background_image(state: tauri::State<AppState>) -> Option<String> {
    read_background_data_url(&state.db)
}

/// Save a picture as the app background. Send None to remove the background.
/// The picture is copied into the app data folder, so the original file can move.
#[tauri::command]
fn set_background_image(state: tauri::State<AppState>, source_path: Option<String>) -> Result<Option<String>, String> {
    let dir = nest_data_dir();
    std::fs::create_dir_all(&dir).map_err(|e| e.to_string())?;
    let source = source_path.filter(|s| !s.trim().is_empty());
    if let Some(src) = source {
        let src_path = std::path::PathBuf::from(&src);
        let meta = std::fs::metadata(&src_path).map_err(|_| "Image file not found.".to_string())?;
        if !meta.is_file() {
            return Err("The selected path is not a file.".to_string());
        }
        if meta.len() > MAX_BACKGROUND_BYTES {
            return Err("The image is too large. Use an image below 10 MB.".to_string());
        }
        let ext = src_path
            .extension()
            .map(|e| e.to_string_lossy().to_ascii_lowercase())
            .unwrap_or_default();
        if image_mime(&ext).is_none() {
            return Err("Unsupported image type. Use PNG, JPG, WEBP, GIF or BMP.".to_string());
        }
        remove_background_files(&dir);
        let file_name = format!("background.{}", ext);
        std::fs::copy(&src_path, dir.join(&file_name)).map_err(|e| e.to_string())?;
        state.db.set_preference("background_image", &file_name)?;
    } else {
        remove_background_files(&dir);
        state.db.set_preference("background_image", "")?;
    }
    Ok(read_background_data_url(&state.db))
}

fn pref_i32(db: &Database, key: &str) -> Option<i32> {
    db.get_preference(key).ok().flatten()?.parse::<i32>().ok()
}

fn pref_u32(db: &Database, key: &str) -> Option<u32> {
    db.get_preference(key).ok().flatten()?.parse::<u32>().ok()
}

/// True for the placeholder position that Windows gives minimized or hidden windows.
fn is_placeholder_position(x: i32, y: i32) -> bool {
    x <= -30000 || y <= -30000
}

/// Apply the saved window position, size and pin state on startup.
fn restore_window_state(window: &tauri::WebviewWindow, db: &Database) {
    if let (Some(x), Some(y)) = (pref_i32(db, "window_x"), pref_i32(db, "window_y")) {
        if !is_placeholder_position(x, y) {
            let _ = window.set_position(tauri::PhysicalPosition::new(x, y));
        }
    }
    if let (Some(w), Some(h)) = (pref_u32(db, "window_width"), pref_u32(db, "window_height")) {
        if w >= 200 && h >= 150 {
            let _ = window.set_size(tauri::PhysicalSize::new(w, h));
        }
    }
    if db.get_preference("window_always_on_top").ok().flatten().as_deref() == Some("true") {
        let _ = window.set_always_on_top(true);
    }
}

fn toggle_shortcut() -> Shortcut {
    #[cfg(target_os = "macos")]
    {
        Shortcut::new(Some(Modifiers::SUPER | Modifiers::SHIFT), Code::Space)
    }
    #[cfg(not(target_os = "macos"))]
    {
        Shortcut::new(Some(Modifiers::CONTROL | Modifiers::SHIFT), Code::Space)
    }
}

/// Global shortcut: show or hide the window.
/// It also turns click-through off, so the window can always be recovered.
fn toggle_window_visibility(app: &tauri::AppHandle) {
    let Some(window) = app.get_webview_window("main") else {
        return;
    };
    let visible = window.is_visible().unwrap_or(false);
    let minimized = window.is_minimized().unwrap_or(false);
    let _ = window.set_ignore_cursor_events(false);
    if visible && !minimized {
        let _ = window.hide();
        broadcast_overlay(app, false);
    } else {
        let _ = window.unminimize();
        let _ = window.show();
        let _ = window.set_focus();
        broadcast_overlay(app, true);
    }
}

pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_dialog::init())
        .plugin(
            tauri_plugin_global_shortcut::Builder::new()
                .with_handler(|app, _shortcut, event| {
                    if event.state() == ShortcutState::Pressed {
                        toggle_window_visibility(app);
                    }
                })
                .build(),
        )
        .setup(|app| {
            let db = Arc::new(db::init().expect("failed to init db"));
            let watcher = Arc::new(watcher::FolderWatcher::new(app.handle().clone()));
            if let Ok(paths) = db.list_root_paths() {
                watcher.sync(paths.into_iter().map(std::path::PathBuf::from).collect());
            }
            app.manage(AppState { db: db.clone(), watcher });

            if let Some(window) = app.get_webview_window("main") {
                restore_window_state(&window, &db);
                let event_db = db.clone();
                let event_window = window.clone();
                window.on_window_event(move |event| {
                    // Do not save the placeholder geometry of a minimized window.
                    if event_window.is_minimized().unwrap_or(false) {
                        return;
                    }
                    match event {
                        tauri::WindowEvent::Moved(pos) if !is_placeholder_position(pos.x, pos.y) => {
                            let _ = event_db.set_preference("window_x", &pos.x.to_string());
                            let _ = event_db.set_preference("window_y", &pos.y.to_string());
                        }
                        tauri::WindowEvent::Resized(size) if size.width >= 200 && size.height >= 150 => {
                            let _ = event_db.set_preference("window_width", &size.width.to_string());
                            let _ = event_db.set_preference("window_height", &size.height.to_string());
                        }
                        _ => {}
                    }
                });
            }

            if let Err(err) = app.global_shortcut().register(toggle_shortcut()) {
                eprintln!("NEST: could not register the global shortcut: {err}");
            }

            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            list_workspaces,
            create_workspace,
            set_active_workspace,
            get_active_workspace,
            list_nests,
            create_nest,
            update_nest,
            delete_nest,
            add_root_path,
            remove_root_path,
            get_layout,
            save_layout,
            list_directory,
            get_folder_preview,
            open_in_file_manager,
            toggle_overlay,
            set_click_through,
            window_minimize,
            window_close,
            set_pinned,
            get_preference,
            set_preference,
            get_platform_capabilities,
            get_background_image,
            set_background_image
        ])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
