import type { Metadata } from 'next'
import { siteConfig, type SiteConfig } from '@/config/site'

/**
 * Returns the static Naruto-themed site configuration for v1.
 */
export async function getSiteConfig(): Promise<SiteConfig> {
  return siteConfig
}

/**
 * Builds a canonical absolute URL matching sitemap entries.
 */
export function buildCanonicalUrl(config: SiteConfig, path = '/'): string {
  const baseUrl = config.url.replace(/\/+$/, '')
  const normalizedPath = path === '/' ? '' : `/${path.replace(/^\/+/, '')}`
  return `${baseUrl}${normalizedPath}`
}

/**
 * Resolves a relative asset path to an absolute site URL for SEO / JSON-LD.
 */
export function toAbsoluteSiteUrl(config: SiteConfig, pathOrUrl: string): string {
  const trimmed = pathOrUrl.trim()
  if (/^https?:\/\//i.test(trimmed)) {
    return trimmed
  }
  return buildCanonicalUrl(config, trimmed || '/')
}

/**
 * Builds page-level metadata alternates including the site RSS feed.
 */
export function buildSiteAlternates(
  config: SiteConfig,
  canonicalPath?: string
): NonNullable<Metadata['alternates']> {
  const types: NonNullable<Metadata['alternates']>['types'] = {
    'application/rss+xml': `${config.url.replace(/\/+$/, '')}/feed.xml`,
  }

  if (!canonicalPath) {
    return { types }
  }

  return {
    canonical: buildCanonicalUrl(config, canonicalPath),
    types,
  }
}
