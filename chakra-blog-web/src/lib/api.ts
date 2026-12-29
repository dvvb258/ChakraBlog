import { Article, ArticleQueryParams, Category, PagedList, Series, SeriesQueryParams } from '@/types'
import { siteConfig } from '@/config/site'
import {
  isExternalUrl,
  isValidUuid,
  normalizeUuid,
  resolveSafeImageUrl,
} from '@/lib/url-safety'

export { isExternalUrl, isValidUuid, resolveSafeImageUrl }

/**
 * Resolves the API base URL:
 * - Server (Node.js): calls the .NET API directly (container network or localhost:57060)
 * - Browser: always uses relative '/api' proxied by Next.js rewrites
 */
export function getApiBaseUrl(): string {
  if (typeof window === 'undefined') {
    return process.env.INTERNAL_API_BASE_URL || 'http://localhost:57060/api'
  }
  return '/api'
}

const DEFAULT_REVALIDATE = 60

export function resolveCoverImage(cover?: string | null): string {
  return resolveSafeImageUrl(cover, siteConfig.defaultCover)
}

// ---- ChakraCore ApiResult<T> & Blog Module DTOs ----

interface ApiResultEnvelope<T> {
  code: number
  errorCode?: string | null
  message: string
  data: T
  traceId?: string
  timestamp?: string
}

interface BackendPagedResult<T> {
  items: T[]
  total: number
  pageIndex: number
  pageSize: number
}

interface BackendArticleDto {
  publicId: string
  title: string
  summary: string
  content?: string
  readingTime: number
  tags: string[]
  categoryPublicId: string
  categoryName: string
  seriesPublicId?: string | null
  author: string
  coverColor: string
  coverUrl: string
  views: number
  createdAt: string
  updatedAt: string
}

interface BackendNeighborItemDto {
  publicId: string
  title: string
}

interface BackendCategoryDto {
  publicId: string
  name: string
  description: string
  icon: string
  sort: number
  articleCount: number
}

interface BackendSeriesListItemDto {
  publicId: string
  name: string
  description: string
  coverUrl: string
  theme: string
  author: string
  articleCount: number
  createdAt: string
  updatedAt: string
}

interface BackendSeriesDetailDto extends Omit<BackendSeriesListItemDto, 'articleCount'> {
  articles: BackendArticleDto[]
}

function buildUrl(path: string, params?: Record<string, string | number | undefined>): string {
  const baseUrl = getApiBaseUrl().replace(/\/$/, '')
  const cleanPath = path.startsWith('/') ? path : `/${path}`
  const searchParams = new URLSearchParams()
  if (params) {
    for (const [key, value] of Object.entries(params)) {
      if (value !== undefined && value !== null && value !== '') {
        searchParams.set(key, String(value))
      }
    }
  }
  const qs = searchParams.toString()
  return qs ? `${baseUrl}${cleanPath}?${qs}` : `${baseUrl}${cleanPath}`
}

async function apiRequest<T>(url: string, init?: RequestInit, allowNotFound = false): Promise<T | null> {
  const controller = new AbortController()
  const timeoutId = setTimeout(() => controller.abort(), 8000)
  try {
    const res = await fetch(url, {
      ...init,
      signal: controller.signal,
      headers: {
        Accept: 'application/json',
        'Content-Type': 'application/json',
        ...(init?.headers || {}),
      },
    })

    if (allowNotFound && res.status === 404) return null

    if (!res.ok) {
      let message = `内容服务响应异常：HTTP ${res.status}`
      try {
        const body = (await res.json()) as Partial<ApiResultEnvelope<unknown>>
        if (body?.message) message = body.message
      } catch {
        // Keep HTTP status fallback when response is not JSON.
      }
      const err = new Error(message) as Error & { status?: number }
      err.status = res.status
      throw err
    }

    const envelope = (await res.json()) as ApiResultEnvelope<T>
    return envelope.data
  } catch (error: unknown) {
    console.error('[Blog API]', new URL(url, 'http://localhost').pathname, error)
    if (error instanceof Error && error.name !== 'AbortError' && !error.message.startsWith('Failed to fetch')) {
      throw error
    }
    throw new Error('内容服务暂时不可用，请稍后重试')
  } finally {
    clearTimeout(timeoutId)
  }
}

/**
 * Formats a UTC ISO-8601 timestamp into YYYY-MM-DD in the user/server locale (Asia/Shanghai fallback on SSR).
 */
function formatDisplayDate(iso?: string | null): string {
  if (!iso) return ''
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return ''
  return new Intl.DateTimeFormat('en-CA', {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    timeZone: 'Asia/Shanghai',
  }).format(date)
}

function mapArticle(item: BackendArticleDto): Article {
  const readingTime = Number.isFinite(item.readingTime) && item.readingTime > 0 ? Math.floor(item.readingTime) : 0
  return {
    id: item.publicId,
    title: item.title,
    summary: item.summary || (item.content ? `${item.content.slice(0, 120)}...` : ''),
    content: item.content ?? '',
    coverImage: resolveCoverImage(item.coverUrl),
    hasCover: Boolean(item.coverUrl?.trim()),
    category: item.categoryPublicId,
    categoryName: item.categoryName,
    tags: item.tags ?? [],
    author: item.author || siteConfig.name,
    readingTime,
    readTime: readingTime > 0 ? `${readingTime} 分钟` : '3 分钟',
    views: item.views ?? 0,
    createdAt: formatDisplayDate(item.createdAt),
    publishedAt: item.createdAt,
    updatedAt: item.updatedAt,
    seriesId: item.seriesPublicId ?? null,
  }
}

function mapSeriesSummary(item: BackendSeriesListItemDto): Series {
  return {
    id: item.publicId,
    title: item.name,
    name: item.name,
    description: item.description,
    coverImage: resolveCoverImage(item.coverUrl),
    hasCover: Boolean(item.coverUrl?.trim()),
    theme: item.theme || undefined,
    author: item.author || undefined,
    articleCount: item.articleCount ?? 0,
    updatedAt: formatDisplayDate(item.updatedAt || item.createdAt),
    articles: [],
  }
}

function mapSeriesDetail(item: BackendSeriesDetailDto): Series {
  const articles = (item.articles ?? []).map(mapArticle)
  return {
    id: item.publicId,
    title: item.name,
    name: item.name,
    description: item.description,
    coverImage: resolveCoverImage(item.coverUrl),
    hasCover: Boolean(item.coverUrl?.trim()),
    theme: item.theme || undefined,
    author: item.author || undefined,
    articleCount: articles.length,
    updatedAt: formatDisplayDate(item.updatedAt || item.createdAt),
    articles,
  }
}

// ---- Public Blog API Functions ----

export async function getArticles(params: ArticleQueryParams = {}): Promise<PagedList<Article>> {
  const { keyword = '', category = '', tag = '', page = 1, pageSize = 6, sortBy } = params
  const validCategory = category && category !== 'all' ? normalizeUuid(category) ?? undefined : undefined

  const url = buildUrl('/blog/articles', {
    keyword: keyword || undefined,
    categoryId: validCategory,
    tag: tag || undefined,
    pageIndex: page,
    pageSize,
    sortBy: sortBy || undefined,
  })

  const data = await apiRequest<BackendPagedResult<BackendArticleDto>>(url, {
    next: { revalidate: DEFAULT_REVALIDATE },
  })

  if (!data || !Array.isArray(data.items)) {
    throw new Error('文章列表响应格式不正确')
  }

  return {
    items: data.items.map(mapArticle),
    total: data.total,
    page: data.pageIndex,
    pageSize: data.pageSize,
  }
}

export async function getArticleById(id: string): Promise<Article | null> {
  const safeId = normalizeUuid(id)
  if (!safeId) return null

  const url = buildUrl(`/blog/articles/${encodeURIComponent(safeId)}`)
  const data = await apiRequest<BackendArticleDto>(url, {
    next: { revalidate: DEFAULT_REVALIDATE },
  }, true)

  return data ? mapArticle(data) : null
}

export async function getArticleNeighbors(id: string): Promise<{
  prev: Pick<Article, 'id' | 'title'> | null
  next: Pick<Article, 'id' | 'title'> | null
}> {
  const safeId = normalizeUuid(id)
  if (!safeId) return { prev: null, next: null }

  const url = buildUrl(`/blog/articles/${encodeURIComponent(safeId)}/neighbors`)
  const data = await apiRequest<{ prev: BackendNeighborItemDto | null; next: BackendNeighborItemDto | null }>(url, {
    next: { revalidate: DEFAULT_REVALIDATE },
  }, true)

  if (!data) return { prev: null, next: null }

  return {
    prev: data.prev ? { id: data.prev.publicId, title: data.prev.title } : null,
    next: data.next ? { id: data.next.publicId, title: data.next.title } : null,
  }
}

export async function getSeriesList(params: SeriesQueryParams = {}): Promise<{ items: Series[]; total: number }> {
  const { keyword = '', page = 1, pageSize = 10 } = params

  const url = buildUrl('/blog/series', {
    keyword: keyword || undefined,
    pageIndex: page,
    pageSize,
  })

  const data = await apiRequest<BackendPagedResult<BackendSeriesListItemDto>>(url, {
    next: { revalidate: DEFAULT_REVALIDATE },
  })

  if (!data || !Array.isArray(data.items)) {
    throw new Error('专栏列表响应格式不正确')
  }

  return {
    items: data.items.map(mapSeriesSummary),
    total: data.total,
  }
}

export async function getSeriesById(id: string): Promise<Series | null> {
  const safeId = normalizeUuid(id)
  if (!safeId) return null

  const url = buildUrl(`/blog/series/${encodeURIComponent(safeId)}`)
  const data = await apiRequest<BackendSeriesDetailDto>(url, {
    next: { revalidate: DEFAULT_REVALIDATE },
  }, true)

  return data ? mapSeriesDetail(data) : null
}

export async function getCategories(): Promise<Category[]> {
  const url = buildUrl('/blog/categories')
  const data = await apiRequest<BackendCategoryDto[]>(url, {
    next: { revalidate: DEFAULT_REVALIDATE },
  })

  if (!Array.isArray(data)) {
    throw new Error('分类列表响应格式不正确')
  }

  return data.map((c) => ({
    key: c.publicId,
    label: c.name,
    icon: c.icon || 'Sparkles',
    count: c.articleCount ?? 0,
  }))
}

async function fetchAllPages<T>(loadPage: (page: number) => Promise<{ items: T[]; total: number }>): Promise<T[]> {
  const items: T[] = []
  for (let page = 1; ; page++) {
    const result = await loadPage(page)
    items.push(...result.items)
    if (items.length >= result.total || result.items.length === 0) return items
  }
}

export async function getAllArticleIds(): Promise<string[]> {
  return (await getAllArticlesForSitemap()).map((a) => a.id)
}

export async function getAllArticlesForSitemap(): Promise<{ id: string; updatedAt: string }[]> {
  const items = await fetchAllPages((page) => getArticles({ page, pageSize: 100 }))
  return items.map((article) => ({
    id: article.id,
    updatedAt: article.updatedAt || article.publishedAt || article.createdAt,
  }))
}

export async function getAllSeriesIds(): Promise<string[]> {
  return (await getAllSeriesForSitemap()).map((s) => s.id)
}

export async function getAllSeriesForSitemap(): Promise<{ id: string; updatedAt: string }[]> {
  const items = await fetchAllPages((page) => getSeriesList({ page, pageSize: 100 }))
  return items.map((series) => ({
    id: series.id,
    updatedAt: series.updatedAt,
  }))
}

export async function recordSystemVisit(): Promise<void> {
  await apiRequest(buildUrl('/blog/stats/visit'), { method: 'POST', cache: 'no-store' })
}

export async function recordArticleView(id: string): Promise<void> {
  const safeId = normalizeUuid(id)
  if (!safeId) return
  await apiRequest(buildUrl(`/blog/stats/articles/${encodeURIComponent(safeId)}/view`), {
    method: 'POST',
    cache: 'no-store',
  })
}

export async function getSystemVisits(): Promise<string> {
  const url = buildUrl('/blog/stats/visits')
  const data = await apiRequest<{ visits: number }>(url, {
    next: { revalidate: 300 },
  })

  if (data && typeof data.visits === 'number') {
    return String(data.visits)
  }
  throw new Error('访问量响应格式不正确')
}
