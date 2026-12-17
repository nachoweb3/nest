import { describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { CardsView } from "./CardsView";
import type { NestActions } from "../types";

const actions: NestActions = {
  onOpenRoot: vi.fn(),
  onEdit: vi.fn(),
  onDelete: vi.fn(),
  onDuplicate: vi.fn(),
  onAddSubNest: vi.fn(),
};

describe("CardsView empty states", () => {
  it("shows a New Nest call to action when there are no Nests", async () => {
    const onCreate = vi.fn();
    const user = userEvent.setup();
    render(<CardsView nests={[]} actions={actions} onCreate={onCreate} />);
    expect(screen.getByText("No Nests yet")).toBeTruthy();
    await user.click(screen.getByRole("button", { name: "New Nest" }));
    expect(onCreate).toHaveBeenCalledTimes(1);
  });

  it("shows a no-results message and clears the search", async () => {
    const onClearSearch = vi.fn();
    const user = userEvent.setup();
    render(<CardsView nests={[]} actions={actions} search="docs" onClearSearch={onClearSearch} />);
    expect(screen.getByText("No Nests match “docs”")).toBeTruthy();
    await user.click(screen.getByRole("button", { name: "Clear search" }));
    expect(onClearSearch).toHaveBeenCalledTimes(1);
  });
});
