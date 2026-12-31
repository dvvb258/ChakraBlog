export interface AdminCategoryDto {
  id: number;
  publicId: string;
  name: string;
  sort: number;
  articleCount: number;
  version: number;
  updatedAt: string;
}

export interface CreateCategoryBody {
  name: string;
  sort: number;
}

export interface UpdateCategoryBody {
  name: string;
  sort: number;
  expectedVersion: number;
}

export interface AdminSeriesDto {
  id: number;
  publicId: string;
  name: string;
  description: string;
  coverUrl: string;
  theme: string;
  author: string;
  articleCount: number;
  version: number;
  updatedAt: string;
}

export interface GetAdminSeriesParams {
  keyword?: string;
  pageIndex?: number;
  pageSize?: number;
}

export interface CreateSeriesBody {
  name: string;
  description?: string | null;
  coverUrl?: string | null;
  theme?: string | null;
  author?: string | null;
}

export interface UpdateSeriesBody {
  name: string;
  description: string | null;
  coverUrl: string | null;
  theme: string | null;
  author: string | null;
  expectedVersion: number;
}

export interface AdminArticleListItemDto {
  id: number;
  publicId: string;
  title: string;
  readingTime: number;
  tags: string[];
  categoryId: number;
  categoryName: string;
  seriesId?: number | null;
  seriesName?: string | null;
  author: string;
  views: number;
  version: number;
  createdAt: string;
  updatedAt: string;
}

export interface AdminArticleDto extends AdminArticleListItemDto {
  content: string;
  summary: string;
  sourceLink?: string | null;
}

export interface GetAdminArticlesParams {
  keyword?: string;
  categoryId?: number;
  seriesId?: number;
  pageIndex?: number;
  pageSize?: number;
}

export interface CreateArticleBody {
  title: string;
  content: string;
  summary?: string | null;
  tags?: string[] | null;
  categoryId: number;
  seriesId?: number | null;
  author?: string | null;
}

export interface UpdateArticleBody {
  title: string;
  content: string;
  summary: string | null;
  tags: string[] | null;
  categoryId: number;
  seriesId: number | null;
  author: string | null;
  expectedVersion: number;
}

export interface ArticleAiStatusDto {
  llmConfigured: boolean;
}

export interface SummarizeArticleBody {
  title?: string | null;
  content: string;
}

export interface ArticleSummaryDto {
  summary: string;
}
