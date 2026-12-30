import React, { Suspense } from 'react'
import Link from 'next/link'
import Image from 'next/image'
import type { Metadata } from 'next'
import { getSeriesList, isExternalUrl } from '@/lib/api'
import { buildCanonicalUrl, buildSiteAlternates, getSiteConfig } from '@/lib/site-config'
import { parsePositiveInt } from '@/lib/url-safety'
import TacticalLoader from '@/components/loading/TacticalLoader'
import { ArrowRight, ChevronLeft, ChevronRight } from 'lucide-react'

const SERIES_DESCRIPTION = '按体系梳理的系统性技术专题与深度实践指南。'

export async function generateMetadata(): Promise<Metadata> {
  const config = await getSiteConfig()

  return {
    title: '专题专栏',
    description: SERIES_DESCRIPTION,
    alternates: buildSiteAlternates(config, '/series'),
    openGraph: {
      type: 'website',
      locale: 'zh_CN',
      siteName: config.siteName,
      title: '专题专栏',
      description: SERIES_DESCRIPTION,
      url: buildCanonicalUrl(config, '/series'),
    },
  }
}

export const dynamic = 'force-dynamic'

async function SeriesListContentAsync({ currentPage }: { currentPage: number }) {
  const pageSize = 10
  const { items: seriesList, total } = await getSeriesList({ page: currentPage, pageSize })
  const totalPages = Math.max(1, Math.ceil(total / pageSize))

  if (seriesList.length === 0) {
    return (
      <div className="text-center py-20 bg-theme-surface rounded-2xl border border-theme-border/80 p-8 text-theme-muted text-sm space-y-4">
        <p>还没有整理出专题专栏</p>
        {currentPage > 1 && (
          <Link
            href="/series"
            className="inline-flex items-center gap-1 px-5 py-2 rounded-full bg-theme-primary text-theme-primary-ink text-xs font-medium hover:bg-theme-primary-hover transition-colors"
          >
            返回第一页
          </Link>
        )}
      </div>
    )
  }

  const getPageHref = (page: number) => (page <= 1 ? '/series' : `/series?page=${page}`)

  return (
    <>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        {seriesList.map((series) => (
          <div
            key={series.id}
            className="group flex flex-col bg-theme-surface rounded-2xl border border-theme-border/80 hover:border-theme-primary/50 transition-colors overflow-hidden"
          >
            {series.hasCover && (
              <Link
                href={`/series/${series.id}`}
                className="relative block w-full h-44 bg-theme-surface-hover overflow-hidden"
              >
                <Image
                  src={series.coverImage}
                  alt={series.title}
                  fill
                  unoptimized={isExternalUrl(series.coverImage)}
                  className="object-cover transition-transform duration-500 group-hover:scale-[1.03]"
                  sizes="(max-width: 768px) 100vw, 600px"
                />
              </Link>
            )}

            <div className="p-6 flex-1 flex flex-col justify-between gap-5">
              <div className="space-y-2">
                <div className="flex items-center justify-between text-xs font-mono text-theme-muted">
                  <span className="inline-flex items-center gap-2 font-medium text-theme-text/85">
                    <span
                      className="w-2 h-2 rounded-full bg-theme-primary shrink-0"
                      style={series.theme ? { backgroundColor: series.theme } : undefined}
                      aria-hidden="true"
                    />
                    <span>{series.articleCount} 篇文章</span>
                  </span>
                  <span>更新于 {series.updatedAt}</span>
                </div>

                <h3 className="font-display text-xl font-bold text-theme-text group-hover:text-theme-primary transition-colors leading-snug">
                  <Link href={`/series/${series.id}`}>{series.title}</Link>
                </h3>
                <p className="text-sm text-theme-muted leading-relaxed">
                  {series.description}
                </p>
              </div>

              <div className="pt-4 border-t border-theme-border/60 flex items-center justify-between">
                <span className="text-xs font-mono text-theme-muted">
                  {series.author || ''}
                </span>
                <Link
                  href={`/series/${series.id}`}
                  className="inline-flex items-center gap-1 text-xs font-medium text-theme-primary hover:underline underline-offset-4"
                >
                  <span>进入专栏</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </Link>
              </div>
            </div>
          </div>
        ))}
      </div>

      {totalPages > 1 && (
        <nav aria-label="专栏分页导航" className="mt-12 flex flex-wrap items-center justify-center gap-2">
          {currentPage > 1 ? (
            <Link
              href={getPageHref(currentPage - 1)}
              className="px-4 py-2 rounded-full bg-theme-surface border border-theme-border/80 text-theme-text hover:border-theme-primary/60 hover:text-theme-primary transition-colors flex items-center gap-1 text-xs font-medium"
            >
              <ChevronLeft className="w-4 h-4" />
              <span>上一页</span>
            </Link>
          ) : (
            <span className="px-4 py-2 rounded-full bg-theme-surface border border-theme-border/60 text-theme-muted opacity-50 flex items-center gap-1 text-xs font-medium">
              <ChevronLeft className="w-4 h-4" />
              <span>上一页</span>
            </span>
          )}

          <span className="px-3 py-2 text-xs font-mono text-theme-muted">
            第 {currentPage} / {totalPages} 页
          </span>

          {currentPage < totalPages ? (
            <Link
              href={getPageHref(currentPage + 1)}
              className="px-4 py-2 rounded-full bg-theme-surface border border-theme-border/80 text-theme-text hover:border-theme-primary/60 hover:text-theme-primary transition-colors flex items-center gap-1 text-xs font-medium"
            >
              <span>下一页</span>
              <ChevronRight className="w-4 h-4" />
            </Link>
          ) : (
            <span className="px-4 py-2 rounded-full bg-theme-surface border border-theme-border/60 text-theme-muted opacity-50 flex items-center gap-1 text-xs font-medium">
              <span>下一页</span>
              <ChevronRight className="w-4 h-4" />
            </span>
          )}
        </nav>
      )}
    </>
  )
}

export default async function SeriesPage({
  searchParams,
}: {
  searchParams?: Promise<{ page?: string }>
}) {
  const resolvedParams = searchParams ? await searchParams : {}
  const currentPage = parsePositiveInt(resolvedParams?.page, 1)

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 py-10 sm:py-12">
      <div className="mb-8 pb-4 border-b border-theme-border/80 space-y-1.5">
        <h1 className="font-display text-3xl font-bold text-theme-text tracking-tight">
          专栏
        </h1>
        <p className="text-sm text-theme-muted">
          把相关笔记收成一册，方便从头读到尾。
        </p>
      </div>

      <Suspense
        fallback={
          <TacticalLoader
            title="加载中"
            subtitle="正在获取专栏列表..."
            mode="inline"
          />
        }
      >
        <SeriesListContentAsync currentPage={currentPage} />
      </Suspense>
    </div>
  )
}
