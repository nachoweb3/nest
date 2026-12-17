import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("../services/tauri", () => ({
  tauriService: {
    isTauri: vi.fn(() => false),
    getPreference: vi.fn(),
    setPreference: vi.fn(),
    getBackgroundImage: vi.fn(),
    setBackgroundImage: vi.fn(),
  },
}));

import { usePreferencesStore } from "./preferencesStore";
import { tauriService } from "../services/tauri";

const svc = vi.mocked(tauriService);

beforeEach(() => {
  vi.clearAllMocks();
  document.documentElement.classList.remove("dark");
  usePreferencesStore.setState({
    theme: "dark",
    viewMode: "cards",
    onboardingCompleted: false,
    loaded: false,
    backgroundImage: null,
    backgroundPreset: null,
    backgroundOpacity: 0.25,
    backgroundBlur: 0,
  });
  svc.getBackgroundImage.mockResolvedValue(null);
  svc.setPreference.mockResolvedValue(undefined);
});

describe("preferencesStore", () => {
  it("loads saved preferences and removes the dark class for the light theme", async () => {
    const prefs: Record<string, string> = { theme: "light", view_mode: "spatial", onboarding_completed: "true" };
    svc.getPreference.mockImplementation(async (key: string) => prefs[key] ?? null);
    await usePreferencesStore.getState().load();
    const s = usePreferencesStore.getState();
    expect(s.theme).toBe("light");
    expect(s.viewMode).toBe("spatial");
    expect(s.onboardingCompleted).toBe(true);
    expect(s.loaded).toBe(true);
    expect(document.documentElement.classList.contains("dark")).toBe(false);
  });

  it("uses defaults when nothing is saved", async () => {
    svc.getPreference.mockResolvedValue(null);
    await usePreferencesStore.getState().load();
    const s = usePreferencesStore.getState();
    expect(s.theme).toBe("dark");
    expect(s.viewMode).toBe("cards");
    expect(s.onboardingCompleted).toBe(false);
    expect(s.backgroundPreset).toBeNull();
    expect(s.backgroundBlur).toBe(0);
    expect(s.loaded).toBe(true);
    expect(document.documentElement.classList.contains("dark")).toBe(true);
  });

  it("sets loaded when loading fails", async () => {
    svc.getPreference.mockRejectedValue(new Error("db down"));
    await usePreferencesStore.getState().load();
    expect(usePreferencesStore.getState().loaded).toBe(true);
    expect(usePreferencesStore.getState().theme).toBe("dark");
  });

  it("setTheme updates the state, the html class and saves the preference", () => {
    usePreferencesStore.getState().setTheme("light");
    expect(usePreferencesStore.getState().theme).toBe("light");
    expect(document.documentElement.classList.contains("dark")).toBe(false);
    expect(svc.setPreference).toHaveBeenCalledWith("theme", "light");
    usePreferencesStore.getState().setTheme("dark");
    expect(document.documentElement.classList.contains("dark")).toBe(true);
  });

  it("setViewMode updates the state and saves the preference", () => {
    usePreferencesStore.getState().setViewMode("spatial");
    expect(usePreferencesStore.getState().viewMode).toBe("spatial");
    expect(svc.setPreference).toHaveBeenCalledWith("view_mode", "spatial");
  });

  it("completeOnboarding saves theme, view mode and the flag", async () => {
    usePreferencesStore.setState({ theme: "light", viewMode: "spatial" });
    await usePreferencesStore.getState().completeOnboarding();
    expect(svc.setPreference).toHaveBeenCalledWith("onboarding_completed", "true");
    expect(svc.setPreference).toHaveBeenCalledWith("theme", "light");
    expect(svc.setPreference).toHaveBeenCalledWith("view_mode", "spatial");
    expect(usePreferencesStore.getState().onboardingCompleted).toBe(true);
  });

  it("loads the saved background image, gradient, opacity and blur", async () => {
    const prefs: Record<string, string> = {
      background_opacity: "0.4",
      background_preset: "aurora",
      background_blur: "8",
    };
    svc.getPreference.mockImplementation(async (key: string) => prefs[key] ?? null);
    svc.getBackgroundImage.mockResolvedValue("data:image/png;base64,AAA");
    await usePreferencesStore.getState().load();
    const s = usePreferencesStore.getState();
    expect(s.backgroundImage).toBe("data:image/png;base64,AAA");
    expect(s.backgroundPreset).toBe("aurora");
    expect(s.backgroundOpacity).toBe(0.4);
    expect(s.backgroundBlur).toBe(8);
  });

  it("ignores an unknown gradient and clamps a saved blur value", async () => {
    const prefs: Record<string, string> = { background_preset: "nope", background_blur: "99" };
    svc.getPreference.mockImplementation(async (key: string) => prefs[key] ?? null);
    await usePreferencesStore.getState().load();
    expect(usePreferencesStore.getState().backgroundPreset).toBeNull();
    expect(usePreferencesStore.getState().backgroundBlur).toBe(24);
  });

  it("setBackgroundFromPath stores the image and clears an active gradient", async () => {
    usePreferencesStore.setState({ backgroundPreset: "aurora" });
    svc.setBackgroundImage.mockResolvedValue("data:image/png;base64,BBB");
    await usePreferencesStore.getState().setBackgroundFromPath("C:\\pics\\bg.png");
    expect(svc.setBackgroundImage).toHaveBeenCalledWith("C:\\pics\\bg.png");
    expect(usePreferencesStore.getState().backgroundImage).toBe("data:image/png;base64,BBB");
    expect(usePreferencesStore.getState().backgroundPreset).toBeNull();
    expect(svc.setPreference).toHaveBeenCalledWith("background_preset", "");
  });

  it("removeBackgroundImage clears the image", async () => {
    usePreferencesStore.setState({ backgroundImage: "data:image/png;base64,BBB" });
    svc.setBackgroundImage.mockResolvedValue(null);
    await usePreferencesStore.getState().removeBackgroundImage();
    expect(svc.setBackgroundImage).toHaveBeenCalledWith(null);
    expect(usePreferencesStore.getState().backgroundImage).toBeNull();
  });

  it("setBackgroundPreset saves a gradient and replaces the image", async () => {
    usePreferencesStore.setState({ backgroundImage: "data:image/png;base64,AAA" });
    svc.setBackgroundImage.mockResolvedValue(null);
    usePreferencesStore.getState().setBackgroundPreset("aurora");
    await Promise.resolve();
    const s = usePreferencesStore.getState();
    expect(s.backgroundPreset).toBe("aurora");
    expect(s.backgroundImage).toBeNull();
    expect(svc.setPreference).toHaveBeenCalledWith("background_preset", "aurora");
    expect(svc.setBackgroundImage).toHaveBeenCalledWith(null);
  });

  it("setBackgroundPreset ignores unknown ids and clears with null", () => {
    usePreferencesStore.setState({ backgroundPreset: "aurora" });
    usePreferencesStore.getState().setBackgroundPreset("nope");
    expect(usePreferencesStore.getState().backgroundPreset).toBeNull();
    expect(svc.setPreference).toHaveBeenCalledWith("background_preset", "");
    usePreferencesStore.getState().setBackgroundPreset("ocean");
    expect(usePreferencesStore.getState().backgroundPreset).toBe("ocean");
  });

  it("setBackgroundOpacity clamps the value and saves it", () => {
    usePreferencesStore.getState().setBackgroundOpacity(0.7);
    expect(usePreferencesStore.getState().backgroundOpacity).toBe(0.7);
    expect(svc.setPreference).toHaveBeenCalledWith("background_opacity", "0.7");
    usePreferencesStore.getState().setBackgroundOpacity(2);
    expect(usePreferencesStore.getState().backgroundOpacity).toBe(1);
  });

  it("setBackgroundBlur clamps the value and saves it", () => {
    usePreferencesStore.getState().setBackgroundBlur(10);
    expect(usePreferencesStore.getState().backgroundBlur).toBe(10);
    expect(svc.setPreference).toHaveBeenCalledWith("background_blur", "10");
    usePreferencesStore.getState().setBackgroundBlur(99);
    expect(usePreferencesStore.getState().backgroundBlur).toBe(24);
    usePreferencesStore.getState().setBackgroundBlur(-5);
    expect(usePreferencesStore.getState().backgroundBlur).toBe(0);
  });
});
