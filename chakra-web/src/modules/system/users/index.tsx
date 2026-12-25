import * as React from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { ColumnDef } from '@tanstack/react-table';
import { Download, MoreHorizontal, Pencil, Plus, Printer, Search, Shield, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { roleKeys, rolesApi } from '@/api/roles';
import { userKeys, usersApi } from '@/api/users';
import { Can, usePermission } from '@/components/auth/permission-guard';
import { DataTable } from '@/components/data-table/data-table';
import type { MultiSelectOption } from '@/components/data-table/multi-select';
import { ReportViewer } from '@/components/report/report-viewer';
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
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Input } from '@/components/ui/input';
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group';
import { exportToCsv, formatApiError, useDebouncedValue } from '@/lib/utils';
import { AssignUserRolesDialog, CreateUserDialog, EditUserDialog } from '@/modules/system/users/user-dialogs';
import type { UserListItemDto } from '@/types/api';

export default function UsersPage() {
  const queryClient = useQueryClient();
  const { hasPermission } = usePermission();
  const canViewRoles = hasPermission('system:role:view');

  const [keyword, setKeyword] = React.useState('');
  const debouncedKeyword = useDebouncedValue(keyword, 250);
  const [statusFilter, setStatusFilter] = React.useState<'all' | 'active' | 'disabled'>('all');
  const [pageIndex, setPageIndex] = React.useState(1);
  const [pageSize, setPageSize] = React.useState(20);

  const [createOpen, setCreateOpen] = React.useState(false);
  const [editingUser, setEditingUser] = React.useState<UserListItemDto | null>(null);
  const [assignRoleUser, setAssignRoleUser] = React.useState<UserListItemDto | null>(null);
  const [deletingUser, setDeletingUser] = React.useState<UserListItemDto | null>(null);
  const [reportOpen, setReportOpen] = React.useState(false);

  const params = React.useMemo(
    () => ({
      keyword: debouncedKeyword.trim() || undefined,
      isActive: statusFilter === 'all' ? undefined : statusFilter === 'active',
      pageIndex,
      pageSize,
    }),
    [debouncedKeyword, statusFilter, pageIndex, pageSize],
  );

  const usersQuery = useQuery({
    queryKey: userKeys.list(params),
    queryFn: () => usersApi.list(params),
  });

  const rolesQuery = useQuery({
    queryKey: roleKeys.all,
    queryFn: rolesApi.list,
    enabled: canViewRoles,
  });

  const roleOptions: MultiSelectOption<number>[] = React.useMemo(
    () =>
      (rolesQuery.data ?? []).map((r) => ({
        value: r.id,
        label: r.name,
        description: r.code,
      })),
    [rolesQuery.data],
  );

  const deleteMutation = useMutation({
    mutationFn: (id: number) => usersApi.remove(id),
    onSuccess: () => {
      toast.success('User deleted and active tokens revoked.');
      setDeletingUser(null);
      queryClient.invalidateQueries({ queryKey: userKeys.all });
    },
    onError: (err) => toast.error(formatApiError(err, 'Failed to delete user.')),
  });

  const columns: ColumnDef<UserListItemDto, unknown>[] = React.useMemo(
    () => [
      {
        accessorKey: 'username',
        header: 'User',
        cell: ({ row }) => {
          const u = row.original;
          return (
            <div className="min-w-[160px]">
              <div className="flex items-center gap-2 font-medium text-foreground">
                <span>{u.nickname}</span>
                {u.isSuperAdmin && <Badge variant="default">Super Admin</Badge>}
              </div>
              <div className="text-xs font-mono text-muted-foreground">@{u.username}</div>
            </div>
          );
        },
      },
      {
        accessorKey: 'email',
        header: 'Email',
        cell: ({ row }) => <span className="text-sm text-muted-foreground">{row.original.email || '—'}</span>,
      },
      {
        id: 'roles',
        header: 'Roles',
        cell: ({ row }) => {
          const codes = row.original.roles ?? row.original.roleCodes ?? [];
          if (codes.length === 0) return <span className="text-xs text-muted-foreground">None</span>;
          return (
            <div className="flex flex-wrap gap-1.5">
              {codes.map((code) => (
                <Badge key={code} variant="secondary" className="font-mono">
                  {code}
                </Badge>
              ))}
            </div>
          );
        },
      },
      {
        accessorKey: 'isActive',
        header: 'Status',
        cell: ({ row }) =>
          row.original.isActive ? (
            <Badge variant="default">Active</Badge>
          ) : (
            <Badge variant="destructive">Disabled</Badge>
          ),
      },
      {
        id: 'actions',
        header: '',
        enableHiding: false,
        cell: ({ row }) => {
          const u = row.original;
          return (
            <div className="flex justify-end">
              <Can permission="system:user:manage">
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <Button variant="ghost" size="icon" aria-label={`Actions for ${u.username}`}>
                      <MoreHorizontal className="h-4 w-4" />
                    </Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end">
                    <DropdownMenuItem onSelect={() => setEditingUser(u)}>
                      <Pencil className="h-3.5 w-3.5" /> Edit Details
                    </DropdownMenuItem>
                    {canViewRoles && (
                      <DropdownMenuItem onSelect={() => setAssignRoleUser(u)}>
                        <Shield className="h-3.5 w-3.5" /> Assign Roles
                      </DropdownMenuItem>
                    )}
                    <DropdownMenuSeparator />
                    <DropdownMenuItem
                      onSelect={() => setDeletingUser(u)}
                      className="text-destructive focus:text-destructive"
                    >
                      <Trash2 className="h-3.5 w-3.5" /> Delete User
                    </DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>
              </Can>
            </div>
          );
        },
      },
    ],
    [canViewRoles],
  );

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Users</h1>
          <p className="text-sm text-muted-foreground">Manage accounts, status, and RBAC role assignments.</p>
        </div>
        <div className="flex items-center gap-2">
          <Can permission="system:user:view">
            <Button variant="outline" onClick={() => setReportOpen(true)}>
              <Printer className="h-4 w-4" /> Print / Report
            </Button>
          </Can>
          <Can permission="system:user:manage">
            <Button onClick={() => setCreateOpen(true)}>
              <Plus className="h-4 w-4" /> New User
            </Button>
          </Can>
        </div>
      </div>

      {usersQuery.isError && (
        <div className="rounded-md border border-destructive/40 bg-destructive/5 px-3.5 py-2.5 text-xs text-destructive">
          {formatApiError(usersQuery.error, 'Failed to load users.')}
        </div>
      )}

      <DataTable
        columns={columns}
        data={usersQuery.data?.items ?? []}
        total={usersQuery.data?.total ?? 0}
        pageIndex={pageIndex}
        pageSize={pageSize}
        onPageChange={setPageIndex}
        onPageSizeChange={(size) => {
          setPageSize(size);
          setPageIndex(1);
        }}
        isLoading={usersQuery.isLoading}
        selectable
        getRowId={(r) => String(r.id)}
        renderBatchActions={(rows) => (
          <Button
            variant="outline"
            size="sm"
            onClick={() => {
              exportToCsv(
                rows.map((r) => ({
                  id: r.id,
                  username: r.username,
                  nickname: r.nickname,
                  email: r.email ?? '',
                  status: r.isActive ? 'Active' : 'Disabled',
                })),
                [
                  { key: 'id', label: 'ID' },
                  { key: 'username', label: 'Username' },
                  { key: 'nickname', label: 'Nickname' },
                  { key: 'email', label: 'Email' },
                  { key: 'status', label: 'Status' },
                ],
                'users-export.csv',
              );
              toast.success(`Exported ${rows.length} users to CSV.`);
            }}
          >
            <Download className="h-3.5 w-3.5" /> Export CSV
          </Button>
        )}
        toolbar={
          <>
            <div className="relative w-72">
              <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                value={keyword}
                onChange={(e) => {
                  setKeyword(e.target.value);
                  setPageIndex(1);
                }}
                placeholder="Search username, nickname, email..."
                className="pl-9"
              />
            </div>

            {/* Inline Radio Filter */}
            <RadioGroup
              value={statusFilter}
              onValueChange={(v) => {
                setStatusFilter(v as 'all' | 'active' | 'disabled');
                setPageIndex(1);
              }}
              className="flex items-center gap-4 rounded-md border border-border bg-card px-3.5 h-10"
            >
              {[
                { value: 'all', label: 'All' },
                { value: 'active', label: 'Active' },
                { value: 'disabled', label: 'Disabled' },
              ].map((item) => (
                <label key={item.value} className="flex items-center gap-1.5 text-sm cursor-pointer">
                  <RadioGroupItem value={item.value} />
                  <span>{item.label}</span>
                </label>
              ))}
            </RadioGroup>
          </>
        }
      />

      <CreateUserDialog open={createOpen} onOpenChange={setCreateOpen} roleOptions={roleOptions} />
      <EditUserDialog user={editingUser} onClose={() => setEditingUser(null)} />
      <AssignUserRolesDialog
        user={assignRoleUser}
        roles={rolesQuery.data ?? []}
        onClose={() => setAssignRoleUser(null)}
      />

      <AlertDialog open={Boolean(deletingUser)} onOpenChange={(o) => !o && setDeletingUser(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete user &ldquo;{deletingUser?.username}&rdquo;?</AlertDialogTitle>
            <AlertDialogDescription>
              This soft-deletes the account and immediately revokes all active access and refresh tokens.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={() => deletingUser && deleteMutation.mutate(deletingUser.id)}>
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <Dialog open={reportOpen} onOpenChange={setReportOpen}>
        <DialogContent className="report-dialog-content w-[calc(100vw-2rem)] max-w-6xl max-h-[90vh] overflow-y-auto">
          <DialogHeader className="report-no-print">
            <DialogTitle>User Directory Report</DialogTitle>
            <DialogDescription>
              Unified HTML preview and backend QuestPDF export matching your active filters.
            </DialogDescription>
          </DialogHeader>
          <ReportViewer
            reportKey="system.users"
            filters={{
              keyword: debouncedKeyword.trim() || undefined,
              isActive: statusFilter === 'all' ? undefined : statusFilter === 'active',
            }}
            showStandaloneLink
          />
        </DialogContent>
      </Dialog>
    </div>
  );
}
