import * as React from 'react';
import { Controller, useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { authKeys } from '@/api/auth';
import { menuKeys, menusApi } from '@/api/menus';
import type { TreeNodeItem } from '@/components/tree/data-tree';
import { TreeSelect } from '@/components/tree/tree-select';
import { Button } from '@/components/ui/button';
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
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Switch } from '@/components/ui/switch';
import { applyApiValidationErrors, formatApiError } from '@/lib/utils';
import { MenuType, MenuTypeLabels, type MenuAdminNodeDto, type MenuTypeValue, type PermissionMetadata } from '@/types/api';

const menuSchema = z.object({
  code: z.string().trim().min(1, 'Code is required').max(128),
  parentId: z.number().nullable(),
  title: z.string().trim().min(1, 'Title is required').max(128),
  type: z.union([z.literal(1), z.literal(2), z.literal(3)]),
  path: z.string().max(256).optional(),
  component: z.string().max(256).optional(),
  icon: z.string().max(64).optional(),
  permissionCode: z.string().max(128).optional(),
  sortOrder: z.number().int(),
  isVisible: z.boolean(),
});

function toParentTreeItems(nodes: MenuAdminNodeDto[], disabledId?: number): TreeNodeItem[] {
  return nodes.map((n) => {
    const isDisabled = n.id === disabledId || n.type === MenuType.Button;
    return {
      id: n.id,
      label: n.title,
      meta: MenuTypeLabels[n.type],
      disabled: isDisabled,
      children: n.children.length > 0 && n.id !== disabledId ? toParentTreeItems(n.children, disabledId) : undefined,
    };
  });
}

export type MenuDialogState =
  | { mode: 'create'; parentId: number | null }
  | { mode: 'edit'; menu: MenuAdminNodeDto }
  | null;

export function MenuFormDialog({
  state,
  menuTree,
  permissions,
  onClose,
}: {
  state: MenuDialogState;
  menuTree: MenuAdminNodeDto[];
  permissions: PermissionMetadata[];
  onClose: () => void;
}) {
  const queryClient = useQueryClient();
  const isEdit = state?.mode === 'edit';
  const editingMenu = isEdit ? state.menu : null;

  const form = useForm<z.infer<typeof menuSchema>>({
    resolver: zodResolver(menuSchema),
    defaultValues: {
      code: '',
      parentId: null,
      title: '',
      type: MenuType.Page,
      path: '',
      component: '',
      icon: '',
      permissionCode: '',
      sortOrder: 0,
      isVisible: true,
    },
  });

  React.useEffect(() => {
    if (!state) return;
    if (state.mode === 'edit') {
      const m = state.menu;
      form.reset({
        code: m.code,
        parentId: m.parentId ?? null,
        title: m.title,
        type: m.type,
        path: m.path ?? '',
        component: m.component ?? '',
        icon: m.icon ?? '',
        permissionCode: m.permissionCode ?? '',
        sortOrder: m.sortOrder,
        isVisible: m.isVisible,
      });
    } else {
      form.reset({
        code: '',
        parentId: state.parentId,
        title: '',
        type: state.parentId ? MenuType.Page : MenuType.Directory,
        path: '',
        component: '',
        icon: '',
        permissionCode: '',
        sortOrder: 0,
        isVisible: true,
      });
    }
  }, [state, form]);

  const parentOptions = React.useMemo(
    () => toParentTreeItems(menuTree, editingMenu?.id),
    [menuTree, editingMenu?.id],
  );

  const selectedType = form.watch('type');

  const mutation = useMutation({
    mutationFn: (v: z.infer<typeof menuSchema>) => {
      const type = v.type as MenuTypeValue;
      const payload = {
        parentId: v.parentId,
        title: v.title,
        type,
        path: type === MenuType.Button ? null : v.path?.trim() || null,
        component: type === MenuType.Page ? v.component?.trim() || null : null,
        icon: type === MenuType.Button ? null : v.icon?.trim() || null,
        permissionCode: v.permissionCode?.trim() || null,
        sortOrder: v.sortOrder,
        isVisible: v.isVisible,
      };
      return isEdit && editingMenu
        ? menusApi.update(editingMenu.id, payload)
        : menusApi.create({ ...payload, code: v.code });
    },
    onSuccess: () => {
      toast.success(isEdit ? 'Menu updated.' : 'Menu created.');
      onClose();
      queryClient.invalidateQueries({ queryKey: menuKeys.tree });
      queryClient.invalidateQueries({ queryKey: authKeys.me });
    },
    onError: (err) => {
      if (!applyApiValidationErrors(err, form.setError)) {
        toast.error(formatApiError(err, 'Failed to save menu.'));
      }
    },
  });

  return (
    <Dialog open={state !== null} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-w-xl">
        <DialogHeader>
          <DialogTitle>{isEdit ? 'Edit Menu' : 'New Menu Node'}</DialogTitle>
          <DialogDescription>Configure node type, parent hierarchy, and frontend component mapping.</DialogDescription>
        </DialogHeader>
        <form onSubmit={form.handleSubmit((v) => mutation.mutate(v))} className="space-y-4">
          {/* Menu Type Radio Group */}
          <div className="space-y-1.5">
            <Label>Node Type</Label>
            <Controller
              control={form.control}
              name="type"
              render={({ field }) => (
                <RadioGroup
                  value={String(field.value)}
                  onValueChange={(val) => field.onChange(Number(val) as MenuTypeValue)}
                  className="grid grid-cols-3 gap-2"
                >
                  {[MenuType.Directory, MenuType.Page, MenuType.Button].map((t) => (
                    <label
                      key={t}
                      className="flex items-center gap-2 rounded-md border border-border px-3 py-2 text-xs font-medium hover:bg-muted cursor-pointer"
                    >
                      <RadioGroupItem value={String(t)} />
                      {MenuTypeLabels[t]}
                    </label>
                  ))}
                </RadioGroup>
              )}
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label>Parent Menu</Label>
              <Controller
                control={form.control}
                name="parentId"
                render={({ field }) => (
                  <TreeSelect nodes={parentOptions} value={field.value} onChange={field.onChange} />
                )}
              />
              {form.formState.errors.parentId && (
                <p className="text-xs text-destructive">{form.formState.errors.parentId.message}</p>
              )}
            </div>
            <div className="space-y-1.5">
              <Label>Code</Label>
              <Input {...form.register('code')} disabled={isEdit} placeholder="e.g. orders:list" className="font-mono" />
              {form.formState.errors.code && <p className="text-xs text-destructive">{form.formState.errors.code.message}</p>}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label>Title</Label>
              <Input {...form.register('title')} placeholder="Display title" />
              {form.formState.errors.title && <p className="text-xs text-destructive">{form.formState.errors.title.message}</p>}
            </div>
            <div className="space-y-1.5">
              <Label>Permission Code</Label>
              <Controller
                control={form.control}
                name="permissionCode"
                render={({ field }) => (
                  <Select
                    value={field.value || '__none__'}
                    onValueChange={(v) => field.onChange(v === '__none__' ? '' : v)}
                  >
                    <SelectTrigger>
                      <SelectValue placeholder="None (unrestricted)" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="__none__">None</SelectItem>
                      {field.value && !permissions.some((p) => p.code === field.value) && (
                        <SelectItem value={field.value}>{field.value}</SelectItem>
                      )}
                      {permissions.map((p) => (
                        <SelectItem key={p.code} value={p.code}>
                          {p.code}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                )}
              />
              {form.formState.errors.permissionCode && (
                <p className="text-xs text-destructive">{form.formState.errors.permissionCode.message}</p>
              )}
            </div>
          </div>

          {selectedType !== MenuType.Button && (
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label>Route Path</Label>
                <Input {...form.register('path')} placeholder="/orders/list" className="font-mono" />
                {form.formState.errors.path && <p className="text-xs text-destructive">{form.formState.errors.path.message}</p>}
              </div>
              <div className="space-y-1.5">
                <Label>Component Path</Label>
                <Input
                  {...form.register('component')}
                  disabled={selectedType === MenuType.Directory}
                  placeholder="orders/list/index"
                  className="font-mono"
                />
                {form.formState.errors.component && <p className="text-xs text-destructive">{form.formState.errors.component.message}</p>}
              </div>
            </div>
          )}

          <div className="grid grid-cols-3 gap-3 items-end">
            <div className="space-y-1.5">
              <Label>Icon Name</Label>
              <Input {...form.register('icon')} placeholder="e.g. users, shield" />
              {form.formState.errors.icon && <p className="text-xs text-destructive">{form.formState.errors.icon.message}</p>}
            </div>
            <div className="space-y-1.5">
              <Label>Sort Order</Label>
              <Input
                type="number"
                {...form.register('sortOrder', {
                  setValueAs: (v) => (v === '' || Number.isNaN(Number(v)) ? 0 : Number(v)),
                })}
              />
              {form.formState.errors.sortOrder && <p className="text-xs text-destructive">{form.formState.errors.sortOrder.message}</p>}
            </div>
            <div className="flex h-9 items-center justify-between rounded-md border border-border px-3">
              <span className="text-xs font-medium">Visible</span>
              <Controller
                control={form.control}
                name="isVisible"
                render={({ field }) => <Switch checked={field.value} onCheckedChange={field.onChange} />}
              />
            </div>
          </div>

          <DialogFooter>
            <Button type="button" variant="outline" onClick={onClose}>
              Cancel
            </Button>
            <Button type="submit" disabled={mutation.isPending}>
              {mutation.isPending ? 'Saving...' : 'Save Menu'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
