# Architecture

NEST is a Tauri 2 desktop app. The Rust backend owns filesystem access, SQLite persistence, folder watching, background image storage and window/overlay control. The React frontend renders two views (Cards, Spatial) over shared Zustand stores.

## Layers

- `apps/desktop/src` — React frontend:
  - `components/` — Toolbar, NestCard, NestPreview, EditNestDialog, ConfirmDialog, WindowControls, AppBackground.
  - `views/` — CardsView, SpatialView, SettingsView, OnboardingView.
  - `stores/` — Zustand stores for nests, workspaces, layouts, preferences and overlay state.
  - `services/` — Tauri command wrappers and the browser preview mock (`tauri.ts`), native pickers (`folderPicker.ts`).
  - `lib/` — Nest icons and background gradient presets.
- `apps/desktop/src-tauri/src` — Rust backend:
  - `db.rs` — SQLite schema, migrations (including `parent_id`), CRUD and tests.
  - `fs.rs` — folder previews, scan limits, symbolic link handling, typed errors and tests.
  - `watcher.rs` — non-recursive folder watcher with a 400 ms debounce that emits `folders-changed` events.
  - `platform.rs` — overlay capability checks.
  - `lib.rs` — Tauri commands, background image storage, global shortcut, window state save and restore.

## Data model

- `workspaces` — separate Nest collections.
- `nests` — id, workspace, name, color, icon, cover image, size, view mode and `parent_id` (self reference, `ON DELETE SET NULL`). Parent links reject self-links and loops with a recursive query.
- `nest_roots` — folders linked to a Nest.
- `layouts` — saved card positions for the Spatial view.
- `preferences` — key/value settings (theme, view mode, background image, preset, opacity, blur, window geometry, active workspace).

## Background

`set_background_image` copies a picture (PNG, JPG, WEBP, GIF or BMP, up to 10 MB) into the app data folder and stores the file name in preferences. The frontend receives a base64 data URL. Gradient presets need no file. The background layer ignores the mouse and sits behind all views.

## Security

Least-privilege filesystem access via Tauri dialog and capability permissions. Path validation rejects traversal. Previews are lazy and limited (`MAX_SCAN_ENTRIES`, `MAX_SYMLINKS`); symlinks are never followed. No destructive operations on user files. The app works fully offline.
