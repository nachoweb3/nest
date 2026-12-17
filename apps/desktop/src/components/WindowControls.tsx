import { Minus, Pin, PinOff, X } from "lucide-react";
import { tauriService } from "../services/tauri";
import { useOverlayStore } from "../stores/overlayStore";

export function WindowControls() {
  const pinned = useOverlayStore((s) => s.pinned);
  const setPinned = useOverlayStore((s) => s.setPinned);
  const capabilities = useOverlayStore((s) => s.capabilities);
  const canPin = capabilities ? capabilities.alwaysOnTop : true;

  return (
    <div className="flex items-center gap-1">
      <button
        onClick={() => void setPinned(!pinned)}
        disabled={!canPin}
        aria-label="Pin window"
        aria-pressed={pinned}
        title={pinned ? "Unpin from top" : "Keep on top"}
        className={`p-2 rounded-lg transition disabled:opacity-30 disabled:cursor-not-allowed ${
          pinned ? "text-accent-primary bg-white/10" : "text-gray-400 hover:bg-white/10"
        }`}
      >
        {pinned ? <PinOff size={16} /> : <Pin size={16} />}
      </button>
      <button
        onClick={() => void tauriService.windowMinimize()}
        aria-label="Minimize window"
        title="Minimize"
        className="p-2 rounded-lg text-gray-400 hover:bg-white/10 transition"
      >
        <Minus size={16} />
      </button>
      <button
        onClick={() => void tauriService.windowClose()}
        aria-label="Close window"
        title="Close"
        className="p-2 rounded-lg text-gray-400 hover:bg-red-500/20 hover:text-red-400 transition"
      >
        <X size={16} />
      </button>
    </div>
  );
}
