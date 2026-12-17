export type NestSize = "compact" | "normal" | "large" | "xl";

export const NEST_DIMENSIONS: Record<NestSize, { w: number; h: number }> = {
  compact: { w: 220, h: 150 },
  normal: { w: 300, h: 210 },
  large: { w: 400, h: 280 },
  xl: { w: 500, h: 340 },
};

export type ViewMode = "cards" | "spatial";

export interface NestRoot {
  id: string;
  nestId: string;
  path: string;
  displayName: string;
  sortOrder: number;
  lastCheckedAt?: string | null;
}

export interface Nest {
  id: string;
  workspaceId: string;
  name: string;
  color: string;
  icon: string;
  coverImage?: string | null;
  size: NestSize;
  viewMode: ViewMode;
  parentId?: string | null;
  roots: NestRoot[];
  createdAt: string;
  updatedAt: string;
}

/** Callbacks shared by every Nest view and card. */
export interface NestActions {
  onOpenRoot: (path: string) => void;
  onEdit: (nest: Nest) => void;
  onDelete: (id: string) => void;
  onDuplicate: (nest: Nest) => void;
  onAddSubNest: (nest: Nest) => void;
}

export interface LayoutItem {
  id: string;
  workspaceId: string;
  viewMode: ViewMode;
  nestId: string;
  x: number;
  y: number;
  width: number;
  height: number;
  zIndex: number;
}

export interface Workspace {
  id: string;
  name: string;
  createdAt: string;
  updatedAt: string;
}

export interface FolderEntry {
  name: string;
  path: string;
  isDir: boolean;
  isSymlink?: boolean;
  size?: number;
  modified?: string | null;
  extension?: string | null;
}

export interface FolderPreview {
  path: string;
  entries: FolderEntry[];
  totalCount: number;
  truncated: boolean;
  scanLimited?: boolean;
  skippedSymlinks?: number;
  state: "ok" | "empty" | "missing" | "denied" | "notDirectory" | "error";
  error?: string | null;
}

export interface PlatformCapabilities {
  transparentOverlay: boolean;
  alwaysOnTop: boolean;
  clickThrough: boolean;
  globalShortcut: boolean;
  nativeNotifications: boolean;
  notes: string[];
}
