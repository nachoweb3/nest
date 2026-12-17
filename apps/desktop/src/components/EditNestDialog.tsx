import { useState } from "react";
import { FolderOpen, FolderPlus, Unlink, X } from "lucide-react";
import type { Nest, NestRoot } from "../types";
import { NEST_DIMENSIONS } from "../types";
import { useNestStore } from "../stores/nestStore";
import { pickDirectories } from "../services/folderPicker";
import { NEST_ICONS } from "../lib/nestIcons";
import { ConfirmDialog } from "./ConfirmDialog";

const COLORS = ["#8B7CFF", "#61C7FF", "#40C99A", "#F3B75E", "#ED6B78", "#F472B6", "#A78BFA", "#38BDF8"];
const SIZES: { id: Nest["size"]; label: string }[] = [
  { id: "compact", label: "Compact" },
  { id: "normal", label: "Normal" },
  { id: "large", label: "Large" },
  { id: "xl", label: "Extra large" },
];

interface Props {
  nest: Nest;
  onClose: () => void;
}

export function EditNestDialog({ nest, onClose }: Props) {
  const updateNest = useNestStore((s) => s.update);
  const addRoot = useNestStore((s) => s.addRoot);
  const removeRoot = useNestStore((s) => s.removeRoot);
  const allNests = useNestStore((s) => s.nests);
  const childNests = allNests.filter((n) => n.parentId === nest.id);
  // This Nest and its sub-Nests (at any depth) cannot be the parent: that would make a loop.
  const descendantIds = new Set<string>();
  const collectDescendants = (id: string) => {
    for (const child of allNests.filter((n) => n.parentId === id)) {
      if (descendantIds.has(child.id)) continue;
      descendantIds.add(child.id);
      collectDescendants(child.id);
    }
  };
  collectDescendants(nest.id);
  const parentOptions = allNests.filter((n) => n.id !== nest.id && !descendantIds.has(n.id));
  const depthOf = (n: Nest): number => {
    let depth = 0;
    let cursor = n.parentId ?? null;
    const seen = new Set<string>();
    while (cursor && !seen.has(cursor)) {
      seen.add(cursor);
      depth += 1;
      cursor = allNests.find((x) => x.id === cursor)?.parentId ?? null;
    }
    return depth;
  };

  const [parentId, setParentId] = useState(nest.parentId ?? "");
  const [name, setName] = useState(nest.name);
  const [color, setColor] = useState(nest.color);
  const [icon, setIcon] = useState(nest.icon);
  const [size, setSize] = useState<Nest["size"]>(nest.size);
  const [cover, setCover] = useState(nest.coverImage ?? "");
  const [linking, setLinking] = useState(false);
  const [saving, setSaving] = useState(false);
  const [pendingUnlink, setPendingUnlink] = useState<NestRoot | null>(null);
  const [error, setError] = useState<string | null>(null);

  const save = async () => {
    setSaving(true);
    setError(null);
    try {
      await updateNest(nest.id, {
        name: name.trim() || nest.name,
        color,
        icon,
        size,
        coverImage: cover.trim() ? cover.trim() : null,
        parentId: parentId || null,
      });
      onClose();
    } catch (e) {
      setError("Could not save the Nest. " + (e instanceof Error ? e.message : ""));
      setSaving(false);
    }
  };

  const linkFolders = async () => {
    setLinking(true);
    setError(null);
    try {
      const paths = await pickDirectories();
      if (paths.length === 0) return;
      const linked = new Set(nest.roots.map((r) => r.path.toLowerCase()));
      for (const path of paths) {
        if (linked.has(path.toLowerCase())) continue;
        const label = path.split(/[/\\]/).filter(Boolean).pop() || path;
        await addRoot(nest.id, path, label);
      }
    } catch {
      setError("Could not link the folder. Try again.");
    } finally {
      setLinking(false);
    }
  };

  const confirmUnlink = async () => {
    if (!pendingUnlink) return;
    const root = pendingUnlink;
    setPendingUnlink(null);
    try {
      await removeRoot(root.id);
    } catch {
      setError("Could not unlink the folder. Try again.");
    }
  };

  return (
    <div className="fixed inset-0 bg-black/60 flex items-center justify-center z-50 p-4" onClick={onClose}>
      <div
        className="glass rounded-2xl p-5 w-full max-w-lg max-h-[88vh] overflow-auto space-y-4 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between">
          <h3 className="font-semibold">Edit Nest</h3>
          <button type="button" onClick={onClose} aria-label="Close edit dialog" className="p-1.5 rounded-lg text-gray-400 hover:bg-white/10">
            <X size={16} />
          </button>
        </div>

        <div>
          <label htmlFor="edit-nest-name" className="block text-xs text-gray-400 mb-1.5">Name</label>
          <input
            id="edit-nest-name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="w-full px-3 py-2 rounded-lg bg-white/5 text-sm outline-none focus:ring-1 focus:ring-accent-primary"
          />
        </div>

        <div>
          <div className="text-xs text-gray-400 mb-2">Color</div>
          <div className="flex flex-wrap gap-2">
            {COLORS.map((c) => (
              <button
                key={c}
                type="button"
                onClick={() => setColor(c)}
                aria-label={`Color ${c}`}
                aria-pressed={color === c}
                className={`w-7 h-7 rounded-full transition ${color === c ? "ring-2 ring-white ring-offset-2 ring-offset-bg-card" : "hover:scale-110"}`}
                style={{ background: c }}
              />
            ))}
          </div>
        </div>

        <div>
          <div className="text-xs text-gray-400 mb-2">Icon</div>
          <div className="grid grid-cols-8 gap-1.5">
            {NEST_ICONS.map(({ id, label, Icon }) => (
              <button
                key={id}
                type="button"
                onClick={() => setIcon(id)}
                aria-label={`Icon ${label}`}
                aria-pressed={icon === id}
                title={label}
                className={`h-9 rounded-lg flex items-center justify-center border transition ${
                  icon === id
                    ? "border-accent-primary bg-accent-primary/15 text-accent-primary"
                    : "border-white/10 text-gray-400 hover:bg-white/5"
                }`}
              >
                <Icon size={16} />
              </button>
            ))}
          </div>
        </div>

        <div>
          <div className="text-xs text-gray-400 mb-2">Size</div>
          <div className="grid grid-cols-4 gap-1.5">
            {SIZES.map((s) => (
              <button
                key={s.id}
                type="button"
                onClick={() => setSize(s.id)}
                aria-pressed={size === s.id}
                className={`px-2 py-2 rounded-lg text-xs border transition ${
                  size === s.id
                    ? "border-accent-primary bg-accent-primary/15 text-accent-primary"
                    : "border-white/10 text-gray-300 hover:bg-white/5"
                }`}
              >
                <div>{s.label}</div>
                <div className="text-[10px] text-gray-500">{NEST_DIMENSIONS[s.id].w} × {NEST_DIMENSIONS[s.id].h}</div>
              </button>
            ))}
          </div>
        </div>

        <div>
          <label htmlFor="edit-nest-cover" className="block text-xs text-gray-400 mb-1.5">Cover image link</label>
          <div className="flex gap-2">
            <input
              id="edit-nest-cover"
              value={cover}
              onChange={(e) => setCover(e.target.value)}
              placeholder="https://example.com/image.jpg"
              className="flex-1 px-3 py-2 rounded-lg bg-white/5 text-sm outline-none focus:ring-1 focus:ring-accent-primary"
            />
            {cover.trim() && (
              <button type="button" onClick={() => setCover("")} className="px-3 rounded-lg bg-white/5 text-xs text-gray-300 hover:bg-white/10">
                Remove
              </button>
            )}
          </div>
          {cover.trim() && (
            <div
              className="mt-2 h-20 rounded-xl bg-cover bg-center border border-white/10"
              style={{ backgroundImage: `url(${JSON.stringify(cover.trim())})` }}
              aria-label="Cover preview"
            />
          )}
        </div>

        <div className="border-t border-white/5 pt-4">
          <label htmlFor="edit-nest-parent" className="block text-xs text-gray-400 mb-1.5">Parent Nest</label>
          <select
            id="edit-nest-parent"
            value={parentId}
            onChange={(e) => setParentId(e.target.value)}
            className="w-full px-3 py-2 rounded-lg bg-white/5 text-sm outline-none focus:ring-1 focus:ring-accent-primary"
          >
            <option value="">No parent</option>
            {parentOptions.map((n) => {
              const depth = depthOf(n);
              return (
                <option key={n.id} value={n.id}>
                  {"\u00A0\u00A0".repeat(depth) + (depth > 0 ? "↳ " : "") + n.name}
                </option>
              );
            })}
          </select>
          <p className="mt-1 text-[11px] text-gray-500">
            Link Nests in several levels: a Nest can have sub-Nests, and those can have sub-Nests too. This Nest and its sub-Nests are not listed here, so loops cannot happen.
            {childNests.length > 0 && ` Sub-Nests: ${childNests.map((c) => c.name).join(", ")}.`}
          </p>
        </div>

        <div className="space-y-2 border-t border-white/5 pt-4">
          <div className="flex items-center justify-between">
            <span className="text-xs text-gray-400">Linked folders</span>
            <button
              type="button"
              onClick={() => void linkFolders()}
              disabled={linking}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/5 text-xs text-gray-200 hover:bg-white/10 disabled:opacity-40"
            >
              <FolderPlus size={14} /> {linking ? "Opening picker…" : "Link folders"}
            </button>
          </div>
          {nest.roots.length === 0 ? (
            <p className="text-xs text-gray-500 italic">No folders linked yet.</p>
          ) : (
            <ul className="space-y-1.5">
              {nest.roots.map((root) => (
                <li key={root.id} className="flex items-center gap-2 rounded-lg bg-white/5 px-3 py-2">
                  <FolderOpen size={14} className="text-accent-secondary shrink-0" />
                  <div className="min-w-0 flex-1">
                    <div className="text-xs text-gray-200 truncate">{root.displayName}</div>
                    <div className="text-[10px] text-gray-500 truncate">{root.path}</div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setPendingUnlink(root)}
                    aria-label={`Unlink ${root.displayName}`}
                    className="flex items-center gap-1 px-2 py-1 rounded-md text-xs text-gray-400 hover:bg-danger/20 hover:text-danger"
                  >
                    <Unlink size={13} /> Unlink
                  </button>
                </li>
              ))}
            </ul>
          )}
          <p className="text-[11px] text-gray-500">
            Linking and unlinking folders applies right away. Your files on disk are never moved or deleted.
          </p>
        </div>

        {error && <p className="text-xs text-danger">{error}</p>}

        <div className="flex justify-end gap-2 pt-1">
          <button type="button" onClick={onClose} className="px-3 py-1.5 rounded-lg bg-white/5 text-sm hover:bg-white/10">
            Cancel
          </button>
          <button
            type="button"
            onClick={() => void save()}
            disabled={saving}
            className="px-4 py-1.5 rounded-lg bg-accent-primary/30 text-accent-primary text-sm font-medium hover:bg-accent-primary/40 disabled:opacity-40"
          >
            {saving ? "Saving…" : "Save"}
          </button>
        </div>
      </div>

      {pendingUnlink && (
        <ConfirmDialog
          title={`Unlink "${pendingUnlink.displayName}"?`}
          message={`This folder is removed from "${nest.name}". Your files on disk stay the same.`}
          confirmLabel="Unlink folder"
          danger
          onCancel={() => setPendingUnlink(null)}
          onConfirm={confirmUnlink}
        />
      )}
    </div>
  );
}
