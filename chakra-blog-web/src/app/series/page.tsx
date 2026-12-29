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

// 强制运行时动态获取，避免构建时因为内网不可达打包出空白页面
export const dynamic = 'force-dynamic'

/**
 * 专栏列表卡片网格异步子组件
 */
async function SeriesListContentAsync({ currentPage }: { currentPage: number }) {
  const pageSize = 10
  const { items: seriesList, total } = await getSeriesList({ page: currentPage, pageSize })
  const totalPages = Math.max(1, Math.ceil(total / pageSize))

  if (seriesList.length === 0) {
    return (
      <div className="text-center py-20 bg-theme-surface/90 rounded-3xl border border-theme-border/60 p-8 shadow-paper text-slate-400 dark:text-slate-500 text-xs font-mono space-y-4">
        <p>暂无专题专栏</p>
        {currentPage > 1 && (
          <Link
            href="/series"
            className="inline-flex items-center gap-1 px-4 py-2 rounded-xl bg-theme-primary text-white text-xs font-bold hover:bg-theme-primary-hover transition-colors"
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
            className="group flex flex-col bg-theme-surface rounded-xl border border-theme-border/60 hover:border-theme-primary transition-colors overflow-hidden"
          >
            {series.hasCover ? (
              <div className="relative w-full h-44 bg-theme-surface-hover overflow-hidden border-b border-theme-border/40">
                <Image
                  src={series.coverImage}
                  alt={series.title}
                  fill
                  unoptimized={isExternalUrl(series.coverImage)}
                  className="object-cover"
                  sizes="(max-width: 768px) 100vw, 600px"
                />
              </div>
            ) : (
              <div
                className="h-1.5 w-full bg-theme-primary"
                style={series.theme ? { backgroundColor: series.theme } : undefined}
              />
            )}

            <div className="p-6 flex-1 flex flex-col justify-between gap-5">
              <div className="space-y-2">
                <div className="flex items-center justify-between text-xs font-mono text-slate-500 dark:text-slate-400">
                  <span className="text-theme-primary font-semibold">{series.articleCount} 篇文章</span>
                  <span>更新于 {series.updatedAt}</span>
                </div>

                <h3 className="text-lg font-bold text-slate-900 dark:text-slate-100 group-hover:text-theme-primary transition-colors">
                  <Link href={`/series/${series.id}`}>{series.title}</Link>
                </h3>
                <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                  {series.description}
                </p>
              </div>

              <div className="pt-4 border-t border-theme-border/40 flex items-center justify-between">
                <span className="text-xs font-mono text-slate-400">
                  {series.author || ''}
                </span>
                <Link
                  href={`/series/${series.id}`}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-theme-primary hover:underline"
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
              className="px-3 py-2 rounded-xl bg-theme-surface border border-theme-border/60 text-slate-600 dark:text-slate-300 hover:bg-theme-surface-hover hover:text-theme-primary transition-colors flex items-center gap-1 text-xs font-bold shadow-xs"
            >
              <ChevronLeft className="w-4 h-4" />
              <span>上一页</span>
            </Link>
          ) : (
            <span className="px-3 py-2 rounded-xl bg-theme-surface border border-theme-border/60 text-slate-400 opacity-50 flex items-center gap-1 text-xs font-bold">
              <ChevronLeft className="w-4 h-4" />
              <span>上一页</span>
            </span>
          )}

          <span className="px-3 py-2 text-xs font-mono text-slate-500 dark:text-slate-400">
            第 {currentPage} / {totalPages} 页
          </span>

          {currentPage < totalPages ? (
            <Link
              href={getPageHref(currentPage + 1)}
              className="px-3 py-2 rounded-xl bg-theme-surface border border-theme-border/60 text-slate-600 dark:text-slate-300 hover:bg-theme-surface-hover hover:text-theme-primary transition-colors flex items-center gap-1 text-xs font-bold shadow-xs"
            >
              <span>下一页</span>
              <ChevronRight className="w-4 h-4" />
            </Link>
          ) : (
            <span className="px-3 py-2 rounded-xl bg-theme-surface border border-theme-border/60 text-slate-400 opacity-50 flex items-center gap-1 text-xs font-bold">
              <span>下一页</span>
              <ChevronRight className="w-4 h-4" />
            </span>
          )}
        </nav>
      )}
    </>
  )
}

/**
 * 流式专栏列表页
 */
export default async function SeriesPage({
  searchParams,
}: {
  searchParams?: Promise<{ page?: string }>
}) {
  const resolvedParams = searchParams ? await searchParams : {}
  const currentPage = parsePositiveInt(resolvedParams?.page, 1)

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 py-8 sm:py-10">
      <div className="mb-8 space-y-1.5">
        <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-slate-100 tracking-tight">
          专栏
        </h1>
        <p className="text-sm text-slate-500 dark:text-slate-400">
          按主题整理成系列的文章合集。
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
