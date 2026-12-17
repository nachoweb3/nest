import { beforeEach, describe, expect, it, vi } from "vitest";
import { act, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

type Listener = (event: { payload: { roots: string[] } }) => void;
const listeners = new Map<string, Listener>();

vi.mock("../services/tauri", () => ({
  tauriService: {
    isTauri: vi.fn(() => false),
    getFolderPreview: vi.fn(),
  },
}));

vi.mock("@tauri-apps/api/event", () => ({
  listen: vi.fn(async (name: string, cb: Listener) => {
    listeners.set(name, cb);
    return () => listeners.delete(name);
  }),
}));

import { NestPreview } from "./NestPreview";
import { tauriService } from "../services/tauri";
import type { FolderPreview } from "../types";

const svc = vi.mocked(tauriService);

function preview(partial: Partial<FolderPreview>): FolderPreview {
  return { path: "/root", entries: [], totalCount: 0, truncated: false, state: "ok", error: null, ...partial };
}

function dir(name: string) {
  return { name, path: `/root/${name}`, isDir: true };
}

function manyDirs(count: number) {
  return Array.from({ length: count }, (_, i) => dir(`Folder${i}`));
}

beforeEach(() => {
  vi.clearAllMocks();
  listeners.clear();
  svc.isTauri.mockReturnValue(false);
});

describe("NestPreview", () => {
  it("shows loading, then folder tiles, and opens a folder on click", async () => {
    svc.getFolderPreview.mockResolvedValue(preview({ entries: [dir("Alpha"), dir("Beta")], totalCount: 2 }));
    const onOpen = vi.fn();
    const user = userEvent.setup();
    render(<NestPreview rootPath="/root" onOpen={onOpen} />);
    expect(screen.getByText("Loading…")).toBeTruthy();
    await screen.findByText("Alpha");
    expect(screen.getByText("Beta")).toBeTruthy();
    await user.click(screen.getByText("Alpha"));
    expect(onOpen).toHaveBeenCalledWith("/root/Alpha");
  });

  it("shows a clear message for a missing folder", async () => {
    svc.getFolderPreview.mockResolvedValue(preview({ state: "missing", error: "Folder not found" }));
    render(<NestPreview rootPath="/root" onOpen={vi.fn()} />);
    await screen.findByText("Folder not found");
    expect(screen.getByText("It was moved, renamed or removed.")).toBeTruthy();
  });

  it("shows a clear message for a folder without permission", async () => {
    svc.getFolderPreview.mockResolvedValue(preview({ state: "denied", error: "Permission denied" }));
    render(<NestPreview rootPath="/root" onOpen={vi.fn()} />);
    await screen.findByText("Permission denied");
    expect(screen.getByText("NEST cannot read this folder.")).toBeTruthy();
  });

  it("shows Empty folder for an empty folder", async () => {
    svc.getFolderPreview.mockResolvedValue(preview({ state: "empty" }));
    render(<NestPreview rootPath="/root" onOpen={vi.fn()} />);
    await screen.findByText("Empty folder");
  });

  it("shows error text when the preview request fails", async () => {
    svc.getFolderPreview.mockRejectedValue(new Error("nope"));
    render(<NestPreview rootPath="/root" onOpen={vi.fn()} />);
    await screen.findByText("Could not read this folder");
  });

  it("shows how many more folders exist and keeps the note visible", async () => {
    svc.getFolderPreview.mockResolvedValue(preview({ entries: manyDirs(8), totalCount: 12 }));
    render(<NestPreview rootPath="/root" onOpen={vi.fn()} />);
    await screen.findByText("Folder0");
    expect(screen.getAllByRole("button").length).toBe(4);
    expect(screen.getByText("+8 more folders")).toBeTruthy();
  });

  it("caps a very large folder and shows the size limit note", async () => {
    svc.getFolderPreview.mockResolvedValue(
      preview({ entries: manyDirs(8), totalCount: 2000, scanLimited: true, truncated: true }),
    );
    render(<NestPreview rootPath="/root" onOpen={vi.fn()} />);
    await screen.findByText("Folder0");
    expect(screen.getAllByRole("button").length).toBe(3);
    expect(screen.getByText("+1997 more folders")).toBeTruthy();
    expect(screen.getByText("Very large folder: only part is shown.")).toBeTruthy();
  });

  it("reports skipped symbolic links", async () => {
    svc.getFolderPreview.mockResolvedValue(preview({ entries: [dir("Alpha")], totalCount: 1, skippedSymlinks: 2 }));
    render(<NestPreview rootPath="/root" onOpen={vi.fn()} />);
    await screen.findByText("Alpha");
    expect(screen.getByText("2 symbolic links not followed.")).toBeTruthy();
  });

  it("shows a links-only message when only symbolic links exist", async () => {
    svc.getFolderPreview.mockResolvedValue(preview({ state: "empty", skippedSymlinks: 1 }));
    render(<NestPreview rootPath="/root" onOpen={vi.fn()} />);
    await screen.findByText("Only links found");
    expect(screen.getByText("Symbolic links are not followed.")).toBeTruthy();
  });

  it("reloads quietly when the folder watcher reports a change", async () => {
    svc.isTauri.mockReturnValue(true);
    svc.getFolderPreview
      .mockResolvedValueOnce(preview({ entries: [dir("Alpha")], totalCount: 1 }))
      .mockResolvedValueOnce(preview({ entries: [dir("Alpha"), dir("Beta")], totalCount: 2 }));
    render(<NestPreview rootPath="/root" onOpen={vi.fn()} />);
    await screen.findByText("Alpha");
    await waitFor(() => expect(listeners.has("folders-changed")).toBe(true));
    await act(async () => {
      listeners.get("folders-changed")!({ payload: { roots: ["/root"] } });
    });
    await screen.findByText("Beta");
    expect(svc.getFolderPreview).toHaveBeenCalledTimes(2);
    expect(screen.queryByText("Loading…")).toBeNull();
  });

  it("ignores watcher events for other folders", async () => {
    svc.isTauri.mockReturnValue(true);
    svc.getFolderPreview.mockResolvedValue(preview({ entries: [dir("Alpha")], totalCount: 1 }));
    render(<NestPreview rootPath="/root" onOpen={vi.fn()} />);
    await screen.findByText("Alpha");
    await waitFor(() => expect(listeners.has("folders-changed")).toBe(true));
    await act(async () => {
      listeners.get("folders-changed")!({ payload: { roots: ["/other"] } });
    });
    expect(svc.getFolderPreview).toHaveBeenCalledTimes(1);
  });
});
