import type { MetadataRoute } from 'next'
import { getAllArticlesForSitemap, getAllSeriesForSitemap } from '@/lib/api'
import { getSiteConfig } from '@/lib/site-config'

export const dynamic = 'force-dynamic'

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const config = await getSiteConfig()
  const BASE_URL = config.url.replace(/\/$/, '')

  const staticRoutes: MetadataRoute.Sitemap = [
    {
      url: BASE_URL,
      lastModified: new Date(),
      changeFrequency: 'daily',
      priority: 1,
    },
    {
      url: `${BASE_URL}/articles`,
      lastModified: new Date(),
      changeFrequency: 'daily',
      priority: 0.9,
    },
    {
      url: `${BASE_URL}/series`,
      lastModified: new Date(),
      changeFrequency: 'weekly',
      priority: 0.8,
    },
    {
      url: `${BASE_URL}/about`,
      lastModified: new Date(),
      changeFrequency: 'monthly',
      priority: 0.5,
    },
  ]

  // Degrade to static routes when upstream API is temporarily unreachable.
  let articles: Awaited<ReturnType<typeof getAllArticlesForSitemap>> = []
  let series: Awaited<ReturnType<typeof getAllSeriesForSitemap>> = []
  try {
    ;[articles, series] = await Promise.all([
      getAllArticlesForSitemap(),
      getAllSeriesForSitemap(),
    ])
  } catch (error) {
    console.error('[Sitemap] Failed to load dynamic routes:', error)
  }

  const articleRoutes: MetadataRoute.Sitemap = articles.map((art) => {
    const parsedDate = art.updatedAt ? new Date(art.updatedAt) : new Date()
    const validDate = isNaN(parsedDate.getTime()) ? new Date() : parsedDate
    return {
      url: `${BASE_URL}/articles/${art.id}`,
      lastModified: validDate,
      changeFrequency: 'weekly' as const,
      priority: 0.7,
    }
  })

  const seriesRoutes: MetadataRoute.Sitemap = series.map((s) => {
    const parsedDate = s.updatedAt ? new Date(s.updatedAt) : new Date()
    const validDate = isNaN(parsedDate.getTime()) ? new Date() : parsedDate
    return {
      url: `${BASE_URL}/series/${s.id}`,
      lastModified: validDate,
      changeFrequency: 'weekly' as const,
      priority: 0.6,
    }
  })

  return [...staticRoutes, ...articleRoutes, ...seriesRoutes]
}
