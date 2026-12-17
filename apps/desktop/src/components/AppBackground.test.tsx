import { beforeEach, describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";
import { AppBackground } from "./AppBackground";
import { usePreferencesStore } from "../stores/preferencesStore";

beforeEach(() => {
  usePreferencesStore.setState({
    backgroundImage: null,
    backgroundPreset: null,
    backgroundOpacity: 0.25,
    backgroundBlur: 0,
  });
});

describe("AppBackground", () => {
  it("renders nothing without a background", () => {
    const { container } = render(<AppBackground />);
    expect(container.firstChild).toBeNull();
  });

  it("renders the image with the chosen opacity and ignores the mouse", () => {
    usePreferencesStore.setState({ backgroundImage: "data:image/png;base64,AAA", backgroundOpacity: 0.4 });
    render(<AppBackground />);
    const el = screen.getByTestId("app-background");
    const layer = screen.getByTestId("app-background-layer");
    expect(el.style.opacity).toBe("0.4");
    expect(el.getAttribute("data-source")).toBe("image");
    expect(el.className).toContain("pointer-events-none");
    expect(el.className).toContain("overflow-hidden");
    expect(layer.getAttribute("style")).toContain("data:image/png;base64,AAA");
    expect(layer.style.filter).toBe("");
  });

  it("renders a gradient with blur and spreads the blurred layer past the edges", () => {
    usePreferencesStore.setState({ backgroundPreset: "aurora", backgroundOpacity: 0.5, backgroundBlur: 8 });
    render(<AppBackground />);
    const el = screen.getByTestId("app-background");
    const layer = screen.getByTestId("app-background-layer");
    expect(el.style.opacity).toBe("0.5");
    expect(el.getAttribute("data-source")).toBe("preset");
    expect(el.getAttribute("data-preset")).toBe("aurora");
    expect(layer.style.filter).toBe("blur(8px)");
    expect(layer.style.top).toBe("-16px");
    expect(layer.style.left).toBe("-16px");
  });

  it("prefers the image when both an image and a gradient exist", () => {
    usePreferencesStore.setState({ backgroundImage: "data:image/png;base64,AAA", backgroundPreset: "aurora" });
    render(<AppBackground />);
    expect(screen.getByTestId("app-background").getAttribute("data-source")).toBe("image");
  });
});
