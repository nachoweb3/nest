import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

vi.mock("../services/tauri", () => ({
  tauriService: {
    isTauri: vi.fn(() => false),
    setPreference: vi.fn(),
    setBackgroundImage: vi.fn(),
    toggleOverlay: vi.fn(),
    setClickThrough: vi.fn(),
    getPlatformCapabilities: vi.fn(),
    getPreference: vi.fn(),
    getBackgroundImage: vi.fn(),
  },
}));

vi.mock("../services/folderPicker", () => ({
  pickImageFile: vi.fn(),
  pickImageDataUrlBrowser: vi.fn(),
}));

import { SettingsView } from "./SettingsView";
import { tauriService } from "../services/tauri";
import { pickImageDataUrlBrowser } from "../services/folderPicker";
import { usePreferencesStore } from "../stores/preferencesStore";
import { useOverlayStore } from "../stores/overlayStore";

const svc = vi.mocked(tauriService);

beforeEach(() => {
  vi.clearAllMocks();
  usePreferencesStore.setState({
    theme: "dark",
    viewMode: "cards",
    onboardingCompleted: true,
    loaded: true,
    backgroundImage: null,
    backgroundPreset: null,
    backgroundOpacity: 0.25,
    backgroundBlur: 0,
  });
  useOverlayStore.setState({ visible: true, clickThrough: false, pinned: false, capabilities: null });
  svc.setPreference.mockResolvedValue(undefined);
  svc.setBackgroundImage.mockResolvedValue(null);
});

describe("SettingsView background", () => {
  it("shows the background section with disabled sliders when there is no background", () => {
    render(<SettingsView />);
    expect(screen.getByText("Background")).toBeTruthy();
    expect(screen.getByText("No background yet. Choose a picture or a gradient to show behind your Nests.")).toBeTruthy();
    expect((screen.getByLabelText("Background opacity") as HTMLInputElement).disabled).toBe(true);
    expect((screen.getByLabelText("Background blur") as HTMLInputElement).disabled).toBe(true);
    expect(screen.getByText("Background blur").parentElement?.textContent).toContain("Off");
    expect(screen.queryByRole("button", { name: "Remove" })).toBeNull();
    expect(screen.getAllByRole("button", { name: /^Gradient / }).length).toBe(6);
    expect(screen.getByRole("button", { name: "Gradient Aurora" }).getAttribute("aria-pressed")).toBe("false");
  });

  it("loads a picked image in browser preview and enables the sliders", async () => {
    vi.mocked(pickImageDataUrlBrowser).mockResolvedValue("data:image/png;base64,AAA");
    svc.setBackgroundImage.mockResolvedValue("data:image/png;base64,AAA");
    const user = userEvent.setup();
    render(<SettingsView />);
    await user.click(screen.getByRole("button", { name: "Choose image" }));
    await waitFor(() =>
      expect(usePreferencesStore.getState().backgroundImage).toBe("data:image/png;base64,AAA"),
    );
    expect(svc.setBackgroundImage).toHaveBeenCalledWith("data:image/png;base64,AAA");
    expect((screen.getByLabelText("Background opacity") as HTMLInputElement).disabled).toBe(false);
    expect((screen.getByLabelText("Background blur") as HTMLInputElement).disabled).toBe(false);
    expect(screen.getByRole("button", { name: "Change image" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Remove" })).toBeTruthy();
    expect(screen.getByLabelText("Background preview")).toBeTruthy();
  });

  it("picks a gradient, toggles it off and removes it", async () => {
    const user = userEvent.setup();
    render(<SettingsView />);
    const aurora = screen.getByRole("button", { name: "Gradient Aurora" });
    await user.click(aurora);
    expect(usePreferencesStore.getState().backgroundPreset).toBe("aurora");
    expect(svc.setPreference).toHaveBeenCalledWith("background_preset", "aurora");
    expect(screen.getByRole("button", { name: "Gradient Aurora" }).getAttribute("aria-pressed")).toBe("true");
    expect((screen.getByLabelText("Background opacity") as HTMLInputElement).disabled).toBe(false);
    expect(screen.getByRole("button", { name: "Remove" })).toBeTruthy();
    expect(screen.getByLabelText("Background preview")).toBeTruthy();

    // Clicking the active gradient again turns it off.
    await user.click(screen.getByRole("button", { name: "Gradient Aurora" }));
    expect(usePreferencesStore.getState().backgroundPreset).toBeNull();
    expect(svc.setPreference).toHaveBeenLastCalledWith("background_preset", "");

    // Choosing another gradient and pressing Remove clears it.
    await user.click(screen.getByRole("button", { name: "Gradient Sunset" }));
    await user.click(screen.getByRole("button", { name: "Remove" }));
    expect(usePreferencesStore.getState().backgroundPreset).toBeNull();
    expect(svc.setBackgroundImage).not.toHaveBeenCalledWith(null);
  });

  it("changes the opacity and blur and saves the preferences", () => {
    usePreferencesStore.setState({ backgroundPreset: "aurora" });
    render(<SettingsView />);
    const opacity = screen.getByLabelText("Background opacity") as HTMLInputElement;
    fireEvent.change(opacity, { target: { value: "60" } });
    expect(usePreferencesStore.getState().backgroundOpacity).toBe(0.6);
    expect(svc.setPreference).toHaveBeenCalledWith("background_opacity", "0.6");
    expect(screen.getByText("60%")).toBeTruthy();

    const blur = screen.getByLabelText("Background blur") as HTMLInputElement;
    expect(blur.disabled).toBe(false);
    fireEvent.change(blur, { target: { value: "10" } });
    expect(usePreferencesStore.getState().backgroundBlur).toBe(10);
    expect(svc.setPreference).toHaveBeenCalledWith("background_blur", "10");
    expect(screen.getByText("10 px")).toBeTruthy();
  });

  it("removes the background image", async () => {
    usePreferencesStore.setState({ backgroundImage: "data:image/png;base64,AAA" });
    const user = userEvent.setup();
    render(<SettingsView />);
    await user.click(screen.getByRole("button", { name: "Remove" }));
    await waitFor(() => expect(usePreferencesStore.getState().backgroundImage).toBeNull());
    expect(svc.setBackgroundImage).toHaveBeenCalledWith(null);
  });
});
