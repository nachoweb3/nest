import { beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

vi.mock("../services/tauri", () => ({
  tauriService: {
    isTauri: vi.fn(() => false),
    getFolderPreview: vi.fn(async () => ({ path: "/root", entries: [], totalCount: 0, truncated: false, state: "empty", error: null })),
    openInFileManager: vi.fn(),
  },
}));

import { NestCard } from "./NestCard";
import { useNestStore } from "../stores/nestStore";
import type { Nest, NestActions } from "../types";

const actions: NestActions = { onOpenRoot: vi.fn(), onEdit: vi.fn(), onDelete: vi.fn(), onDuplicate: vi.fn(), onAddSubNest: vi.fn() };

function makeNest(partial: Partial<Nest>): Nest {
  return {
    id: "n",
    workspaceId: "ws-default",
    name: "Nest",
    color: "#8B7CFF",
    icon: "folder",
    coverImage: null,
    size: "normal",
    viewMode: "cards",
    parentId: null,
    roots: [],
    createdAt: "t",
    updatedAt: "t",
    ...partial,
  };
}

beforeEach(() => {
  vi.clearAllMocks();
  useNestStore.setState({ nests: [], loading: false });
});

describe("NestCard", () => {
  it("shows the parent chain for a sub-Nest at any level", async () => {
    const root = makeNest({ id: "r", name: "Root" });
    const child = makeNest({ id: "c", name: "Child", parentId: "r" });
    const grandchild = makeNest({
      id: "g",
      name: "Grandchild",
      parentId: "c",
      roots: [{ id: "rt", nestId: "g", path: "/tmp/x", displayName: "x", sortOrder: 0 }],
    });
    useNestStore.setState({ nests: [root, child, grandchild] });
    render(<NestCard nest={grandchild} actions={actions} />);
    expect(screen.getByText("↳ Root › Child")).toBeTruthy();
    expect(screen.getByText("1 folder")).toBeTruthy();
    await screen.findByText("Empty folder");
  });

  it("shows how many sub-Nests a Nest has", () => {
    const root = makeNest({ id: "r", name: "Root" });
    const child = makeNest({ id: "c", name: "Child", parentId: "r" });
    useNestStore.setState({ nests: [root, child] });
    render(<NestCard nest={root} actions={actions} />);
    expect(screen.getByText("0 folders · 1 sub-Nest")).toBeTruthy();
  });

  it("offers a quick New sub-Nest action in the menu", async () => {
    const root = makeNest({ id: "r", name: "Root" });
    useNestStore.setState({ nests: [root] });
    const user = userEvent.setup();
    render(<NestCard nest={root} actions={actions} />);
    await user.click(screen.getByRole("button", { name: "Nest menu" }));
    await user.click(screen.getByRole("button", { name: "New sub-Nest" }));
    expect(actions.onAddSubNest).toHaveBeenCalledWith(root);
  });
});
