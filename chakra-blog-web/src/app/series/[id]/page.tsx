import React, { Suspense } from 'react'
import Link from 'next/link'
import Image from 'next/image'
import { notFound } from 'next/navigation'
import type { Metadata } from 'next'
import { getSeriesById, isExternalUrl, isValidUuid } from '@/lib/api'
import { buildCanonicalUrl, buildSiteAlternates, getSiteConfig } from '@/lib/site-config'
import TacticalLoader from '@/components/loading/TacticalLoader'
import { ArrowRight, ArrowLeft, ChevronRight } from 'lucide-react'

interface PageProps {
  params: Promise<{ id: string }>
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { id } = await params
  if (!isValidUuid(id)) {
    return { title: '专栏未找到' }
  }

  const config = await getSiteConfig()

  try {
    const series = await getSeriesById(id)
    if (!series) return { title: '专栏未找到' }

    const canonicalUrl = buildCanonicalUrl(config, `/series/${series.id}`)

    return {
      title: `${series.title} · 专题专栏`,
      description: series.description,
      alternates: buildSiteAlternates(config, `/series/${series.id}`),
      openGraph: {
        title: series.title,
        description: series.description,
        type: 'website',
        locale: 'zh_CN',
        siteName: config.siteName,
        url: canonicalUrl,
        images: [{ url: series.coverImage }],
      },
    }
  } catch {
    return { title: '专题专栏详情' }
  }
}

/**
 * 核心专栏异步流式子组件
 */
async function SeriesMainContentAsync({ id }: { id: string }) {
  const series = await getSeriesById(id)

  if (!series) {
    notFound()
  }

  return (
    <div>
      <div className="bg-theme-surface rounded-xl border border-theme-border/60 overflow-hidden mb-8">
        {series.hasCover ? (
          <div className="relative w-full h-56 sm:h-64 bg-theme-surface-hover">
            <Image
              src={series.coverImage}
              alt={series.title}
              fill
              priority
              unoptimized={isExternalUrl(series.coverImage)}
              className="object-cover"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-slate-900/80 via-slate-900/30 to-transparent" />
            <div className="absolute bottom-6 left-6 right-6 text-white space-y-2">
              <div className="font-mono text-xs text-slate-200">更新于 {series.updatedAt}</div>
              <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight">{series.title}</h1>
              <p className="text-sm text-slate-200 max-w-2xl">{series.description}</p>
            </div>
          </div>
        ) : (
          <>
            <div
              className="h-1.5 w-full bg-theme-primary"
              style={series.theme ? { backgroundColor: series.theme } : undefined}
            />
            <div className="p-6 sm:p-8 space-y-2.5">
              <div className="flex flex-wrap items-center gap-3 text-xs font-mono text-slate-500 dark:text-slate-400">
                <span className="text-theme-primary font-semibold">专栏</span>
                <span>共 {series.articles?.length || 0} 篇</span>
                <span>更新于 {series.updatedAt}</span>
                {series.author && <span>{series.author}</span>}
              </div>
              <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-900 dark:text-slate-100">
                {series.title}
              </h1>
              <p className="text-sm text-slate-600 dark:text-slate-400 max-w-2xl leading-relaxed">
                {series.description}
              </p>
            </div>
          </>
        )}
      </div>

      <div className="bg-theme-surface rounded-xl border border-theme-border/60 divide-y divide-theme-border/40">
        {series.articles?.map((art, idx) => (
          <Link
            key={art.id}
            href={`/articles/${art.id}`}
            className="group flex flex-col sm:flex-row sm:items-center justify-between gap-2 px-5 py-4 hover:bg-theme-surface-hover transition-colors"
          >
            <div className="flex items-baseline gap-3 min-w-0">
              <span className="text-xs font-mono text-slate-400 shrink-0 w-7">
                {String(idx + 1).padStart(2, '0')}
              </span>
              <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100 group-hover:text-theme-primary transition-colors truncate">
                {art.title}
              </h3>
            </div>
            <div className="flex items-center gap-3 text-xs font-mono text-slate-500 dark:text-slate-400 shrink-0 pl-10 sm:pl-0">
              <span>{art.createdAt}</span>
              <span>{art.readTime}</span>
              <ArrowRight className="w-3.5 h-3.5 text-slate-400 group-hover:text-theme-primary transition-colors" />
            </div>
          </Link>
        ))}
      </div>
    </div>
  )
}

/**
 * 流式专栏详情页
 */
export default async function SeriesDetailPage({ params }: PageProps) {
  const { id } = await params
  if (!isValidUuid(id)) {
    notFound()
  }

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-12">
      {/* 面包屑 */}
      <nav className="flex items-center gap-2 text-xs text-slate-400 dark:text-slate-500 font-mono mb-6">
        <Link href="/" className="hover:text-theme-primary transition-colors">
          首页
        </Link>
        <ChevronRight className="w-3.5 h-3.5 text-slate-300 dark:text-slate-600" />
        <Link href="/series" className="hover:text-theme-primary transition-colors">
          专题专栏
        </Link>
        <ChevronRight className="w-3.5 h-3.5 text-slate-300 dark:text-slate-600" />
        <span className="text-slate-600 dark:text-slate-300 truncate max-w-xs">专栏详情</span>
      </nav>

      {/* 专栏主体 */}
      <Suspense
        fallback={
          <TacticalLoader
            title="加载中"
            subtitle="正在读取专栏内容..."
            mode="inline"
          />
        }
      >
        <SeriesMainContentAsync id={id} />
      </Suspense>

      {/* 底部返回全部专栏 */}
      <div className="mt-10 text-center">
        <Link
          href="/series"
          className="inline-flex items-center gap-2 px-5 py-2.5 bg-theme-surface hover:bg-theme-surface-hover text-slate-700 dark:text-slate-200 hover:text-theme-primary rounded-xl font-bold text-xs border border-theme-border/60 hover:border-theme-primary transition-colors"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>返回全部专栏列表</span>
        </Link>
      </div>
    </div>
  )
}
