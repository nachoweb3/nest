import { useState } from "react";
import { motion } from "framer-motion";
import { MoreHorizontal, Settings, Trash2, Copy, Maximize2, CornerDownRight, type LucideIcon } from "lucide-react";
import type { Nest, NestActions } from "../types";
import { NEST_DIMENSIONS } from "../types";
import { NestPreview } from "./NestPreview";
import { getNestIcon } from "../lib/nestIcons";
import { useNestStore } from "../stores/nestStore";

interface Props {
  nest: Nest;
  actions: NestActions;
}

export function NestCard({ nest, actions }: Props) {
  const { onOpenRoot, onEdit, onDelete, onDuplicate, onAddSubNest } = actions;
  const dims = NEST_DIMENSIONS[nest.size];
  const [menu, setMenu] = useState(false);
  const firstRoot = nest.roots[0]?.path;
  const Icon = getNestIcon(nest.icon);
  const allNests = useNestStore((s) => s.nests);
  const ancestors: string[] = [];
  const seen = new Set<string>();
  let cursor = nest.parentId ?? null;
  while (cursor && !seen.has(cursor)) {
    seen.add(cursor);
    const parent = allNests.find((n) => n.id === cursor);
    if (!parent) break;
    ancestors.unshift(parent.name);
    cursor = parent.parentId ?? null;
  }
  const childNests = allNests.filter((n) => n.parentId === nest.id);
  const childCount = childNests.length;

  return (
    <motion.div
      layout
      className="relative rounded-3xl overflow-hidden shadow-2xl select-none"
      style={{
        width: dims.w,
        height: dims.h,
        background: `linear-gradient(145deg, ${nest.color}22, #1A202C)`,
        border: `1px solid ${nest.color}44`,
      }}
      whileHover={{ y: -4, scale: 1.01 }}
      transition={{ type: "spring", stiffness: 300, damping: 24 }}
    >
      {nest.coverImage && (
        <>
          <div
            className="absolute inset-0 bg-cover bg-center"
            style={{ backgroundImage: `url(${JSON.stringify(nest.coverImage)})` }}
          />
          <div className="absolute inset-0 bg-gradient-to-b from-black/70 via-black/35 to-black/80" />
        </>
      )}
      <div className="absolute inset-0 opacity-30" style={{ background: `radial-gradient(circle at top right, ${nest.color}, transparent 60%)` }} />
      <div className="relative h-full flex flex-col p-4">
        <div className="flex items-start justify-between">
          <div className="flex items-center gap-2">
            <div className="w-9 h-9 rounded-xl flex items-center justify-center" style={{ background: nest.color + "33" }}>
              <Icon size={18} style={{ color: nest.color }} />
            </div>
            <div className="min-w-0">
              <div className="font-semibold text-sm leading-tight truncate">{nest.name}</div>
              <div className="text-[10px] text-gray-400" title={childCount > 0 ? childNests.map((c) => c.name).join(", ") : undefined}>
                {nest.roots.length} folder{nest.roots.length !== 1 ? "s" : ""}
                {childCount > 0 && ` · ${childCount} sub-Nest${childCount === 1 ? "" : "s"}`}
              </div>
              {ancestors.length > 0 && (
                <div className="text-[10px] text-accent-secondary/80 truncate" title={ancestors.join(" › ")}>
                  ↳ {ancestors.join(" › ")}
                </div>
              )}
            </div>
          </div>
          <button
            onClick={() => setMenu((m) => !m)}
            className="p-1 rounded-lg hover:bg-white/10 text-gray-400"
            aria-label="Nest menu"
          >
            <MoreHorizontal size={16} />
          </button>
        </div>
        <div className="mt-3 flex-1 overflow-hidden">
          {firstRoot ? (
            <NestPreview rootPath={firstRoot} onOpen={onOpenRoot} />
          ) : (
            <div className="text-xs text-gray-500 italic">No folder connected</div>
          )}
        </div>
        {menu && (
          <div className="absolute top-12 right-3 z-20 glass rounded-xl p-1 shadow-xl min-w-[160px]">
            <MenuItem icon={Settings} label="Edit" onClick={() => { setMenu(false); onEdit(nest); }} />
            <MenuItem icon={CornerDownRight} label="New sub-Nest" onClick={() => { setMenu(false); onAddSubNest(nest); }} />
            <MenuItem icon={Copy} label="Duplicate" onClick={() => { setMenu(false); onDuplicate(nest); }} />
            <MenuItem icon={Maximize2} label="Open location" onClick={() => { setMenu(false); if (firstRoot) onOpenRoot(firstRoot); }} />
            <MenuItem icon={Trash2} label="Delete" danger onClick={() => { setMenu(false); onDelete(nest.id); }} />
          </div>
        )}
      </div>
    </motion.div>
  );
}

function MenuItem({ icon: Icon, label, onClick, danger }: { icon: LucideIcon; label: string; onClick: () => void; danger?: boolean }) {
  return (
    <button onClick={onClick} className={`flex items-center gap-2 w-full px-3 py-2 rounded-lg text-sm hover:bg-white/10 ${danger ? "text-danger" : "text-gray-200"}`}>
      <Icon size={14} /> {label}
    </button>
  );
}
