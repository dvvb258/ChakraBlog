import * as React from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { ColumnDef } from '@tanstack/react-table';
import { KeyRound, ListTree, Pencil, Plus, Search, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { menuKeys, menusApi } from '@/api/menus';
import { roleKeys, rolesApi } from '@/api/roles';
import { Can, usePermission } from '@/components/auth/permission-guard';
import { DataTable } from '@/components/data-table/data-table';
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
import { formatApiError } from '@/lib/utils';
import { AssignMenusDialog, AssignPermissionsDialog, RoleFormDialog } from '@/modules/system/roles/role-dialogs';
import type { RoleDto } from '@/types/api';

export default function RolesPage() {
  const queryClient = useQueryClient();
  const { hasPermission, isSuperAdmin } = usePermission();
  const canViewPermissions = hasPermission('system:permission:view');
  const canViewMenus = hasPermission('system:menu:view');
  const [search, setSearch] = React.useState('');
  const [dialogRole, setDialogRole] = React.useState<'new' | RoleDto | null>(null);
  const [permRole, setPermRole] = React.useState<RoleDto | null>(null);
  const [menuRole, setMenuRole] = React.useState<RoleDto | null>(null);
  const [deletingRole, setDeletingRole] = React.useState<RoleDto | null>(null);

  const rolesQuery = useQuery({ queryKey: roleKeys.all, queryFn: rolesApi.list });
  const permsQuery = useQuery({
    queryKey: roleKeys.permissions,
    queryFn: rolesApi.listPermissions,
    enabled: canViewPermissions,
  });
  const menusQuery = useQuery({
    queryKey: menuKeys.tree,
    queryFn: menusApi.tree,
    enabled: canViewMenus,
  });

  const filteredRoles = React.useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = rolesQuery.data ?? [];
    if (!q) return list;
    return list.filter(
      (r) =>
        r.name.toLowerCase().includes(q) ||
        r.code.toLowerCase().includes(q) ||
        (r.description ?? '').toLowerCase().includes(q),
    );
  }, [rolesQuery.data, search]);

  const deleteMutation = useMutation({
    mutationFn: (id: number) => rolesApi.remove(id),
    onSuccess: () => {
      toast.success('Role deleted.');
      setDeletingRole(null);
      queryClient.invalidateQueries({ queryKey: roleKeys.all });
    },
    onError: (err) => toast.error(formatApiError(err, 'Failed to delete role.')),
  });

  const columns: ColumnDef<RoleDto, unknown>[] = React.useMemo(
    () => [
      {
        accessorKey: 'name',
        header: 'Role',
        cell: ({ row }) => {
          const r = row.original;
          return (
            <div>
              <div className="flex items-center gap-2 font-medium">
                <span>{r.name}</span>
                {r.isSystem && <Badge variant="default">System</Badge>}
              </div>
              <div className="text-xs font-mono text-muted-foreground">{r.code}</div>
            </div>
          );
        },
      },
      {
        accessorKey: 'description',
        header: 'Description',
        cell: ({ row }) => (
          <span
            title={row.original.description || undefined}
            className="block max-w-[240px] truncate text-sm text-muted-foreground"
          >
            {row.original.description || '—'}
          </span>
        ),
      },
      {
        id: 'permissions',
        header: 'Permissions',
        cell: ({ row }) => {
          const count = (row.original.permissionCodes ?? row.original.permissions ?? []).length;
          return <Badge variant="secondary" className="whitespace-nowrap">{count} permissions</Badge>;
        },
      },
      {
        id: 'menus',
        header: 'Menus',
        cell: ({ row }) => (
          <Badge variant="secondary" className="whitespace-nowrap">
            {(row.original.menuIds ?? []).length} menus
          </Badge>
        ),
      },
      {
        id: 'actions',
        header: '',
        enableHiding: false,
        cell: ({ row }) => {
          const r = row.original;
          const locked = r.code === 'super_admin' || (r.isSystem && !isSuperAdmin);
          return (
            <div className="flex items-center justify-end gap-1 whitespace-nowrap">
              <Can permission="system:role:manage">
                {canViewPermissions && (
                  <Button variant="outline" size="sm" disabled={locked} onClick={() => setPermRole(r)}>
                    <KeyRound className="h-3.5 w-3.5" /> Permissions
                  </Button>
                )}
                {canViewMenus && (
                  <Button variant="outline" size="sm" disabled={locked} onClick={() => setMenuRole(r)}>
                    <ListTree className="h-3.5 w-3.5" /> Menus
                  </Button>
                )}
                <Button
                  variant="ghost"
                  size="icon"
                  disabled={locked}
                  aria-label={`Edit role ${r.name}`}
                  title="Edit role"
                  onClick={() => setDialogRole(r)}
                >
                  <Pencil className="h-3.5 w-3.5" />
                </Button>
                <Button
                  variant="ghost"
                  size="icon"
                  disabled={r.isSystem}
                  aria-label={`Delete role ${r.name}`}
                  title="Delete role"
                  className="text-destructive hover:text-destructive"
                  onClick={() => setDeletingRole(r)}
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </Button>
              </Can>
            </div>
          );
        },
      },
    ],
    [canViewMenus, canViewPermissions, isSuperAdmin],
  );

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Roles</h1>
          <p className="text-sm text-muted-foreground">
            Define RBAC roles, bind grouped permissions, and configure accessible navigation trees.
          </p>
        </div>
        <Can permission="system:role:manage">
          <Button onClick={() => setDialogRole('new')}>
            <Plus className="h-4 w-4" /> New Role
          </Button>
        </Can>
      </div>

      {rolesQuery.isError && (
        <div className="rounded-md border border-destructive/40 bg-destructive/5 px-3.5 py-2.5 text-xs text-destructive">
          {formatApiError(rolesQuery.error, 'Failed to load roles.')}
        </div>
      )}

      <DataTable
        columns={columns}
        data={filteredRoles}
        isLoading={rolesQuery.isLoading}
        toolbar={
          <div className="relative w-72">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Filter roles..." className="pl-9" />
          </div>
        }
      />

      <RoleFormDialog target={dialogRole} onClose={() => setDialogRole(null)} />
      <AssignPermissionsDialog
        role={permRole}
        allPermissions={permsQuery.data ?? []}
        isReady={!permsQuery.isLoading && !permsQuery.isError}
        onClose={() => setPermRole(null)}
      />
      <AssignMenusDialog
        role={menuRole}
        menuTree={menusQuery.data ?? []}
        isReady={!menusQuery.isLoading && !menusQuery.isError}
        onClose={() => setMenuRole(null)}
      />

      <AlertDialog open={Boolean(deletingRole)} onOpenChange={(o) => !o && setDeletingRole(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete role &ldquo;{deletingRole?.name}&rdquo;?</AlertDialogTitle>
            <AlertDialogDescription>
              Custom role bindings will be removed from all assigned users.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={() => deletingRole && deleteMutation.mutate(deletingRole.id)}>
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
