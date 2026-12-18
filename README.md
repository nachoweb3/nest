# NEST

**Turn your folders into visual Nests on your desktop.**

NEST is a free, open-source desktop organizer built with Tauri, Rust and React. It shows your folders as large, colorful cards ("Nests") that you can arrange on your desktop. NEST never moves, renames or deletes your files. It is only a visual layer above them.

[![CI](https://github.com/nachoweb3/nest/actions/workflows/ci.yml/badge.svg)](https://github.com/nachoweb3/nest/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)
![Platforms](https://img.shields.io/badge/platform-Windows%20%7C%20macOS%20%7C%20Linux-8B7CFF)

![NEST Cards view](docs/screenshots/cards.png)

## Screenshots

| Spatial view with sub-Nests | Edit Nest |
| --- | --- |
| ![Spatial view with sub-Nest arrows](docs/screenshots/spatial.png) | ![Edit Nest dialog](docs/screenshots/edit-nest.png) |

| Background settings | Welcome |
| --- | --- |
| ![Background settings with gradients, opacity and blur](docs/screenshots/settings.png) | ![Welcome setup](docs/screenshots/onboarding.png) |

## Features

- **Visual Nests:** Each Nest links to one or more real folders and shows their subfolders right inside the card. Click a folder to open it in your file manager.
- **Cards and Spatial views:** Use a tidy grid of cards, or a free canvas where you drag Nests anywhere and zoom with the mouse wheel.
- **Sub-Nests in several levels:** Link a Nest to a parent Nest, and link another Nest to it. Breadcrumbs show the full chain, cards show how many sub-Nests they have, and the Spatial view draws arrows between parents and children. Loops are rejected.
- **Make it yours:** 16 icons, 8 colors, 4 card sizes and a cover image for each Nest. Use a picture or one of 6 built-in gradients as the app background, with opacity and blur controls.
- **Fast search:** Search looks in Nest names, folder names and folder paths. Press `Ctrl K` (`Cmd K` on macOS) or `/` to jump to the search box.
- **Quick actions:** Create a sub-Nest from the card menu, duplicate a Nest, or open its location.
- **Desktop overlay:** The window is borderless and transparent. Pin it on top, make it click-through, or show and hide it from anywhere with `Ctrl Shift Space` (`Cmd Shift Space` on macOS).
- **Live updates:** A file watcher refreshes folder previews when their contents change, without a manual reload.
- **Safe by design:** NEST only reads folders. Symbolic links are not followed. Large folders are scanned with clear limits. Missing or protected folders show a helpful message instead of an error.
- **Workspaces, themes and local data:** Separate workspaces, dark and light themes, and a local SQLite database. No account, no cloud, no telemetry.

## Keyboard shortcuts

| Shortcut | Action |
| --- | --- |
| `Ctrl Shift Space` (macOS: `Cmd Shift Space`) | Show or hide the NEST window from anywhere |
| `Ctrl K` / `Cmd K` or `/` | Focus the search box |
| `Esc` | Clear the search |

## Download

Download the latest release from the [Releases page](https://github.com/nachoweb3/nest/releases/latest):

- **Windows:** `NEST_0.1.0_x64-setup.exe` (installer) or `NEST_0.1.0_x64_en-US.msi`.
- **macOS:** the `.dmg` for Apple Silicon (`aarch64`) or Intel (`x64`).
- **Linux:** the `.AppImage`, `.deb` or `.rpm`.

The builds are not code-signed yet. On Windows, SmartScreen can show a warning: click **More info** and then **Run anyway**. On macOS, right-click the app and choose **Open** the first time.

Installers are built and published automatically by GitHub Actions when a version tag is pushed (`.github/workflows/release.yml`).

## Run from source

### Requirements

- [Node.js](https://nodejs.org/) 20 or newer
- [Rust](https://www.rust-lang.org/tools/install) (stable)
- Tauri 2 system dependencies for your OS: [tauri.app/start/prerequisites](https://tauri.app/start/prerequisites/)
  - Windows: Microsoft C++ Build Tools and WebView2 (WebView2 is already part of Windows 10 and 11)
  - macOS: Xcode Command Line Tools
  - Linux: `libwebkit2gtk-4.1-dev`, `build-essential`, `libxdo-dev`, `libssl-dev`, `libayatana-appindicator3-dev`, `librsvg2-dev`

### Run in development

```bash
git clone https://github.com/nachoweb3/nest.git
cd nest
npm install
cd apps/desktop
npm run tauri dev
```

Prefer to see the interface first? The frontend also runs in a browser with a local mock data layer:

```bash
npm run dev
```

### Build a desktop app

```bash
cd apps/desktop
npm run tauri build
```

The installers are written to `apps/desktop/src-tauri/target/release/bundle/`.

### Tests and checks

```bash
npm test                                                        # frontend tests (Vitest)
npm run build                                                   # TypeScript + Vite build
cargo test --manifest-path apps/desktop/src-tauri/Cargo.toml    # Rust tests (from the repo root)
```

CI runs these checks on every push and pull request. See `.github/workflows/ci.yml`.

## How it works

| Layer | Technology |
| --- | --- |
| Desktop shell | Tauri 2 |
| Backend | Rust (`rusqlite`, `notify`, Tauri plugins) |
| Frontend | React 19, TypeScript, Vite |
| Styling | Tailwind CSS |
| State | Zustand |
| Storage | SQLite, local only |

```
nest/
├─ apps/desktop/
│  ├─ src/                  React app (components, views, stores, services, tests)
│  └─ src-tauri/            Rust backend
│     ├─ src/db.rs          SQLite schema, migrations and queries
│     ├─ src/fs.rs          Folder previews, limits and safe errors
│     ├─ src/watcher.rs     Folder change watcher
│     ├─ src/platform.rs    Overlay capability checks
│     └─ src/lib.rs         Tauri commands, background image and window state
├─ docs/                    Architecture, security notes and screenshots
└─ .github/workflows/       CI and release workflows
```

See [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) and [docs/SECURITY.md](docs/SECURITY.md) for details.

### Where is my data stored?

Everything stays on your computer:

- Database and preferences: the `nest` folder inside your local app data folder (`%LOCALAPPDATA%\nest` on Windows).
- Background image: copied into the same folder, so the original file can move.

NEST has no servers and sends no data anywhere.

## Contributing

Ideas, bug reports and pull requests are welcome. Open an issue to discuss a change first. Keep the rule simple: NEST must never move, rename or delete user files.

## License

[MIT](LICENSE) © [nacho_web3](https://github.com/nachoweb3)
