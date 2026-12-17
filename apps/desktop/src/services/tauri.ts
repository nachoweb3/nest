import type { Nest, NestRoot, Workspace, LayoutItem, FolderPreview, PlatformCapabilities, FolderEntry } from "../types";

const isTauri = () => typeof window !== "undefined" && !!(window as any).__TAURI_INTERNALS__;

async function invoke<T>(cmd: string, args?: Record<string, unknown>): Promise<T> {
  if (isTauri()) {
    const { invoke: tauriInvoke } = await import("@tauri-apps/api/core");
    return tauriInvoke<T>(cmd, args);
  }
  return mockInvoke<T>(cmd, args);
}

// ---------- in-browser mock so the UI is fully demonstrable ----------

const STORAGE_KEY = "nest.mock.db";
interface MockDB {
  workspaces: Workspace[];
  nests: Nest[];
  roots: NestRoot[];
  layouts: LayoutItem[];
  activeWorkspaceId: string;
  prefs: Record<string, string>;
}
function loadDb(): MockDB {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) return JSON.parse(raw);
  } catch {}
  const ws: Workspace = { id: "ws-default", name: "Default", createdAt: new Date().toISOString(), updatedAt: new Date().toISOString() };
  return { workspaces: [ws], nests: [], roots: [], layouts: [], activeWorkspaceId: ws.id, prefs: {} };
}
function saveDb(db: MockDB) { localStorage.setItem(STORAGE_KEY, JSON.stringify(db)); }
function uid() { return Math.random().toString(36).slice(2) + Date.now().toString(36); }

async function mockInvoke<T>(cmd: string, args?: Record<string, unknown>): Promise<T> {
  const db = loadDb();
  await new Promise((r) => setTimeout(r, 80));
  switch (cmd) {
    case "list_workspaces": return db.workspaces as T;
    case "create_workspace": {
      const w: Workspace = { id: uid(), name: (args?.name as string) ?? "Workspace", createdAt: new Date().toISOString(), updatedAt: new Date().toISOString() };
      db.workspaces.push(w); saveDb(db); return w as T;
    }
    case "set_active_workspace": { db.activeWorkspaceId = args?.id as string; saveDb(db); return undefined as T; }
    case "get_active_workspace": return db.activeWorkspaceId as T;
    case "list_nests": {
      const wsId = args?.workspaceId as string;
      const nests = db.nests.filter((n) => n.workspaceId === wsId).map((n) => ({ ...n, roots: db.roots.filter((r) => r.nestId === n.id) }));
      return nests as T;
    }
    case "create_nest": {
      const n: Nest = {
        id: uid(),
        workspaceId: args?.workspaceId as string,
        name: (args?.name as string) ?? "New Nest",
        color: (args?.color as string) ?? "#8B7CFF",
        icon: (args?.icon as string) ?? "folder",
        coverImage: null,
        size: (args?.size as Nest["size"]) ?? "normal",
        viewMode: (args?.viewMode as Nest["viewMode"]) ?? "cards",
        parentId: null,
        roots: [],
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };
      db.nests.push(n); saveDb(db); return n as T;
    }
    case "update_nest": {
      const id = args?.id as string;
      const idx = db.nests.findIndex((n) => n.id === id);
      if (idx >= 0) { db.nests[idx] = { ...db.nests[idx], ...(args?.patch as object), updatedAt: new Date().toISOString() }; saveDb(db); }
      return db.nests[idx] as T;
    }
    case "delete_nest": {
      const id = args?.id as string;
      db.nests = db.nests.filter((n) => n.id !== id);
      db.roots = db.roots.filter((r) => r.nestId !== id);
      db.layouts = db.layouts.filter((l) => l.nestId !== id);
      saveDb(db); return undefined as T;
    }
    case "add_root_path": {
      const r: NestRoot = { id: uid(), nestId: args?.nestId as string, path: args?.path as string, displayName: (args?.displayName as string) ?? (args?.path as string).split(/[/\\]/).pop() ?? "", sortOrder: db.roots.filter((x) => x.nestId === args?.nestId).length, lastCheckedAt: new Date().toISOString() };
      db.roots.push(r); saveDb(db); return r as T;
    }
    case "remove_root_path": {
      db.roots = db.roots.filter((r) => r.id !== args?.id); saveDb(db); return undefined as T;
    }
    case "get_layout": {
      const wsId = args?.workspaceId as string; const vm = args?.viewMode as string;
      return db.layouts.filter((l) => l.workspaceId === wsId && l.viewMode === vm) as T;
    }
    case "save_layout": {
      const item = args?.item as LayoutItem;
      const idx = db.layouts.findIndex((l) => l.id === item.id);
      if (idx >= 0) db.layouts[idx] = item; else db.layouts.push({ ...item, id: item.id || uid() });
      saveDb(db); return undefined as T;
    }
    case "get_folder_preview": {
      const path = args?.path as string;
      const entries: FolderEntry[] = [
        { name: "Project Alpha", path: path + "/Project Alpha", isDir: true },
        { name: "Assets", path: path + "/Assets", isDir: true },
        { name: "Archive", path: path + "/Archive", isDir: true },
      ];
      const preview: FolderPreview = { path, entries, totalCount: entries.length, truncated: false, state: "ok" };
      return preview as T;
    }
    case "get_background_image": return ((db.prefs["background_image"] || null) as T);
    case "set_background_image": {
      const src = (args?.sourcePath as string | null | undefined) ?? null;
      if (!src) {
        delete db.prefs["background_image"];
        saveDb(db);
        return (null as T);
      }
      if (src.startsWith("data:")) {
        db.prefs["background_image"] = src;
        saveDb(db);
        return (src as T);
      }
      throw new Error("Browser preview can only load images through the file picker.");
    }
    case "get_preference": return ((db.prefs[args?.key as string] ?? null) as T);
    case "set_preference": { db.prefs[args?.key as string] = args?.value as string; saveDb(db); return undefined as T; }
    case "open_in_file_manager": { return undefined as T; }
    case "toggle_overlay": { return undefined as T; }
    case "set_click_through": { return undefined as T; }
    case "window_minimize": { return undefined as T; }
    case "window_close": { return undefined as T; }
    case "set_pinned": {
      db.prefs["window_always_on_top"] = args?.pinned ? "true" : "false";
      saveDb(db);
      return undefined as T;
    }
    case "get_platform_capabilities": {
      const caps: PlatformCapabilities = {
        transparentOverlay: false,
        alwaysOnTop: false,
        clickThrough: false,
        globalShortcut: false,
        nativeNotifications: false,
        notes: ["Running in browser preview mode. Desktop overlay features are off."],
      };
      return caps as T;
    }
    default: throw new Error("Unknown command: " + cmd);
  }
}

export const tauriService = {
  isTauri,
  // workspaces
  listWorkspaces: () => invoke<Workspace[]>("list_workspaces"),
  createWorkspace: (name: string) => invoke<Workspace>("create_workspace", { name }),
  setActiveWorkspace: (id: string) => invoke<void>("set_active_workspace", { id }),
  getActiveWorkspace: () => invoke<string>("get_active_workspace"),
  // nests
  listNests: (workspaceId: string) => invoke<Nest[]>("list_nests", { workspaceId }),
  createNest: (p: { workspaceId: string; name: string; color: string; icon: string; size: Nest["size"]; viewMode: Nest["viewMode"] }) =>
    invoke<Nest>("create_nest", p),
  updateNest: (id: string, patch: Partial<Nest>) => invoke<Nest>("update_nest", { id, patch }),
  deleteNest: (id: string) => invoke<void>("delete_nest", { id }),
  addRootPath: (nestId: string, path: string, displayName?: string) => invoke<NestRoot>("add_root_path", { nestId, path, displayName }),
  removeRootPath: (id: string) => invoke<void>("remove_root_path", { id }),
  // layout
  getLayout: (workspaceId: string, viewMode: string) => invoke<LayoutItem[]>("get_layout", { workspaceId, viewMode }),
  saveLayout: (item: LayoutItem) => invoke<void>("save_layout", { item }),
  // fs
  getFolderPreview: (path: string) => invoke<FolderPreview>("get_folder_preview", { path }),
  openInFileManager: (path: string) => invoke<void>("open_in_file_manager", { path }),
  // overlay
  toggleOverlay: (visible: boolean) => invoke<void>("toggle_overlay", { visible }),
  setClickThrough: (enabled: boolean) => invoke<void>("set_click_through", { enabled }),
  getPlatformCapabilities: () => invoke<PlatformCapabilities>("get_platform_capabilities"),
  // background
  getBackgroundImage: () => invoke<string | null>("get_background_image"),
  setBackgroundImage: (sourcePath: string | null) => invoke<string | null>("set_background_image", { sourcePath }),
  // window
  windowMinimize: () => invoke<void>("window_minimize"),
  windowClose: () => invoke<void>("window_close"),
  setPinned: (pinned: boolean) => invoke<void>("set_pinned", { pinned }),
  // preferences
  getPreference: (key: string) => invoke<string | null>("get_preference", { key }),
  setPreference: (key: string, value: string) => invoke<void>("set_preference", { key, value }),
};