import * as React from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { Controller, useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowLeft, Loader2, RefreshCw, Save, Sparkles } from 'lucide-react';
import { toast } from 'sonner';
import {
  blogArticleKeys,
  blogArticlesApi,
  blogCategoriesApi,
  blogCategoryKeys,
  blogSeriesApi,
  blogSeriesKeys,
} from '@/api/blog';
import { MarkdownEditor } from '@/components/markdown/markdown-editor';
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
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Skeleton } from '@/components/ui/skeleton';
import { Textarea } from '@/components/ui/textarea';
import { ApiError } from '@/lib/http';
import { applyApiValidationErrors, formatApiError } from '@/lib/utils';

const MAX_TAGS = 3;
const MAX_TAG_LENGTH = 40;
const NONE_SERIES = '__none__';

function parseTags(raw?: string): string[] {
  if (!raw) return [];
  return raw
    .split(/[,，]/)
    .map((t) => t.trim())
    .filter((t) => t.length > 0);
}

function createArticleSchema(llmConfigured: boolean) {
  return z.object({
    title: z.string().trim().min(1, 'Title is required').max(200, 'Max 200 characters'),
    categoryId: z.string().min(1, 'Category is required'),
    seriesId: z.string(),
    author: z.string().max(100, 'Max 100 characters').optional(),
    tags: z
      .string()
      .optional()
      .superRefine((raw, ctx) => {
        const list = parseTags(raw);
        if (list.length > MAX_TAGS) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            message: `At most ${MAX_TAGS} tags are allowed.`,
          });
        }
        if (list.some((tag) => tag.length > MAX_TAG_LENGTH)) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            message: `Each tag must be at most ${MAX_TAG_LENGTH} characters.`,
          });
        }
      }),
    summary: llmConfigured
      ? z.string().max(500, 'Max 500 characters').optional()
      : z
          .string()
          .trim()
          .min(1, 'Summary is required when LLM summarization is not configured.')
          .max(500, 'Max 500 characters'),
    content: z.string().trim().min(1, 'Markdown content is required'),
  });
}

type ArticleFormValues = {
  title: string;
  categoryId: string;
  seriesId: string;
  author?: string;
  tags?: string;
  summary?: string;
  content: string;
};

export default function ArticleEditorPage() {
  const { id } = useParams<{ id?: string }>();
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const isEdit = id !== undefined;
  const parsedId = isEdit && /^\d+$/.test(id) ? Number(id) : null;
  const isInvalidId = isEdit && (parsedId === null || !Number.isSafeInteger(parsedId) || parsedId <= 0);

  const [conflictBanner, setConflictBanner] = React.useState(false);
  const [leaveConfirmOpen, setLeaveConfirmOpen] = React.useState(false);

  const categoriesQuery = useQuery({
    queryKey: blogCategoryKeys.list(),
    queryFn: () => blogCategoriesApi.list(),
  });

  const seriesQuery = useQuery({
    queryKey: blogSeriesKeys.list({ pageIndex: 1, pageSize: 100 }),
    queryFn: () => blogSeriesApi.list({ pageIndex: 1, pageSize: 100 }),
  });

  const aiStatusQuery = useQuery({
    queryKey: blogArticleKeys.aiStatus,
    queryFn: () => blogArticlesApi.getAiStatus(),
    staleTime: 60_000,
  });

  const detailQuery = useQuery({
    queryKey: blogArticleKeys.detail(parsedId ?? -1),
    queryFn: () => blogArticlesApi.getById(parsedId!),
    enabled: isEdit && !isInvalidId,
    staleTime: 0,
    gcTime: 0,
    refetchOnMount: 'always',
  });

  const categories = categoriesQuery.data ?? [];
  const seriesList = seriesQuery.data?.items ?? [];
  const llmConfigured = aiStatusQuery.data?.llmConfigured ?? false;

  const schema = React.useMemo(() => createArticleSchema(llmConfigured), [llmConfigured]);

  const form = useForm<ArticleFormValues>({
    resolver: zodResolver(schema),
    defaultValues: {
      title: '',
      categoryId: '',
      seriesId: NONE_SERIES,
      author: '',
      tags: '',
      summary: '',
      content: '',
    },
  });

  const defaultCategoryId = categories[0] ? String(categories[0].id) : '';
  const hydratedKeyRef = React.useRef<string | null>(null);

  React.useEffect(() => {
    if (!isEdit) {
      if (hydratedKeyRef.current !== 'new') {
        hydratedKeyRef.current = 'new';
        form.reset({
          title: '',
          categoryId: defaultCategoryId,
          seriesId: NONE_SERIES,
          author: '',
          tags: '',
          summary: '',
          content: '',
        });
      } else if (!form.getValues('categoryId') && defaultCategoryId) {
        form.setValue('categoryId', defaultCategoryId);
      }
      return;
    }

    if (detailQuery.data) {
      const key = `edit:${detailQuery.data.id}:${detailQuery.data.version}`;
      if (hydratedKeyRef.current !== key) {
        hydratedKeyRef.current = key;
        const article = detailQuery.data;
        form.reset({
          title: article.title,
          categoryId: String(article.categoryId),
          seriesId: article.seriesId ? String(article.seriesId) : NONE_SERIES,
          author: article.author ?? '',
          tags: (article.tags ?? []).join(', '),
          summary: article.summary ?? '',
          content: article.content,
        });
      }
    }
  }, [isEdit, detailQuery.data, defaultCategoryId, form]);

  const watchTitle = form.watch('title') ?? '';
  const watchContent = form.watch('content') ?? '';
  const isDirty = form.formState.isDirty;

  // Warn before closing or refreshing the browser tab with unsaved edits.
  React.useEffect(() => {
    const onBeforeUnload = (e: BeforeUnloadEvent) => {
      if (!isDirty) return;
      e.preventDefault();
      e.returnValue = '';
    };
    window.addEventListener('beforeunload', onBeforeUnload);
    return () => window.removeEventListener('beforeunload', onBeforeUnload);
  }, [isDirty]);

  const summarizeMutation = useMutation({
    mutationFn: () =>
      blogArticlesApi.summarize({
        title: watchTitle.trim() || null,
        content: watchContent,
      }),
    onSuccess: (res) => {
      form.setValue('summary', res.summary, { shouldValidate: true, shouldDirty: true });
      toast.success('Summary generated by AI.');
    },
    onError: (err) => {
      toast.error(formatApiError(err, 'Failed to generate summary with AI.'));
    },
  });

  const saveMutation = useMutation({
    mutationFn: (values: ArticleFormValues) => {
      const payload = {
        title: values.title,
        content: values.content,
        summary: values.summary?.trim() || null,
        tags: parseTags(values.tags),
        categoryId: Number(values.categoryId),
        seriesId: values.seriesId && values.seriesId !== NONE_SERIES ? Number(values.seriesId) : null,
        author: values.author?.trim() || null,
      };

      if (isEdit && detailQuery.data) {
        return blogArticlesApi.update(detailQuery.data.id, {
          ...payload,
          expectedVersion: detailQuery.data.version,
        });
      }

      return blogArticlesApi.create(payload);
    },
    onSuccess: (saved) => {
      setConflictBanner(false);
      toast.success(isEdit ? 'Article updated.' : 'Article created.');
      queryClient.invalidateQueries({ queryKey: blogArticleKeys.all });
      queryClient.invalidateQueries({ queryKey: blogCategoryKeys.all });
      queryClient.invalidateQueries({ queryKey: blogSeriesKeys.all });
      hydratedKeyRef.current = `edit:${saved.id}:${saved.version}`;
      form.reset({
        title: saved.title,
        categoryId: String(saved.categoryId),
        seriesId: saved.seriesId ? String(saved.seriesId) : NONE_SERIES,
        author: saved.author ?? '',
        tags: (saved.tags ?? []).join(', '),
        summary: saved.summary ?? '',
        content: saved.content,
      });
      navigate('/blog/articles');
    },
    onError: (err) => {
      if (err instanceof ApiError && err.statusCode === 409) {
        setConflictBanner(true);
        toast.error('Version conflict: another session updated this article.');
        queryClient.invalidateQueries({ queryKey: blogArticleKeys.all });
        return;
      }
      if (!applyApiValidationErrors(err, form.setError)) {
        toast.error(formatApiError(err, 'Failed to save article.'));
        return;
      }
      if (err instanceof ApiError && err.fieldErrors) {
        const tagItemError = Object.entries(err.fieldErrors).find(
          ([k, msgs]) => /^tags\[\d+\]$/i.test(k) && msgs.length > 0,
        );
        if (tagItemError) {
          form.setError('tags', { type: 'server', message: tagItemError[1][0] });
        }
      }
    },
  });

  const handleBack = () => {
    if (isDirty) {
      setLeaveConfirmOpen(true);
      return;
    }
    navigate('/blog/articles');
  };

  const handleReloadLatest = async () => {
    setConflictBanner(false);
    hydratedKeyRef.current = null;
    await detailQuery.refetch();
  };

  if (isInvalidId) {
    return (
      <div className="space-y-4 py-10 text-center">
        <h1 className="text-lg font-semibold">Invalid article ID</h1>
        <Button variant="outline" onClick={() => navigate('/blog/articles')}>
          <ArrowLeft className="h-4 w-4" /> Back to Articles
        </Button>
      </div>
    );
  }

  const loadedArticle = isEdit ? detailQuery.data : undefined;
  const isInitialLoading = (isEdit && detailQuery.isLoading) || categoriesQuery.isLoading;

  return (
    <form
      onSubmit={form.handleSubmit((v) => saveMutation.mutate(v))}
      className="flex flex-col gap-5 pb-10"
    >
      {/* Sticky Top Action Bar */}
      <div className="sticky -top-5 z-20 -mx-4 -mt-5 flex flex-wrap items-center justify-between gap-3 border-b border-border bg-background px-4 py-3 sm:-top-6 sm:-mx-6 sm:-mt-6 sm:px-6">
        <div className="flex min-w-0 items-center gap-2.5">
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={handleBack}
            className="shrink-0 px-2"
          >
            <ArrowLeft className="h-4 w-4" />
            <span className="hidden sm:inline">Articles</span>
          </Button>
          <span className="text-muted-foreground/40">/</span>
          <h1 className="truncate text-base font-semibold tracking-tight sm:text-lg">
            {isEdit ? 'Edit Article' : 'New Article'}
          </h1>
          {loadedArticle && (
            <Badge variant="outline" className="hidden font-mono text-[11px] sm:inline-flex">
              {loadedArticle.views} views
            </Badge>
          )}
          {isDirty && (
            <span className="hidden text-xs text-muted-foreground md:inline">Unsaved changes</span>
          )}
        </div>

        <div className="flex shrink-0 items-center gap-2">
          <Button type="button" variant="outline" size="sm" onClick={handleBack}>
            Cancel
          </Button>
          <Button
            type="submit"
            size="sm"
            disabled={isInitialLoading || saveMutation.isPending || summarizeMutation.isPending || categories.length === 0}
          >
            {saveMutation.isPending ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Save className="h-4 w-4" />
            )}
            {saveMutation.isPending ? 'Saving...' : 'Save Article'}
          </Button>
        </div>
      </div>

      {conflictBanner && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-destructive/40 bg-destructive/5 px-4 py-3 text-xs text-destructive">
          <span>
            This article was modified in another session. Reload the latest version to avoid overwriting changes.
          </span>
          <Button type="button" variant="outline" size="sm" onClick={handleReloadLatest}>
            <RefreshCw className="h-3.5 w-3.5" /> Reload latest
          </Button>
        </div>
      )}

      {isEdit && detailQuery.isError && (
        <div className="rounded-lg border border-destructive/40 bg-destructive/5 px-4 py-3 text-sm text-destructive">
          {formatApiError(detailQuery.error, 'Failed to load article details.')}
        </div>
      )}

      {isInitialLoading ? (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-[minmax(0,1fr)_320px]">
          <div className="space-y-4">
            <Skeleton className="h-11 w-full" />
            <Skeleton className="h-[480px] w-full" />
          </div>
          <Skeleton className="h-[420px] w-full" />
        </div>
      ) : (
        <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-[minmax(0,1fr)_320px]">
          {/* Primary Writing Area */}
          <div className="min-w-0 space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="article-title" className="sr-only">
                Title
              </Label>
              <Input
                id="article-title"
                {...form.register('title')}
                placeholder="Article title..."
                maxLength={200}
                className="h-12 text-base font-semibold md:text-lg"
              />
              {form.formState.errors.title && (
                <p className="text-xs text-destructive">{form.formState.errors.title.message}</p>
              )}
            </div>

            <div className="space-y-1.5">
              <Controller
                control={form.control}
                name="content"
                render={({ field }) => (
                  <MarkdownEditor
                    id="article-content"
                    value={field.value}
                    onChange={field.onChange}
                    minHeightClass="min-h-[360px] md:min-h-[520px]"
                  />
                )}
              />
              {form.formState.errors.content && (
                <p className="text-xs text-destructive">{form.formState.errors.content.message}</p>
              )}
            </div>
          </div>

          {/* Right Metadata Sidebar (stacks cleanly underneath on mobile) */}
          <Card className="lg:sticky lg:top-16">
            <CardHeader className="pb-3">
              <CardTitle className="text-sm font-semibold">Article Settings</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              {categories.length === 0 && (
                <p className="rounded-md border border-destructive/40 bg-destructive/5 px-3 py-2 text-xs text-destructive">
                  Create at least one category before saving an article.
                </p>
              )}

              <div className="space-y-1.5">
                <Label>
                  Category <span className="text-destructive">*</span>
                </Label>
                <Controller
                  control={form.control}
                  name="categoryId"
                  render={({ field }) => (
                    <Select value={field.value} onValueChange={field.onChange}>
                      <SelectTrigger>
                        <SelectValue placeholder="Select category" />
                      </SelectTrigger>
                      <SelectContent>
                        {categories.map((cat) => (
                          <SelectItem key={cat.id} value={String(cat.id)}>
                            {cat.name}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  )}
                />
                {form.formState.errors.categoryId && (
                  <p className="text-xs text-destructive">{form.formState.errors.categoryId.message}</p>
                )}
              </div>

              <div className="space-y-1.5">
                <Label>Series</Label>
                <Controller
                  control={form.control}
                  name="seriesId"
                  render={({ field }) => (
                    <Select value={field.value} onValueChange={field.onChange}>
                      <SelectTrigger>
                        <SelectValue placeholder="None" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value={NONE_SERIES}>None</SelectItem>
                        {seriesList.map((s) => (
                          <SelectItem key={s.id} value={String(s.id)}>
                            {s.name}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  )}
                />
                {form.formState.errors.seriesId && (
                  <p className="text-xs text-destructive">{form.formState.errors.seriesId.message}</p>
                )}
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="article-author">Author</Label>
                <Input
                  id="article-author"
                  {...form.register('author')}
                  placeholder="Defaults to site name"
                  maxLength={100}
                />
                {form.formState.errors.author && (
                  <p className="text-xs text-destructive">{form.formState.errors.author.message}</p>
                )}
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="article-tags">Tags</Label>
                <Input
                  id="article-tags"
                  {...form.register('tags')}
                  placeholder="Up to 3, comma-separated"
                />
                <p className="text-[11px] text-muted-foreground">Max 3 tags, 40 characters each.</p>
                {form.formState.errors.tags && (
                  <p className="text-xs text-destructive">{form.formState.errors.tags.message}</p>
                )}
              </div>

              <div className="space-y-1.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <Label htmlFor="article-summary">
                    Summary {!llmConfigured && <span className="text-destructive">*</span>}
                  </Label>
                  {llmConfigured && (
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      className="h-7 px-2 text-[11px]"
                      disabled={!watchContent.trim() || summarizeMutation.isPending}
                      onClick={() => summarizeMutation.mutate()}
                    >
                      {summarizeMutation.isPending ? (
                        <Loader2 className="h-3 w-3 animate-spin" />
                      ) : (
                        <Sparkles className="h-3 w-3" />
                      )}
                      {summarizeMutation.isPending ? 'Generating...' : 'AI Summarize'}
                    </Button>
                  )}
                </div>
                <Textarea
                  id="article-summary"
                  {...form.register('summary')}
                  placeholder={
                    llmConfigured
                      ? 'Click AI Summarize or leave blank to auto-summarize on save.'
                      : 'Concise plain-text summary (1–500 chars)...'
                  }
                  rows={4}
                  maxLength={500}
                />
                {!llmConfigured && (
                  <p className="text-[11px] text-muted-foreground">
                    Required (LLM summarization not configured).
                  </p>
                )}
                {form.formState.errors.summary && (
                  <p className="text-xs text-destructive">{form.formState.errors.summary.message}</p>
                )}
              </div>

              {loadedArticle?.sourceLink && (
                <div className="border-t border-border pt-3">
                  <div className="text-[11px] font-medium text-muted-foreground">AI Source</div>
                  <div className="mt-0.5 break-all font-mono text-[11px] text-muted-foreground">
                    {loadedArticle.sourceLink}
                  </div>
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      )}

      <AlertDialog open={leaveConfirmOpen} onOpenChange={setLeaveConfirmOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Discard unsaved changes?</AlertDialogTitle>
            <AlertDialogDescription>
              You have unsaved edits to this article. Leaving now will discard them.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Keep editing</AlertDialogCancel>
            <AlertDialogAction onClick={() => navigate('/blog/articles')}>
              Discard changes
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </form>
  );
}
