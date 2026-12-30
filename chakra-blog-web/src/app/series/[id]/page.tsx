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
      <div className="bg-theme-surface rounded-2xl border border-theme-border/80 overflow-hidden mb-8">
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
            <div className="absolute inset-0 bg-gradient-to-t from-slate-950/80 via-slate-950/25 to-transparent" />
            <div className="absolute bottom-6 left-6 right-6 text-white space-y-2">
              <div className="font-mono text-xs text-slate-200">更新于 {series.updatedAt}</div>
              <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight">{series.title}</h1>
              <p className="text-sm text-slate-200 max-w-2xl">{series.description}</p>
            </div>
          </div>
        ) : (
          <div className="p-6 sm:p-8 space-y-3">
            <div className="flex flex-wrap items-center gap-3 text-xs font-mono text-theme-muted">
              <span className="inline-flex items-center gap-2 text-theme-text/85 font-medium">
                <span
                  className="w-2 h-2 rounded-full bg-theme-primary shrink-0"
                  style={series.theme ? { backgroundColor: series.theme } : undefined}
                  aria-hidden="true"
                />
                <span>专栏</span>
              </span>
              <span>共 {series.articles?.length || 0} 篇</span>
              <span>更新于 {series.updatedAt}</span>
              {series.author && <span>{series.author}</span>}
            </div>
            <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-theme-text">
              {series.title}
            </h1>
            <p className="text-sm text-theme-muted max-w-2xl leading-relaxed">
              {series.description}
            </p>
          </div>
        )}
      </div>

      <div className="divide-y divide-theme-border/70 border-y border-theme-border/70">
        {series.articles?.map((art, idx) => (
          <Link
            key={art.id}
            href={`/articles/${art.id}`}
            className="group flex flex-col sm:flex-row sm:items-center justify-between gap-2 -mx-3 px-3 py-4 rounded-xl hover:bg-theme-surface-hover/55 transition-colors"
          >
            <div className="flex items-baseline gap-3 min-w-0">
              <span className="text-xs font-mono tabular-nums text-theme-muted shrink-0 w-7">
                {String(idx + 1).padStart(2, '0')}
              </span>
              <h3 className="font-display text-base font-bold text-theme-text group-hover:text-theme-primary transition-colors truncate">
                {art.title}
              </h3>
            </div>
            <div className="flex items-center gap-3 text-xs font-mono text-theme-muted shrink-0 pl-10 sm:pl-0">
              <span>{art.createdAt}</span>
              <span>{art.readTime}</span>
              <ArrowRight className="w-3.5 h-3.5 text-theme-muted/60 group-hover:text-theme-primary transition-colors" />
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
      <nav className="flex items-center gap-2 text-xs text-theme-muted font-mono mb-6">
        <Link href="/" className="hover:text-theme-primary transition-colors">
          首页
        </Link>
        <ChevronRight className="w-3.5 h-3.5 opacity-50" />
        <Link href="/series" className="hover:text-theme-primary transition-colors">
          专题专栏
        </Link>
        <ChevronRight className="w-3.5 h-3.5 opacity-50" />
        <span className="text-theme-text/80 truncate max-w-xs">专栏详情</span>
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
          className="inline-flex items-center gap-2 px-5 py-2.5 bg-theme-surface hover:border-theme-primary/60 text-theme-text hover:text-theme-primary rounded-full font-medium text-xs border border-theme-border/80 transition-colors"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>返回全部专栏列表</span>
        </Link>
      </div>
    </div>
  )
}
