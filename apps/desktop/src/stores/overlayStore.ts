import { create } from "zustand";
import { tauriService } from "../services/tauri";
import type { PlatformCapabilities } from "../types";

interface OverlayState {
  visible: boolean;
  clickThrough: boolean;
  pinned: boolean;
  capabilities: PlatformCapabilities | null;
  loadCapabilities: () => Promise<void>;
  setVisible: (v: boolean) => Promise<void>;
  setClickThrough: (v: boolean) => Promise<void>;
  setPinned: (v: boolean) => Promise<void>;
}

let overlayListenerAttached = false;

export const useOverlayStore = create<OverlayState>((set) => ({
  visible: true,
  clickThrough: false,
  pinned: false,
  capabilities: null,
  loadCapabilities: async () => {
    const [capabilities, pinnedPref] = await Promise.all([
      tauriService.getPlatformCapabilities(),
      tauriService.getPreference("window_always_on_top").catch(() => null),
    ]);
    set({ capabilities, pinned: pinnedPref === "true" });
    if (tauriService.isTauri() && !overlayListenerAttached) {
      overlayListenerAttached = true;
      try {
        const { listen } = await import("@tauri-apps/api/event");
        await listen<{ visible: boolean; clickThrough: boolean }>("overlay-visibility", (event) => {
          set({ visible: event.payload.visible, clickThrough: event.payload.clickThrough });
        });
      } catch {
        overlayListenerAttached = false;
      }
    }
  },
  setVisible: async (v) => {
    await tauriService.toggleOverlay(v);
    set({ visible: v });
  },
  setClickThrough: async (v) => {
    await tauriService.setClickThrough(v);
    set({ clickThrough: v });
  },
  setPinned: async (v) => {
    await tauriService.setPinned(v);
    set({ pinned: v });
  },
}));
