import { motion } from "framer-motion";
import { Plus } from "lucide-react";
import { NestCard } from "../components/NestCard";
import type { Nest, NestActions } from "../types";

interface Props {
  nests: Nest[];
  actions: NestActions;
  search?: string;
  onClearSearch?: () => void;
  onCreate?: () => void;
}

export function CardsView({ nests, actions, search = "", onClearSearch, onCreate }: Props) {
  if (nests.length === 0) {
    const query = search.trim();
    if (query) {
      return (
        <div className="flex flex-col items-center justify-center h-64 text-center gap-2">
          <p className="text-lg text-gray-300">No Nests match “{query}”</p>
          <p className="text-sm text-gray-500">Search looks in Nest names, folder names and folder paths.</p>
          {onClearSearch && (
            <button onClick={onClearSearch} className="mt-2 px-3 py-2 rounded-xl bg-white/5 text-sm text-gray-200 hover:bg-white/10">
              Clear search
            </button>
          )}
        </div>
      );
    }
    return (
      <div className="flex flex-col items-center justify-center h-64 text-center gap-2">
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
      </div>
    );
  }
  return (
    <motion.div layout className="grid gap-5 p-4" style={{ gridTemplateColumns: "repeat(auto-fill, minmax(280px, 1fr))" }}>
      {nests.map((n) => (
        <NestCard key={n.id} nest={n} actions={actions} />
      ))}
    </motion.div>
  );
}
