import { create } from "zustand";
import { tauriService } from "../services/tauri";
import { BACKGROUND_PRESETS } from "../lib/backgroundPresets";

export type Theme = "dark" | "light";
export type ViewMode = "cards" | "spatial";

const DEFAULT_BACKGROUND_OPACITY = 0.25;
const MAX_BACKGROUND_BLUR = 24;

interface PreferencesState {
  theme: Theme;
  viewMode: ViewMode;
  onboardingCompleted: boolean;
  loaded: boolean;
  backgroundImage: string | null;
  backgroundPreset: string | null;
  backgroundOpacity: number;
  backgroundBlur: number;
  load: () => Promise<void>;
  setTheme: (t: Theme) => void;
  setViewMode: (v: ViewMode) => void;
  completeOnboarding: () => Promise<void>;
  setBackgroundFromPath: (path: string) => Promise<void>;
  setBackgroundDataUrl: (dataUrl: string | null) => void;
  removeBackgroundImage: () => Promise<void>;
  setBackgroundPreset: (presetId: string | null) => void;
  setBackgroundOpacity: (v: number) => void;
  setBackgroundBlur: (v: number) => void;
}

function applyTheme(t: Theme) {
  if (typeof document !== "undefined") {
    document.documentElement.classList.toggle("dark", t === "dark");
  }
}

function savePref(key: string, value: string) {
  void Promise.resolve(tauriService.setPreference(key, value)).catch(() => {});
}

export const usePreferencesStore = create<PreferencesState>((set, get) => ({
  theme: "dark",
  viewMode: "cards",
  onboardingCompleted: false,
  loaded: false,
  backgroundImage: null,
  backgroundPreset: null,
  backgroundOpacity: DEFAULT_BACKGROUND_OPACITY,
  backgroundBlur: 0,
  load: async () => {
    try {
      const [theme, viewMode, done, opacity, preset, blur, bg] = await Promise.all([
        tauriService.getPreference("theme"),
        tauriService.getPreference("view_mode"),
        tauriService.getPreference("onboarding_completed"),
        tauriService.getPreference("background_opacity"),
        tauriService.getPreference("background_preset"),
        tauriService.getPreference("background_blur"),
        tauriService.getBackgroundImage().catch(() => null),
      ]);
      const t: Theme = theme === "light" ? "light" : "dark";
      const v: ViewMode = viewMode === "spatial" ? "spatial" : "cards";
      const parsed = opacity === null ? NaN : Number(opacity);
      const bgOpacity = Number.isFinite(parsed)
        ? Math.min(1, Math.max(0, parsed))
        : DEFAULT_BACKGROUND_OPACITY;
      const parsedBlur = blur === null ? NaN : Number(blur);
      const bgBlur = Number.isFinite(parsedBlur)
        ? Math.min(MAX_BACKGROUND_BLUR, Math.max(0, parsedBlur))
        : 0;
      const bgPreset = BACKGROUND_PRESETS.some((p) => p.id === preset) ? preset : null;
      applyTheme(t);
      set({
        theme: t,
        viewMode: v,
        onboardingCompleted: done === "true",
        backgroundImage: bg,
        backgroundPreset: bgPreset,
        backgroundOpacity: bgOpacity,
        backgroundBlur: bgBlur,
        loaded: true,
      });
    } catch {
      set({ loaded: true });
    }
  },
  setTheme: (t) => {
    applyTheme(t);
    set({ theme: t });
    savePref("theme", t);
  },
  setViewMode: (v) => {
    set({ viewMode: v });
    savePref("view_mode", v);
  },
  completeOnboarding: async () => {
    const { theme, viewMode } = get();
    await Promise.all([
      tauriService.setPreference("onboarding_completed", "true"),
      tauriService.setPreference("theme", theme),
      tauriService.setPreference("view_mode", viewMode),
    ]);
    set({ onboardingCompleted: true });
  },
  setBackgroundFromPath: async (path) => {
    const dataUrl = await tauriService.setBackgroundImage(path);
    set({ backgroundImage: dataUrl, backgroundPreset: null });
    savePref("background_preset", "");
  },
  setBackgroundDataUrl: (dataUrl) => {
    set({ backgroundImage: dataUrl, backgroundPreset: null });
    savePref("background_preset", "");
  },
  removeBackgroundImage: async () => {
    await tauriService.setBackgroundImage(null);
    set({ backgroundImage: null });
  },
  setBackgroundPreset: (presetId) => {
    const id = BACKGROUND_PRESETS.some((p) => p.id === presetId) ? presetId : null;
    set({ backgroundPreset: id });
    savePref("background_preset", id ?? "");
    if (id && get().backgroundImage) {
      // A gradient replaces the picture, so only one background is active.
      set({ backgroundImage: null });
      void Promise.resolve(tauriService.setBackgroundImage(null)).catch(() => {});
    }
  },
  setBackgroundOpacity: (v) => {
    const clamped = Math.min(1, Math.max(0, v));
    set({ backgroundOpacity: clamped });
    savePref("background_opacity", String(clamped));
  },
  setBackgroundBlur: (v) => {
    const clamped = Math.min(MAX_BACKGROUND_BLUR, Math.max(0, Math.round(v)));
    set({ backgroundBlur: clamped });
    savePref("background_blur", String(clamped));
  },
}));
