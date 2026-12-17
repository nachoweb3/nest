import { useEffect, useRef } from "react";
import { Plus, Search, LayoutGrid, Map, Eye, EyeOff, X } from "lucide-react";
import type { ViewMode } from "../types";

interface Props {
  viewMode: ViewMode;
  onViewMode: (v: ViewMode) => void;
  onAddNest: () => void;
  search: string;
  onSearch: (v: string) => void;
  overlayVisible: boolean;
  onToggleOverlay: () => void;
  resultCount?: number;
}

export function Toolbar({ viewMode, onViewMode, onAddNest, search, onSearch, overlayVisible, onToggleOverlay, resultCount }: Props) {
  const inputRef = useRef<HTMLInputElement>(null);
  const active = search.trim().length > 0;

  // Ctrl+K (or Cmd+K) and "/" focus the search box from anywhere in the app.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const typing =
        !!target &&
        (target.tagName === "INPUT" || target.tagName === "TEXTAREA" || target.tagName === "SELECT" || target.isContentEditable);
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        inputRef.current?.focus();
        inputRef.current?.select();
      } else if (e.key === "/" && !typing) {
        e.preventDefault();
        inputRef.current?.focus();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  return (
    <div className="flex items-center gap-3 px-4 py-3 glass rounded-2xl">
      <button onClick={onAddNest} className="flex items-center gap-2 px-3 py-2 rounded-xl bg-accent-primary/20 text-accent-primary hover:bg-accent-primary/30 transition text-sm font-medium">
        <Plus size={16} /> New Nest
      </button>
      <div className="flex items-center gap-1 bg-white/5 rounded-xl p-1">
        <button onClick={() => onViewMode("cards")} className={`px-3 py-1.5 rounded-lg text-sm flex items-center gap-1.5 ${viewMode === "cards" ? "bg-white/10 text-white" : "text-gray-400"}`}>
          <LayoutGrid size={14} /> Cards
        </button>
        <button onClick={() => onViewMode("spatial")} className={`px-3 py-1.5 rounded-lg text-sm flex items-center gap-1.5 ${viewMode === "spatial" ? "bg-white/10 text-white" : "text-gray-400"}`}>
          <Map size={14} /> Spatial
        </button>
      </div>
      <div className="flex-1 relative">
        <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-500" />
        <input
          ref={inputRef}
          value={search}
          onChange={(e) => onSearch(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Escape") {
              onSearch("");
              e.currentTarget.blur();
            }
          }}
          aria-label="Search nests and folders"
          placeholder="Search nests, folders…"
          className={`w-full pl-9 ${active ? "pr-28" : "pr-16"} py-2 rounded-xl bg-white/5 text-sm text-gray-200 placeholder-gray-500 outline-none focus:ring-1 focus:ring-accent-primary`}
        />
        {active ? (
          <>
            {typeof resultCount === "number" && (
              <span className="absolute right-9 top-1/2 -translate-y-1/2 text-[10px] text-gray-500 pointer-events-none">
                {resultCount} result{resultCount === 1 ? "" : "s"}
              </span>
            )}
            <button
              type="button"
              onClick={() => onSearch("")}
              aria-label="Clear search"
              title="Clear search"
              className="absolute right-2 top-1/2 -translate-y-1/2 p-1 rounded-md text-gray-500 hover:bg-white/10 hover:text-gray-200"
            >
              <X size={12} />
            </button>
          </>
        ) : (
          <kbd className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[10px] leading-none px-1.5 py-1 rounded-md border border-white/10 text-gray-500 pointer-events-none">
            Ctrl K
          </kbd>
        )}
      </div>
      <button onClick={onToggleOverlay} className="p-2 rounded-xl hover:bg-white/10 text-gray-400" title={overlayVisible ? "Hide overlay" : "Show overlay"}>
        {overlayVisible ? <Eye size={16} /> : <EyeOff size={16} />}
      </button>
    </div>
  );
}
