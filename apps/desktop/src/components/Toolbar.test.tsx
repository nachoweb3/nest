import { useState } from "react";
import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Toolbar } from "./Toolbar";

function Harness() {
  const [search, setSearch] = useState("");
  return (
    <Toolbar
      viewMode="cards"
      onViewMode={() => {}}
      onAddNest={() => {}}
      search={search}
      onSearch={setSearch}
      overlayVisible
      onToggleOverlay={() => {}}
      resultCount={1}
    />
  );
}

describe("Toolbar", () => {
  it("shows the result count and clears the search", async () => {
    const user = userEvent.setup();
    render(<Harness />);
    const input = screen.getByLabelText("Search nests and folders") as HTMLInputElement;
    expect(screen.getByText("Ctrl K")).toBeTruthy();
    await user.type(input, "docs");
    expect(screen.getByText("1 result")).toBeTruthy();
    expect(input.value).toBe("docs");
    await user.click(screen.getByRole("button", { name: "Clear search" }));
    expect(input.value).toBe("");
    expect(screen.getByText("Ctrl K")).toBeTruthy();
  });

  it("focuses search with Ctrl+K and with /, and Escape clears it", async () => {
    const user = userEvent.setup();
    render(<Harness />);
    const input = screen.getByLabelText("Search nests and folders") as HTMLInputElement;
    fireEvent.keyDown(window, { key: "k", ctrlKey: true });
    expect(document.activeElement).toBe(input);
    await user.keyboard("abc");
    expect(input.value).toBe("abc");
    await user.keyboard("{Escape}");
    expect(input.value).toBe("");
    expect(document.activeElement).not.toBe(input);
    fireEvent.keyDown(document.body, { key: "/" });
    expect(document.activeElement).toBe(input);
  });
});
