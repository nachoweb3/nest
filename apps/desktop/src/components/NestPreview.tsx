import { useEffect, useState } from "react";
import { AlertTriangle, FolderX, ShieldAlert, type LucideIcon } from "lucide-react";
import { tauriService } from "../services/tauri";
import type { FolderPreview } from "../types";
import { FolderTile } from "./FolderTile";

interface Props {
  rootPath: string;
  onOpen: (path: string) => void;
}

export function NestPreview({ rootPath, onOpen }: Props) {
  const [preview, setPreview] = useState<FolderPreview | null>(null);
  const [loading, setLoading] = useState(true);
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    let active = true;
    setLoading(true);
    tauriService.getFolderPreview(rootPath)
      .then((p) => active && setPreview(p))
      .catch(() => active && setPreview(null))
      .finally(() => active && setLoading(false));
    return () => { active = false; };
  }, [rootPath, reloadKey]);

  // Refresh without user action when the watcher reports a change in this folder.
  useEffect(() => {
    if (!tauriService.isTauri()) return;
    let disposed = false;
    let unlisten: (() => void) | undefined;
    import("@tauri-apps/api/event")
      .then(({ listen }) =>
        listen<{ roots: string[] }>("folders-changed", (event) => {
          if (event.payload.roots.includes(rootPath)) setReloadKey((k) => k + 1);
        }),
      )
      .then((fn) => {
        if (disposed) fn();
        else unlisten = fn;
      })
      .catch(() => {});
    return () => {
      disposed = true;
      unlisten?.();
    };
  }, [rootPath]);

  if (loading && !preview) {
    return <div className="text-xs text-gray-500 animate-pulse">Loading…</div>;
  }
  if (!preview) {
    return <Note icon={AlertTriangle} title="Could not read this folder" />;
  }
  if (preview.state === "missing") {
    return <Note icon={FolderX} title="Folder not found" hint="It was moved, renamed or removed." />;
  }
  if (preview.state === "denied") {
    return <Note icon={ShieldAlert} title="Permission denied" hint="NEST cannot read this folder." />;
  }
  if (preview.state === "notDirectory") {
    return <Note icon={AlertTriangle} title="This is not a folder" />;
  }
  if (preview.state !== "ok" && preview.state !== "empty") {
    return <Note icon={AlertTriangle} title="Could not read this folder" hint={preview.error ?? undefined} />;
  }

  const allDirs = preview.entries.filter((e) => e.isDir && !e.isSymlink);
  const links = preview.skippedSymlinks ?? 0;
  const baseNotes = (preview.scanLimited ? 1 : 0) + (links > 0 ? 1 : 0);

  if (allDirs.length === 0) {
    if (links > 0) {
      return <Note icon={AlertTriangle} title="Only links found" hint="Symbolic links are not followed." />;
    }
    return <div className="text-xs text-gray-500">Empty folder</div>;
  }

  // Keep the preview to at most 5 rows, so notes stay visible on small cards.
  const possibleTiles = Math.max(1, 5 - baseNotes);
  const hasMore = preview.totalCount > possibleTiles;
  const maxTiles = Math.max(1, 5 - baseNotes - (hasMore ? 1 : 0));
  const dirs = allDirs.slice(0, maxTiles);
  const more = Math.max(0, preview.totalCount - dirs.length);

  return (
    <div className="flex flex-col gap-0.5">
      {dirs.map((e) => (
        <FolderTile key={e.path} entry={e} onOpen={onOpen} />
      ))}
      {more > 0 && (
        <div className="px-2 pt-1 text-[10px] text-gray-500">
          +{more} more folder{more === 1 ? "" : "s"}
        </div>
      )}
      {preview.scanLimited && (
        <div className="px-2 text-[10px] text-gray-500">Very large folder: only part is shown.</div>
      )}
      {links > 0 && (
        <div className="px-2 text-[10px] text-gray-500">
          {links} symbolic link{links === 1 ? "" : "s"} not followed.
        </div>
      )}
    </div>
  );
}

function Note({ icon: Icon, title, hint }: { icon: LucideIcon; title: string; hint?: string }) {
  return (
    <div className="flex items-start gap-2 text-xs">
      <Icon size={14} className="mt-0.5 shrink-0 text-amber-300/80" />
      <div className="min-w-0">
        <div className="text-gray-300">{title}</div>
        {hint && (
          <div className="text-[10px] text-gray-500 truncate" title={hint}>
            {hint}
          </div>
        )}
      </div>
    </div>
  );
}
