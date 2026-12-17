import {
  Folder,
  Star,
  Briefcase,
  Heart,
  BookOpen,
  Music,
  Image,
  Code,
  Gamepad2,
  GraduationCap,
  Plane,
  Home,
  Camera,
  Palette,
  Coffee,
  Gift,
  type LucideIcon,
} from "lucide-react";

export interface NestIconOption {
  id: string;
  label: string;
  Icon: LucideIcon;
}

export const NEST_ICONS: NestIconOption[] = [
  { id: "folder", label: "Folder", Icon: Folder },
  { id: "star", label: "Star", Icon: Star },
  { id: "briefcase", label: "Briefcase", Icon: Briefcase },
  { id: "heart", label: "Heart", Icon: Heart },
  { id: "book", label: "Book", Icon: BookOpen },
  { id: "music", label: "Music", Icon: Music },
  { id: "image", label: "Image", Icon: Image },
  { id: "code", label: "Code", Icon: Code },
  { id: "gamepad", label: "Games", Icon: Gamepad2 },
  { id: "education", label: "Education", Icon: GraduationCap },
  { id: "plane", label: "Travel", Icon: Plane },
  { id: "home", label: "Home", Icon: Home },
  { id: "camera", label: "Camera", Icon: Camera },
  { id: "palette", label: "Art", Icon: Palette },
  { id: "coffee", label: "Coffee", Icon: Coffee },
  { id: "gift", label: "Gift", Icon: Gift },
];

export function getNestIcon(id: string): LucideIcon {
  return NEST_ICONS.find((o) => o.id === id)?.Icon ?? Folder;
}
