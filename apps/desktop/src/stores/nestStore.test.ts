import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("../services/tauri", () => ({
  tauriService: {
    isTauri: vi.fn(() => false),
    listNests: vi.fn(),
    createNest: vi.fn(),
    updateNest: vi.fn(),
    deleteNest: vi.fn(),
    addRootPath: vi.fn(),
    removeRootPath: vi.fn(),
  },
}));

import { useNestStore } from "./nestStore";
import { tauriService } from "../services/tauri";
import type { Nest, NestRoot } from "../types";

const svc = vi.mocked(tauriService);

const rootA: NestRoot = { id: "r-a", nestId: "n-1", path: "/tmp/a", displayName: "a", sortOrder: 0 };
const nest: Nest = {
  id: "n-1",
  workspaceId: "ws-default",
  name: "Docs",
  color: "#8B7CFF",
  icon: "folder",
  coverImage: null,
  size: "normal",
  viewMode: "cards",
  roots: [rootA],
  createdAt: "t",
  updatedAt: "t",
};

beforeEach(() => {
  vi.clearAllMocks();
  useNestStore.setState({ nests: [], loading: false });
});

describe("nestStore", () => {
  it("loads nests for a workspace", async () => {
    svc.listNests.mockResolvedValue([nest]);
    await useNestStore.getState().load("ws-default");
    expect(svc.listNests).toHaveBeenCalledWith("ws-default");
    expect(useNestStore.getState().nests).toEqual([nest]);
    expect(useNestStore.getState().loading).toBe(false);
  });

  it("create appends the new nest with an empty roots list", async () => {
    const created: Nest = { ...nest, id: "n-2", roots: [] };
    svc.createNest.mockResolvedValue(created);
    const result = await useNestStore.getState().create({
      workspaceId: "ws-default",
      name: "Docs",
      color: "#8B7CFF",
      icon: "folder",
      size: "normal",
      viewMode: "cards",
    });
    expect(result.id).toBe("n-2");
    expect(useNestStore.getState().nests.map((n) => n.id)).toEqual(["n-2"]);
  });

  it("update merges saved fields and keeps the linked folders", async () => {
    useNestStore.setState({ nests: [nest] });
    const rowWithoutRoots = {
      id: "n-1",
      workspaceId: "ws-default",
      name: "Renamed",
      color: "#8B7CFF",
      icon: "star",
      coverImage: "https://example.com/c.jpg",
      size: "large",
      viewMode: "cards",
      createdAt: "t",
      updatedAt: "t",
    };
    svc.updateNest.mockResolvedValue(rowWithoutRoots as unknown as Nest);
    await useNestStore.getState().update("n-1", {
      name: "Renamed",
      icon: "star",
      size: "large",
      coverImage: "https://example.com/c.jpg",
    });
    const updated = useNestStore.getState().nests[0];
    expect(updated.name).toBe("Renamed");
    expect(updated.icon).toBe("star");
    expect(updated.size).toBe("large");
    expect(updated.coverImage).toBe("https://example.com/c.jpg");
    expect(updated.roots).toEqual([rootA]);
  });

  it("remove deletes the nest from state", async () => {
    useNestStore.setState({ nests: [nest] });
    svc.deleteNest.mockResolvedValue(undefined);
    await useNestStore.getState().remove("n-1");
    expect(svc.deleteNest).toHaveBeenCalledWith("n-1");
    expect(useNestStore.getState().nests).toEqual([]);
  });

  it("addRoot adds the folder to the matching nest only", async () => {
    const other: Nest = { ...nest, id: "n-2", roots: [] };
    useNestStore.setState({ nests: [nest, other] });
    const newRoot: NestRoot = { id: "r-b", nestId: "n-1", path: "/tmp/b", displayName: "b", sortOrder: 1 };
    svc.addRootPath.mockResolvedValue(newRoot);
    await useNestStore.getState().addRoot("n-1", "/tmp/b", "b");
    const nests = useNestStore.getState().nests;
    expect(nests[0].roots.map((r) => r.id)).toEqual(["r-a", "r-b"]);
    expect(nests[1].roots).toEqual([]);
  });

  it("removeRoot removes the folder from the nest", async () => {
    useNestStore.setState({ nests: [nest] });
    svc.removeRootPath.mockResolvedValue(undefined);
    await useNestStore.getState().removeRoot("r-a");
    expect(svc.removeRootPath).toHaveBeenCalledWith("r-a");
    expect(useNestStore.getState().nests[0].roots).toEqual([]);
  });
});
