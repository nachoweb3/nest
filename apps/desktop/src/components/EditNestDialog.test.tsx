import { beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

vi.mock("../services/tauri", () => ({
  tauriService: {
    isTauri: vi.fn(() => false),
    updateNest: vi.fn(),
    addRootPath: vi.fn(),
    removeRootPath: vi.fn(),
  },
}));

vi.mock("../services/folderPicker", () => ({
  pickDirectories: vi.fn(),
}));

import { EditNestDialog } from "./EditNestDialog";
import { tauriService } from "../services/tauri";
import { pickDirectories } from "../services/folderPicker";
import { useNestStore } from "../stores/nestStore";
import type { Nest, NestRoot } from "../types";

const svc = vi.mocked(tauriService);
const picker = vi.mocked(pickDirectories);

const rootA: NestRoot = { id: "r-a", nestId: "n-1", path: "C:\\FolderA", displayName: "FolderA", sortOrder: 0 };
const rootB: NestRoot = { id: "r-b", nestId: "n-1", path: "C:\\FolderB", displayName: "FolderB", sortOrder: 1 };

const baseNest: Nest = {
  id: "n-1",
  workspaceId: "ws-default",
  name: "Docs",
  color: "#8B7CFF",
  icon: "folder",
  coverImage: null,
  size: "normal",
  viewMode: "cards",
  roots: [],
  createdAt: "t",
  updatedAt: "t",
};

beforeEach(() => {
  vi.clearAllMocks();
  useNestStore.setState({ nests: [], loading: false });
  svc.updateNest.mockImplementation(async (_id, patch) => ({ ...baseNest, ...patch }));
  svc.removeRootPath.mockResolvedValue(undefined);
});

describe("EditNestDialog", () => {
  it("shows name, color, 16 icons, 4 sizes, cover link and linked folders", () => {
    render(<EditNestDialog nest={baseNest} onClose={vi.fn()} />);
    expect(screen.getByText("Edit Nest")).toBeTruthy();
    expect((screen.getByLabelText("Name") as HTMLInputElement).value).toBe("Docs");
    expect(screen.getAllByRole("button", { name: /^Icon / }).length).toBe(16);
    expect(screen.getByRole("button", { name: "Compact 220 × 150" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Normal 300 × 210" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Large 400 × 280" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Extra large 500 × 340" })).toBeTruthy();
    expect((screen.getByLabelText("Cover image link") as HTMLInputElement).value).toBe("");
    expect(screen.getByRole("button", { name: /Link folders/ })).toBeTruthy();
    expect(screen.getByText("No folders linked yet.")).toBeTruthy();
    const parent = screen.getByLabelText("Parent Nest") as HTMLSelectElement;
    expect(parent.value).toBe("");
    expect(parent.options[0].textContent).toBe("No parent");
  });

  it("saves name, icon, size and cover image and then closes", async () => {
    const onClose = vi.fn();
    useNestStore.setState({ nests: [baseNest] });
    const user = userEvent.setup();
    render(<EditNestDialog nest={baseNest} onClose={onClose} />);
    const name = screen.getByLabelText("Name");
    await user.clear(name);
    await user.type(name, "Media");
    await user.click(screen.getByRole("button", { name: "Icon Star" }));
    await user.click(screen.getByRole("button", { name: "Large 400 × 280" }));
    await user.type(screen.getByLabelText("Cover image link"), "https://example.com/c.jpg");
    await user.click(screen.getByRole("button", { name: "Save" }));
    await waitFor(() =>
      expect(svc.updateNest).toHaveBeenCalledWith("n-1", {
        name: "Media",
        color: "#8B7CFF",
        icon: "star",
        size: "large",
        coverImage: "https://example.com/c.jpg",
        parentId: null,
      }),
    );
    await waitFor(() => expect(onClose).toHaveBeenCalledTimes(1));
    const saved = useNestStore.getState().nests[0];
    expect(saved.icon).toBe("star");
    expect(saved.size).toBe("large");
    expect(saved.coverImage).toBe("https://example.com/c.jpg");
  });

  it("links several folders and skips folders that are already linked", async () => {
    const nestWithRoot: Nest = { ...baseNest, roots: [rootA] };
    useNestStore.setState({ nests: [nestWithRoot] });
    picker.mockResolvedValue(["C:\\FolderA", "C:\\FolderB", "C:\\FolderC"]);
    svc.addRootPath.mockImplementation(async (nestId, path, displayName) => ({
      id: `r-${displayName}`,
      nestId,
      path: path ?? "",
      displayName: displayName ?? "",
      sortOrder: 1,
    }));
    const user = userEvent.setup();
    render(<EditNestDialog nest={nestWithRoot} onClose={vi.fn()} />);
    await user.click(screen.getByRole("button", { name: /Link folders/ }));
    await waitFor(() => expect(svc.addRootPath).toHaveBeenCalledTimes(2));
    expect(svc.addRootPath).toHaveBeenCalledWith("n-1", "C:\\FolderB", "FolderB");
    expect(svc.addRootPath).toHaveBeenCalledWith("n-1", "C:\\FolderC", "FolderC");
  });

  it("asks for confirmation before unlinking a folder", async () => {
    const nestWithRoots: Nest = { ...baseNest, roots: [rootA, rootB] };
    useNestStore.setState({ nests: [nestWithRoots] });
    const user = userEvent.setup();
    render(<EditNestDialog nest={nestWithRoots} onClose={vi.fn()} />);

    await user.click(screen.getByRole("button", { name: "Unlink FolderB" }));
    expect(screen.getByRole("alertdialog")).toBeTruthy();
    expect(screen.getByText('Unlink "FolderB"?')).toBeTruthy();
    await user.click(within(screen.getByRole("alertdialog")).getByRole("button", { name: "Cancel" }));
    expect(screen.queryByRole("alertdialog")).toBeNull();
    expect(svc.removeRootPath).not.toHaveBeenCalled();

    await user.click(screen.getByRole("button", { name: "Unlink FolderB" }));
    await user.click(within(screen.getByRole("alertdialog")).getByRole("button", { name: "Unlink folder" }));
    await waitFor(() => expect(svc.removeRootPath).toHaveBeenCalledWith("r-b"));
    await waitFor(() => expect(screen.queryByRole("alertdialog")).toBeNull());
    expect(useNestStore.getState().nests[0].roots.map((r) => r.id)).toEqual(["r-a"]);
  });

  it("links the Nest to a parent Nest for several levels", async () => {
    const parent: Nest = { ...baseNest, id: "n-2", name: "Root" };
    const nestWithParent: Nest = { ...baseNest, parentId: "n-2" };
    useNestStore.setState({ nests: [parent, nestWithParent] });
    const user = userEvent.setup();
    render(<EditNestDialog nest={nestWithParent} onClose={vi.fn()} />);
    const select = screen.getByLabelText("Parent Nest") as HTMLSelectElement;
    expect(select.value).toBe("n-2");
    expect([...select.options].map((o) => o.textContent)).toEqual(["No parent", "Root"]);
    await user.selectOptions(select, "n-2");
    await user.click(screen.getByRole("button", { name: "Save" }));
    await waitFor(() => expect(svc.updateNest).toHaveBeenCalledWith("n-1", expect.objectContaining({ parentId: "n-2" })));
  });

  it("hides this Nest and its sub-Nests from the parent list and indents deeper Nests", () => {
    const root: Nest = { ...baseNest, id: "n-1", name: "Root" };
    const child: Nest = { ...baseNest, id: "n-2", name: "Child", parentId: "n-1" };
    const grandchild: Nest = { ...baseNest, id: "n-3", name: "Grandchild", parentId: "n-2" };
    const other: Nest = { ...baseNest, id: "n-4", name: "Other" };
    useNestStore.setState({ nests: [root, child, grandchild, other] });

    const { unmount } = render(<EditNestDialog nest={root} onClose={vi.fn()} />);
    const rootSelect = screen.getByLabelText("Parent Nest") as HTMLSelectElement;
    expect([...rootSelect.options].map((o) => o.textContent)).toEqual(["No parent", "Other"]);
    unmount();

    render(<EditNestDialog nest={grandchild} onClose={vi.fn()} />);
    const grandSelect = screen.getByLabelText("Parent Nest") as HTMLSelectElement;
    expect([...grandSelect.options].map((o) => o.textContent)).toEqual(["No parent", "Root", "\u00A0\u00A0↳ Child", "Other"]);
  });

  it("shows the error and stays open when the backend rejects a parent loop", async () => {
    const onClose = vi.fn();
    useNestStore.setState({ nests: [baseNest] });
    svc.updateNest.mockRejectedValueOnce(new Error("Cannot link a Nest to its own sub-Nest. That would make a loop."));
    const user = userEvent.setup();
    render(<EditNestDialog nest={baseNest} onClose={onClose} />);
    await user.click(screen.getByRole("button", { name: "Save" }));
    await screen.findByText(/Cannot link a Nest to its own sub-Nest/);
    expect(onClose).not.toHaveBeenCalled();
  });
});
