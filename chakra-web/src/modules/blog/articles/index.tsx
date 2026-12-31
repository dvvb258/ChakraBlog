import * as React from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { ColumnDef } from '@tanstack/react-table';
import { Pencil, Plus, Search, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import {
  blogArticleKeys,
  blogArticlesApi,
  blogCategoriesApi,
  blogCategoryKeys,
  blogSeriesApi,
  blogSeriesKeys,
} from '@/api/blog';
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
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { formatApiError, formatDateTime, useDebouncedValue } from '@/lib/utils';
import type { AdminArticleListItemDto } from '@/types/blog';

export default function BlogArticlesPage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const [keyword, setKeyword] = React.useState('');
  const debouncedKeyword = useDebouncedValue(keyword, 250);
  const [categoryFilter, setCategoryFilter] = React.useState('all');
  const [seriesFilter, setSeriesFilter] = React.useState('all');
  const [pageIndex, setPageIndex] = React.useState(1);
  const [pageSize, setPageSize] = React.useState(20);
  const [deletingArticle, setDeletingArticle] = React.useState<AdminArticleListItemDto | null>(null);

  const params = React.useMemo(
    () => ({
      keyword: debouncedKeyword.trim() || undefined,
      categoryId: categoryFilter === 'all' ? undefined : Number(categoryFilter),
      seriesId: seriesFilter === 'all' ? undefined : Number(seriesFilter),
      pageIndex,
      pageSize,
    }),
    [debouncedKeyword, categoryFilter, seriesFilter, pageIndex, pageSize],
  );

  const articlesQuery = useQuery({
    queryKey: blogArticleKeys.list(params),
    queryFn: () => blogArticlesApi.list(params),
  });

  const categoriesQuery = useQuery({
    queryKey: blogCategoryKeys.list(),
    queryFn: () => blogCategoriesApi.list(),
  });

  const seriesQuery = useQuery({
    queryKey: blogSeriesKeys.list({ pageIndex: 1, pageSize: 100 }),
    queryFn: () => blogSeriesApi.list({ pageIndex: 1, pageSize: 100 }),
  });

  const deleteMutation = useMutation({
    mutationFn: (id: number) => blogArticlesApi.remove(id),
    onSuccess: () => {
      toast.success('Article deleted.');
      setDeletingArticle(null);
      queryClient.invalidateQueries({ queryKey: blogArticleKeys.all });
      queryClient.invalidateQueries({ queryKey: blogCategoryKeys.all });
      queryClient.invalidateQueries({ queryKey: blogSeriesKeys.all });
    },
    onError: (err) => {
      setDeletingArticle(null);
      toast.error(formatApiError(err, 'Failed to delete article.'));
    },
  });

  const columns: ColumnDef<AdminArticleListItemDto, unknown>[] = React.useMemo(
    () => [
      {
        accessorKey: 'title',
        header: 'Title',
        cell: ({ row }) => (
          <div className="min-w-[180px] max-w-[280px]">
            <div className="truncate font-medium text-foreground" title={row.original.title}>
              {row.original.title}
            </div>
            <div className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] text-muted-foreground">
              <span className="font-mono tabular-nums">{row.original.readingTime} min</span>
              {row.original.tags.map((tag) => (
                <span key={tag} className="font-mono">#{tag}</span>
              ))}
            </div>
          </div>
        ),
      },
      {
        accessorKey: 'categoryName',
        header: 'Category',
        cell: ({ row }) => (
          <Badge variant="secondary" className="whitespace-nowrap">
            {row.original.categoryName || '—'}
          </Badge>
        ),
      },
      {
        accessorKey: 'seriesName',
        header: 'Series',
        meta: { className: 'hidden xl:table-cell' },
        cell: ({ row }) =>
          row.original.seriesName ? (
            <span className="block max-w-[160px] truncate text-xs text-foreground" title={row.original.seriesName}>
              {row.original.seriesName}
            </span>
          ) : (
            <span className="text-xs text-muted-foreground">—</span>
          ),
      },
      {
        accessorKey: 'author',
        header: 'Author',
        meta: { className: 'hidden lg:table-cell' },
        cell: ({ row }) => (
          <span className="whitespace-nowrap text-xs text-muted-foreground">
            {row.original.author || '—'}
          </span>
        ),
      },
      {
        accessorKey: 'views',
        header: 'Views',
        cell: ({ row }) => <span className="font-mono text-xs tabular-nums">{row.original.views}</span>,
      },
      {
        accessorKey: 'createdAt',
        header: 'Created',
        meta: { className: 'hidden lg:table-cell' },
        cell: ({ row }) => (
          <span className="text-xs text-muted-foreground tabular-nums whitespace-nowrap">
            {formatDateTime(row.original.createdAt)}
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
            <Can permission="blog:article:manage">
              <Button
                variant="ghost"
                size="icon"
                aria-label={`Edit article ${row.original.title}`}
                title="Edit article"
                onClick={() => navigate(`/blog/articles/${row.original.id}/edit`)}
              >
                <Pencil className="h-3.5 w-3.5" />
              </Button>
              <Button
                variant="ghost"
                size="icon"
                aria-label={`Delete article ${row.original.title}`}
                title="Delete article"
                className="text-destructive hover:text-destructive"
                onClick={() => setDeletingArticle(row.original)}
              >
                <Trash2 className="h-3.5 w-3.5" />
              </Button>
            </Can>
          </div>
        ),
      },
    ],
    [navigate],
  );

  const categories = categoriesQuery.data ?? [];
  const hasCategories = categories.length > 0;
  const seriesList = seriesQuery.data?.items ?? [];

  return (
    <div className="space-y-5">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0 flex-1">
          <h1 className="text-2xl font-bold tracking-tight">Articles</h1>
          <p className="text-sm text-muted-foreground">
            Create, edit, and manage Markdown blog articles with optimistic concurrency protection.
          </p>
        </div>
        <Can permission="blog:article:manage">
          <Button
            className="shrink-0"
            onClick={() => navigate('/blog/articles/new')}
            disabled={!categoriesQuery.isLoading && !hasCategories}
            title={!categoriesQuery.isLoading && !hasCategories ? 'Create at least one category first.' : undefined}
          >
            <Plus className="h-4 w-4" /> New Article
          </Button>
        </Can>
      </div>

      {!categoriesQuery.isLoading && !categoriesQuery.isError && !hasCategories && (
        <div className="rounded-md border border-border bg-muted/50 px-3.5 py-2.5 text-xs text-muted-foreground">
          No categories exist yet.{' '}
          <Link to="/blog/categories" className="font-medium text-primary underline underline-offset-2">
            Create a category
          </Link>{' '}
          before creating your first article.
        </div>
      )}

      {articlesQuery.isError && (
        <div className="rounded-md border border-destructive/40 bg-destructive/5 px-3.5 py-2.5 text-xs text-destructive">
          {formatApiError(articlesQuery.error, 'Failed to load articles.')}
        </div>
      )}

      <DataTable
        columns={columns}
        data={articlesQuery.data?.items ?? []}
        total={articlesQuery.data?.total ?? 0}
        pageIndex={pageIndex}
        pageSize={pageSize}
        onPageChange={setPageIndex}
        onPageSizeChange={(s) => {
          setPageSize(s);
          setPageIndex(1);
        }}
        isLoading={articlesQuery.isLoading}
        emptyText="No articles found."
        toolbar={
          <>
            <div className="relative w-full min-w-[180px] sm:w-56">
              <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                value={keyword}
                onChange={(e) => {
                  setKeyword(e.target.value);
                  setPageIndex(1);
                }}
                placeholder="Search title, tag, or author..."
                className="pl-9"
              />
            </div>

            <Select
              value={categoryFilter}
              onValueChange={(v) => {
                setCategoryFilter(v);
                setPageIndex(1);
              }}
            >
              <SelectTrigger className="w-36">
                <SelectValue placeholder="All categories" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Categories</SelectItem>
                {categories.map((cat) => (
                  <SelectItem key={cat.id} value={String(cat.id)}>
                    {cat.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>

            <Select
              value={seriesFilter}
              onValueChange={(v) => {
                setSeriesFilter(v);
                setPageIndex(1);
              }}
            >
              <SelectTrigger className="w-40">
                <SelectValue placeholder="All series" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Series</SelectItem>
                {seriesList.map((s) => (
                  <SelectItem key={s.id} value={String(s.id)}>
                    {s.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </>
        }
      />

      <AlertDialog open={Boolean(deletingArticle)} onOpenChange={(o) => !o && setDeletingArticle(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete article &ldquo;{deletingArticle?.title}&rdquo;?</AlertDialogTitle>
            <AlertDialogDescription>
              The article will be soft-deleted and hidden from the public blog.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={() => deletingArticle && deleteMutation.mutate(deletingArticle.id)}>
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
