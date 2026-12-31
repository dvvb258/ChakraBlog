import * as React from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { ColumnDef } from '@tanstack/react-table';
import { Pencil, Plus, Search, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { blogArticleKeys, blogSeriesApi, blogSeriesKeys } from '@/api/blog';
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
import { Textarea } from '@/components/ui/textarea';
import { ApiError } from '@/lib/http';
import { applyApiValidationErrors, formatApiError, formatDateTime, useDebouncedValue } from '@/lib/utils';
import type { AdminSeriesDto } from '@/types/blog';

const HEX_COLOR_PATTERN = /^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/;

function isSafeHttpOrRelativePath(value: string): boolean {
  const trimmed = value.trim();
  if (!trimmed) return true;
  if (/[\u0000-\u001f\u007f\s\\]/.test(trimmed)) return false;
  if (trimmed.startsWith('/')) return !trimmed.startsWith('//');
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'http:' || parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

const seriesSchema = z.object({
  name: z.string().trim().min(1, 'Name is required').max(100, 'Max 100 characters'),
  description: z.string().max(500, 'Max 500 characters').optional(),
  author: z.string().max(100, 'Max 100 characters').optional(),
  coverUrl: z
    .string()
    .max(500, 'Max 500 characters')
    .refine(isSafeHttpOrRelativePath, 'Must be a safe relative path starting with / or an HTTP(S) URL')
    .optional(),
  theme: z
    .string()
    .max(50, 'Max 50 characters')
    .refine((v) => !v.trim() || HEX_COLOR_PATTERN.test(v.trim()), 'Use #RGB or #RRGGBB hex format')
    .optional(),
});

type SeriesFormValues = z.infer<typeof seriesSchema>;

export default function BlogSeriesPage() {
  const queryClient = useQueryClient();
  const [keyword, setKeyword] = React.useState('');
  const debouncedKeyword = useDebouncedValue(keyword, 250);
  const [pageIndex, setPageIndex] = React.useState(1);
  const [pageSize, setPageSize] = React.useState(20);
  const [dialogTarget, setDialogTarget] = React.useState<'new' | AdminSeriesDto | null>(null);
  const [deletingSeries, setDeletingSeries] = React.useState<AdminSeriesDto | null>(null);

  const params = React.useMemo(
    () => ({
      keyword: debouncedKeyword.trim() || undefined,
      pageIndex,
      pageSize,
    }),
    [debouncedKeyword, pageIndex, pageSize],
  );

  const seriesQuery = useQuery({
    queryKey: blogSeriesKeys.list(params),
    queryFn: () => blogSeriesApi.list(params),
  });

  const deleteMutation = useMutation({
    mutationFn: (id: number) => blogSeriesApi.remove(id),
    onSuccess: () => {
      toast.success('Series deleted.');
      setDeletingSeries(null);
      queryClient.invalidateQueries({ queryKey: blogSeriesKeys.all });
      queryClient.invalidateQueries({ queryKey: blogArticleKeys.all });
    },
    onError: (err) => {
      setDeletingSeries(null);
      toast.error(formatApiError(err, 'Failed to delete series.'));
    },
  });

  const columns: ColumnDef<AdminSeriesDto, unknown>[] = React.useMemo(
    () => [
      {
        accessorKey: 'name',
        header: 'Name',
        cell: ({ row }) => {
          const theme = row.original.theme?.trim();
          const hasHex = Boolean(theme && HEX_COLOR_PATTERN.test(theme));
          return (
            <div className="flex items-center gap-2">
              <span
                className="inline-block h-2.5 w-2.5 shrink-0 rounded-full border border-border bg-primary"
                style={hasHex ? { backgroundColor: theme } : undefined}
              />
              <div className="min-w-0">
                <div className="font-medium text-foreground">{row.original.name}</div>
                {row.original.description && (
                  <div className="max-w-[260px] truncate text-xs text-muted-foreground" title={row.original.description}>
                    {row.original.description}
                  </div>
                )}
              </div>
            </div>
          );
        },
      },
      {
        accessorKey: 'author',
        header: 'Author',
        meta: { className: 'hidden lg:table-cell' },
        cell: ({ row }) => <span className="text-xs text-muted-foreground whitespace-nowrap">{row.original.author || '—'}</span>,
      },
      {
        accessorKey: 'articleCount',
        header: 'Articles',
        cell: ({ row }) => <span className="font-mono text-xs tabular-nums">{row.original.articleCount}</span>,
      },
      {
        accessorKey: 'coverUrl',
        header: 'Cover',
        cell: ({ row }) =>
          row.original.coverUrl ? (
            <Badge variant="secondary">Set</Badge>
          ) : (
            <span className="text-xs text-muted-foreground">None</span>
          ),
      },
      {
        accessorKey: 'updatedAt',
        header: 'Updated',
        meta: { className: 'hidden lg:table-cell' },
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
        meta: {
          headerClassName: 'sticky right-0 border-l border-border/50 bg-muted',
          cellClassName: 'sticky right-0 border-l border-border/50 bg-card',
        },
        cell: ({ row }) => (
          <div className="flex justify-end gap-0.5 whitespace-nowrap">
            <Can permission="blog:series:manage">
              <Button
                variant="ghost"
                size="icon"
                aria-label={`Edit series ${row.original.name}`}
                title="Edit series"
                onClick={() => setDialogTarget(row.original)}
              >
                <Pencil className="h-3.5 w-3.5" />
              </Button>
              <Button
                variant="ghost"
                size="icon"
                aria-label={`Delete series ${row.original.name}`}
                title="Delete series"
                className="text-destructive hover:text-destructive"
                onClick={() => setDeletingSeries(row.original)}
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
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0 flex-1">
          <h1 className="text-2xl font-bold tracking-tight">Series</h1>
          <p className="text-sm text-muted-foreground">
            Manage curated article series, optional cover URLs, and theme accent colors.
          </p>
        </div>
        <Can permission="blog:series:manage">
          <Button className="shrink-0" onClick={() => setDialogTarget('new')}>
            <Plus className="h-4 w-4" /> New Series
          </Button>
        </Can>
      </div>

      {seriesQuery.isError && (
        <div className="rounded-md border border-destructive/40 bg-destructive/5 px-3.5 py-2.5 text-xs text-destructive">
          {formatApiError(seriesQuery.error, 'Failed to load series.')}
        </div>
      )}

      <DataTable
        columns={columns}
        data={seriesQuery.data?.items ?? []}
        total={seriesQuery.data?.total ?? 0}
        pageIndex={pageIndex}
        pageSize={pageSize}
        onPageChange={setPageIndex}
        onPageSizeChange={(s) => {
          setPageSize(s);
          setPageIndex(1);
        }}
        isLoading={seriesQuery.isLoading}
        emptyText="No series found."
        toolbar={
          <div className="relative w-72">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={keyword}
              onChange={(e) => {
                setKeyword(e.target.value);
                setPageIndex(1);
              }}
              placeholder="Search name or description..."
              className="pl-9"
            />
          </div>
        }
      />

      <SeriesFormDialog target={dialogTarget} onClose={() => setDialogTarget(null)} />

      <AlertDialog open={Boolean(deletingSeries)} onOpenChange={(o) => !o && setDeletingSeries(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete series &ldquo;{deletingSeries?.name}&rdquo;?</AlertDialogTitle>
            <AlertDialogDescription>
              Linked articles will not be deleted; their series assignment will be cleared.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={() => deletingSeries && deleteMutation.mutate(deletingSeries.id)}>
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

function SeriesFormDialog({
  target,
  onClose,
}: {
  target: 'new' | AdminSeriesDto | null;
  onClose: () => void;
}) {
  const queryClient = useQueryClient();
  const isEdit = target !== null && target !== 'new';

  const form = useForm<SeriesFormValues>({
    resolver: zodResolver(seriesSchema),
    defaultValues: { name: '', description: '', author: '', coverUrl: '', theme: '' },
  });

  React.useEffect(() => {
    if (isEdit) {
      form.reset({
        name: target.name,
        description: target.description ?? '',
        author: target.author ?? '',
        coverUrl: target.coverUrl ?? '',
        theme: target.theme ?? '',
      });
    } else if (target === 'new') {
      form.reset({ name: '', description: '', author: '', coverUrl: '', theme: '' });
    }
  }, [target, isEdit, form]);

  const watchTheme = form.watch('theme') ?? '';
  const pickerColor = /^#[0-9a-fA-F]{6}$/.test(watchTheme.trim()) ? watchTheme.trim() : '#0f4c5c';

  const mutation = useMutation({
    mutationFn: (values: SeriesFormValues) => {
      const payload = {
        name: values.name,
        description: values.description?.trim() || null,
        author: values.author?.trim() || null,
        coverUrl: values.coverUrl?.trim() || null,
        theme: values.theme?.trim() || null,
      };
      return isEdit
        ? blogSeriesApi.update(target.id, { ...payload, expectedVersion: target.version })
        : blogSeriesApi.create(payload);
    },
    onSuccess: () => {
      toast.success(isEdit ? 'Series updated.' : 'Series created.');
      queryClient.invalidateQueries({ queryKey: blogSeriesKeys.all });
      queryClient.invalidateQueries({ queryKey: blogArticleKeys.all });
      onClose();
    },
    onError: (err) => {
      if (err instanceof ApiError && err.statusCode === 409) {
        toast.error('Version conflict: someone else updated this series. Refreshing list.');
        queryClient.invalidateQueries({ queryKey: blogSeriesKeys.all });
        onClose();
        return;
      }
      if (!applyApiValidationErrors(err, form.setError)) {
        toast.error(formatApiError(err, 'Failed to save series.'));
      }
    },
  });

  return (
    <Dialog open={target !== null} onOpenChange={(o) => !o && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{isEdit ? 'Edit Series' : 'New Series'}</DialogTitle>
          <DialogDescription>
            {isEdit
              ? 'Update series details, optional cover URL, or theme color.'
              : 'Group related articles under a curated series.'}
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={form.handleSubmit((v) => mutation.mutate(v))} className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="series-name">Name</Label>
            <Input id="series-name" {...form.register('name')} placeholder="Series title" maxLength={100} />
            {form.formState.errors.name && (
              <p className="text-xs text-destructive">{form.formState.errors.name.message}</p>
            )}
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="series-description">Description</Label>
            <Textarea id="series-description" {...form.register('description')} placeholder="Optional description" maxLength={500} rows={3} />
            {form.formState.errors.description && (
              <p className="text-xs text-destructive">{form.formState.errors.description.message}</p>
            )}
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="series-author">Author</Label>
              <Input id="series-author" {...form.register('author')} placeholder="Optional author name" maxLength={100} />
              {form.formState.errors.author && (
                <p className="text-xs text-destructive">{form.formState.errors.author.message}</p>
              )}
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="series-theme">Theme Color</Label>
              <div className="flex items-center gap-2">
                <input
                  type="color"
                  aria-label="Pick theme color"
                  value={pickerColor}
                  onChange={(e) => form.setValue('theme', e.target.value, { shouldValidate: true })}
                  className="h-9 w-11 shrink-0 cursor-pointer rounded-md border border-input bg-background p-1"
                />
                <Input id="series-theme" {...form.register('theme')} className="font-mono" placeholder="#0f4c5c" maxLength={50} />
              </div>
              {form.formState.errors.theme && (
                <p className="text-xs text-destructive">{form.formState.errors.theme.message}</p>
              )}
            </div>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="series-cover-url">Cover URL</Label>
            <Input id="series-cover-url" {...form.register('coverUrl')} placeholder="https://... or /images/series.png" maxLength={500} />
            {form.formState.errors.coverUrl && (
              <p className="text-xs text-destructive">{form.formState.errors.coverUrl.message}</p>
            )}
          </div>

          <DialogFooter>
            <Button type="button" variant="outline" onClick={onClose}>
              Cancel
            </Button>
            <Button type="submit" disabled={mutation.isPending}>
              {mutation.isPending ? 'Saving...' : 'Save Series'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
