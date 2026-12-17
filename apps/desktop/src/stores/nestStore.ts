import { create } from "zustand";
import { tauriService } from "../services/tauri";
import type { Nest, NestRoot } from "../types";

interface NestState {
  nests: Nest[];
  loading: boolean;
  load: (workspaceId: string) => Promise<void>;
  create: (p: { workspaceId: string; name: string; color: string; icon: string; size: Nest["size"]; viewMode: Nest["viewMode"] }) => Promise<Nest>;
  update: (id: string, patch: Partial<Nest>) => Promise<void>;
  remove: (id: string) => Promise<void>;
  addRoot: (nestId: string, path: string, displayName?: string) => Promise<NestRoot>;
  removeRoot: (id: string) => Promise<void>;
}

export const useNestStore = create<NestState>((set, get) => ({
  nests: [],
  loading: false,
  load: async (workspaceId) => {
    set({ loading: true });
    const nests = await tauriService.listNests(workspaceId);
    set({ nests, loading: false });
  },
  create: async (p) => {
    const n = await tauriService.createNest(p);
    set({ nests: [...get().nests, { ...n, roots: [] }] });
    return n;
  },
  update: async (id, patch) => {
    const updated = await tauriService.updateNest(id, patch);
    set({ nests: get().nests.map((n) => (n.id === id ? { ...n, ...updated, roots: n.roots } : n)) });
  },
  remove: async (id) => {
    await tauriService.deleteNest(id);
    set({ nests: get().nests.filter((n) => n.id !== id) });
  },
  addRoot: async (nestId, path, displayName) => {
    const r = await tauriService.addRootPath(nestId, path, displayName);
    set({
      nests: get().nests.map((n) =>
        n.id === nestId ? { ...n, roots: [...n.roots, r] } : n,
      ),
    });
    return r;
  },
  removeRoot: async (id) => {
    await tauriService.removeRootPath(id);
    set({ nests: get().nests.map((n) => ({ ...n, roots: n.roots.filter((r) => r.id !== id) })) });
  },
}));