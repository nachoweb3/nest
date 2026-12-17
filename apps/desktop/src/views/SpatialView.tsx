import { useRef, useState } from "react";
import { motion } from "framer-motion";
import { Plus } from "lucide-react";
import { NestCard } from "../components/NestCard";
import { useLayoutStore } from "../stores/layoutStore";
import { NEST_DIMENSIONS } from "../types";
import type { Nest, NestActions, LayoutItem } from "../types";

interface Props {
  nests: Nest[];
  workspaceId: string;
  actions: NestActions;
  search?: string;
  onClearSearch?: () => void;
  onCreate?: () => void;
}

export function SpatialView({ nests, workspaceId, actions, search = "", onClearSearch, onCreate }: Props) {
  const containerRef = useRef<HTMLDivElement>(null);
  const { items, upsert } = useLayoutStore();
  const [zoom, setZoom] = useState(1);

  const getPosition = (nest: Nest): { x: number; y: number } => {
    const found = items.find((i) => i.nestId === nest.id);
    if (found) return { x: found.x, y: found.y };
    const idx = nests.indexOf(nest);
    return { x: 40 + (idx % 4) * 340, y: 40 + Math.floor(idx / 4) * 260 };
  };

  const centerOf = (nest: Nest): { x: number; y: number } => {
    const pos = getPosition(nest);
    const dims = NEST_DIMENSIONS[nest.size];
    return { x: pos.x + dims.w / 2, y: pos.y + dims.h / 2 };
  };

  // Point where the line from "toward" meets the border of "nest", plus a small gap.
  const edgePoint = (toward: { x: number; y: number }, nest: Nest, gap: number): { x: number; y: number } => {
    const c = centerOf(nest);
    const dims = NEST_DIMENSIONS[nest.size];
    const dx = toward.x - c.x;
    const dy = toward.y - c.y;
    if (dx === 0 && dy === 0) return c;
    const sx = dx !== 0 ? (dims.w / 2 + gap) / Math.abs(dx) : Infinity;
    const sy = dy !== 0 ? (dims.h / 2 + gap) / Math.abs(dy) : Infinity;
    const s = Math.min(sx, sy);
    return { x: c.x + dx * s, y: c.y + dy * s };
  };

  const links = nests.flatMap((child) => {
    if (!child.parentId) return [];
    const parent = nests.find((p) => p.id === child.parentId);
    return parent ? [{ parent, child }] : [];
  });

  const handleDragEnd = (nest: Nest, info: { point: { x: number; y: number } }) => {
    const container = containerRef.current;
    if (!container) return;
    const rect = container.getBoundingClientRect();
    const layout: LayoutItem = {
      id: items.find((i) => i.nestId === nest.id)?.id ?? `layout-${nest.id}`,
      workspaceId,
      viewMode: "spatial",
      nestId: nest.id,
      x: (info.point.x - rect.left) / zoom,
      y: (info.point.y - rect.top) / zoom,
      width: 300,
      height: 210,
      zIndex: 1,
    };
    upsert(layout);
  };

  const query = search.trim();

  return (
    <div
      ref={containerRef}
      className="relative w-full h-[calc(100vh-172px)] overflow-hidden bg-bg-primary/30 rounded-2xl"
      onWheel={(e) => { e.preventDefault(); setZoom((z) => Math.min(2, Math.max(0.4, z - e.deltaY * 0.001))); }}
    >
      <div style={{ transform: `scale(${zoom})`, transformOrigin: "0 0" }}>
        <svg className="absolute left-0 top-0 pointer-events-none" width="1" height="1" style={{ overflow: "visible" }} aria-hidden="true">
          <defs>
            {links.map(({ child }) => (
              <marker
                key={child.id}
                id={`nest-line-${child.id}`}
                viewBox="0 0 10 10"
                refX="9"
                refY="5"
                markerWidth="6"
                markerHeight="6"
                orient="auto"
              >
                <path d="M 0 0 L 10 5 L 0 10 z" fill={child.color} fillOpacity={0.85} />
              </marker>
            ))}
          </defs>
          {links.map(({ parent, child }) => {
            const from = edgePoint(centerOf(child), parent, 6);
            const to = edgePoint(centerOf(parent), child, 8);
            return (
              <line
                key={`${parent.id}-${child.id}`}
                x1={from.x}
                y1={from.y}
                x2={to.x}
                y2={to.y}
                stroke={child.color}
                strokeWidth={2}
                strokeOpacity={0.65}
                strokeDasharray="6 4"
                markerEnd={`url(#nest-line-${child.id})`}
              />
            );
          })}
        </svg>
        {nests.map((n) => {
          const pos = getPosition(n);
          return (
            <motion.div
              key={n.id}
              drag
              dragMomentum={false}
              onDragEnd={(_e, info) => handleDragEnd(n, info)}
              style={{ position: "absolute", left: pos.x, top: pos.y }}
            >
              <NestCard nest={n} actions={actions} />
            </motion.div>
          );
        })}
      </div>
      {nests.length === 0 && (
        <div className="absolute inset-0 flex flex-col items-center justify-center text-center gap-2 px-6">
          {query ? (
            <>
              <p className="text-lg text-gray-300">No Nests match “{query}”</p>
              <p className="text-sm text-gray-500">Search looks in Nest names, folder names and folder paths.</p>
              {onClearSearch && (
                <button onClick={onClearSearch} className="mt-2 px-3 py-2 rounded-xl bg-white/5 text-sm text-gray-200 hover:bg-white/10">
                  Clear search
                </button>
              )}
            </>
          ) : (
            <>
              <p className="text-lg text-gray-300">No Nests yet</p>
              <p className="text-sm text-gray-500 max-w-sm">
                Create your first Nest from a folder. NEST never moves, renames or deletes your files.
              </p>
              {onCreate && (
                <button
                  onClick={onCreate}
                  className="mt-2 flex items-center gap-2 px-4 py-2 rounded-xl bg-accent-primary/20 text-accent-primary text-sm font-medium hover:bg-accent-primary/30 transition"
                >
                  <Plus size={16} /> New Nest
                </button>
              )}
            </>
          )}
        </div>
      )}
      <div className="absolute bottom-3 right-3 glass rounded-xl px-3 py-2 text-xs text-gray-400">
        Zoom {Math.round(zoom * 100)}% · drag cards · scroll to zoom
      </div>
    </div>
  );
}
