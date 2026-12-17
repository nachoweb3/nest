use serde::{Deserialize, Serialize};
use std::fs;
use std::io::ErrorKind;
use std::path::{Path, PathBuf};

/// Maximum number of entries read from one folder.
/// Very large folders are only read in part.
pub const MAX_SCAN_ENTRIES: usize = 2000;
/// Maximum number of symbolic links returned in one folder list.
/// Symbolic links are never followed.
pub const MAX_SYMLINKS: usize = 50;

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Entry {
    pub name: String,
    pub path: String,
    pub is_dir: bool,
    #[serde(default)]
    pub is_symlink: bool,
    pub size: Option<u64>,
    pub modified: Option<String>,
    pub extension: Option<String>,
}

/// Folder read error with a clear kind: missing, denied, notDirectory or error.
#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct FsError {
    pub kind: String,
    pub message: String,
}

impl FsError {
    fn new(kind: &str, message: impl Into<String>) -> Self {
        Self { kind: kind.to_string(), message: message.into() }
    }

    fn from_io(err: &std::io::Error, path: &str) -> Self {
        match err.kind() {
            ErrorKind::NotFound => Self::new("missing", format!("Folder not found: {path}")),
            ErrorKind::PermissionDenied => Self::new("denied", format!("Permission denied: {path}")),
            _ => Self::new("error", err.to_string()),
        }
    }
}

pub fn validate_path(p: &str) -> Result<PathBuf, String> {
    let path = PathBuf::from(p);
    // basic safety: reject traversal components
    for comp in path.components() {
        if let std::path::Component::ParentDir = comp {
            return Err("Path traversal not allowed".to_string());
        }
    }
    Ok(path)
}

fn is_link(ft: &fs::FileType) -> bool {
    ft.is_symlink()
}

fn modified_string(meta: &fs::Metadata) -> Option<String> {
    meta.modified().ok().map(|t| {
        let dt: chrono::DateTime<chrono::Utc> = t.into();
        dt.to_rfc3339()
    })
}

struct ScanOut {
    entries: Vec<Entry>,
    total_dirs: usize,
    scan_limited: bool,
    skipped_symlinks: usize,
}

/// Read one folder. Never follows symbolic links, reads at most
/// MAX_SCAN_ENTRIES entries and lists at most MAX_SYMLINKS links.
fn read_entries(path: &str) -> Result<ScanOut, FsError> {
    let p = validate_path(path).map_err(|m| FsError::new("error", m))?;
    let meta = fs::symlink_metadata(&p).map_err(|e| FsError::from_io(&e, path))?;
    if is_link(&meta.file_type()) {
        return Err(FsError::new("error", "Symbolic links are not followed."));
    }
    if !meta.is_dir() {
        return Err(FsError::new("notDirectory", format!("Not a folder: {path}")));
    }

    let read = fs::read_dir(&p).map_err(|e| FsError::from_io(&e, path))?;
    let mut entries: Vec<Entry> = Vec::new();
    let mut total_dirs = 0usize;
    let mut scanned = 0usize;
    let mut scan_limited = false;
    let mut skipped_symlinks = 0usize;

    for item in read {
        let Ok(entry) = item else { continue; };
        if scanned >= MAX_SCAN_ENTRIES {
            scan_limited = true;
            break;
        }
        scanned += 1;
        let name = entry.file_name().to_string_lossy().to_string();
        let full_path = entry.path();
        let full = full_path.to_string_lossy().to_string();
        // symlink_metadata does not follow links.
        let Ok(entry_meta) = fs::symlink_metadata(&full_path) else { continue; };
        let ft = entry_meta.file_type();
        if is_link(&ft) {
            skipped_symlinks += 1;
            if skipped_symlinks <= MAX_SYMLINKS {
                entries.push(Entry {
                    name,
                    path: full,
                    is_dir: false,
                    is_symlink: true,
                    size: None,
                    modified: modified_string(&entry_meta),
                    extension: None,
                });
            }
            continue;
        }
        let is_dir = ft.is_dir();
        if is_dir {
            total_dirs += 1;
        }
        let size = if is_dir { None } else { Some(entry_meta.len()) };
        let extension = if is_dir {
            None
        } else {
            Path::new(&name).extension().map(|e| e.to_string_lossy().to_string())
        };
        entries.push(Entry {
            name,
            path: full,
            is_dir,
            is_symlink: false,
            size,
            modified: modified_string(&entry_meta),
            extension,
        });
    }

    // dirs first, then by name
    entries.sort_by(|a, b| b.is_dir.cmp(&a.is_dir).then(a.name.cmp(&b.name)));
    Ok(ScanOut { entries, total_dirs, scan_limited, skipped_symlinks })
}

pub fn list_directory(path: &str) -> Result<Vec<Entry>, FsError> {
    Ok(read_entries(path)?.entries)
}

pub struct PreviewData {
    pub entries: Vec<Entry>,
    pub total_count: usize,
    pub truncated: bool,
    pub scan_limited: bool,
    pub skipped_symlinks: usize,
}

pub fn folder_preview(path: &str, limit: usize) -> Result<PreviewData, FsError> {
    let out = read_entries(path)?;
    let dirs: Vec<Entry> = out.entries.into_iter().filter(|e| e.is_dir).take(limit).collect();
    let truncated = out.scan_limited || out.total_dirs > dirs.len();
    Ok(PreviewData {
        entries: dirs,
        total_count: out.total_dirs,
        truncated,
        scan_limited: out.scan_limited,
        skipped_symlinks: out.skipped_symlinks,
    })
}

pub fn open_in_file_manager(path: &str) -> Result<(), String> {
    let p = validate_path(path)?;
    #[cfg(target_os = "windows")]
    {
        std::process::Command::new("explorer")
            .arg(p)
            .spawn()
            .map_err(|e| e.to_string())?;
    }
    #[cfg(target_os = "macos")]
    {
        std::process::Command::new("open")
            .arg(p)
            .spawn()
            .map_err(|e| e.to_string())?;
    }
    #[cfg(target_os = "linux")]
    {
        std::process::Command::new("xdg-open")
            .arg(p)
            .spawn()
            .map_err(|e| e.to_string())?;
    }
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::sync::atomic::{AtomicUsize, Ordering};

    static NEXT_ID: AtomicUsize = AtomicUsize::new(0);

    struct TempDir(PathBuf);

    impl TempDir {
        fn new(name: &str) -> Self {
            let id = NEXT_ID.fetch_add(1, Ordering::SeqCst);
            let path = std::env::temp_dir().join(format!("nest-fs-test-{}-{}-{}", name, std::process::id(), id));
            fs::create_dir_all(&path).unwrap();
            Self(path)
        }
        fn path(&self) -> &Path {
            &self.0
        }
        fn str(&self) -> String {
            self.0.to_string_lossy().to_string()
        }
    }

    impl Drop for TempDir {
        fn drop(&mut self) {
            let _ = fs::remove_dir_all(&self.0);
        }
    }

    #[test]
    fn missing_folder_reports_missing() {
        let dir = TempDir::new("missing");
        let missing = dir.path().join("does-not-exist");
        let err = folder_preview(&missing.to_string_lossy(), 8).err().expect("preview should fail");
        assert_eq!(err.kind, "missing");
        let err = list_directory(&missing.to_string_lossy()).err().expect("listing should fail");
        assert_eq!(err.kind, "missing");
    }

    #[test]
    fn file_path_reports_not_a_folder() {
        let dir = TempDir::new("file");
        let file = dir.path().join("note.txt");
        fs::write(&file, "hello").unwrap();
        let err = folder_preview(&file.to_string_lossy(), 8).err().expect("preview should fail");
        assert_eq!(err.kind, "notDirectory");
    }

    #[test]
    fn preview_lists_only_folders_sorted_by_name() {
        let dir = TempDir::new("preview");
        fs::create_dir(dir.path().join("beta")).unwrap();
        fs::create_dir(dir.path().join("alpha")).unwrap();
        fs::write(dir.path().join("file.txt"), "hello").unwrap();

        let data = folder_preview(&dir.str(), 8).unwrap();
        let names: Vec<String> = data.entries.iter().map(|e| e.name.clone()).collect();
        assert_eq!(names, vec!["alpha".to_string(), "beta".to_string()]);
        assert!(data.entries.iter().all(|e| e.is_dir && !e.is_symlink));
        assert_eq!(data.total_count, 2);
        assert!(!data.truncated);
        assert!(!data.scan_limited);
        assert_eq!(data.skipped_symlinks, 0);

        let all = list_directory(&dir.str()).unwrap();
        let all_names: Vec<String> = all.iter().map(|e| e.name.clone()).collect();
        // folders first, then files
        assert_eq!(all_names, vec!["alpha".to_string(), "beta".to_string(), "file.txt".to_string()]);
        let file = all.iter().find(|e| e.name == "file.txt").unwrap();
        assert!(!file.is_dir);
        assert_eq!(file.size, Some(5));
        assert_eq!(file.extension.as_deref(), Some("txt"));
    }

    #[test]
    fn preview_limit_marks_truncated() {
        let dir = TempDir::new("limit");
        for i in 0..10 {
            fs::create_dir(dir.path().join(format!("folder-{:02}", i))).unwrap();
        }
        let data = folder_preview(&dir.str(), 3).unwrap();
        assert_eq!(data.entries.len(), 3);
        assert_eq!(data.total_count, 10);
        assert!(data.truncated);
        assert!(!data.scan_limited);
    }

    #[test]
    fn empty_folder_has_no_entries() {
        let dir = TempDir::new("empty");
        let data = folder_preview(&dir.str(), 8).unwrap();
        assert!(data.entries.is_empty());
        assert_eq!(data.total_count, 0);
        assert!(!data.truncated);
        assert!(list_directory(&dir.str()).unwrap().is_empty());
    }

    #[test]
    fn very_large_folder_stops_at_scan_limit() {
        let dir = TempDir::new("big");
        for i in 0..(MAX_SCAN_ENTRIES + 5) {
            fs::create_dir(dir.path().join(format!("d{:05}", i))).unwrap();
        }
        let data = folder_preview(&dir.str(), 8).unwrap();
        assert!(data.scan_limited);
        assert!(data.truncated);
        assert_eq!(data.total_count, MAX_SCAN_ENTRIES);
        assert!(data.entries.len() <= 8);
        assert_eq!(list_directory(&dir.str()).unwrap().len(), MAX_SCAN_ENTRIES);
    }

    #[test]
    fn symbolic_links_are_not_followed() {
        let dir = TempDir::new("links");
        let target = TempDir::new("target");
        fs::create_dir(target.path().join("inside")).unwrap();
        fs::create_dir(dir.path().join("real")).unwrap();
        let link_dir = dir.path().join("link-to-target");
        #[cfg(unix)]
        let created = std::os::unix::fs::symlink(target.path(), &link_dir).is_ok();
        #[cfg(windows)]
        let created = std::os::windows::fs::symlink_dir(target.path(), &link_dir).is_ok();
        #[cfg(not(any(unix, windows)))]
        let created = false;
        if !created {
            // Creating a symlink on Windows needs special rights. Skip in that case.
            return;
        }

        let data = folder_preview(&dir.str(), 8).unwrap();
        let names: Vec<String> = data.entries.iter().map(|e| e.name.clone()).collect();
        assert_eq!(names, vec!["real".to_string()]);
        assert_eq!(data.total_count, 1);
        assert_eq!(data.skipped_symlinks, 1);

        let all = list_directory(&dir.str()).unwrap();
        let link_entry = all.iter().find(|e| e.name == "link-to-target").expect("link entry listed");
        assert!(link_entry.is_symlink);
        assert!(!link_entry.is_dir);

        // A symbolic link cannot be used as a linked folder itself.
        let err = folder_preview(&link_dir.to_string_lossy(), 8).err().expect("symlink root is rejected");
        assert_eq!(err.kind, "error");
    }

    #[test]
    fn validate_path_rejects_parent_traversal() {
        assert!(validate_path("/tmp/../etc").is_err());
        assert!(validate_path("/tmp/ok").is_ok());
    }
}
