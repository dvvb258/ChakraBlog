import { http } from '@/lib/http';
import type { PagedResult } from '@/types/api';
import type {
  AdminArticleDto,
  AdminArticleListItemDto,
  AdminCategoryDto,
  AdminSeriesDto,
  ArticleAiStatusDto,
  ArticleSummaryDto,
  CreateArticleBody,
  CreateCategoryBody,
  CreateSeriesBody,
  GetAdminArticlesParams,
  GetAdminSeriesParams,
  SummarizeArticleBody,
  UpdateArticleBody,
  UpdateCategoryBody,
  UpdateSeriesBody,
} from '@/types/blog';

export const blogCategoryKeys = {
  all: ['blog', 'categories'] as const,
  list: (keyword?: string) => [...blogCategoryKeys.all, 'list', keyword ?? ''] as const,
};

export const blogSeriesKeys = {
  all: ['blog', 'series'] as const,
  list: (params: GetAdminSeriesParams) => [...blogSeriesKeys.all, 'list', params] as const,
};

export const blogArticleKeys = {
  all: ['blog', 'articles'] as const,
  aiStatus: ['blog', 'articles', 'ai-status'] as const,
  list: (params: GetAdminArticlesParams) => [...blogArticleKeys.all, 'list', params] as const,
  detail: (id: number) => [...blogArticleKeys.all, 'detail', id] as const,
};

export const blogCategoriesApi = {
  list: (keyword?: string) =>
    http.get<AdminCategoryDto[]>('/api/admin/blog/categories', keyword ? { keyword } : undefined),
  create: (body: CreateCategoryBody) =>
    http.post<AdminCategoryDto>('/api/admin/blog/categories', body, { idempotencyKey: crypto.randomUUID() }),
  update: (id: number, body: UpdateCategoryBody) =>
    http.put<AdminCategoryDto>(`/api/admin/blog/categories/${id}`, body),
  remove: (id: number) =>
    http.delete(`/api/admin/blog/categories/${id}`),
};

export const blogSeriesApi = {
  list: (params: GetAdminSeriesParams) =>
    http.get<PagedResult<AdminSeriesDto>>('/api/admin/blog/series', { ...params }),
  create: (body: CreateSeriesBody) =>
    http.post<AdminSeriesDto>('/api/admin/blog/series', body, { idempotencyKey: crypto.randomUUID() }),
  update: (id: number, body: UpdateSeriesBody) =>
    http.put<AdminSeriesDto>(`/api/admin/blog/series/${id}`, body),
  remove: (id: number) =>
    http.delete(`/api/admin/blog/series/${id}`),
};

export const blogArticlesApi = {
  getAiStatus: () =>
    http.get<ArticleAiStatusDto>('/api/admin/blog/articles/ai-status'),
  summarize: (body: SummarizeArticleBody) =>
    http.post<ArticleSummaryDto>('/api/admin/blog/articles/summarize', body),
  list: (params: GetAdminArticlesParams) =>
    http.get<PagedResult<AdminArticleListItemDto>>('/api/admin/blog/articles', { ...params }),
  getById: (id: number) =>
    http.get<AdminArticleDto>(`/api/admin/blog/articles/${id}`),
  create: (body: CreateArticleBody) =>
    http.post<AdminArticleDto>('/api/admin/blog/articles', body, { idempotencyKey: crypto.randomUUID() }),
  update: (id: number, body: UpdateArticleBody) =>
    http.put<AdminArticleDto>(`/api/admin/blog/articles/${id}`, body),
  remove: (id: number) =>
    http.delete(`/api/admin/blog/articles/${id}`),
};
