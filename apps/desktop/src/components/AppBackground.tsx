import { usePreferencesStore } from "../stores/preferencesStore";
import { findBackgroundPreset } from "../lib/backgroundPresets";

/** Full-window background layer (picture or gradient). It never blocks mouse clicks. */
export function AppBackground() {
  const image = usePreferencesStore((s) => s.backgroundImage);
  const presetId = usePreferencesStore((s) => s.backgroundPreset);
  const opacity = usePreferencesStore((s) => s.backgroundOpacity);
  const blur = usePreferencesStore((s) => s.backgroundBlur);
  const preset = findBackgroundPreset(presetId);
  if (!image && !preset) return null;
  const bleed = blur > 0 ? blur * 2 : 0;
  return (
    <div
      aria-hidden="true"
      data-testid="app-background"
      data-source={image ? "image" : "preset"}
      data-preset={!image && preset ? preset.id : undefined}
      className="pointer-events-none absolute inset-0 overflow-hidden"
      style={{ opacity }}
    >
      <div
        data-testid="app-background-layer"
        className="absolute bg-cover bg-center"
        style={{
          top: -bleed,
          left: -bleed,
          right: -bleed,
          bottom: -bleed,
          ...(image
            ? { backgroundImage: `url(${JSON.stringify(image)})` }
            : { background: preset!.css }),
          filter: blur > 0 ? `blur(${blur}px)` : undefined,
        }}
      />
    </div>
  );
}
