import { useState, type ReactNode } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  ArrowLeft,
  ArrowRight,
  Check,
  FolderOpen,
  LayoutGrid,
  Map,
  Moon,
  Sparkles,
  Sun,
  type LucideIcon,
} from "lucide-react";
import { useNestStore } from "../stores/nestStore";
import { usePreferencesStore } from "../stores/preferencesStore";
import { useWorkspaceStore } from "../stores/workspaceStore";
import { pickDirectory } from "../services/folderPicker";
import { WindowControls } from "../components/WindowControls";

const COLORS = ["#8B7CFF", "#61C7FF", "#40C99A", "#F3B75E", "#ED6B78", "#F472B6", "#A78BFA", "#38BDF8"];
const TOTAL_STEPS = 5;

export function OnboardingView() {
  const theme = usePreferencesStore((s) => s.theme);
  const viewMode = usePreferencesStore((s) => s.viewMode);
  const setTheme = usePreferencesStore((s) => s.setTheme);
  const setViewMode = usePreferencesStore((s) => s.setViewMode);

  const [step, setStep] = useState(0);
  const [name, setName] = useState("My Nest");
  const [color, setColor] = useState(COLORS[0]);
  const [folder, setFolder] = useState<string | null>(null);
  const [picking, setPicking] = useState(false);
  const [finishing, setFinishing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const next = () => setStep((s) => Math.min(TOTAL_STEPS - 1, s + 1));
  const back = () => setStep((s) => Math.max(0, s - 1));

  const chooseFolder = async () => {
    setPicking(true);
    setError(null);
    try {
      const picked = await pickDirectory();
      if (picked) setFolder(picked);
    } catch {
      setError("Could not open the folder picker. Try again.");
    } finally {
      setPicking(false);
    }
  };

  const finish = async () => {
    setFinishing(true);
    setError(null);
    try {
      const wsStore = useWorkspaceStore.getState();
      let wsId = wsStore.activeId;
      if (!wsId) {
        await wsStore.load();
        wsId = useWorkspaceStore.getState().activeId;
      }
      const nestName = name.trim() || "My Nest";
      if (wsId) {
        const nestStore = useNestStore.getState();
        const nest = await nestStore.create({ workspaceId: wsId, name: nestName, color, icon: "folder", size: "normal", viewMode });
        if (folder) {
          const folderName = folder.split(/[/\\]/).filter(Boolean).pop() || nestName;
          await nestStore.addRoot(nest.id, folder, folderName);
        }
      }
      await usePreferencesStore.getState().completeOnboarding();
    } catch (e) {
      setError("Could not finish setup. " + (e instanceof Error ? e.message : ""));
      setFinishing(false);
    }
  };

  const isLast = step === TOTAL_STEPS - 1;
  const primaryLabel = isLast ? (finishing ? "Setting up…" : "Enter NEST") : step === 0 ? "Get started" : "Continue";
  const primaryDisabled = finishing || (step === 2 && !name.trim()) || (step === 3 && !folder);

  return (
    <div className="h-full w-full flex flex-col">
      <div data-tauri-drag-region className="h-12 shrink-0 flex items-center justify-between px-4 select-none">
        <span data-tauri-drag-region className="text-xs font-semibold tracking-wide text-gray-500">
          NEST SETUP
        </span>
        <WindowControls />
      </div>
      <div className="flex-1 overflow-auto flex items-center justify-center p-6 pt-0">
        <div className="w-full max-w-xl">
        <div className="flex items-center justify-between mb-4 px-1">
          <div className="flex items-center gap-2">
            <div className="w-7 h-7 rounded-lg bg-gradient-to-br from-accent-primary to-accent-secondary flex items-center justify-center">
              <Sparkles size={14} className="text-white" />
            </div>
            <span className="font-bold tracking-tight">NEST</span>
          </div>
          <div className="flex items-center gap-1.5" aria-label={`Step ${step + 1} of ${TOTAL_STEPS}`}>
            {Array.from({ length: TOTAL_STEPS }).map((_, i) => (
              <div
                key={i}
                className={`h-1.5 rounded-full transition-all ${i === step ? "w-6 bg-accent-primary" : i < step ? "w-3 bg-accent-primary/50" : "w-3 bg-white/10"}`}
              />
            ))}
          </div>
        </div>

        <div className="glass rounded-3xl p-8 shadow-2xl min-h-[420px] flex flex-col">
          <AnimatePresence mode="wait">
            <motion.div
              key={step}
              initial={{ opacity: 0, x: 24 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -24 }}
              transition={{ duration: 0.2 }}
              className="flex-1 flex flex-col"
            >
              {step === 0 && <WelcomeStep />}
              {step === 1 && (
                <Step title="Choose your theme" subtitle="You can change this later in Settings.">
                  <div className="grid grid-cols-2 gap-3">
                    <OptionCard selected={theme === "dark"} onClick={() => setTheme("dark")} icon={Moon} label="Dark" hint="Low light, high contrast" />
                    <OptionCard selected={theme === "light"} onClick={() => setTheme("light")} icon={Sun} label="Light" hint="Clean and bright" />
                  </div>
                </Step>
              )}
              {step === 2 && <NestStep name={name} setName={setName} color={color} setColor={setColor} />}
              {step === 3 && <FolderStep folder={folder} picking={picking} onPick={chooseFolder} onClear={() => setFolder(null)} />}
              {step === 4 && (
                <Step title="How do you want to work?" subtitle="You can switch between Cards and Spatial at any time.">
                  <div className="grid grid-cols-2 gap-3">
                    <OptionCard selected={viewMode === "cards"} onClick={() => setViewMode("cards")} icon={LayoutGrid} label="Cards" hint="A tidy grid of large Nest cards." />
                    <OptionCard selected={viewMode === "spatial"} onClick={() => setViewMode("spatial")} icon={Map} label="Spatial" hint="A free canvas. Drag Nests anywhere and zoom." />
                  </div>
                </Step>
              )}
            </motion.div>
          </AnimatePresence>

          {error && <p className="text-xs text-danger mt-4">{error}</p>}

          <div className="flex items-center justify-between mt-8 pt-4 border-t border-white/5">
            {step > 0 ? (
              <button onClick={back} disabled={finishing} className="flex items-center gap-1.5 px-3 py-2 rounded-xl text-sm text-gray-400 hover:bg-white/5 disabled:opacity-40">
                <ArrowLeft size={14} /> Back
              </button>
            ) : (
              <span />
            )}
            <div className="flex items-center gap-2">
              {step === 3 && (
                <button onClick={() => { setFolder(null); next(); }} className="px-3 py-2 rounded-xl text-sm text-gray-400 hover:bg-white/5">
                  Skip for now
                </button>
              )}
              <button
                onClick={isLast ? finish : next}
                disabled={primaryDisabled}
                className="flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-accent-primary text-white text-sm font-medium hover:bg-accent-primary/90 transition disabled:opacity-40 disabled:cursor-not-allowed"
              >
                {primaryLabel} <ArrowRight size={14} />
              </button>
            </div>
          </div>
        </div>
      </div>
      </div>
      <footer className="shrink-0 py-2 text-center text-[10px] leading-none tracking-wide text-gray-500/80 select-none">
        by @nacho_web3
      </footer>
    </div>
  );
}

function Step({ title, subtitle, children }: { title: string; subtitle?: string; children: ReactNode }) {
  return (
    <div>
      <div className="mb-5">
        <h2 className="text-xl font-semibold">{title}</h2>
        {subtitle && <p className="text-sm text-gray-400 mt-1">{subtitle}</p>}
      </div>
      {children}
    </div>
  );
}

function OptionCard({ selected, onClick, icon: Icon, label, hint }: { selected: boolean; onClick: () => void; icon: LucideIcon; label: string; hint: string }) {
  return (
    <button
      onClick={onClick}
      aria-pressed={selected}
      className={`rounded-2xl p-5 text-left border transition ${selected ? "border-accent-primary bg-accent-primary/10" : "border-white/10 hover:bg-white/5"}`}
    >
      <div className="flex items-center justify-between">
        <Icon size={20} className={selected ? "text-accent-primary" : "text-gray-400"} />
        {selected && <Check size={16} className="text-accent-primary" />}
      </div>
      <div className="mt-4 font-medium">{label}</div>
      <div className="text-xs text-gray-400">{hint}</div>
    </button>
  );
}

function WelcomeStep() {
  return (
    <div className="flex-1 flex flex-col items-center justify-center text-center gap-4 py-6">
      <div className="w-16 h-16 rounded-3xl bg-gradient-to-br from-accent-primary to-accent-secondary flex items-center justify-center shadow-xl">
        <Sparkles size={28} className="text-white" />
      </div>
      <h1 className="text-3xl font-bold tracking-tight">Welcome to NEST</h1>
      <p className="text-accent-primary text-sm font-medium">Your files. Your space. Your way.</p>
      <p className="text-sm text-gray-400 max-w-sm">
        Turn your folders into large visual Nests and arrange them on your desktop. NEST never moves, renames or deletes your files.
      </p>
    </div>
  );
}

function NestStep({ name, setName, color, setColor }: { name: string; setName: (v: string) => void; color: string; setColor: (v: string) => void }) {
  return (
    <Step title="Create your first Nest" subtitle="Give it a name and a color.">
      <label className="block text-xs text-gray-400 mb-1.5" htmlFor="nest-name">Nest name</label>
      <input
        id="nest-name"
        autoFocus
        value={name}
        onChange={(e) => setName(e.target.value)}
        placeholder="My Nest"
        className="w-full px-3 py-2.5 rounded-xl bg-white/5 text-sm outline-none focus:ring-1 focus:ring-accent-primary"
      />
      <div className="mt-5">
        <div className="text-xs text-gray-400 mb-2">Color</div>
        <div className="flex flex-wrap gap-2">
          {COLORS.map((c) => (
            <button
              key={c}
              onClick={() => setColor(c)}
              aria-label={`Color ${c}`}
              aria-pressed={color === c}
              className={`w-8 h-8 rounded-full transition ${color === c ? "ring-2 ring-white ring-offset-2 ring-offset-bg-card scale-110" : "hover:scale-110"}`}
              style={{ background: c }}
            />
          ))}
        </div>
      </div>
      <div className="mt-6 rounded-2xl p-4 flex items-center gap-3" style={{ background: `linear-gradient(145deg, ${color}22, #1A202C)`, border: `1px solid ${color}44` }}>
        <div className="w-9 h-9 rounded-xl flex items-center justify-center" style={{ background: color + "33" }}>
          <FolderOpen size={18} style={{ color }} />
        </div>
        <div>
          <div className="font-semibold text-sm">{name.trim() || "My Nest"}</div>
          <div className="text-[10px] text-gray-400">Preview</div>
        </div>
      </div>
    </Step>
  );
}

function FolderStep({ folder, picking, onPick, onClear }: { folder: string | null; picking: boolean; onPick: () => void; onClear: () => void }) {
  return (
    <Step title="Connect a real folder" subtitle="Pick a folder to show inside your Nest. Your files stay where they are.">
      {folder ? (
        <div className="rounded-2xl bg-white/5 p-4 flex items-center gap-3">
          <FolderOpen size={18} className="text-accent-secondary shrink-0" />
          <span className="text-xs text-gray-200 break-all flex-1">{folder}</span>
          <button onClick={onClear} className="text-xs text-gray-400 hover:text-white">Change</button>
        </div>
      ) : (
        <button
          onClick={onPick}
          disabled={picking}
          className="w-full rounded-2xl border border-dashed border-white/15 hover:border-accent-primary/60 hover:bg-white/5 transition p-8 flex flex-col items-center gap-2 text-gray-400"
        >
          <FolderOpen size={24} className="text-accent-secondary" />
          <span className="text-sm">{picking ? "Opening picker…" : "Choose folder"}</span>
          <span className="text-xs text-gray-500">Subfolders will show inside the Nest</span>
        </button>
      )}
    </Step>
  );
}
