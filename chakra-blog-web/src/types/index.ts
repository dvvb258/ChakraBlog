/**
 * 核心博客数据模型定义
 * 与 .NET 10 Web API 后端 DTO 及渲染呈现规范对齐
 */

export interface Article {
  id: string
  title: string
  summary: string
  content: string
  coverImage: string
  hasCover: boolean
  category: string
  categoryName: string
  tags: string[]
  author: string
  readingTime?: number
  readTime?: string
  views: number
  createdAt: string
  /** 保留后端完整 ISO 发布时间戳，供 RSS / OpenGraph / JSON-LD 使用 */
  publishedAt?: string
  updatedAt?: string
  seriesId?: string | null
}

export interface Series {
  id: string
  title: string
  name?: string
  description: string
  coverImage: string
  hasCover: boolean
  theme?: string
  author?: string
  articleCount: number
  updatedAt: string
  articles?: Article[]
}

export interface Category {
  key: string
  label: string
  icon: string
  count: number
}

export interface ArticleQueryParams {
  keyword?: string
  category?: string
  tag?: string
  page?: number
  pageSize?: number
  sortBy?: 'latest' | 'views'
}

export interface SeriesQueryParams {
  keyword?: string
  page?: number
  pageSize?: number
}

export interface PagedList<T> {
  items: T[]
  total: number
  page: number
  pageSize: number
}
