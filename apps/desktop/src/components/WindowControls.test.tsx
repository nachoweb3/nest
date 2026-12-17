import { beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

vi.mock("../services/tauri", () => ({
  tauriService: {
    isTauri: vi.fn(() => false),
    setPinned: vi.fn(),
    windowMinimize: vi.fn(),
    windowClose: vi.fn(),
  },
}));

import { WindowControls } from "./WindowControls";
import { tauriService } from "../services/tauri";
import { useOverlayStore } from "../stores/overlayStore";

const svc = vi.mocked(tauriService);

beforeEach(() => {
  vi.clearAllMocks();
  useOverlayStore.setState({
    visible: true,
    clickThrough: false,
    pinned: false,
    capabilities: {
      transparentOverlay: true,
      alwaysOnTop: true,
      clickThrough: true,
      globalShortcut: true,
      nativeNotifications: true,
      notes: [],
    },
  });
});

describe("WindowControls", () => {
  it("pin toggles the always-on-top state", async () => {
    svc.setPinned.mockResolvedValue(undefined);
    const user = userEvent.setup();
    render(<WindowControls />);
    const pin = screen.getByLabelText("Pin window");
    expect(pin.getAttribute("aria-pressed")).toBe("false");
    await user.click(pin);
    expect(svc.setPinned).toHaveBeenCalledWith(true);
    await waitFor(() => expect(useOverlayStore.getState().pinned).toBe(true));
    expect(screen.getByLabelText("Pin window").getAttribute("aria-pressed")).toBe("true");
    expect(screen.getByLabelText("Pin window").getAttribute("title")).toBe("Unpin from top");
  });

  it("minimize and close call the window commands", async () => {
    svc.windowMinimize.mockResolvedValue(undefined);
    svc.windowClose.mockResolvedValue(undefined);
    const user = userEvent.setup();
    render(<WindowControls />);
    await user.click(screen.getByLabelText("Minimize window"));
    await user.click(screen.getByLabelText("Close window"));
    expect(svc.windowMinimize).toHaveBeenCalledTimes(1);
    expect(svc.windowClose).toHaveBeenCalledTimes(1);
  });

  it("disables pin when the platform cannot keep windows on top", () => {
    useOverlayStore.setState({
      capabilities: {
        transparentOverlay: false,
        alwaysOnTop: false,
        clickThrough: false,
        globalShortcut: false,
        nativeNotifications: false,
        notes: [],
      },
    });
    render(<WindowControls />);
    const pin = screen.getByLabelText("Pin window") as HTMLButtonElement;
    expect(pin.disabled).toBe(true);
  });
});
