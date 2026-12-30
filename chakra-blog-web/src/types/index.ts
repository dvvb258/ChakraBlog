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
  /** Full ISO-8601 publish timestamp used by RSS, OpenGraph, and JSON-LD. */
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
