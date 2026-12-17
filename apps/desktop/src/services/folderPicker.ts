import { tauriService } from "./tauri";

/**
 * Opens the native folder picker in Tauri.
 * Falls back to a text prompt in browser preview mode.
 */
export async function pickDirectory(): Promise<string | null> {
  if (tauriService.isTauri()) {
    const { open } = await import("@tauri-apps/plugin-dialog");
    const res = await open({ directory: true, multiple: false });
    return Array.isArray(res) ? (res[0] ?? null) : (res ?? null);
  }
  const p = window.prompt("Enter a folder path to connect:");
  return p?.trim() || null;
}

/**
 * Opens the native folder picker and allows several folders at once.
 * Falls back to a text prompt in browser preview mode (separate paths with |).
 */
export async function pickDirectories(): Promise<string[]> {
  if (tauriService.isTauri()) {
    const { open } = await import("@tauri-apps/plugin-dialog");
    const res = await open({ directory: true, multiple: true });
    if (Array.isArray(res)) return res;
    return res ? [res] : [];
  }
  const p = window.prompt("Enter folder paths to link (separate several paths with |):");
  if (!p) return [];
  return p.split("|").map((s) => s.trim()).filter(Boolean);
}

/** Opens the native image picker in Tauri and returns the file path. */
export async function pickImageFile(): Promise<string | null> {
  if (!tauriService.isTauri()) return null;
  const { open } = await import("@tauri-apps/plugin-dialog");
  const res = await open({
    multiple: false,
    filters: [{ name: "Images", extensions: ["png", "jpg", "jpeg", "webp", "gif", "bmp"] }],
  });
  return Array.isArray(res) ? (res[0] ?? null) : (res ?? null);
}

/** Browser preview helper: picks an image and returns it as a data URL. */
export async function pickImageDataUrlBrowser(): Promise<string | null> {
  return new Promise((resolve) => {
    const input = document.createElement("input");
    input.type = "file";
    input.accept = "image/*";
    input.onchange = () => {
      const file = input.files?.[0];
      if (!file) {
        resolve(null);
        return;
      }
      const reader = new FileReader();
      reader.onload = () => resolve(typeof reader.result === "string" ? reader.result : null);
      reader.onerror = () => resolve(null);
      reader.readAsDataURL(file);
    };
    input.click();
  });
}
