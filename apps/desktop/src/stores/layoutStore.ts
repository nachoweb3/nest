import { create } from "zustand";
import { tauriService } from "../services/tauri";
import type { LayoutItem } from "../types";

interface LayoutState {
  items: LayoutItem[];
  load: (workspaceId: string, viewMode: string) => Promise<void>;
  upsert: (item: LayoutItem) => Promise<void>;
}

export const useLayoutStore = create<LayoutState>((set, get) => ({
  items: [],
  load: async (workspaceId, viewMode) => {
    const items = await tauriService.getLayout(workspaceId, viewMode);
    set({ items });
  },
  upsert: async (item) => {
    await tauriService.saveLayout(item);
    const idx = get().items.findIndex((i) => i.id === item.id || i.nestId === item.nestId);
    if (idx >= 0) {
      const next = [...get().items];
      next[idx] = item;
      set({ items: next });
    } else {
      set({ items: [...get().items, item] });
    }
  },
}));