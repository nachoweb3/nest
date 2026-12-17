import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("../services/tauri", () => ({
  tauriService: {
    isTauri: vi.fn(() => false),
    getPlatformCapabilities: vi.fn(),
    getPreference: vi.fn(),
    toggleOverlay: vi.fn(),
    setClickThrough: vi.fn(),
    setPinned: vi.fn(),
  },
}));

import { useOverlayStore } from "./overlayStore";
import { tauriService } from "../services/tauri";
import type { PlatformCapabilities } from "../types";

const svc = vi.mocked(tauriService);

const caps: PlatformCapabilities = {
  transparentOverlay: true,
  alwaysOnTop: true,
  clickThrough: true,
  globalShortcut: true,
  nativeNotifications: true,
  notes: [],
};

beforeEach(() => {
  vi.clearAllMocks();
  useOverlayStore.setState({ visible: true, clickThrough: false, pinned: false, capabilities: null });
});

describe("overlayStore", () => {
  it("loads capabilities and the saved pin state", async () => {
    svc.getPlatformCapabilities.mockResolvedValue(caps);
    svc.getPreference.mockResolvedValue("true");
    await useOverlayStore.getState().loadCapabilities();
    expect(svc.getPreference).toHaveBeenCalledWith("window_always_on_top");
    expect(useOverlayStore.getState().capabilities).toEqual(caps);
    expect(useOverlayStore.getState().pinned).toBe(true);
  });

  it("treats a missing pin preference as not pinned", async () => {
    svc.getPlatformCapabilities.mockResolvedValue(caps);
    svc.getPreference.mockResolvedValue(null);
    await useOverlayStore.getState().loadCapabilities();
    expect(useOverlayStore.getState().pinned).toBe(false);
  });

  it("setVisible calls the backend and updates state", async () => {
    svc.toggleOverlay.mockResolvedValue(undefined);
    await useOverlayStore.getState().setVisible(false);
    expect(svc.toggleOverlay).toHaveBeenCalledWith(false);
    expect(useOverlayStore.getState().visible).toBe(false);
  });

  it("setClickThrough calls the backend and updates state", async () => {
    svc.setClickThrough.mockResolvedValue(undefined);
    await useOverlayStore.getState().setClickThrough(true);
    expect(svc.setClickThrough).toHaveBeenCalledWith(true);
    expect(useOverlayStore.getState().clickThrough).toBe(true);
  });

  it("setPinned calls the backend and updates state", async () => {
    svc.setPinned.mockResolvedValue(undefined);
    await useOverlayStore.getState().setPinned(true);
    expect(svc.setPinned).toHaveBeenCalledWith(true);
    expect(useOverlayStore.getState().pinned).toBe(true);
  });
});
