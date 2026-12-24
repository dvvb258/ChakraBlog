import * as React from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ChevronDown, ChevronRight, Pencil, Plus, Search, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { authKeys } from '@/api/auth';
import { menuKeys, menusApi } from '@/api/menus';
import { roleKeys, rolesApi } from '@/api/roles';
import { Can, usePermission } from '@/components/auth/permission-guard';
import { MenuIcon } from '@/components/layout/icon-resolver';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Skeleton } from '@/components/ui/skeleton';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { formatApiError } from '@/lib/utils';
import { MenuFormDialog, type MenuDialogState } from '@/modules/system/menus/menu-form-dialog';
import { MenuType, MenuTypeLabels, type MenuAdminNodeDto } from '@/types/api';

function collectAllIds(nodes: MenuAdminNodeDto[]): number[] {
  const ids: number[] = [];
  const walk = (list: MenuAdminNodeDto[]) => {
    for (const n of list) {
      ids.push(n.id);
      walk(n.children);
    }
  };
  walk(nodes);
  return ids;
}

export default function MenusPage() {
  const queryClient = useQueryClient();
  const { hasPermission } = usePermission();
  const canViewPermissions = hasPermission('system:permission:view');
  const [search, setSearch] = React.useState('');
  const [typeFilter, setTypeFilter] = React.useState<'all' | '1' | '2' | '3'>('all');
  const [expanded, setExpanded] = React.useState<Set<number>>(new Set());
  const [dialogState, setDialogState] = React.useState<MenuDialogState>(null);
  const [deletingMenu, setDeletingMenu] = React.useState<MenuAdminNodeDto | null>(null);

  const menusQuery = useQuery({ queryKey: menuKeys.tree, queryFn: menusApi.tree });
  const permsQuery = useQuery({
    queryKey: roleKeys.permissions,
    queryFn: rolesApi.listPermissions,
    enabled: canViewPermissions,
  });

  const hasInitializedExpand = React.useRef(false);
  React.useEffect(() => {
    if (menusQuery.data && !hasInitializedExpand.current) {
      hasInitializedExpand.current = true;
      setExpanded(new Set(collectAllIds(menusQuery.data)));
    }
  }, [menusQuery.data]);

  const deleteMutation = useMutation({
    mutationFn: (id: number) => menusApi.remove(id),
    onSuccess: () => {
      toast.success('Menu deleted.');
      setDeletingMenu(null);
      queryClient.invalidateQueries({ queryKey: menuKeys.tree });
      queryClient.invalidateQueries({ queryKey: authKeys.me });
    },
    onError: (err) => toast.error(formatApiError(err, 'Failed to delete menu.')),
  });

  const toggleExpand = (id: number) => {
    setExpanded((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const flatRows = React.useMemo(() => {
    const rows: { node: MenuAdminNodeDto; depth: number }[] = [];
    const q = search.trim().toLowerCase();

    const matchesFilter = (node: MenuAdminNodeDto): boolean => {
      const typeOk = typeFilter === 'all' || String(node.type) === typeFilter;
      const queryOk =
        !q ||
        node.title.toLowerCase().includes(q) ||
        node.code.toLowerCase().includes(q) ||
        (node.path ?? '').toLowerCase().includes(q);
      return typeOk && queryOk;
    };

    const hasMatchingDescendant = (node: MenuAdminNodeDto): boolean =>
      matchesFilter(node) || node.children.some(hasMatchingDescendant);

    const walk = (list: MenuAdminNodeDto[], depth: number) => {
      for (const n of list) {
        if (!hasMatchingDescendant(n)) continue;
        rows.push({ node: n, depth });
        if (n.children.length > 0 && (q.length > 0 || typeFilter !== 'all' || expanded.has(n.id))) {
          walk(n.children, depth + 1);
        }
      }
    };

    walk(menusQuery.data ?? [], 0);
    return rows;
  }, [menusQuery.data, search, typeFilter, expanded]);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Menus</h1>
          <p className="text-sm text-muted-foreground">
            Manage navigation hierarchy, route components, and button permission nodes.
          </p>
        </div>
        <Can permission="system:menu:manage">
          <Button onClick={() => setDialogState({ mode: 'create', parentId: null })}>
            <Plus className="h-4 w-4" /> New Root Menu
          </Button>
        </Can>
      </div>

      {/* Filter Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2.5">
          <div className="relative w-72">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search title, code, path..." className="pl-9" />
          </div>
          <Select value={typeFilter} onValueChange={(v) => setTypeFilter(v as typeof typeFilter)}>
            <SelectTrigger className="w-40">
              <SelectValue placeholder="All Types" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Types</SelectItem>
              <SelectItem value="1">Directory</SelectItem>
              <SelectItem value="2">Page</SelectItem>
              <SelectItem value="3">Button</SelectItem>
            </SelectContent>
          </Select>
        </div>

        <div className="flex items-center gap-1.5">
          <Button variant="outline" size="sm" onClick={() => setExpanded(new Set(collectAllIds(menusQuery.data ?? [])))}>
            Expand All
          </Button>
          <Button variant="outline" size="sm" onClick={() => setExpanded(new Set())}>
            Collapse All
          </Button>
        </div>
      </div>

      {menusQuery.isError && (
        <div className="rounded-md border border-destructive/40 bg-destructive/5 px-3.5 py-2.5 text-xs text-destructive">
          {formatApiError(menusQuery.error, 'Failed to load menus.')}
        </div>
      )}

      {/* Tree Table */}
      <div className="rounded-xl border border-border bg-card shadow-xs overflow-hidden">
        <Table>
          <TableHeader>
            <TableRow className="hover:bg-transparent">
              <TableHead className="sticky left-0 z-10 bg-muted">Title</TableHead>
              <TableHead>Type</TableHead>
              <TableHead>Route / Component</TableHead>
              <TableHead>Permission</TableHead>
              <TableHead>Sort</TableHead>
              <TableHead>Visible</TableHead>
              <TableHead className="sticky right-0 z-10 bg-muted text-right">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {menusQuery.isLoading ? (
              Array.from({ length: 5 }).map((_, i) => (
                <TableRow key={i}>
                  <TableCell colSpan={7}>
                    <Skeleton className="h-5 w-full" />
                  </TableCell>
                </TableRow>
              ))
            ) : flatRows.length === 0 ? (
              <TableRow>
                <TableCell colSpan={7} className="h-24 text-center text-sm text-muted-foreground">
                  No menu nodes found.
                </TableCell>
              </TableRow>
            ) : (
              flatRows.map(({ node, depth }) => {
                const hasChildren = node.children.length > 0;
                const isOpen = expanded.has(node.id);
                return (
                  <TableRow key={node.id}>
                    <TableCell className="sticky left-0 z-10 bg-card group-hover:bg-muted whitespace-nowrap">
                      <div className="flex items-center gap-1.5" style={{ paddingLeft: `${depth * 12}px` }}>
                        {hasChildren ? (
                          <button
                            type="button"
                            onClick={() => toggleExpand(node.id)}
                            aria-label={isOpen ? `Collapse ${node.title}` : `Expand ${node.title}`}
                            className="flex h-5 w-5 items-center justify-center rounded-sm text-muted-foreground hover:bg-muted cursor-pointer"
                          >
                            {isOpen ? <ChevronDown className="h-3.5 w-3.5" /> : <ChevronRight className="h-3.5 w-3.5" />}
                          </button>
                        ) : (
                          <span className="h-5 w-5 shrink-0" />
                        )}
                        {node.icon && <MenuIcon name={node.icon} className="h-4 w-4 shrink-0 text-muted-foreground" />}
                        <div className="min-w-0">
                          <div className="font-medium text-foreground leading-tight">{node.title}</div>
                          <div className="text-[11px] font-mono text-muted-foreground leading-tight">{node.code}</div>
                        </div>
                      </div>
                    </TableCell>
                    <TableCell>
                      <Badge variant={node.type === MenuType.Page ? 'default' : 'secondary'} className="whitespace-nowrap">
                        {MenuTypeLabels[node.type]}
                      </Badge>
                    </TableCell>
                    <TableCell>
                      <div className="max-w-[160px] truncate text-xs font-mono text-foreground" title={node.path || undefined}>
                        {node.path || '—'}
                      </div>
                      {node.component && (
                        <div className="max-w-[160px] truncate text-xs font-mono text-muted-foreground" title={node.component}>
                          {node.component}
                        </div>
                      )}
                    </TableCell>
                    <TableCell>
                      {node.permissionCode ? (
                        <span
                          className="block max-w-[140px] truncate font-mono text-xs text-muted-foreground"
                          title={node.permissionCode}
                        >
                          {node.permissionCode}
                        </span>
                      ) : (
                        <span className="text-xs text-muted-foreground">—</span>
                      )}
                    </TableCell>
                    <TableCell className="tabular-nums text-xs">{node.sortOrder}</TableCell>
                    <TableCell>
                      <Badge variant={node.isVisible ? 'outline' : 'secondary'} className="whitespace-nowrap">
                        {node.isVisible ? 'Visible' : 'Hidden'}
                      </Badge>
                    </TableCell>
                    <TableCell className="sticky right-0 z-10 bg-card group-hover:bg-muted text-right whitespace-nowrap">
                      <Can permission="system:menu:manage">
                        <div className="inline-flex items-center gap-0.5">
                          {node.type !== MenuType.Button && (
                            <Button
                              variant="ghost"
                              size="icon"
                              aria-label={`Add child to ${node.title}`}
                              title="Add child"
                              onClick={() => setDialogState({ mode: 'create', parentId: node.id })}
                            >
                              <Plus className="h-3.5 w-3.5" />
                            </Button>
                          )}
                          <Button
                            variant="ghost"
                            size="icon"
                            aria-label={`Edit menu ${node.title}`}
                            title="Edit"
                            onClick={() => setDialogState({ mode: 'edit', menu: node })}
                          >
                            <Pencil className="h-3.5 w-3.5" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon"
                            aria-label={`Delete menu ${node.title}`}
                            title="Delete"
                            disabled={hasChildren}
                            className="text-destructive hover:text-destructive"
                            onClick={() => setDeletingMenu(node)}
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </Button>
                        </div>
                      </Can>
                    </TableCell>
                  </TableRow>
                );
              })
            )}
          </TableBody>
        </Table>
      </div>

      <MenuFormDialog
        state={dialogState}
        menuTree={menusQuery.data ?? []}
        permissions={permsQuery.data ?? []}
        onClose={() => setDialogState(null)}
      />

      <AlertDialog open={Boolean(deletingMenu)} onOpenChange={(o) => !o && setDeletingMenu(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete menu &ldquo;{deletingMenu?.title}&rdquo;?</AlertDialogTitle>
            <AlertDialogDescription>Leaf menu nodes and their role bindings will be soft-deleted.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={() => deletingMenu && deleteMutation.mutate(deletingMenu.id)}>
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
