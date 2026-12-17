use rusqlite::{params, Connection};
use serde::{Deserialize, Serialize};
use std::path::PathBuf;
use std::sync::Mutex;

pub struct Database {
    pub conn: Mutex<Connection>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct WorkspaceRow {
    pub id: String,
    pub name: String,
    pub created_at: String,
    pub updated_at: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct NestRow {
    pub id: String,
    pub workspace_id: String,
    pub name: String,
    pub color: String,
    pub icon: String,
    pub cover_image: Option<String>,
    pub size: String,
    pub view_mode: String,
    pub created_at: String,
    pub updated_at: String,
    pub parent_id: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct NestRootRow {
    pub id: String,
    pub nest_id: String,
    pub path: String,
    pub display_name: String,
    pub sort_order: i64,
    pub last_checked_at: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct LayoutRow {
    pub id: String,
    pub workspace_id: String,
    pub view_mode: String,
    pub nest_id: String,
    pub x: f64,
    pub y: f64,
    pub width: f64,
    pub height: f64,
    pub z_index: i64,
}

fn db_path() -> PathBuf {
    let base = dirs::data_local_dir().unwrap_or_else(|| PathBuf::from("."));
    let dir = base.join("nest");
    std::fs::create_dir_all(&dir).ok();
    dir.join("nest.db")
}

pub fn init() -> Result<Database, String> {
    let conn = Connection::open(db_path()).map_err(|e| e.to_string())?;
    conn.execute_batch(
        "PRAGMA journal_mode=WAL;
         PRAGMA foreign_keys=ON;",
    )
    .map_err(|e| e.to_string())?;
    migrate(&conn)?;
    Ok(Database { conn: Mutex::new(conn) })
}

fn migrate(conn: &Connection) -> Result<(), String> {
    conn.execute_batch(
        "CREATE TABLE IF NOT EXISTS workspaces (
            id TEXT PRIMARY KEY,
            name TEXT NOT NULL,
            created_at TEXT NOT NULL,
            updated_at TEXT NOT NULL
        );
        CREATE TABLE IF NOT EXISTS nests (
            id TEXT PRIMARY KEY,
            workspace_id TEXT NOT NULL,
            name TEXT NOT NULL,
            color TEXT NOT NULL,
            icon TEXT NOT NULL,
            cover_image TEXT,
            size TEXT NOT NULL,
            view_mode TEXT NOT NULL,
            created_at TEXT NOT NULL,
            updated_at TEXT NOT NULL,
            FOREIGN KEY(workspace_id) REFERENCES workspaces(id) ON DELETE CASCADE
        );
        CREATE TABLE IF NOT EXISTS nest_roots (
            id TEXT PRIMARY KEY,
            nest_id TEXT NOT NULL,
            path TEXT NOT NULL,
            display_name TEXT NOT NULL,
            sort_order INTEGER NOT NULL DEFAULT 0,
            last_checked_at TEXT,
            FOREIGN KEY(nest_id) REFERENCES nests(id) ON DELETE CASCADE
        );
        CREATE TABLE IF NOT EXISTS layouts (
            id TEXT PRIMARY KEY,
            workspace_id TEXT NOT NULL,
            view_mode TEXT NOT NULL,
            nest_id TEXT NOT NULL,
            x REAL NOT NULL,
            y REAL NOT NULL,
            width REAL NOT NULL,
            height REAL NOT NULL,
            z_index INTEGER NOT NULL DEFAULT 0,
            FOREIGN KEY(nest_id) REFERENCES nests(id) ON DELETE CASCADE
        );
        CREATE TABLE IF NOT EXISTS preferences (
            key TEXT PRIMARY KEY,
            value TEXT NOT NULL
        );",
    )
    .map_err(|e| e.to_string())?;

    // Add parent_id to older databases that do not have it yet.
    let mut columns: Vec<String> = Vec::new();
    if let Ok(mut stmt) = conn.prepare("PRAGMA table_info(nests)") {
        if let Ok(rows) = stmt.query_map([], |r| r.get::<_, String>(1)) {
            for col in rows.flatten() {
                columns.push(col);
            }
        }
    }
    if !columns.iter().any(|c| c == "parent_id") {
        conn.execute(
            "ALTER TABLE nests ADD COLUMN parent_id TEXT REFERENCES nests(id) ON DELETE SET NULL",
            [],
        )
        .map_err(|e| e.to_string())?;
    }

    // seed default workspace if empty
    let count: i64 = conn
        .query_row("SELECT COUNT(*) FROM workspaces", [], |r| r.get(0))
        .unwrap_or(0);
    if count == 0 {
        let now = chrono::Utc::now().to_rfc3339();
        conn.execute(
            "INSERT INTO workspaces (id, name, created_at, updated_at) VALUES (?1, ?2, ?3, ?4)",
            params!["ws-default", "Default", now, now],
        )
        .map_err(|e| e.to_string())?;
        conn.execute(
            "INSERT INTO preferences (key, value) VALUES (?1, ?2)",
            params!["active_workspace", "ws-default"],
        )
        .map_err(|e| e.to_string())?;
    }
    Ok(())
}

impl Database {
    pub fn list_workspaces(&self) -> Result<Vec<WorkspaceRow>, String> {
        let conn = self.conn.lock().unwrap();
        let mut stmt = conn
            .prepare("SELECT id, name, created_at, updated_at FROM workspaces ORDER BY created_at")
            .map_err(|e| e.to_string())?;
        let rows = stmt
            .query_map([], |r| {
                Ok(WorkspaceRow {
                    id: r.get(0)?,
                    name: r.get(1)?,
                    created_at: r.get(2)?,
                    updated_at: r.get(3)?,
                })
            })
            .map_err(|e| e.to_string())?;
        let mut out = Vec::new();
        for r in rows {
            out.push(r.map_err(|e| e.to_string())?);
        }
        Ok(out)
    }

    pub fn create_workspace(&self, name: &str) -> Result<WorkspaceRow, String> {
        let conn = self.conn.lock().unwrap();
        let id = uuid::Uuid::new_v4().to_string();
        let now = chrono::Utc::now().to_rfc3339();
        conn.execute(
            "INSERT INTO workspaces (id, name, created_at, updated_at) VALUES (?1, ?2, ?3, ?4)",
            params![id, name, now, now],
        )
        .map_err(|e| e.to_string())?;
        Ok(WorkspaceRow { id, name: name.to_string(), created_at: now.clone(), updated_at: now })
    }

    pub fn get_active_workspace(&self) -> Result<String, String> {
        Ok(self.get_preference("active_workspace")?.unwrap_or_else(|| "ws-default".to_string()))
    }

    pub fn set_active_workspace(&self, id: &str) -> Result<(), String> {
        self.set_preference("active_workspace", id)
    }

    pub fn list_nests(&self, workspace_id: &str) -> Result<Vec<(NestRow, Vec<NestRootRow>)>, String> {
        let conn = self.conn.lock().unwrap();
        let mut stmt = conn
            .prepare("SELECT id, workspace_id, name, color, icon, cover_image, size, view_mode, created_at, updated_at, parent_id FROM nests WHERE workspace_id = ?1 ORDER BY created_at")
            .map_err(|e| e.to_string())?;
        let nests: Vec<NestRow> = stmt
            .query_map(params![workspace_id], |r| {
                Ok(NestRow {
                    id: r.get(0)?,
                    workspace_id: r.get(1)?,
                    name: r.get(2)?,
                    color: r.get(3)?,
                    icon: r.get(4)?,
                    cover_image: r.get(5)?,
                    size: r.get(6)?,
                    view_mode: r.get(7)?,
                    created_at: r.get(8)?,
                    updated_at: r.get(9)?,
                    parent_id: r.get(10)?,
                })
            })
            .map_err(|e| e.to_string())?
            .filter_map(|r| r.ok())
            .collect();
        let mut out = Vec::new();
        for n in nests {
            let mut rstmt = conn
                .prepare("SELECT id, nest_id, path, display_name, sort_order, last_checked_at FROM nest_roots WHERE nest_id = ?1 ORDER BY sort_order")
                .map_err(|e| e.to_string())?;
            let roots: Vec<NestRootRow> = rstmt
                .query_map(params![n.id], |r| {
                    Ok(NestRootRow {
                        id: r.get(0)?,
                        nest_id: r.get(1)?,
                        path: r.get(2)?,
                        display_name: r.get(3)?,
                        sort_order: r.get(4)?,
                        last_checked_at: r.get(5)?,
                    })
                })
                .map_err(|e| e.to_string())?
                .filter_map(|r| r.ok())
                .collect();
            out.push((n, roots));
        }
        Ok(out)
    }

    pub fn create_nest(&self, workspace_id: &str, name: &str, color: &str, icon: &str, size: &str, view_mode: &str) -> Result<NestRow, String> {
        let conn = self.conn.lock().unwrap();
        let id = uuid::Uuid::new_v4().to_string();
        let now = chrono::Utc::now().to_rfc3339();
        conn.execute(
            "INSERT INTO nests (id, workspace_id, name, color, icon, cover_image, size, view_mode, created_at, updated_at) VALUES (?1,?2,?3,?4,?5,NULL,?6,?7,?8,?9)",
            params![id, workspace_id, name, color, icon, size, view_mode, now, now],
        )
        .map_err(|e| e.to_string())?;
        Ok(NestRow {
            id,
            workspace_id: workspace_id.to_string(),
            name: name.to_string(),
            color: color.to_string(),
            icon: icon.to_string(),
            cover_image: None,
            size: size.to_string(),
            view_mode: view_mode.to_string(),
            created_at: now.clone(),
            updated_at: now,
            parent_id: None,
        })
    }

    pub fn update_nest(&self, id: &str, patch: &serde_json::Value) -> Result<NestRow, String> {
        let conn = self.conn.lock().unwrap();
        let now = chrono::Utc::now().to_rfc3339();
        if let Some(name) = patch.get("name").and_then(|v| v.as_str()) {
            conn.execute("UPDATE nests SET name=?1, updated_at=?2 WHERE id=?3", params![name, now, id]).ok();
        }
        if let Some(color) = patch.get("color").and_then(|v| v.as_str()) {
            conn.execute("UPDATE nests SET color=?1, updated_at=?2 WHERE id=?3", params![color, now, id]).ok();
        }
        if let Some(icon) = patch.get("icon").and_then(|v| v.as_str()) {
            conn.execute("UPDATE nests SET icon=?1, updated_at=?2 WHERE id=?3", params![icon, now, id]).ok();
        }
        if let Some(size) = patch.get("size").and_then(|v| v.as_str()) {
            conn.execute("UPDATE nests SET size=?1, updated_at=?2 WHERE id=?3", params![size, now, id]).ok();
        }
        if let Some(vm) = patch.get("viewMode").and_then(|v| v.as_str()) {
            conn.execute("UPDATE nests SET view_mode=?1, updated_at=?2 WHERE id=?3", params![vm, now, id]).ok();
        }
        if let Some(cover) = patch.get("coverImage") {
            if cover.is_null() {
                conn.execute("UPDATE nests SET cover_image=NULL, updated_at=?1 WHERE id=?2", params![now, id]).ok();
            } else if let Some(url) = cover.as_str() {
                conn.execute("UPDATE nests SET cover_image=?1, updated_at=?2 WHERE id=?3", params![url, now, id]).ok();
            }
        }
        if let Some(parent) = patch.get("parentId") {
            if parent.is_null() {
                conn.execute("UPDATE nests SET parent_id=NULL, updated_at=?1 WHERE id=?2", params![now, id]).ok();
            } else if let Some(pid) = parent.as_str() {
                if pid.is_empty() {
                    conn.execute("UPDATE nests SET parent_id=NULL, updated_at=?1 WHERE id=?2", params![now, id]).ok();
                } else {
                    let own_ws: Option<String> = conn
                        .query_row("SELECT workspace_id FROM nests WHERE id=?1", params![id], |r| r.get(0))
                        .ok();
                    let parent_ws: Option<String> = conn
                        .query_row("SELECT workspace_id FROM nests WHERE id=?1", params![pid], |r| r.get(0))
                        .ok();
                    match (own_ws, parent_ws) {
                        (Some(ws), Some(pws)) if ws == pws => {
                            if pid == id {
                                return Err("A Nest cannot be its own parent.".to_string());
                            }
                            // Walk down from this Nest. The parent must not be a sub-Nest of it.
                            let sub_count: i64 = conn
                                .query_row(
                                    "WITH RECURSIVE sub(id) AS (SELECT id FROM nests WHERE parent_id = ?1 UNION ALL SELECT n.id FROM nests n JOIN sub s ON n.parent_id = s.id) SELECT COUNT(*) FROM sub WHERE id = ?2",
                                    params![id, pid],
                                    |r| r.get(0),
                                )
                                .unwrap_or(0);
                            if sub_count > 0 {
                                return Err("Cannot link a Nest to its own sub-Nest. That would make a loop.".to_string());
                            }
                            conn.execute("UPDATE nests SET parent_id=?1, updated_at=?2 WHERE id=?3", params![pid, now, id]).ok();
                        }
                        (Some(_), Some(_)) => return Err("A Nest can only link to a Nest in the same workspace.".to_string()),
                        _ => return Err("Parent Nest not found.".to_string()),
                    }
                }
            }
        }
        conn.query_row(
            "SELECT id, workspace_id, name, color, icon, cover_image, size, view_mode, created_at, updated_at, parent_id FROM nests WHERE id=?1",
            params![id],
            |r| {
                Ok(NestRow {
                    id: r.get(0)?,
                    workspace_id: r.get(1)?,
                    name: r.get(2)?,
                    color: r.get(3)?,
                    icon: r.get(4)?,
                    cover_image: r.get(5)?,
                    size: r.get(6)?,
                    view_mode: r.get(7)?,
                    created_at: r.get(8)?,
                    updated_at: r.get(9)?,
                    parent_id: r.get(10)?,
                })
            },
        )
        .map_err(|e| e.to_string())
    }

    pub fn delete_nest(&self, id: &str) -> Result<(), String> {
        let conn = self.conn.lock().unwrap();
        conn.execute("DELETE FROM nests WHERE id=?1", params![id]).map_err(|e| e.to_string())?;
        Ok(())
    }

    pub fn add_root(&self, nest_id: &str, path: &str, display_name: &str) -> Result<NestRootRow, String> {
        let conn = self.conn.lock().unwrap();
        let id = uuid::Uuid::new_v4().to_string();
        let now = chrono::Utc::now().to_rfc3339();
        let sort: i64 = conn
            .query_row("SELECT COUNT(*) FROM nest_roots WHERE nest_id=?1", params![nest_id], |r| r.get(0))
            .unwrap_or(0);
        conn.execute(
            "INSERT INTO nest_roots (id, nest_id, path, display_name, sort_order, last_checked_at) VALUES (?1,?2,?3,?4,?5,?6)",
            params![id, nest_id, path, display_name, sort, now],
        )
        .map_err(|e| e.to_string())?;
        Ok(NestRootRow { id, nest_id: nest_id.to_string(), path: path.to_string(), display_name: display_name.to_string(), sort_order: sort, last_checked_at: Some(now) })
    }

    pub fn remove_root(&self, id: &str) -> Result<(), String> {
        let conn = self.conn.lock().unwrap();
        conn.execute("DELETE FROM nest_roots WHERE id=?1", params![id]).map_err(|e| e.to_string())?;
        Ok(())
    }

    /// All linked folder paths, with no duplicates.
    pub fn list_root_paths(&self) -> Result<Vec<String>, String> {
        let conn = self.conn.lock().unwrap();
        let mut stmt = conn
            .prepare("SELECT DISTINCT path FROM nest_roots ORDER BY path")
            .map_err(|e| e.to_string())?;
        let rows = stmt.query_map([], |r| r.get::<_, String>(0)).map_err(|e| e.to_string())?;
        let mut out = Vec::new();
        for r in rows {
            out.push(r.map_err(|e| e.to_string())?);
        }
        Ok(out)
    }

    pub fn get_layout(&self, workspace_id: &str, view_mode: &str) -> Result<Vec<LayoutRow>, String> {
        let conn = self.conn.lock().unwrap();
        let mut stmt = conn
            .prepare("SELECT id, workspace_id, view_mode, nest_id, x, y, width, height, z_index FROM layouts WHERE workspace_id=?1 AND view_mode=?2")
            .map_err(|e| e.to_string())?;
        let rows = stmt
            .query_map(params![workspace_id, view_mode], |r| {
                Ok(LayoutRow {
                    id: r.get(0)?,
                    workspace_id: r.get(1)?,
                    view_mode: r.get(2)?,
                    nest_id: r.get(3)?,
                    x: r.get(4)?,
                    y: r.get(5)?,
                    width: r.get(6)?,
                    height: r.get(7)?,
                    z_index: r.get(8)?,
                })
            })
            .map_err(|e| e.to_string())?;
        let mut out = Vec::new();
        for r in rows {
            out.push(r.map_err(|e| e.to_string())?);
        }
        Ok(out)
    }

    pub fn save_layout(&self, item: &LayoutRow) -> Result<(), String> {
        let conn = self.conn.lock().unwrap();
        conn.execute(
            "INSERT INTO layouts (id, workspace_id, view_mode, nest_id, x, y, width, height, z_index) VALUES (?1,?2,?3,?4,?5,?6,?7,?8,?9)
             ON CONFLICT(id) DO UPDATE SET x=excluded.x, y=excluded.y, width=excluded.width, height=excluded.height, z_index=excluded.z_index",
            params![item.id, item.workspace_id, item.view_mode, item.nest_id, item.x, item.y, item.width, item.height, item.z_index],
        )
                .map_err(|e| e.to_string())?;
        Ok(())
    }

    pub fn get_preference(&self, key: &str) -> Result<Option<String>, String> {
        let conn = self.conn.lock().unwrap();
        match conn.query_row(
            "SELECT value FROM preferences WHERE key = ?1",
            params![key],
            |r| r.get::<_, String>(0),
        ) {
            Ok(v) => Ok(Some(v)),
            Err(rusqlite::Error::QueryReturnedNoRows) => Ok(None),
            Err(e) => Err(e.to_string()),
        }
    }

    pub fn set_preference(&self, key: &str, value: &str) -> Result<(), String> {
        let conn = self.conn.lock().unwrap();
        conn.execute(
            "INSERT INTO preferences (key, value) VALUES (?1, ?2) ON CONFLICT(key) DO UPDATE SET value = excluded.value",
            params![key, value],
        )
        .map_err(|e| e.to_string())?;
        Ok(())
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn test_db() -> Database {
        let conn = Connection::open_in_memory().expect("open in-memory db");
        conn.execute_batch("PRAGMA foreign_keys=ON;").expect("enable foreign keys");
        migrate(&conn).expect("migrate");
        Database { conn: Mutex::new(conn) }
    }

    #[test]
    fn seeds_default_workspace_and_active_preference() {
        let db = test_db();
        let workspaces = db.list_workspaces().unwrap();
        assert_eq!(workspaces.len(), 1);
        assert_eq!(workspaces[0].id, "ws-default");
        assert_eq!(workspaces[0].name, "Default");
        assert_eq!(db.get_active_workspace().unwrap(), "ws-default");
    }

    #[test]
    fn creates_workspace_and_switches_active_workspace() {
        let db = test_db();
        let w = db.create_workspace("Work").unwrap();
        assert_eq!(w.name, "Work");
        assert_eq!(db.list_workspaces().unwrap().len(), 2);
        db.set_active_workspace(&w.id).unwrap();
        assert_eq!(db.get_active_workspace().unwrap(), w.id);
    }

    #[test]
    fn nest_crud_roots_and_cover_image() {
        let db = test_db();
        let n = db.create_nest("ws-default", "Docs", "#8B7CFF", "folder", "normal", "cards").unwrap();
        assert_eq!(n.name, "Docs");
        assert!(n.cover_image.is_none());

        let r1 = db.add_root(&n.id, "/tmp/a", "a").unwrap();
        let r2 = db.add_root(&n.id, "/tmp/b", "b").unwrap();
        assert_eq!(r1.sort_order, 0);
        assert_eq!(r2.sort_order, 1);
        assert_eq!(db.list_root_paths().unwrap(), vec!["/tmp/a".to_string(), "/tmp/b".to_string()]);

        let patch = serde_json::json!({
            "name": "Docs 2",
            "color": "#40C99A",
            "icon": "star",
            "size": "large",
            "coverImage": "https://example.com/cover.jpg"
        });
        let updated = db.update_nest(&n.id, &patch).unwrap();
        assert_eq!(updated.name, "Docs 2");
        assert_eq!(updated.color, "#40C99A");
        assert_eq!(updated.icon, "star");
        assert_eq!(updated.size, "large");
        assert_eq!(updated.cover_image.as_deref(), Some("https://example.com/cover.jpg"));

        let listed = db.list_nests("ws-default").unwrap();
        assert_eq!(listed.len(), 1);
        assert_eq!(listed[0].0.name, "Docs 2");
        assert_eq!(listed[0].1.len(), 2);

        let cleared = db.update_nest(&n.id, &serde_json::json!({ "coverImage": null })).unwrap();
        assert!(cleared.cover_image.is_none());

        db.remove_root(&r1.id).unwrap();
        assert_eq!(db.list_nests("ws-default").unwrap()[0].1.len(), 1);

        db.delete_nest(&n.id).unwrap();
        assert!(db.list_nests("ws-default").unwrap().is_empty());
        assert!(db.list_root_paths().unwrap().is_empty());
    }

    #[test]
    fn update_missing_nest_fails() {
        let db = test_db();
        assert!(db.update_nest("missing", &serde_json::json!({ "name": "x" })).is_err());
    }

    #[test]
    fn layouts_are_saved_updated_listed_and_deleted_with_the_nest() {
        let db = test_db();
        let n = db.create_nest("ws-default", "Docs", "#8B7CFF", "folder", "normal", "spatial").unwrap();
        let item = LayoutRow {
            id: "layout-1".to_string(),
            workspace_id: "ws-default".to_string(),
            view_mode: "spatial".to_string(),
            nest_id: n.id.clone(),
            x: 10.0,
            y: 20.0,
            width: 300.0,
            height: 210.0,
            z_index: 1,
        };
        db.save_layout(&item).unwrap();
        let saved = db.get_layout("ws-default", "spatial").unwrap();
        assert_eq!(saved.len(), 1);
        assert_eq!(saved[0].x, 10.0);

        let moved = LayoutRow { x: 120.0, y: 80.0, ..item };
        db.save_layout(&moved).unwrap();
        let saved = db.get_layout("ws-default", "spatial").unwrap();
        assert_eq!(saved.len(), 1);
        assert_eq!(saved[0].x, 120.0);
        assert!(db.get_layout("ws-default", "cards").unwrap().is_empty());

        db.delete_nest(&n.id).unwrap();
        assert!(db.get_layout("ws-default", "spatial").unwrap().is_empty());
    }

    #[test]
    fn preferences_can_be_read_written_and_overwritten() {
        let db = test_db();
        assert_eq!(db.get_preference("theme").unwrap(), None);
        db.set_preference("theme", "dark").unwrap();
        db.set_preference("theme", "light").unwrap();
        assert_eq!(db.get_preference("theme").unwrap().as_deref(), Some("light"));
    }

    #[test]
    fn rows_serialize_with_camel_case_names() {
        let row = NestRow {
            id: "n-1".into(),
            workspace_id: "ws-default".into(),
            name: "Docs".into(),
            color: "#8B7CFF".into(),
            icon: "folder".into(),
            cover_image: Some("https://example.com/c.jpg".into()),
            size: "normal".into(),
            view_mode: "cards".into(),
            created_at: "t".into(),
            updated_at: "t".into(),
            parent_id: Some("n-0".into()),
        };
        let json = serde_json::to_value(&row).unwrap();
        assert_eq!(json["workspaceId"], "ws-default");
        assert_eq!(json["coverImage"], "https://example.com/c.jpg");
        assert_eq!(json["viewMode"], "cards");
        assert_eq!(json["parentId"], "n-0");
        assert!(json.get("workspace_id").is_none());
    }

    #[test]
    fn nests_can_link_in_several_levels_and_reject_loops() {
        let db = test_db();
        let a = db.create_nest("ws-default", "Root", "#8B7CFF", "folder", "normal", "cards").unwrap();
        let b = db.create_nest("ws-default", "Child", "#61C7FF", "folder", "normal", "cards").unwrap();
        let c = db.create_nest("ws-default", "Grandchild", "#40C99A", "folder", "normal", "cards").unwrap();

        let b = db.update_nest(&b.id, &serde_json::json!({ "parentId": a.id })).unwrap();
        assert_eq!(b.parent_id.as_deref(), Some(a.id.as_str()));
        let c = db.update_nest(&c.id, &serde_json::json!({ "parentId": b.id })).unwrap();
        assert_eq!(c.parent_id.as_deref(), Some(b.id.as_str()));

        let listed = db.list_nests("ws-default").unwrap();
        let child_row = listed.iter().find(|(n, _)| n.id == b.id).unwrap();
        assert_eq!(child_row.0.parent_id.as_deref(), Some(a.id.as_str()));

        // A Nest cannot be its own parent or the parent of its own parent.
        assert!(db.update_nest(&a.id, &serde_json::json!({ "parentId": a.id })).is_err());
        let err = db.update_nest(&a.id, &serde_json::json!({ "parentId": c.id })).err().unwrap();
        assert!(err.contains("loop"), "unexpected error: {err}");
        assert!(db.update_nest(&a.id, &serde_json::json!({ "parentId": "missing" })).is_err());

        // Clearing the parent works.
        let c = db.update_nest(&c.id, &serde_json::json!({ "parentId": null })).unwrap();
        assert!(c.parent_id.is_none());

        // Deleting a parent keeps the sub-Nest and clears its parent link.
        let c = db.update_nest(&c.id, &serde_json::json!({ "parentId": b.id })).unwrap();
        assert_eq!(c.parent_id.as_deref(), Some(b.id.as_str()));
        db.delete_nest(&a.id).unwrap();
        let listed = db.list_nests("ws-default").unwrap();
        let child_row = listed.iter().find(|(n, _)| n.id == b.id).unwrap();
        assert!(child_row.0.parent_id.is_none());
        let grand_row = listed.iter().find(|(n, _)| n.id == c.id).unwrap();
        assert_eq!(grand_row.0.parent_id.as_deref(), Some(b.id.as_str()));
    }
}
