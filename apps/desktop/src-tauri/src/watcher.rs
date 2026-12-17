use notify::{recommended_watcher, Event, EventKind, RecommendedWatcher, RecursiveMode, Watcher};
use std::collections::HashSet;
use std::path::{Path, PathBuf};
use std::sync::mpsc::{self, RecvTimeoutError};
use std::sync::{Arc, Mutex};
use std::time::{Duration, Instant};
use tauri::{AppHandle, Emitter};

/// Short delay after the last change before the UI is told to refresh.
const REFRESH_DELAY: Duration = Duration::from_millis(400);

/// Watches linked folders (one level, no symlinks) and emits a single
/// `folders-changed` event after a short quiet period.
pub struct FolderWatcher {
    watcher: Mutex<Option<RecommendedWatcher>>,
    watched: Arc<Mutex<HashSet<PathBuf>>>,
}

fn watchable_dir(path: &Path) -> bool {
    std::fs::symlink_metadata(path)
        .map(|m| m.file_type().is_dir())
        .unwrap_or(false)
}

impl FolderWatcher {
    pub fn new(app: AppHandle) -> Self {
        let watched: Arc<Mutex<HashSet<PathBuf>>> = Arc::new(Mutex::new(HashSet::new()));
        let (tx, rx) = mpsc::channel::<PathBuf>();
        let callback_watched = watched.clone();

        let watcher = recommended_watcher(move |res: notify::Result<Event>| {
            let Ok(event) = res else { return; };
            // Read-only access events do not change folder contents.
            if matches!(event.kind, EventKind::Access(_)) {
                return;
            }
            let roots: Vec<PathBuf> = match callback_watched.lock() {
                Ok(set) => set.iter().cloned().collect(),
                Err(_) => return,
            };
            for changed in &event.paths {
                for root in &roots {
                    if changed == root || changed.starts_with(root) {
                        let _ = tx.send(root.clone());
                    }
                }
            }
        })
        .ok();

        // Debounce thread: waits for a quiet period, then sends one event.
        std::thread::spawn(move || {
            let mut pending: HashSet<PathBuf> = HashSet::new();
            let mut deadline: Option<Instant> = None;
            loop {
                let timeout = match deadline {
                    Some(d) => d.saturating_duration_since(Instant::now()),
                    None => Duration::from_secs(3600),
                };
                match rx.recv_timeout(timeout) {
                    Ok(root) => {
                        pending.insert(root);
                        deadline = Some(Instant::now() + REFRESH_DELAY);
                    }
                    Err(RecvTimeoutError::Timeout) => {
                        if !pending.is_empty() {
                            let roots: Vec<String> =
                                pending.iter().map(|p| p.to_string_lossy().to_string()).collect();
                            let _ = app.emit("folders-changed", serde_json::json!({ "roots": roots }));
                            pending.clear();
                        }
                        deadline = None;
                    }
                    Err(RecvTimeoutError::Disconnected) => break,
                }
            }
        });

        Self { watcher: Mutex::new(watcher), watched }
    }

    /// Replace the watched folder list. Missing folders and symlinks are skipped.
    pub fn sync(&self, roots: Vec<PathBuf>) {
        let Ok(mut watched) = self.watched.lock() else { return; };
        let new_set: HashSet<PathBuf> = roots.into_iter().collect();
        if let Ok(mut guard) = self.watcher.lock() {
            if let Some(watcher) = guard.as_mut() {
                for old in watched.difference(&new_set) {
                    let _ = watcher.unwatch(old);
                }
                for new in new_set.difference(&watched) {
                    if watchable_dir(new) {
                        let _ = watcher.watch(new, RecursiveMode::NonRecursive);
                    }
                }
            }
        }
        *watched = new_set;
    }
}
