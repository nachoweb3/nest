import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("../services/tauri", () => ({
  tauriService: {
    isTauri: vi.fn(() => false),
    getLayout: vi.fn(),
    saveLayout: vi.fn(),
  },
}));

import { useLayoutStore } from "./layoutStore";
import { tauriService } from "../services/tauri";
import type { LayoutItem } from "../types";

const svc = vi.mocked(tauriService);

const item: LayoutItem = {
  id: "layout-1",
  workspaceId: "ws-default",
  viewMode: "spatial",
  nestId: "n-1",
  x: 40,
  y: 60,
  width: 300,
  height: 210,
  zIndex: 1,
};

beforeEach(() => {
  vi.clearAllMocks();
  useLayoutStore.setState({ items: [] });
});

describe("layoutStore", () => {
  it("loads layout items for a workspace and view mode", async () => {
    svc.getLayout.mockResolvedValue([item]);
    await useLayoutStore.getState().load("ws-default", "spatial");
    expect(svc.getLayout).toHaveBeenCalledWith("ws-default", "spatial");
    expect(useLayoutStore.getState().items).toEqual([item]);
  });

  it("upsert saves a new item and appends it", async () => {
    svc.saveLayout.mockResolvedValue(undefined);
    await useLayoutStore.getState().upsert(item);
    expect(svc.saveLayout).toHaveBeenCalledWith(item);
    expect(useLayoutStore.getState().items).toEqual([item]);
  });

  it("upsert replaces an existing item with the same id", async () => {
    useLayoutStore.setState({ items: [item] });
    svc.saveLayout.mockResolvedValue(undefined);
    const moved = { ...item, x: 120, y: 90 };
    await useLayoutStore.getState().upsert(moved);
    expect(useLayoutStore.getState().items).toEqual([moved]);
  });

  it("upsert replaces an item for the same nest even when the id changes", async () => {
    useLayoutStore.setState({ items: [item] });
    svc.saveLayout.mockResolvedValue(undefined);
    const moved = { ...item, id: "layout-other", x: 200, y: 10 };
    await useLayoutStore.getState().upsert(moved);
    expect(useLayoutStore.getState().items).toEqual([moved]);
  });
});
