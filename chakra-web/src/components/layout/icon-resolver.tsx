import {
  CircleDot,
  FileText,
  Folder,
  History,
  KeyRound,
  LayoutDashboard,
  ListTree,
  Menu,
  Settings,
  Shield,
  SlidersHorizontal,
  Users,
  type LucideIcon,
} from 'lucide-react';

const ICON_MAP: Record<string, LucideIcon> = {
  dashboard: LayoutDashboard,
  'layout-dashboard': LayoutDashboard,
  system: Settings,
  settings: Settings,
  users: Users,
  user: Users,
  shield: Shield,
  roles: Shield,
  menu: Menu,
  'list-tree': ListTree,
  menus: ListTree,
  'sliders': SlidersHorizontal,
  'sliders-horizontal': SlidersHorizontal,
  configs: SlidersHorizontal,
  'file-text': FileText,
  logging: FileText,
  history: History,
  audit: History,
  key: KeyRound,
  folder: Folder,
};

export function MenuIcon({ name, className }: { name?: string | null; className?: string }) {
  const key = (name ?? '').trim().toLowerCase();
  const Icon = ICON_MAP[key] ?? CircleDot;
  return <Icon className={className ?? 'h-4 w-4 shrink-0'} />;
}
