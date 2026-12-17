import { useState } from "react";
import { tauriService } from "../services/tauri";
import { pickImageDataUrlBrowser, pickImageFile } from "../services/folderPicker";
import { useOverlayStore } from "../stores/overlayStore";
import { usePreferencesStore } from "../stores/preferencesStore";
import { BACKGROUND_PRESETS, findBackgroundPreset } from "../lib/backgroundPresets";

export function SettingsView() {
  const overlay = useOverlayStore();
  const prefs = usePreferencesStore();
  const [bgBusy, setBgBusy] = useState(false);
  const [bgError, setBgError] = useState<string | null>(null);

  const activePreset = prefs.backgroundImage ? null : findBackgroundPreset(prefs.backgroundPreset);
  const hasBackground = !!(prefs.backgroundImage || activePreset);
  const previewStyle = prefs.backgroundImage
    ? { backgroundImage: `url(${JSON.stringify(prefs.backgroundImage)})` }
    : activePreset
      ? { background: activePreset.css }
      : undefined;

  const chooseImage = async () => {
    setBgBusy(true);
    setBgError(null);
    try {
      if (tauriService.isTauri()) {
        const path = await pickImageFile();
        if (path) await prefs.setBackgroundFromPath(path);
      } else {
        const dataUrl = await pickImageDataUrlBrowser();
        if (dataUrl) {
          await tauriService.setBackgroundImage(dataUrl);
          prefs.setBackgroundDataUrl(dataUrl);
        }
      }
    } catch (e) {
      setBgError(e instanceof Error ? e.message : "Could not load the image.");
    } finally {
      setBgBusy(false);
    }
  };

  const clearBackground = async () => {
    setBgError(null);
    try {
      if (prefs.backgroundImage) await prefs.removeBackgroundImage();
      if (prefs.backgroundPreset) prefs.setBackgroundPreset(null);
    } catch (e) {
      setBgError(e instanceof Error ? e.message : "Could not remove the background.");
    }
  };

  const selectPreset = (id: string) => {
    setBgError(null);
    prefs.setBackgroundPreset(prefs.backgroundPreset === id && !prefs.backgroundImage ? null : id);
  };

  return (
    <div className="p-6 max-w-2xl mx-auto space-y-6">
      <h2 className="text-xl font-semibold">Settings</h2>
      <section className="glass rounded-2xl p-4 space-y-3">
        <h3 className="font-medium">Appearance</h3>
        <div className="flex items-center justify-between">
          <span className="text-sm text-gray-300">Theme</span>
          <select value={prefs.theme} onChange={(e) => prefs.setTheme(e.target.value as "dark" | "light")} className="bg-white/5 rounded-lg px-3 py-1.5 text-sm">
            <option value="dark">Dark</option>
            <option value="light">Light</option>
          </select>
        </div>
      </section>

      <section className="glass rounded-2xl p-4 space-y-3">
        <h3 className="font-medium">Background</h3>
        {previewStyle ? (
          <div
            className="h-28 rounded-xl bg-cover bg-center border border-white/10"
            style={previewStyle}
            aria-label="Background preview"
          />
        ) : (
          <p className="text-xs text-gray-500">No background yet. Choose a picture or a gradient to show behind your Nests.</p>
        )}
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => void chooseImage()}
            disabled={bgBusy}
            className="px-3 py-1.5 rounded-lg bg-white/5 text-sm hover:bg-white/10 disabled:opacity-40"
          >
            {bgBusy ? "Loading…" : hasBackground ? "Change image" : "Choose image"}
          </button>
          {hasBackground && (
            <button
              type="button"
              onClick={() => void clearBackground()}
              className="px-3 py-1.5 rounded-lg bg-white/5 text-sm text-gray-300 hover:bg-danger/20 hover:text-danger"
            >
              Remove
            </button>
          )}
        </div>
        <div>
          <div className="text-xs text-gray-400 mb-1.5">Or pick a gradient</div>
          <div className="flex flex-wrap gap-2">
            {BACKGROUND_PRESETS.map((p) => {
              const selected = activePreset?.id === p.id;
              return (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => selectPreset(p.id)}
                  aria-label={`Gradient ${p.label}`}
                  aria-pressed={selected}
                  title={p.label}
                  className={`w-9 h-9 rounded-full border transition ${
                    selected ? "border-white ring-2 ring-accent-primary ring-offset-2 ring-offset-bg-card" : "border-white/15 hover:scale-110"
                  }`}
                  style={{ background: p.css }}
                />
              );
            })}
          </div>
        </div>
        <div>
          <div className="flex items-center justify-between">
            <label htmlFor="bg-opacity" className="text-sm text-gray-300">Background opacity</label>
            <span className="text-xs text-gray-400">{Math.round(prefs.backgroundOpacity * 100)}%</span>
          </div>
          <input
            id="bg-opacity"
            type="range"
            min={0}
            max={100}
            step={5}
            disabled={!hasBackground}
            value={Math.round(prefs.backgroundOpacity * 100)}
            onChange={(e) => prefs.setBackgroundOpacity(Number(e.target.value) / 100)}
            className="mt-1 w-full accent-accent-primary disabled:opacity-40"
          />
        </div>
        <div>
          <div className="flex items-center justify-between">
            <label htmlFor="bg-blur" className="text-sm text-gray-300">Background blur</label>
            <span className="text-xs text-gray-400">{prefs.backgroundBlur === 0 ? "Off" : `${prefs.backgroundBlur} px`}</span>
          </div>
          <input
            id="bg-blur"
            type="range"
            min={0}
            max={24}
            step={2}
            disabled={!hasBackground}
            value={prefs.backgroundBlur}
            onChange={(e) => prefs.setBackgroundBlur(Number(e.target.value))}
            className="mt-1 w-full accent-accent-primary disabled:opacity-40"
          />
        </div>
        {bgError && <p className="text-xs text-danger">{bgError}</p>}
      </section>

      <section className="glass rounded-2xl p-4 space-y-3">
        <h3 className="font-medium">Desktop Overlay</h3>
        <div className="flex items-center justify-between">
          <span className="text-sm text-gray-300">Overlay visible</span>
          <button onClick={() => overlay.setVisible(!overlay.visible)} className="px-3 py-1.5 rounded-lg bg-white/5 text-sm">
            {overlay.visible ? "Hide" : "Show"}
          </button>
        </div>
        <div className="flex items-center justify-between">
          <div>
            <span className="text-sm text-gray-300">Click-through</span>
            <p className="text-xs text-gray-500">Let mouse clicks pass through the window to the desktop.</p>
          </div>
          <button
            disabled={!overlay.capabilities?.clickThrough}
            onClick={() => overlay.setClickThrough(!overlay.clickThrough)}
            className="px-3 py-1.5 rounded-lg bg-white/5 text-sm disabled:opacity-40"
          >
            {overlay.clickThrough ? "On" : "Off"}
          </button>
        </div>
        {overlay.clickThrough && (
          <p className="text-xs text-amber-300/80">
            Click-through is on. Press the show/hide shortcut twice to restore a normal clickable window.
          </p>
        )}
        {overlay.capabilities && overlay.capabilities.notes.length > 0 && (
          <p className="text-xs text-gray-500">{overlay.capabilities.notes.join(" ")}</p>
        )}
      </section>
    </div>
  );
}
