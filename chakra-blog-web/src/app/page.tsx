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
    getArticles({ pageSize: 8 }),
    getCategories(),
    getSeriesList({ pageSize: 1 }),
  ])

  const latestArticles = articlesRes.items || []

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

      <section id="latest-posts" className="max-w-5xl mx-auto px-4 sm:px-6 pt-10 pb-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-theme-border/60">
          <h2 className="text-lg font-bold text-slate-900 dark:text-slate-100">
            {config.home.latestArticlesTitle}
          </h2>

          <div className="flex flex-wrap items-center gap-2 text-xs">
            <Link
              href="/articles"
              className="px-2.5 py-1 rounded-md bg-theme-primary text-white font-medium"
            >
              全部 {articlesRes.total}
            </Link>
            {categories.filter((c) => c.key !== 'all').map((cat) => (
              <Link
                key={cat.key}
                href={`/articles?category=${cat.key}`}
                className="px-2.5 py-1 rounded-md border border-theme-border/70 bg-theme-surface hover:border-theme-primary text-slate-600 dark:text-slate-300 hover:text-theme-primary transition-colors"
              >
                {cat.label} <span className="font-mono text-slate-400 ml-0.5">{cat.count}</span>
              </Link>
            ))}
          </div>
        </div>

        {latestArticles.length > 0 ? (
          <div className="divide-y divide-theme-border/40">
            {latestArticles.map((post) => (
              <article key={post.id} className="group py-6 flex flex-col sm:flex-row gap-5 items-start">
                {post.hasCover && (
                  <Link
                    href={`/articles/${post.id}`}
                    className="relative w-full sm:w-44 h-36 sm:h-28 shrink-0 rounded-lg overflow-hidden border border-theme-border/60 bg-theme-surface-hover"
                    tabIndex={-1}
                    aria-hidden="true"
                  >
                    <Image
                      src={post.coverImage}
                      alt={post.title}
                      fill
                      unoptimized={isExternalUrl(post.coverImage)}
                      className="object-cover"
                      sizes="176px"
                    />
                  </Link>
                )}

                <div className="flex-1 min-w-0 space-y-2">
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs font-mono text-slate-500 dark:text-slate-400">
                    <span className="text-theme-primary font-semibold">{post.categoryName}</span>
                    <span>{post.createdAt}</span>
                    <span>{formatReadingTime(post.readingTime)}</span>
                    <span>{post.views} 阅读</span>
                  </div>

                  <h3 className="text-lg font-bold text-slate-900 dark:text-slate-100 group-hover:text-theme-primary transition-colors leading-snug">
                    <Link href={`/articles/${post.id}`}>{post.title}</Link>
                  </h3>

                  <p className="text-sm text-slate-600 dark:text-slate-400 line-clamp-2 leading-relaxed">
                    {post.summary}
                  </p>

                  {post.tags.length > 0 && (
                    <div className="flex flex-wrap gap-2 pt-0.5">
                      {post.tags.slice(0, 3).map((tag) => (
                        <Link
                          key={tag}
                          href={`/articles?tag=${encodeURIComponent(tag)}`}
                          className="text-xs font-mono text-slate-500 dark:text-slate-400 hover:text-theme-primary transition-colors"
                        >
                          #{tag}
                        </Link>
                      ))}
                    </div>
                  )}
                </div>
              </article>
            ))}
          </div>
        ) : (
          <div className="py-16 text-center text-sm text-slate-400">
            {config.home.emptyArticlesText}
          </div>
        )}

        <div className="pt-6 border-t border-theme-border/60">
          <Link
            href="/articles"
            className="inline-flex items-center gap-1.5 text-sm font-medium text-theme-primary hover:underline"
          >
            <span>查看全部 {articlesRes.total} 篇文章</span>
            <ArrowRight className="w-4 h-4" />
          </Link>
        </div>
      </section>
    </div>
  )
}
