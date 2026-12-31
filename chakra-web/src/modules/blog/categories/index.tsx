import * as React from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { ColumnDef } from '@tanstack/react-table';
import { Pencil, Plus, Search, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { blogArticleKeys, blogCategoriesApi, blogCategoryKeys } from '@/api/blog';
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
import { ApiError } from '@/lib/http';
import { applyApiValidationErrors, formatApiError, formatDateTime, useDebouncedValue } from '@/lib/utils';
import type { AdminCategoryDto } from '@/types/blog';

const categorySchema = z.object({
  name: z.string().trim().min(1, 'Name is required').max(50, 'Max 50 characters'),
  sort: z.coerce.number().int('Sort must be an integer'),
});

type CategoryFormValues = z.infer<typeof categorySchema>;

export default function BlogCategoriesPage() {
  const queryClient = useQueryClient();
  const [keyword, setKeyword] = React.useState('');
  const debouncedKeyword = useDebouncedValue(keyword, 250);
  const [dialogTarget, setDialogTarget] = React.useState<'new' | AdminCategoryDto | null>(null);
  const [deletingCategory, setDeletingCategory] = React.useState<AdminCategoryDto | null>(null);

  const categoriesQuery = useQuery({
    queryKey: blogCategoryKeys.list(debouncedKeyword.trim() || undefined),
    queryFn: () => blogCategoriesApi.list(debouncedKeyword.trim() || undefined),
  });

  const deleteMutation = useMutation({
    mutationFn: (id: number) => blogCategoriesApi.remove(id),
    onSuccess: () => {
      toast.success('Category deleted.');
      setDeletingCategory(null);
      queryClient.invalidateQueries({ queryKey: blogCategoryKeys.all });
      queryClient.invalidateQueries({ queryKey: blogArticleKeys.all });
    },
    onError: (err) => {
      setDeletingCategory(null);
      if (err instanceof ApiError && err.errorCode === 'BLOG.CATEGORY_IN_USE') {
        toast.error('Cannot delete this category while active articles reference it. Reassign or delete those articles first.');
        return;
      }
      toast.error(formatApiError(err, 'Failed to delete category.'));
    },
  });

  const columns: ColumnDef<AdminCategoryDto, unknown>[] = React.useMemo(
    () => [
      {
        accessorKey: 'name',
        header: 'Name',
        cell: ({ row }) => <span className="font-medium text-foreground">{row.original.name}</span>,
      },
      {
        accessorKey: 'sort',
        header: 'Sort',
        cell: ({ row }) => <span className="font-mono text-xs tabular-nums">{row.original.sort}</span>,
      },
      {
        accessorKey: 'articleCount',
        header: 'Articles',
        cell: ({ row }) => <span className="font-mono text-xs tabular-nums">{row.original.articleCount}</span>,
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
            <Can permission="blog:category:manage">
              <Button
                variant="ghost"
                size="icon"
                aria-label={`Edit category ${row.original.name}`}
                title="Edit category"
                onClick={() => setDialogTarget(row.original)}
              >
                <Pencil className="h-3.5 w-3.5" />
              </Button>
              <Button
                variant="ghost"
                size="icon"
                aria-label={`Delete category ${row.original.name}`}
                title="Delete category"
                className="text-destructive hover:text-destructive"
                onClick={() => setDeletingCategory(row.original)}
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
          <h1 className="text-2xl font-bold tracking-tight">Categories</h1>
          <p className="text-sm text-muted-foreground">
            Manage article categories and their tab sort order.
          </p>
        </div>
        <Can permission="blog:category:manage">
          <Button className="shrink-0" onClick={() => setDialogTarget('new')}>
            <Plus className="h-4 w-4" /> New Category
          </Button>
        </Can>
      </div>

      {categoriesQuery.isError && (
        <div className="rounded-md border border-destructive/40 bg-destructive/5 px-3.5 py-2.5 text-xs text-destructive">
          {formatApiError(categoriesQuery.error, 'Failed to load categories.')}
        </div>
      )}

      <DataTable
        columns={columns}
        data={categoriesQuery.data ?? []}
        isLoading={categoriesQuery.isLoading}
        emptyText="No categories found."
        toolbar={
          <div className="relative w-72">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={keyword}
              onChange={(e) => setKeyword(e.target.value)}
              placeholder="Search category name..."
              className="pl-9"
            />
          </div>
        }
      />

      <CategoryFormDialog target={dialogTarget} onClose={() => setDialogTarget(null)} />

      <AlertDialog open={Boolean(deletingCategory)} onOpenChange={(o) => !o && setDeletingCategory(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete category &ldquo;{deletingCategory?.name}&rdquo;?</AlertDialogTitle>
            <AlertDialogDescription>
              The category will be soft-deleted. Categories with active articles cannot be deleted.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={() => deletingCategory && deleteMutation.mutate(deletingCategory.id)}>
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

function CategoryFormDialog({
  target,
  onClose,
}: {
  target: 'new' | AdminCategoryDto | null;
  onClose: () => void;
}) {
  const queryClient = useQueryClient();
  const isEdit = target !== null && target !== 'new';

  const form = useForm<CategoryFormValues>({
    resolver: zodResolver(categorySchema),
    defaultValues: { name: '', sort: 0 },
  });

  React.useEffect(() => {
    if (isEdit) {
      form.reset({ name: target.name, sort: target.sort });
    } else if (target === 'new') {
      form.reset({ name: '', sort: 0 });
    }
  }, [target, isEdit, form]);

  const mutation = useMutation({
    mutationFn: (values: CategoryFormValues) =>
      isEdit
        ? blogCategoriesApi.update(target.id, {
            name: values.name,
            sort: values.sort,
            expectedVersion: target.version,
          })
        : blogCategoriesApi.create({
            name: values.name,
            sort: values.sort,
          }),
    onSuccess: () => {
      toast.success(isEdit ? 'Category updated.' : 'Category created.');
      queryClient.invalidateQueries({ queryKey: blogCategoryKeys.all });
      queryClient.invalidateQueries({ queryKey: blogArticleKeys.all });
      onClose();
    },
    onError: (err) => {
      if (err instanceof ApiError && err.statusCode === 409) {
        if (err.errorCode === 'BLOG.CATEGORY_NAME_EXISTS') {
          form.setError('name', { type: 'server', message: 'A category with this name already exists.' });
          return;
        }
        toast.error('Version conflict: someone else updated this category. Refreshing list.');
        queryClient.invalidateQueries({ queryKey: blogCategoryKeys.all });
        onClose();
        return;
      }
      if (!applyApiValidationErrors(err, form.setError)) {
        toast.error(formatApiError(err, 'Failed to save category.'));
      }
    },
  });

  return (
    <Dialog open={target !== null} onOpenChange={(o) => !o && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{isEdit ? 'Edit Category' : 'New Category'}</DialogTitle>
          <DialogDescription>
            {isEdit
              ? 'Update the category name or tab display order.'
              : 'Category names must be unique (case-insensitive).'}
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={form.handleSubmit((v) => mutation.mutate(v))} className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="category-name">Name</Label>
            <Input id="category-name" {...form.register('name')} placeholder="e.g. Backend" maxLength={50} />
            {form.formState.errors.name && (
              <p className="text-xs text-destructive">{form.formState.errors.name.message}</p>
            )}
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="category-sort">Sort Order</Label>
            <Input id="category-sort" type="number" step={1} {...form.register('sort')} />
            {form.formState.errors.sort && (
              <p className="text-xs text-destructive">{form.formState.errors.sort.message}</p>
            )}
          </div>

          <DialogFooter>
            <Button type="button" variant="outline" onClick={onClose}>
              Cancel
            </Button>
            <Button type="submit" disabled={mutation.isPending}>
              {mutation.isPending ? 'Saving...' : 'Save Category'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
