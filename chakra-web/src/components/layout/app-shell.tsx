import * as React from 'react';
import { Link, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import {
  ChevronDown,
  ChevronRight,
  KeyRound,
  LayoutDashboard,
  LogOut,
  Menu as MenuHamburger,
  Moon,
  PanelLeftClose,
  PanelLeftOpen,
  ShieldCheck,
  Sun,
} from 'lucide-react';
import { toast } from 'sonner';
import { authApi } from '@/api/auth';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Sheet, SheetContent } from '@/components/ui/sheet';
import { MenuIcon } from '@/components/layout/icon-resolver';
import { setColorMode } from '@/lib/theme';
import { cn } from '@/lib/utils';
import { useAuthStore } from '@/stores/auth-store';
import { MenuType, type MenuTreeNodeDto } from '@/types/api';
import { ChangePasswordDialog } from '@/modules/auth/change-password-dialog';

function isPathMatch(pathname: string, targetPath?: string | null): boolean {
  if (!targetPath) return false;
  return pathname === targetPath || pathname.startsWith(`${targetPath}/`);
}

function findBreadcrumb(menus: MenuTreeNodeDto[], pathname: string): string[] {
  for (const m of menus) {
    if (m.type === MenuType.Page && isPathMatch(pathname, m.path)) {
      return [m.title];
    }
    if (m.children.length > 0) {
      const childTrail = findBreadcrumb(m.children, pathname);
      if (childTrail.length > 0) {
        return [m.title, ...childTrail];
      }
    }
  }
  return pathname === '/dashboard' ? ['Overview'] : [];
}

function findActiveAncestorIds(menus: MenuTreeNodeDto[], pathname: string): number[] {
  for (const m of menus) {
    if (m.type === MenuType.Page && isPathMatch(pathname, m.path)) {
      return [m.id];
    }
    if (m.children.length > 0) {
      const childIds = findActiveAncestorIds(m.children, pathname);
      if (childIds.length > 0) {
        return [m.id, ...childIds];
      }
    }
  }
  return [];
}

function hasActiveDescendant(node: MenuTreeNodeDto, pathname: string): boolean {
  if (node.type === MenuType.Page && isPathMatch(pathname, node.path)) {
    return true;
  }
  return node.children.some((child) => hasActiveDescendant(child, pathname));
}

export function AppShell() {
  const location = useLocation();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const {
    profile,
    refreshToken,
    publicConfigs,
    sidebarCollapsed,
    darkMode,
    toggleSidebar,
    setDarkMode,
    clearSession,
    getSiteName,
  } = useAuthStore();

  const [openGroups, setOpenGroups] = React.useState<Record<number, boolean>>({});
  const [mobileOpen, setMobileOpen] = React.useState(false);
  const [passwordDialogOpen, setPasswordDialogOpen] = React.useState(false);

  const menus = profile?.menus ?? [];
  const siteName = getSiteName();
  const breadcrumbs = React.useMemo(() => findBreadcrumb(menus, location.pathname), [menus, location.pathname]);

  // Auto-expand only the ancestor directories matching the active route.
  React.useEffect(() => {
    const ancestorIds = findActiveAncestorIds(menus, location.pathname);
    if (ancestorIds.length === 0) return;

    setOpenGroups((prev) => {
      let changed = false;
      const next = { ...prev };
      for (const id of ancestorIds) {
        if (!next[id]) {
          next[id] = true;
          changed = true;
        }
      }
      return changed ? next : prev;
    });
  }, [menus, location.pathname]);

  // Close mobile drawer after navigation.
  React.useEffect(() => {
    setMobileOpen(false);
  }, [location.pathname]);

  const handleToggleDark = () => {
    const next = !darkMode;
    setDarkMode(next);
    setColorMode(next, publicConfigs);
  };

  const handleLogout = async (allDevices: boolean) => {
    try {
      await authApi.logout(allDevices ? null : refreshToken);
    } catch {
      // Clear local session regardless of server response.
    } finally {
      clearSession();
      queryClient.clear();
      toast.success(allDevices ? 'Signed out from all devices.' : 'Signed out.');
      navigate('/login', { replace: true });
    }
  };

  const renderMenuItems = (items: MenuTreeNodeDto[], depth = 0, collapsed = false): React.ReactNode =>
    items.map((item) => {
      if (item.type === MenuType.Directory) {
        const isOpen = Boolean(openGroups[item.id]);
        const containsActive = hasActiveDescendant(item, location.pathname);

        return (
          <div key={item.id} className="space-y-1">
            {!collapsed ? (
              <button
                type="button"
                onClick={() => setOpenGroups((p) => ({ ...p, [item.id]: !isOpen }))}
                className={cn(
                  'flex w-full items-center justify-between rounded-lg px-3 py-2 text-[13px] font-semibold transition-colors cursor-pointer',
                  containsActive
                    ? 'text-foreground bg-muted/70'
                    : 'text-sidebar-foreground hover:bg-muted/60 hover:text-foreground',
                )}
              >
                <span className="flex items-center gap-2.5 truncate">
                  <MenuIcon
                    name={item.icon}
                    className={cn('h-4 w-4 shrink-0', containsActive ? 'text-primary-subtle-foreground' : 'text-muted-foreground')}
                  />
                  <span className="truncate">{item.title}</span>
                </span>
                <span className="flex items-center gap-1.5 shrink-0">
                  {containsActive && !isOpen && <span className="h-1.5 w-1.5 rounded-full bg-primary" />}
                  {isOpen ? (
                    <ChevronDown className="h-3.5 w-3.5 text-muted-foreground" />
                  ) : (
                    <ChevronRight className="h-3.5 w-3.5 text-muted-foreground" />
                  )}
                </span>
              </button>
            ) : (
              <div className="my-2 border-t border-sidebar-border" title={item.title} />
            )}

            {(isOpen || collapsed) && item.children.length > 0 && (
              <div
                className={cn(
                  'space-y-0.5',
                  !collapsed && depth === 0 && 'ml-4 pl-3 border-l border-sidebar-border',
                  !collapsed && depth > 0 && 'ml-3 pl-2.5 border-l border-sidebar-border',
                )}
              >
                {renderMenuItems(item.children, depth + 1, collapsed)}
              </div>
            )}
          </div>
        );
      }

      const to = item.path || '/';
      const active = isPathMatch(location.pathname, to);
      const isNested = depth > 0 && !collapsed;

      return (
        <Link
          key={item.id}
          to={to}
          title={collapsed ? item.title : undefined}
          className={cn(
            'relative flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm transition-colors',
            active
              ? 'bg-sidebar-accent text-sidebar-accent-foreground font-medium'
              : 'text-sidebar-foreground hover:bg-muted/70 hover:text-foreground',
            isNested &&
              active &&
              "before:content-[''] before:absolute before:-left-[13px] before:top-1.5 before:bottom-1.5 before:w-[3px] before:rounded-full before:bg-primary",
            collapsed && 'justify-center px-2',
          )}
        >
          <MenuIcon
            name={item.icon}
            className={cn('h-4 w-4 shrink-0', active ? 'text-primary-subtle-foreground' : 'text-muted-foreground')}
          />
          {!collapsed && <span className="truncate">{item.title}</span>}
        </Link>
      );
    });

  const renderSidebarBody = (collapsed: boolean, showCollapseToggle: boolean) => (
    <>
      <div className={cn('flex h-14 shrink-0 items-center gap-2.5 border-b border-sidebar-border px-4', collapsed && 'justify-center px-2')}>
        <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md bg-primary text-xs font-bold text-primary-foreground">
          {siteName.slice(0, 1).toUpperCase()}
        </div>
        {!collapsed && (
          <div className="min-w-0 flex-1">
            <div className="truncate text-[13px] font-semibold tracking-tight text-foreground">{siteName}</div>
            <div className="truncate text-[11px] text-muted-foreground">Workspace Console</div>
          </div>
        )}
      </div>

      <nav className="flex-1 space-y-2 overflow-y-auto p-2.5">
        <Link
          to="/dashboard"
          title={collapsed ? 'Overview' : undefined}
          className={cn(
            'relative flex items-center gap-2.5 rounded-md px-3 py-1.5 text-[13px] transition-colors',
            location.pathname === '/dashboard'
              ? 'bg-sidebar-accent text-sidebar-accent-foreground font-medium before:content-[\'\'] before:absolute before:left-0 before:top-1.5 before:bottom-1.5 before:w-[3px] before:rounded-r-full before:bg-primary'
              : 'text-sidebar-foreground hover:bg-background/70 hover:text-foreground',
            collapsed && 'justify-center px-2',
          )}
        >
          <LayoutDashboard
            className={cn(
              'h-4 w-4 shrink-0',
              location.pathname === '/dashboard' ? 'text-primary-subtle-foreground' : 'text-muted-foreground',
            )}
          />
          {!collapsed && <span>Overview</span>}
        </Link>

        {!collapsed && (
          <div className="px-3 pt-2 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground/80">
            Modules
          </div>
        )}

        <div className="space-y-1.5">{renderMenuItems(menus, 0, collapsed)}</div>
      </nav>

      {showCollapseToggle && (
        <div className="border-t border-sidebar-border p-3">
          <Button
            variant="ghost"
            size="sm"
            onClick={toggleSidebar}
            className={cn('w-full justify-start text-muted-foreground hover:text-foreground', collapsed && 'justify-center px-0')}
          >
            {collapsed ? <PanelLeftOpen className="h-4 w-4" /> : <PanelLeftClose className="h-4 w-4" />}
            {!collapsed && <span>Collapse Sidebar</span>}
          </Button>
        </div>
      )}
    </>
  );

  const initials = (profile?.user.nickname || profile?.user.username || 'U').slice(0, 2).toUpperCase();
  const primaryRole = profile?.isSuperAdmin ? 'Super Admin' : profile?.roles[0];

  return (
    <div className="flex h-screen w-full overflow-hidden bg-background">
      {/* Desktop Sidebar */}
      <aside
        className={cn(
          'hidden md:flex h-full shrink-0 flex-col border-r border-sidebar-border bg-sidebar transition-[width] duration-150',
          sidebarCollapsed ? 'w-14' : 'w-60',
        )}
      >
        {renderSidebarBody(sidebarCollapsed, true)}
      </aside>

      {/* Mobile Drawer Sidebar */}
      <Sheet open={mobileOpen} onOpenChange={setMobileOpen}>
        <SheetContent side="left" className="p-0 flex flex-col bg-sidebar">
          {renderSidebarBody(false, false)}
        </SheetContent>
      </Sheet>

      {/* Main Content Shell */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex h-14 shrink-0 items-center justify-between border-b border-border bg-card px-4 sm:px-6">
          <div className="flex items-center gap-3 min-w-0">
            <Button
              variant="ghost"
              size="icon"
              className="md:hidden shrink-0"
              onClick={() => setMobileOpen(true)}
              aria-label="Open navigation menu"
            >
              <MenuHamburger className="h-4 w-4" />
            </Button>

            <nav aria-label="Breadcrumb" className="flex items-center gap-2 text-sm truncate">
              {breadcrumbs.map((crumb, idx) => (
                <React.Fragment key={`${crumb}-${idx}`}>
                  {idx > 0 && <span className="text-muted-foreground/60">/</span>}
                  <span
                    className={cn(
                      'truncate',
                      idx === breadcrumbs.length - 1 ? 'font-semibold text-foreground' : 'text-muted-foreground',
                    )}
                  >
                    {crumb}
                  </span>
                </React.Fragment>
              ))}
            </nav>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            {primaryRole && (
              <Badge variant="secondary" className="hidden sm:inline-flex items-center gap-1.5 font-mono">
                <ShieldCheck className="h-3.5 w-3.5 text-primary-subtle-foreground" />
                {primaryRole}
              </Badge>
            )}

            <Button variant="ghost" size="icon" onClick={handleToggleDark} aria-label="Toggle color mode">
              {darkMode ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </Button>

            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <button
                  type="button"
                  className="flex items-center gap-2.5 rounded-lg border border-border bg-background px-2.5 py-1.5 text-left transition-colors hover:bg-muted cursor-pointer"
                >
                  <span className="flex h-7 w-7 items-center justify-center rounded-md bg-primary-subtle text-xs font-semibold text-primary-subtle-foreground">
                    {initials}
                  </span>
                  <span className="hidden text-sm font-medium sm:inline-block">
                    {profile?.user.nickname || profile?.user.username}
                  </span>
                  <ChevronDown className="h-3.5 w-3.5 text-muted-foreground" />
                </button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-56">
                <DropdownMenuLabel>
                  <div className="text-sm font-medium text-foreground">{profile?.user.nickname}</div>
                  <div className="text-xs font-normal text-muted-foreground">@{profile?.user.username}</div>
                </DropdownMenuLabel>
                <DropdownMenuSeparator />
                <DropdownMenuItem onSelect={() => setPasswordDialogOpen(true)}>
                  <KeyRound className="h-4 w-4" />
                  Change Password
                </DropdownMenuItem>
                <DropdownMenuSeparator />
                <DropdownMenuItem onSelect={() => handleLogout(false)}>
                  <LogOut className="h-4 w-4" />
                  Sign Out
                </DropdownMenuItem>
                <DropdownMenuItem onSelect={() => handleLogout(true)} className="text-destructive focus:text-destructive">
                  <LogOut className="h-4 w-4" />
                  Sign Out All Devices
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </header>

        <main className="flex-1 overflow-y-auto px-4 py-5 sm:px-6 sm:py-6">
          <div className="mx-auto max-w-[1440px]">
            <Outlet />
          </div>
        </main>
      </div>

      <ChangePasswordDialog open={passwordDialogOpen} onOpenChange={setPasswordDialogOpen} />
    </div>
  );
}
