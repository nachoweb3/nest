import { Folder } from "lucide-react";
import type { FolderEntry } from "../types";

interface Props { entry: FolderEntry; onOpen: (path: string) => void; }

export function FolderTile({ entry, onOpen }: Props) {
  return (
    <button
      onClick={() => onOpen(entry.path)}
      className="flex items-center gap-2 px-2 py-1.5 rounded-lg hover:bg-white/5 transition text-left w-full"
    >
      <Folder size={14} className="text-accent-secondary shrink-0" />
      <span className="text-xs text-gray-200 truncate">{entry.name}</span>
    </button>
  );
}