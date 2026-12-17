import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("../services/tauri", () => ({
  tauriService: {
    isTauri: vi.fn(() => false),
    listWorkspaces: vi.fn(),
    getActiveWorkspace: vi.fn(),
    createWorkspace: vi.fn(),
    setActiveWorkspace: vi.fn(),
  },
}));

import { useWorkspaceStore } from "./workspaceStore";
import { tauriService } from "../services/tauri";
import type { Workspace } from "../types";

const svc = vi.mocked(tauriService);

const ws1: Workspace = { id: "ws-default", name: "Default", createdAt: "t", updatedAt: "t" };
const ws2: Workspace = { id: "ws-2", name: "Work", createdAt: "t", updatedAt: "t" };

beforeEach(() => {
  vi.clearAllMocks();
  useWorkspaceStore.setState({ workspaces: [], activeId: null, loading: false });
});

describe("workspaceStore", () => {
  it("loads workspaces and the active workspace", async () => {
    svc.listWorkspaces.mockResolvedValue([ws1, ws2]);
    svc.getActiveWorkspace.mockResolvedValue("ws-2");
    await useWorkspaceStore.getState().load();
    expect(useWorkspaceStore.getState().workspaces).toEqual([ws1, ws2]);
    expect(useWorkspaceStore.getState().activeId).toBe("ws-2");
    expect(useWorkspaceStore.getState().loading).toBe(false);
  });

  it("falls back to the first workspace when the active one cannot be read", async () => {
    svc.listWorkspaces.mockResolvedValue([ws1]);
    svc.getActiveWorkspace.mockRejectedValue(new Error("nope"));
    await useWorkspaceStore.getState().load();
    expect(useWorkspaceStore.getState().activeId).toBe("ws-default");
  });

  it("create adds the workspace and makes it active", async () => {
    useWorkspaceStore.setState({ workspaces: [ws1], activeId: "ws-default" });
    svc.createWorkspace.mockResolvedValue(ws2);
    svc.setActiveWorkspace.mockResolvedValue(undefined);
    const created = await useWorkspaceStore.getState().create("Work");
    expect(created).toEqual(ws2);
    expect(useWorkspaceStore.getState().workspaces.map((w) => w.id)).toEqual(["ws-default", "ws-2"]);
    expect(useWorkspaceStore.getState().activeId).toBe("ws-2");
    expect(svc.setActiveWorkspace).toHaveBeenCalledWith("ws-2");
  });

  it("setActive saves and selects the workspace", async () => {
    useWorkspaceStore.setState({ workspaces: [ws1, ws2], activeId: "ws-default" });
    svc.setActiveWorkspace.mockResolvedValue(undefined);
    await useWorkspaceStore.getState().setActive("ws-2");
    expect(svc.setActiveWorkspace).toHaveBeenCalledWith("ws-2");
    expect(useWorkspaceStore.getState().activeId).toBe("ws-2");
  });
});
