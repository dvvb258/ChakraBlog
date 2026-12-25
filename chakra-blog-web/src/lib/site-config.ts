import type { Metadata } from 'next'
import { siteConfig, type SiteConfig } from '@/config/site'

function resolveRuntimeSiteUrl(): string {
  const raw = (process.env.SITE_URL || process.env.NEXT_PUBLIC_SITE_URL || siteConfig.url)
    .trim()
    .replace(/\/+$/, '')

  try {
    const parsed = new URL(raw)
    if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
      return raw
    }
  } catch {
    // Fallback to static default on malformed URL.
  }

  return siteConfig.url
}

/**
 * Returns the static Naruto-themed site configuration with runtime SITE_URL override
 * so a single prebuilt Docker image works cleanly across any deployment domain.
 */
export async function getSiteConfig(): Promise<SiteConfig> {
  return {
    ...siteConfig,
    url: resolveRuntimeSiteUrl(),
  }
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
