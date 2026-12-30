import React from 'react'
import Link from 'next/link'
import Image from 'next/image'
import type { Metadata } from 'next'
import { ArrowRight } from 'lucide-react'
import HeroSection from '@/components/home/HeroSection'
import { getArticles, getCategories, getSeriesList, isExternalUrl } from '@/lib/api'
import { buildCanonicalUrl, buildSiteAlternates, getSiteConfig } from '@/lib/site-config'
import { formatReadingTime } from '@/lib/reading'
import { serializeJsonLd } from '@/lib/structuredData'

export const dynamic = 'force-dynamic'

export async function generateMetadata(): Promise<Metadata> {
  const config = await getSiteConfig()

  return {
    alternates: buildSiteAlternates(config, '/'),
    openGraph: {
      type: 'website',
      locale: 'zh_CN',
      siteName: config.siteName,
      title: config.title,
      description: config.description,
      url: buildCanonicalUrl(config, '/'),
    },
  }
}

export default async function HomePage() {
  const [config, articlesRes, categories, seriesRes] = await Promise.all([
    getSiteConfig(),
    getArticles({ pageSize: 7 }),
    getCategories(),
    getSeriesList({ pageSize: 4 }),
  ])

  const latestArticles = articlesRes.items || []
  const [featuredArticle, ...restArticles] = latestArticles
  const seriesItems = seriesRes.items || []

  const websiteJsonLd = {
    '@context': 'https://schema.org',
    '@type': 'WebSite',
    name: config.siteName,
    url: config.url,
    description: config.title,
    author: {
      '@type': 'Person',
      name: config.name,
    },
  }

  return (
    <div>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: serializeJsonLd(websiteJsonLd) }}
      />

      <HeroSection totalArticles={articlesRes.total} totalSeries={seriesRes.total} />

      <section id="latest-posts" className="max-w-5xl mx-auto px-4 sm:px-6 pt-14 pb-4">
        <div className="flex flex-col sm:flex-row sm:items-baseline justify-between gap-4 pb-4 border-b border-theme-border/80">
          <h2 className="font-display text-2xl font-bold text-theme-text">
            {config.home.latestArticlesTitle}
          </h2>

          <div className="flex flex-wrap items-center gap-1.5 text-xs">
            <Link
              href="/articles"
              className="px-2.5 py-1 rounded-full bg-theme-primary/10 text-theme-primary font-medium"
            >
              全部 {articlesRes.total}
            </Link>
            {categories.filter((c) => c.key !== 'all').map((cat) => (
              <Link
                key={cat.key}
                href={`/articles?category=${cat.key}`}
                className="px-2.5 py-1 rounded-full text-theme-muted hover:text-theme-primary hover:bg-theme-surface-hover/80 transition-colors"
              >
                {cat.label}
                <span className="font-mono text-[11px] opacity-70 ml-1">{cat.count}</span>
              </Link>
            ))}
          </div>
        </div>

        {featuredArticle ? (
          <div>
            {/* Lead featured article laid directly on paper */}
            <article className="group py-8 border-b border-theme-border/80 flex flex-col md:flex-row gap-7 items-start">
              <div className="flex-1 min-w-0 space-y-3 order-2 md:order-1">
                <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs font-mono text-theme-muted">
                  <span className="text-theme-primary font-semibold">最近更新</span>
                  {featuredArticle.categoryName && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span>{featuredArticle.categoryName}</span>
                    </>
                  )}
                  <span aria-hidden="true">·</span>
                  <span>{featuredArticle.createdAt}</span>
                  <span aria-hidden="true">·</span>
                  <span>{formatReadingTime(featuredArticle.readingTime)}</span>
                </div>

                <h3 className="font-display text-2xl sm:text-[1.75rem] font-bold text-theme-text group-hover:text-theme-primary transition-colors leading-snug">
                  <Link href={`/articles/${featuredArticle.id}`}>{featuredArticle.title}</Link>
                </h3>

                <p className="text-sm sm:text-[15px] text-theme-muted line-clamp-2 leading-relaxed">
                  {featuredArticle.summary}
                </p>

                <div className="pt-2 flex flex-wrap items-center justify-between gap-3">
                  <div className="flex flex-wrap gap-2">
                    {featuredArticle.tags.slice(0, 3).map((tag) => (
                      <Link
                        key={tag}
                        href={`/articles?tag=${encodeURIComponent(tag)}`}
                        className="text-xs font-mono text-theme-muted hover:text-theme-primary transition-colors"
                      >
                        #{tag}
                      </Link>
                    ))}
                  </div>

                  <Link
                    href={`/articles/${featuredArticle.id}`}
                    className="inline-flex items-center gap-1 text-sm font-medium text-theme-primary group-hover:translate-x-0.5 transition-transform"
                  >
                    <span>读这一篇</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </Link>
                </div>
              </div>

              {featuredArticle.hasCover && (
                <Link
                  href={`/articles/${featuredArticle.id}`}
                  className="relative w-full md:w-72 aspect-[16/10] shrink-0 rounded-2xl overflow-hidden bg-theme-surface-hover order-1 md:order-2"
                  tabIndex={-1}
                  aria-hidden="true"
                >
                  <Image
                    src={featuredArticle.coverImage}
                    alt={featuredArticle.title}
                    fill
                    unoptimized={isExternalUrl(featuredArticle.coverImage)}
                    className="object-cover transition-transform duration-500 group-hover:scale-[1.03]"
                    sizes="(max-width: 768px) 100vw, 288px"
                  />
                </Link>
              )}
            </article>

            {/* Single-column cozy catalog index */}
            {restArticles.length > 0 && (
              <div className="divide-y divide-theme-border/60">
                {restArticles.map((post) => (
                  <article
                    key={post.id}
                    className="group py-5 -mx-3 px-3 rounded-2xl hover:bg-theme-surface-hover/55 transition-colors flex flex-col sm:flex-row sm:items-baseline gap-2 sm:gap-6"
                  >
                    <time className="font-mono text-xs tabular-nums text-theme-muted shrink-0 sm:w-24">
                      {post.createdAt}
                    </time>

                    <div className="flex-1 min-w-0 space-y-1">
                      <h3 className="font-display text-lg font-bold text-theme-text group-hover:text-theme-primary transition-colors leading-snug">
                        <Link href={`/articles/${post.id}`}>{post.title}</Link>
                      </h3>
                      <p className="text-sm text-theme-muted line-clamp-1 leading-relaxed">
                        {post.summary}
                      </p>
                    </div>

                    <div className="flex items-center gap-3 text-xs font-mono text-theme-muted shrink-0 sm:text-right">
                      {post.categoryName && (
                        <span className="text-theme-primary/90">{post.categoryName}</span>
                      )}
                      <span>{formatReadingTime(post.readingTime)}</span>
                    </div>
                  </article>
                ))}
              </div>
            )}
          </div>
        ) : (
          <div className="py-16 text-center text-sm text-theme-muted">
            {config.home.emptyArticlesText}
          </div>
        )}

        <div className="pt-8">
          <Link
            href="/articles"
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full border border-theme-border bg-theme-surface hover:border-theme-primary/60 text-sm font-medium text-theme-text hover:text-theme-primary transition-colors"
          >
            <span>翻看全部 {articlesRes.total} 篇文章</span>
            <ArrowRight className="w-4 h-4" />
          </Link>
        </div>
      </section>

      {/* Series showcase as calm unboxed volume rows */}
      {seriesItems.length > 0 && (
        <section className="max-w-5xl mx-auto px-4 sm:px-6 pt-16 pb-6">
          <div className="flex items-baseline justify-between gap-4 pb-4 border-b border-theme-border/80">
            <h2 className="font-display text-2xl font-bold text-theme-text">
              专题专栏
            </h2>
            <Link
              href="/series"
              className="text-xs text-theme-muted hover:text-theme-primary transition-colors"
            >
              全部专栏 →
            </Link>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-x-10 divide-y md:divide-y-0 divide-theme-border/60">
            {seriesItems.map((series, idx) => (
              <Link
                key={series.id}
                href={`/series/${series.id}`}
                className="group py-6 md:border-b border-theme-border/60 flex items-start gap-4 transition-colors"
              >
                <span className="font-mono text-xs tabular-nums text-theme-muted pt-1.5 shrink-0 flex items-center gap-2">
                  <span
                    className="w-2 h-2 rounded-full bg-theme-primary shrink-0"
                    style={series.theme ? { backgroundColor: series.theme } : undefined}
                    aria-hidden="true"
                  />
                  <span>{String(idx + 1).padStart(2, '0')}</span>
                </span>

                <div className="flex-1 min-w-0 space-y-1.5">
                  <h3 className="font-display text-lg font-bold text-theme-text group-hover:text-theme-primary transition-colors leading-snug">
                    {series.title}
                  </h3>
                  <p className="text-sm text-theme-muted line-clamp-2 leading-relaxed">
                    {series.description}
                  </p>
                  <div className="pt-1 flex items-center gap-3 text-xs font-mono text-theme-muted">
                    <span>{series.articleCount} 篇文章</span>
                    <span aria-hidden="true">·</span>
                    <span>更新于 {series.updatedAt}</span>
                  </div>
                </div>

                <ArrowRight className="w-4 h-4 text-theme-muted/60 group-hover:text-theme-primary group-hover:translate-x-0.5 transition-all shrink-0 mt-1" />
              </Link>
            ))}
          </div>
        </section>
      )}
    </div>
  )
}
