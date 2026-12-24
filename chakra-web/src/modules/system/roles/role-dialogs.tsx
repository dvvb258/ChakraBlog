import * as React from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Search } from 'lucide-react';
import { toast } from 'sonner';
import { authKeys } from '@/api/auth';
import { roleKeys, rolesApi } from '@/api/roles';
import { DataTree, type TreeNodeItem } from '@/components/tree/data-tree';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { applyApiValidationErrors, formatApiError } from '@/lib/utils';
import type { MenuAdminNodeDto, PermissionMetadata, RoleDto } from '@/types/api';

const roleSchema = z.object({
  code: z
    .string()
    .trim()
    .min(2, 'Code must be at least 2 characters')
    .max(64)
    .regex(/^[a-zA-Z0-9_-]+$/, 'Use letters, digits, _, or -'),
  name: z.string().trim().min(1, 'Name is required').max(128),
  description: z.string().max(512).optional(),
});

function toTreeItems(nodes: MenuAdminNodeDto[]): TreeNodeItem[] {
  return nodes.map((n) => ({
    id: n.id,
    label: n.title,
    meta: n.code,
    children: n.children.length > 0 ? toTreeItems(n.children) : undefined,
  }));
}

export function RoleFormDialog({ target, onClose }: { target: 'new' | RoleDto | null; onClose: () => void }) {
  const queryClient = useQueryClient();
  const isEdit = target !== null && target !== 'new';
  const form = useForm<z.infer<typeof roleSchema>>({
    resolver: zodResolver(roleSchema),
    defaultValues: { code: '', name: '', description: '' },
  });

  React.useEffect(() => {
    if (isEdit) {
      form.reset({ code: target.code, name: target.name, description: target.description ?? '' });
    } else if (target === 'new') {
      form.reset({ code: '', name: '', description: '' });
    }
  }, [target, isEdit, form]);

  const mutation = useMutation({
    mutationFn: (v: z.infer<typeof roleSchema>) =>
      isEdit
        ? rolesApi.update(target.id, { name: v.name, description: v.description || null })
        : rolesApi.create({ code: v.code, name: v.name, description: v.description || null }),
    onSuccess: () => {
      toast.success(isEdit ? 'Role updated.' : 'Role created.');
      onClose();
      queryClient.invalidateQueries({ queryKey: roleKeys.all });
    },
    onError: (err) => {
      if (!applyApiValidationErrors(err, form.setError)) {
        toast.error(formatApiError(err, 'Failed to save role.'));
      }
    },
  });

  return (
    <Dialog open={target !== null} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>{isEdit ? 'Edit Role' : 'New Role'}</DialogTitle>
          <DialogDescription>Role codes are immutable identifiers used in RBAC bindings.</DialogDescription>
        </DialogHeader>
        <form onSubmit={form.handleSubmit((v) => mutation.mutate(v))} className="space-y-4">
          <div className="space-y-1.5">
            <Label>Code</Label>
            <Input {...form.register('code')} disabled={isEdit} placeholder="e.g. billing_manager" className="font-mono" />
            {form.formState.errors.code && <p className="text-xs text-destructive">{form.formState.errors.code.message}</p>}
          </div>
          <div className="space-y-1.5">
            <Label>Display Name</Label>
            <Input {...form.register('name')} placeholder="Billing Manager" />
            {form.formState.errors.name && <p className="text-xs text-destructive">{form.formState.errors.name.message}</p>}
          </div>
          <div className="space-y-1.5">
            <Label>Description</Label>
            <Textarea {...form.register('description')} placeholder="Optional role responsibilities..." />
            {form.formState.errors.description && (
              <p className="text-xs text-destructive">{form.formState.errors.description.message}</p>
            )}
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={onClose}>
              Cancel
            </Button>
            <Button type="submit" disabled={mutation.isPending}>
              {mutation.isPending ? 'Saving...' : 'Save Role'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export function AssignPermissionsDialog({
  role,
  allPermissions,
  isReady,
  onClose,
}: {
  role: RoleDto | null;
  allPermissions: PermissionMetadata[];
  isReady: boolean;
  onClose: () => void;
}) {
  const queryClient = useQueryClient();
  const [selected, setSelected] = React.useState<Set<string>>(new Set());
  const [filter, setFilter] = React.useState('');

  React.useEffect(() => {
    if (role) {
      setSelected(new Set(role.permissionCodes ?? role.permissions ?? []));
      setFilter('');
    }
  }, [role]);

  const grouped = React.useMemo(() => {
    const q = filter.trim().toLowerCase();
    const map = new Map<string, PermissionMetadata[]>();
    for (const p of allPermissions) {
      if (q && !p.code.toLowerCase().includes(q) && !p.name.toLowerCase().includes(q) && !p.module.toLowerCase().includes(q)) {
        continue;
      }
      const list = map.get(p.module) ?? [];
      list.push(p);
      map.set(p.module, list);
    }
    return Array.from(map.entries());
  }, [allPermissions, filter]);

  const toggleCode = (code: string) => {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(code)) next.delete(code);
      else next.add(code);
      return next;
    });
  };

  const toggleGroup = (items: PermissionMetadata[], checked: boolean) => {
    setSelected((prev) => {
      const next = new Set(prev);
      for (const p of items) {
        if (checked) next.add(p.code);
        else next.delete(p.code);
      }
      return next;
    });
  };

  const mutation = useMutation({
    mutationFn: () => rolesApi.assignPermissions(role!.id, Array.from(selected)),
    onSuccess: () => {
      toast.success('Role permissions updated.');
      onClose();
      queryClient.invalidateQueries({ queryKey: roleKeys.all });
      queryClient.invalidateQueries({ queryKey: authKeys.me });
    },
    onError: (err) => toast.error(formatApiError(err, 'Failed to save permissions.')),
  });

  return (
    <Dialog open={Boolean(role)} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-w-2xl">
        <DialogHeader>
          <DialogTitle>Permissions — {role?.name}</DialogTitle>
          <DialogDescription>Select permission codes grouped by registered backend module.</DialogDescription>
        </DialogHeader>

        <div className="space-y-3">
          <div className="relative">
            <Search className="absolute left-2.5 top-2.5 h-3.5 w-3.5 text-muted-foreground" />
            <Input
              value={filter}
              onChange={(e) => setFilter(e.target.value)}
              placeholder="Filter permission code, name, or module..."
              className="pl-8 h-8 text-xs"
            />
          </div>

          <div className="max-h-80 space-y-3 overflow-y-auto pr-1">
            {grouped.map(([moduleName, perms]) => {
              const checkedCount = perms.filter((p) => selected.has(p.code)).length;
              const groupState = checkedCount === 0 ? false : checkedCount === perms.length ? true : 'indeterminate';
              return (
                <div key={moduleName} className="rounded-md border border-border">
                  <label className="flex items-center justify-between border-b border-border bg-muted/50 px-3 py-2 cursor-pointer">
                    <span className="flex items-center gap-2 text-xs font-semibold">
                      <Checkbox checked={groupState} onCheckedChange={(v) => toggleGroup(perms, Boolean(v))} />
                      {moduleName}
                    </span>
                    <span className="text-[11px] text-muted-foreground">
                      {checkedCount} / {perms.length}
                    </span>
                  </label>
                  <div className="grid gap-1 p-2 sm:grid-cols-2">
                    {perms.map((p) => (
                      <label
                        key={p.code}
                        className="flex items-start gap-2 rounded-sm p-1.5 hover:bg-muted cursor-pointer"
                      >
                        <Checkbox checked={selected.has(p.code)} onCheckedChange={() => toggleCode(p.code)} className="mt-0.5" />
                        <div className="min-w-0">
                          <div className="text-xs font-medium">{p.name}</div>
                          <div className="text-[11px] font-mono text-muted-foreground truncate">{p.code}</div>
                        </div>
                      </label>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button disabled={mutation.isPending || !isReady} onClick={() => mutation.mutate()}>
            {mutation.isPending ? 'Saving...' : `Save (${selected.size})`}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

export function AssignMenusDialog({
  role,
  menuTree,
  isReady,
  onClose,
}: {
  role: RoleDto | null;
  menuTree: MenuAdminNodeDto[];
  isReady: boolean;
  onClose: () => void;
}) {
  const queryClient = useQueryClient();
  const [checkedIds, setCheckedIds] = React.useState<number[]>([]);

  React.useEffect(() => {
    if (role) {
      setCheckedIds(role.menuIds ?? []);
    }
  }, [role]);

  const treeItems = React.useMemo(() => toTreeItems(menuTree), [menuTree]);

  const mutation = useMutation({
    mutationFn: () => rolesApi.assignMenus(role!.id, checkedIds),
    onSuccess: () => {
      toast.success('Role menu bindings updated.');
      onClose();
      queryClient.invalidateQueries({ queryKey: roleKeys.all });
      queryClient.invalidateQueries({ queryKey: authKeys.me });
    },
    onError: (err) => toast.error(formatApiError(err, 'Failed to assign menus.')),
  });

  return (
    <Dialog open={Boolean(role)} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>Navigation Menus — {role?.name}</DialogTitle>
          <DialogDescription>Check directories, pages, and button nodes accessible to this role.</DialogDescription>
        </DialogHeader>

        <DataTree
          nodes={treeItems}
          mode="multiple"
          checkedIds={checkedIds}
          onChangeChecked={setCheckedIds}
          maxHeightClass="max-h-80"
        />

        <DialogFooter>
          <Button variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button disabled={mutation.isPending || !isReady} onClick={() => mutation.mutate()}>
            {mutation.isPending ? 'Saving...' : `Save (${checkedIds.length})`}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
