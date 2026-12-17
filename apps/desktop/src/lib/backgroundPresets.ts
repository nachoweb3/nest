export interface BackgroundPreset {
  id: string;
  label: string;
  css: string;
}

/** Built-in gradient backgrounds. They need no image file. */
export const BACKGROUND_PRESETS: BackgroundPreset[] = [
  {
    id: "aurora",
    label: "Aurora",
    css: "radial-gradient(circle at 12% 18%, #8B7CFF 0%, transparent 42%), radial-gradient(circle at 88% 12%, #61C7FF 0%, transparent 44%), radial-gradient(circle at 60% 90%, #40C99A 0%, transparent 50%), #0f1024",
  },
  {
    id: "sunset",
    label: "Sunset",
    css: "radial-gradient(circle at 15% 20%, #F3B75E 0%, transparent 42%), radial-gradient(circle at 85% 20%, #ED6B78 0%, transparent 45%), radial-gradient(circle at 50% 95%, #8B7CFF 0%, transparent 55%), #1b0f1e",
  },
  {
    id: "ocean",
    label: "Ocean",
    css: "radial-gradient(circle at 20% 15%, #38BDF8 0%, transparent 45%), radial-gradient(circle at 85% 35%, #6366F1 0%, transparent 50%), radial-gradient(circle at 45% 95%, #0EA5E9 0%, transparent 50%), #081226",
  },
  {
    id: "forest",
    label: "Forest",
    css: "radial-gradient(circle at 18% 25%, #34D399 0%, transparent 42%), radial-gradient(circle at 85% 15%, #A3E635 0%, transparent 40%), radial-gradient(circle at 55% 95%, #0D9488 0%, transparent 55%), #07140f",
  },
  {
    id: "candy",
    label: "Candy",
    css: "radial-gradient(circle at 15% 20%, #F472B6 0%, transparent 44%), radial-gradient(circle at 85% 25%, #A78BFA 0%, transparent 48%), radial-gradient(circle at 50% 95%, #38BDF8 0%, transparent 50%), #1a0f24",
  },
  {
    id: "ember",
    label: "Ember",
    css: "radial-gradient(circle at 15% 20%, #FB923C 0%, transparent 42%), radial-gradient(circle at 85% 15%, #F43F5E 0%, transparent 45%), radial-gradient(circle at 50% 95%, #7C3AED 0%, transparent 55%), #1c0d12",
  },
];

export function findBackgroundPreset(id: string | null | undefined): BackgroundPreset | null {
  return BACKGROUND_PRESETS.find((p) => p.id === id) ?? null;
}
