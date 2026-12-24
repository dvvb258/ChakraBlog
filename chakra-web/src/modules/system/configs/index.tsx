import * as React from 'react';
import { Controller, useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { ColumnDef } from '@tanstack/react-table';
import { Pencil, Plus, Search, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { configKeys, configsApi } from '@/api/configs';
import { Can } from '@/components/auth/permission-guard';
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
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Switch } from '@/components/ui/switch';
import { Textarea } from '@/components/ui/textarea';
import { ApiError } from '@/lib/http';
import { applyPublicBrandConfig } from '@/lib/theme';
import { applyApiValidationErrors, formatApiError, formatDateTime, useDebouncedValue } from '@/lib/utils';
import { useAuthStore } from '@/stores/auth-store';
import type { SystemConfigDto } from '@/types/api';

const configSchema = z.object({
  key: z
    .string()
    .trim()
    .min(1, 'Key is required')
    .max(128)
    .regex(/^[a-zA-Z0-9._-]+$/, 'Only letters, digits, ., _, and - allowed'),
  value: z.string().max(4000),
  group: z.string().trim().min(1, 'Group is required').max(64),
  description: z.string().max(512).optional(),
  isPublic: z.boolean(),
});

const PRESET_SWATCHES = ['#70ca63', '#2563eb', '#0f766e', '#ca8a04', '#dc2626', '#18181b'];

export default function SystemConfigsPage() {
  const queryClient = useQueryClient();
  const setPublicConfigs = useAuthStore((s) => s.setPublicConfigs);

  const [keyword, setKeyword] = React.useState('');
  const debouncedKeyword = useDebouncedValue(keyword, 250);
  const [groupFilter, setGroupFilter] = React.useState('all');
  const [pageIndex, setPageIndex] = React.useState(1);
  const [pageSize, setPageSize] = React.useState(20);
  const [dialogTarget, setDialogTarget] = React.useState<'new' | SystemConfigDto | null>(null);
  const [deletingConfig, setDeletingConfig] = React.useState<SystemConfigDto | null>(null);

  const params = React.useMemo(
    () => ({
      keyword: debouncedKeyword.trim() || undefined,
      group: groupFilter === 'all' ? undefined : groupFilter,
      pageIndex,
      pageSize,
    }),
    [debouncedKeyword, groupFilter, pageIndex, pageSize],
  );

  const configsQuery = useQuery({
    queryKey: configKeys.list(params),
    queryFn: () => configsApi.list(params),
  });

  const refreshPublicTheme = async () => {
    const pub = await configsApi.getPublic();
    setPublicConfigs(pub);
    applyPublicBrandConfig(pub);
  };

  const deleteMutation = useMutation({
    mutationFn: (key: string) => configsApi.remove(key),
    onSuccess: async () => {
      toast.success('Configuration deleted.');
      setDeletingConfig(null);
      queryClient.invalidateQueries({ queryKey: configKeys.all });
      await refreshPublicTheme();
    },
    onError: (err) => toast.error(formatApiError(err, 'Failed to delete configuration.')),
  });

  const columns: ColumnDef<SystemConfigDto, unknown>[] = React.useMemo(
    () => [
      {
        accessorKey: 'key',
        header: 'Key',
        cell: ({ row }) => (
          <div>
            <div className="font-mono text-sm font-medium text-foreground">{row.original.key}</div>
            {row.original.description && (
              <div className="text-xs text-muted-foreground max-w-[200px] truncate" title={row.original.description}>
                {row.original.description}
              </div>
            )}
          </div>
        ),
      },
      {
        accessorKey: 'value',
        header: 'Value',
        cell: ({ row }) => {
          const val = row.original.value;
          const isHex = /^#[0-9a-fA-F]{6}$/.test(val.trim());
          return (
            <div className="flex items-center gap-2 font-mono text-xs">
              {isHex && (
                <span
                  className="inline-block h-3.5 w-3.5 rounded-xs border border-border shrink-0"
                  style={{ backgroundColor: val.trim() }}
                />
              )}
              <span className="max-w-[160px] truncate" title={val}>
                {val}
              </span>
            </div>
          );
        },
      },
      {
        accessorKey: 'group',
        header: 'Group',
        cell: ({ row }) => <Badge variant="secondary">{row.original.group}</Badge>,
      },
      {
        accessorKey: 'isPublic',
        header: 'Visibility',
        cell: ({ row }) =>
          row.original.isPublic ? <Badge variant="default">Public</Badge> : <Badge variant="outline">Internal</Badge>,
      },
      {
        accessorKey: 'version',
        header: 'Version',
        cell: ({ row }) => <span className="font-mono text-xs text-muted-foreground">v{row.original.version}</span>,
      },
      {
        accessorKey: 'updatedAt',
        header: 'Updated',
        cell: ({ row }) => (
          <span className="text-xs text-muted-foreground tabular-nums whitespace-nowrap">
            {formatDateTime(row.original.updatedAt)}
          </span>
        ),
      },
      {
        id: 'actions',
        header: '',
        enableHiding: false,
        cell: ({ row }) => (
          <div className="flex justify-end gap-0.5 whitespace-nowrap">
            <Can permission="system:config:manage">
              <Button
                variant="ghost"
                size="icon"
                aria-label={`Edit config ${row.original.key}`}
                title="Edit config"
                onClick={() => setDialogTarget(row.original)}
              >
                <Pencil className="h-3.5 w-3.5" />
              </Button>
              <Button
                variant="ghost"
                size="icon"
                aria-label={`Delete config ${row.original.key}`}
                title="Delete config"
                className="text-destructive hover:text-destructive"
                onClick={() => setDeletingConfig(row.original)}
              >
                <Trash2 className="h-3.5 w-3.5" />
              </Button>
            </Can>
          </div>
        ),
      },
    ],
    [],
  );

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">System Configs</h1>
          <p className="text-sm text-muted-foreground">
            Manage platform key-value settings with optimistic concurrency. Public branding keys (e.g.{' '}
            <span className="font-mono">theme.primaryColor</span>) apply live.
          </p>
        </div>
        <Can permission="system:config:manage">
          <Button onClick={() => setDialogTarget('new')}>
            <Plus className="h-4 w-4" /> New Config
          </Button>
        </Can>
      </div>

      {configsQuery.isError && (
        <div className="rounded-md border border-destructive/40 bg-destructive/5 px-3.5 py-2.5 text-xs text-destructive">
          {formatApiError(configsQuery.error, 'Failed to load system configurations.')}
        </div>
      )}

      <DataTable
        columns={columns}
        data={configsQuery.data?.items ?? []}
        total={configsQuery.data?.total ?? 0}
        pageIndex={pageIndex}
        pageSize={pageSize}
        onPageChange={setPageIndex}
        onPageSizeChange={(s) => {
          setPageSize(s);
          setPageIndex(1);
        }}
        isLoading={configsQuery.isLoading}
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
                placeholder="Search key or description..."
                className="pl-9"
              />
            </div>
            <Select
              value={groupFilter}
              onValueChange={(v) => {
                setGroupFilter(v);
                setPageIndex(1);
              }}
            >
              <SelectTrigger className="w-40">
                <SelectValue placeholder="All groups" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Groups</SelectItem>
                <SelectItem value="branding">branding</SelectItem>
                <SelectItem value="security">security</SelectItem>
                <SelectItem value="logging">logging</SelectItem>
                <SelectItem value="general">general</SelectItem>
              </SelectContent>
            </Select>
          </>
        }
      />

      <ConfigFormDialog target={dialogTarget} onClose={() => setDialogTarget(null)} onSaved={refreshPublicTheme} />

      <AlertDialog open={Boolean(deletingConfig)} onOpenChange={(o) => !o && setDeletingConfig(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete key &ldquo;{deletingConfig?.key}&rdquo;?</AlertDialogTitle>
            <AlertDialogDescription>The configuration will be soft-deleted and evicted from cache.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={() => deletingConfig && deleteMutation.mutate(deletingConfig.key)}>
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

function ConfigFormDialog({
  target,
  onClose,
  onSaved,
}: {
  target: 'new' | SystemConfigDto | null;
  onClose: () => void;
  onSaved: () => Promise<void>;
}) {
  const queryClient = useQueryClient();
  const isEdit = target !== null && target !== 'new';
  const form = useForm<z.infer<typeof configSchema>>({
    resolver: zodResolver(configSchema),
    defaultValues: { key: '', value: '', group: 'general', description: '', isPublic: false },
  });

  React.useEffect(() => {
    if (isEdit) {
      form.reset({
        key: target.key,
        value: target.value,
        group: target.group,
        description: target.description ?? '',
        isPublic: target.isPublic,
      });
    } else if (target === 'new') {
      form.reset({ key: '', value: '', group: 'general', description: '', isPublic: false });
    }
  }, [target, isEdit, form]);

  const watchKey = form.watch('key');
  const watchValue = form.watch('value');
  const isColorKey = watchKey === 'theme.primaryColor';

  const mutation = useMutation({
    mutationFn: (v: z.infer<typeof configSchema>) =>
      configsApi.upsert(v.key, {
        value: v.value,
        group: v.group,
        description: v.description?.trim() || null,
        isPublic: v.isPublic,
        expectedVersion: isEdit ? target.version : null,
      }),
    onSuccess: async () => {
      toast.success(isEdit ? 'Configuration updated.' : 'Configuration created.');
      onClose();
      queryClient.invalidateQueries({ queryKey: configKeys.all });
      await onSaved();
    },
    onError: (err) => {
      if (err instanceof ApiError && err.statusCode === 409) {
        toast.error('Version conflict: someone else updated this key. Refreshing list.');
        queryClient.invalidateQueries({ queryKey: configKeys.all });
        onClose();
        return;
      }
      if (!applyApiValidationErrors(err, form.setError)) {
        toast.error(formatApiError(err, 'Failed to save configuration.'));
      }
    },
  });

  return (
    <Dialog open={target !== null} onOpenChange={(o) => !o && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{isEdit ? 'Edit Configuration' : 'New Configuration'}</DialogTitle>
          <DialogDescription>
            {isEdit ? `Optimistic concurrency version: v${target.version}` : 'Keys may contain letters, digits, ".", "_", and "-".'}
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={form.handleSubmit((v) => mutation.mutate(v))} className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label>Key</Label>
              <Input {...form.register('key')} disabled={isEdit} placeholder="e.g. theme.primaryColor" className="font-mono" />
              {form.formState.errors.key && <p className="text-xs text-destructive">{form.formState.errors.key.message}</p>}
            </div>
            <div className="space-y-1.5">
              <Label>Group</Label>
              <Input {...form.register('group')} placeholder="branding" />
              {form.formState.errors.group && <p className="text-xs text-destructive">{form.formState.errors.group.message}</p>}
            </div>
          </div>

          <div className="space-y-1.5">
            <Label>Value</Label>
            {isColorKey ? (
              <div className="space-y-2">
                <div className="flex items-center gap-2">
                  <input
                    type="color"
                    value={/^#[0-9a-fA-F]{6}$/.test(watchValue) ? watchValue : '#70ca63'}
                    onChange={(e) => form.setValue('value', e.target.value, { shouldValidate: true })}
                    className="h-9 w-12 cursor-pointer rounded-md border border-input bg-background p-1"
                  />
                  <Input {...form.register('value')} className="font-mono" placeholder="#70ca63" />
                </div>
                <div className="flex items-center gap-1.5">
                  {PRESET_SWATCHES.map((hex) => (
                    <button
                      key={hex}
                      type="button"
                      onClick={() => form.setValue('value', hex, { shouldValidate: true })}
                      title={hex}
                      className="h-6 w-6 rounded-sm border border-border cursor-pointer"
                      style={{ backgroundColor: hex }}
                    />
                  ))}
                </div>
              </div>
            ) : (
              <Textarea {...form.register('value')} placeholder="Configuration value" className="font-mono text-xs" />
            )}
            {form.formState.errors.value && (
              <p className="text-xs text-destructive">{form.formState.errors.value.message}</p>
            )}
          </div>

          <div className="space-y-1.5">
            <Label>Description</Label>
            <Input {...form.register('description')} placeholder="Optional description" />
            {form.formState.errors.description && (
              <p className="text-xs text-destructive">{form.formState.errors.description.message}</p>
            )}
          </div>

          <div className="flex items-center justify-between rounded-md border border-border px-3 py-2.5">
            <div>
              <div className="text-xs font-medium">Expose in Public Bootstrap API</div>
              <div className="text-[11px] text-muted-foreground">
                Readable without authentication via /api/system/configs/public.
              </div>
            </div>
            <Controller
              control={form.control}
              name="isPublic"
              render={({ field }) => <Switch checked={field.value} onCheckedChange={field.onChange} />}
            />
          </div>

          <DialogFooter>
            <Button type="button" variant="outline" onClick={onClose}>
              Cancel
            </Button>
            <Button type="submit" disabled={mutation.isPending}>
              {mutation.isPending ? 'Saving...' : 'Save Config'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
