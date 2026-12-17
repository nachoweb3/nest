import { useEffect, useState } from "react";
import { tauriService } from "./services/tauri";
import { useWorkspaceStore } from "./stores/workspaceStore";
import { useNestStore } from "./stores/nestStore";
import { useLayoutStore } from "./stores/layoutStore";
import { useOverlayStore } from "./stores/overlayStore";
import { usePreferencesStore } from "./stores/preferencesStore";
import { Toolbar } from "./components/Toolbar";
import { WindowControls } from "./components/WindowControls";
import { EditNestDialog } from "./components/EditNestDialog";
import { ConfirmDialog } from "./components/ConfirmDialog";
import { AppBackground } from "./components/AppBackground";
import { CardsView } from "./views/CardsView";
import { SpatialView } from "./views/SpatialView";
import { SettingsView } from "./views/SettingsView";
import { OnboardingView } from "./views/OnboardingView";
import { pickDirectory } from "./services/folderPicker";
import type { Nest, NestActions } from "./types";
import { Plus, Settings } from "lucide-react";

export default function App() {
  const workspaces = useWorkspaceStore((s) => s.workspaces);
  const activeId = useWorkspaceStore((s) => s.activeId);
  const loadWorkspaces = useWorkspaceStore((s) => s.load);
  const createWorkspace = useWorkspaceStore((s) => s.create);
  const setActiveWorkspace = useWorkspaceStore((s) => s.setActive);

  const nests = useNestStore((s) => s.nests);
  const loadNests = useNestStore((s) => s.load);
  const createNest = useNestStore((s) => s.create);
  const removeNest = useNestStore((s) => s.remove);
  const addRoot = useNestStore((s) => s.addRoot);
  const updateNest = useNestStore((s) => s.update);

  const loadLayout = useLayoutStore((s) => s.load);
  const overlay = useOverlayStore();
  const prefs = usePreferencesStore();

  const [search, setSearch] = useState("");
  const [showSettings, setShowSettings] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [pendingDelete, setPendingDelete] = useState<Nest | null>(null);

  useEffect(() => {
    void loadWorkspaces();
    void overlay.loadCapabilities();
    void usePreferencesStore.getState().load();
  }, []);

  useEffect(() => {
    if (activeId) {
      loadNests(activeId);
      loadLayout(activeId, prefs.viewMode);
    }
  }, [activeId, prefs.viewMode]);

  const handleOpenRoot = (path: string) => {
    void tauriService.openInFileManager(path);
  };

  const handleAddNest = async () => {
    if (!activeId) return;
    const path = await pickDirectory();
    if (!path) return;
    const name = path.split(/[/\\]/).pop() || "New Nest";
    const nest = await createNest({ workspaceId: activeId, name, color: "#8B7CFF", icon: "folder", size: "normal", viewMode: prefs.viewMode });
    await addRoot(nest.id, path, name);
  };

  const handleDuplicate = async (n: Nest) => {
    if (!activeId) return;
    const copy = await createNest({ workspaceId: activeId, name: n.name + " copy", color: n.color, icon: n.icon, size: n.size, viewMode: n.viewMode });
    for (const r of n.roots) await addRoot(copy.id, r.path, r.displayName);
  };

  const handleAddSubNest = async (parent: Nest) => {
    if (!activeId) return;
    const path = await pickDirectory();
    if (!path) return;
    const name = path.split(/[/\\]/).filter(Boolean).pop() || "New Nest";
    const child = await createNest({ workspaceId: activeId, name, color: parent.color, icon: parent.icon, size: "normal", viewMode: prefs.viewMode });
    await updateNest(child.id, { parentId: parent.id });
    await addRoot(child.id, path, name);
  };

  const activeWorkspace = workspaces.find((w) => w.id === activeId);
  const editing = nests.find((n) => n.id === editingId) ?? null;
  const query = search.trim().toLowerCase();
  const visibleNests = nests.filter((n) => {
    if (!query) return true;
    if (n.name.toLowerCase().includes(query)) return true;
    return n.roots.some((r) => r.displayName.toLowerCase().includes(query) || r.path.toLowerCase().includes(query));
  });
  const actions: NestActions = {
    onOpenRoot: handleOpenRoot,
    onEdit: (nest) => setEditingId(nest.id),
    onDelete: (id) => setPendingDelete(nests.find((n) => n.id === id) ?? null),
    onDuplicate: handleDuplicate,
    onAddSubNest: handleAddSubNest,
  };

  if (!prefs.loaded) {
    return (
      <div className="h-full flex items-center justify-center text-gray-500 text-sm">Loading…</div>
    );
  }

  if (!prefs.onboardingCompleted) {
    return (
      <div className="relative h-full overflow-hidden">
        <AppBackground />
        <div className="relative z-10 h-full">
          <OnboardingView />
        </div>
      </div>
    );
  }

  return (
    <div className="relative h-full overflow-hidden">
      <AppBackground />
      <div className="relative z-10 h-full flex flex-col">
      <header data-tauri-drag-region className="flex items-center justify-between px-4 pt-4 select-none">
        <div data-tauri-drag-region className="flex items-center gap-3 flex-1 min-w-0 self-stretch">
          <h1 data-tauri-drag-region className="text-2xl font-bold tracking-tight">NEST</h1>
          {activeWorkspace && (
            <span data-tauri-drag-region className="text-sm text-gray-500">
              {activeWorkspace.name}
            </span>
          )}
        </div>
        <div className="flex items-center gap-2">
          {workspaces.map((w) => (
            <button key={w.id} onClick={() => setActiveWorkspace(w.id)} className={`px-3 py-1.5 rounded-lg text-sm ${w.id === activeId ? "bg-white/10 text-white" : "text-gray-400 hover:bg-white/5"}`}>
              {w.name}
            </button>
          ))}
          <button onClick={async () => { const name = window.prompt("Workspace name:"); if (name) await createWorkspace(name); }} className="p-2 rounded-lg hover:bg-white/5 text-gray-400" title="New workspace">
            <Plus size={16} />
          </button>
          <button onClick={() => setShowSettings((s) => !s)} className="p-2 rounded-lg hover:bg-white/5 text-gray-400" title="Settings">
            <Settings size={16} />
          </button>
          <div className="w-px h-5 bg-white/10 mx-1" />
          <WindowControls />
        </div>
      </header>

      <div className="px-4 py-3">
        <Toolbar
          viewMode={prefs.viewMode}
          onViewMode={prefs.setViewMode}
          onAddNest={handleAddNest}
          search={search}
          onSearch={setSearch}
          resultCount={visibleNests.length}
          overlayVisible={overlay.visible}
          onToggleOverlay={() => overlay.setVisible(!overlay.visible)}
        />
      </div>

      <div className="flex-1 overflow-auto px-4 pb-4">
        {showSettings ? (
          <SettingsView />
        ) : prefs.viewMode === "cards" ? (
          <CardsView nests={visibleNests} actions={actions} search={search} onClearSearch={() => setSearch("")} onCreate={handleAddNest} />
        ) : (
          <SpatialView nests={visibleNests} workspaceId={activeId ?? ""} actions={actions} search={search} onClearSearch={() => setSearch("")} onCreate={handleAddNest} />
        )}
      </div>

      {editing && <EditNestDialog nest={editing} onClose={() => setEditingId(null)} />}

      {pendingDelete && (
        <ConfirmDialog
          title={`Delete "${pendingDelete.name}"?`}
          message="The Nest is removed from NEST. Its linked folders and your files on disk stay the same."
          confirmLabel="Delete Nest"
          danger
          onCancel={() => setPendingDelete(null)}
          onConfirm={async () => {
            const id = pendingDelete.id;
            setPendingDelete(null);
            if (editingId === id) setEditingId(null);
            await removeNest(id);
          }}
        />
      )}
      <footer className="shrink-0 pb-1.5 pt-0.5 text-center text-[10px] leading-none tracking-wide text-gray-500/80 select-none">
        by @nacho_web3
      </footer>
      </div>
    </div>
  );
}