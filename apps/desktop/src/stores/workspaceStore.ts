import { create } from "zustand";
import { tauriService } from "../services/tauri";
import type { Workspace } from "../types";

interface WorkspaceState {
  workspaces: Workspace[];
  activeId: string | null;
  loading: boolean;
  load: () => Promise<void>;
  create: (name: string) => Promise<Workspace>;
  setActive: (id: string) => Promise<void>;
}

export const useWorkspaceStore = create<WorkspaceState>((set, get) => ({
  workspaces: [],
  activeId: null,
  loading: false,
  load: async () => {
    set({ loading: true });
    const workspaces = await tauriService.listWorkspaces();
    const activeId = await tauriService.getActiveWorkspace().catch(() => workspaces[0]?.id ?? null);
    set({ workspaces, activeId: activeId ?? workspaces[0]?.id ?? null, loading: false });
  },
  create: async (name) => {
    const w = await tauriService.createWorkspace(name);
    set({ workspaces: [...get().workspaces, w], activeId: w.id });
    await tauriService.setActiveWorkspace(w.id);
    return w;
  },
  setActive: async (id) => {
    await tauriService.setActiveWorkspace(id);
    set({ activeId: id });
  },
}));