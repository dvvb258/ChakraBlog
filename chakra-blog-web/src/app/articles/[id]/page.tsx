import React, { Suspense } from 'react'
import Link from 'next/link'
import Image from 'next/image'
import { notFound } from 'next/navigation'
import type { Metadata } from 'next'
import {
  Calendar,
  Clock,
  Eye,
  User,
  ArrowLeft,
  ChevronRight,
} from 'lucide-react'
import {
  getArticleById,
  getArticleNeighbors,
  getArticles,
  isExternalUrl,
  isValidUuid,
  resolveCoverImage,
  resolveSafeImageUrl,
} from '@/lib/api'
import TacticalLoader from '@/components/loading/TacticalLoader'
import BlogLogo from '@/components/layout/BlogLogo'
import MarkdownRenderer from '@/components/articles/MarkdownRenderer'
import TableOfContents from '@/components/articles/TableOfContents'
import ArticleInteractions from '@/components/articles/ArticleInteractions'
import ArticleNavigation from '@/components/articles/ArticleNavigation'
import ReadingProgressBar from '@/components/ui/ReadingProgressBar'
import { extractHeadings } from '@/lib/markdown'
import { defaultSiteConfig } from '@/config/site'
import { buildCanonicalUrl, buildSiteAlternates, getSiteConfig, toAbsoluteSiteUrl } from '@/lib/site-config'
import { serializeJsonLd } from '@/lib/structuredData'

interface PageProps {
  params: Promise<{ id: string }>
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { id } = await params
  if (!isValidUuid(id)) {
    return { title: '文章未找到' }
  }

  const config = await getSiteConfig()

  try {
    const article = await getArticleById(id)
    if (!article) return { title: '文章未找到' }

    const canonicalUrl = buildCanonicalUrl(config, `/articles/${article.id}`)

    return {
      title: article.title,
      description: article.summary,
      keywords: article.tags,
      alternates: buildSiteAlternates(config, `/articles/${article.id}`),
      openGraph: {
        title: article.title,
        description: article.summary,
        type: 'article',
        locale: 'zh_CN',
        siteName: config.siteName,
        url: canonicalUrl,
        publishedTime: article.publishedAt || article.createdAt,
        authors: [article.author || config.name],
        images: [{ url: toAbsoluteSiteUrl(config, resolveCoverImage(article.coverImage)) }],
      },
    }
  } catch {
    return { title: '文章详情' }
  }
}

async function ArticleRecommendationsAsync({ id }: { id: string }) {
  try {
    const recentRes = await getArticles({ pageSize: 4 })
    const otherArticles = (recentRes.items || []).filter((a) => String(a.id) !== String(id)).slice(0, 2)

    if (otherArticles.length === 0) return null

    return (
      <section className="mt-12">
        <h3 className="text-lg font-bold tracking-tight text-theme-text mb-4">
          继续阅读
        </h3>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {otherArticles.map((item) => (
            <Link
              key={item.id}
              href={`/articles/${item.id}`}
              className="group flex gap-4 p-4 bg-theme-surface rounded-lg border border-theme-border/80 hover:border-theme-primary/50 transition-colors"
            >
              {item.hasCover && (
                <div className="relative w-24 h-16 rounded-md overflow-hidden bg-theme-surface-hover flex-shrink-0">
                  <Image
                    src={resolveCoverImage(item.coverImage)}
                    alt={item.title}
                    fill
                    unoptimized={isExternalUrl(resolveCoverImage(item.coverImage))}
                    className="object-cover"
                    sizes="96px"
                  />
                </div>
              )}
              <div className="flex-1 flex flex-col justify-between min-w-0 gap-1.5">
                <h4 className="font-editorial text-sm font-semibold text-theme-text group-hover:text-theme-primary transition-colors line-clamp-2 leading-snug">
                  {item.title}
                </h4>
                <div className="flex items-center gap-2 text-xs font-mono text-theme-muted">
                  <span>{item.createdAt}</span>
                  <span>{item.readTime}</span>
                </div>
              </div>
            </Link>
          ))}
        </div>
      </section>
    )
  } catch {
    return null
  }
}

async function ArticleMainContentAsync({ id }: { id: string }) {
  const [config, article, neighbors] = await Promise.all([
    getSiteConfig(),
    getArticleById(id),
    getArticleNeighbors(id),
  ])

  if (!article) {
    notFound()
  }

  const tocItems = extractHeadings(article.content)
  const canonicalUrl = buildCanonicalUrl(config, `/articles/${article.id}`)

  const articleJsonLd = {
    '@context': 'https://schema.org',
    '@type': 'BlogPosting',
    headline: article.title,
    description: article.summary,
    url: canonicalUrl,
    mainEntityOfPage: {
      '@type': 'WebPage',
      '@id': canonicalUrl,
    },
    image: toAbsoluteSiteUrl(config, resolveCoverImage(article.coverImage)),
    datePublished: article.publishedAt || article.createdAt,
    author: {
      '@type': 'Person',
      name: article.author || config.name,
    },
    publisher: {
      '@type': 'Organization',
      name: config.name,
      logo: {
        '@type': 'ImageObject',
        url: toAbsoluteSiteUrl(config, resolveSafeImageUrl(config.avatar, defaultSiteConfig.avatar)),
      },
    },
  }

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: serializeJsonLd(articleJsonLd) }}
      />
      <div className={tocItems.length > 0 ? 'flex flex-col xl:flex-row xl:items-start gap-8' : ''}>
        <article className="w-full min-w-0 flex-1 bg-theme-surface rounded-lg border border-theme-border/80 overflow-hidden">
          {article.hasCover ? (
            <div className="relative w-full h-64 sm:h-80 md:h-96 bg-theme-surface-hover">
              <Image
                src={resolveCoverImage(article.coverImage)}
                alt={article.title}
                fill
                priority
                unoptimized={isExternalUrl(resolveCoverImage(article.coverImage))}
                className="object-cover object-center"
                sizes="(max-width: 1200px) 100vw, 1024px"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/30 to-transparent" />
              <div className="absolute bottom-0 left-0 right-0 p-6 sm:p-8 text-white">
                <div className="flex flex-wrap items-center gap-2 mb-3">
                  <Link
                    href={`/articles?category=${article.category}`}
                    className="px-2 py-0.5 bg-theme-primary text-theme-primary-ink hover:bg-theme-primary-hover text-xs font-mono font-medium rounded-md transition-colors"
                  >
                    {article.categoryName}
                  </Link>
                  {article.tags?.map((tag, idx) => (
                    <Link
                      key={idx}
                      href={`/articles?tag=${encodeURIComponent(tag)}`}
                      className="px-2 py-0.5 bg-black/40 hover:bg-theme-primary text-white/90 hover:text-theme-primary-ink text-xs font-mono rounded-md transition-colors"
                    >
                      #{tag}
                    </Link>
                  ))}
                </div>
                <h1 className="font-editorial text-2xl sm:text-3xl md:text-4xl font-bold tracking-tight leading-tight">
                  {article.title}
                </h1>
                <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-white/85 font-mono">
                  <span className="inline-flex items-center gap-1"><Calendar className="w-3.5 h-3.5 opacity-80" />{article.createdAt}</span>
                  <span className="inline-flex items-center gap-1"><Clock className="w-3.5 h-3.5 opacity-80" />{article.readTime}</span>
                  <span className="inline-flex items-center gap-1"><Eye className="w-3.5 h-3.5 opacity-80" />{article.views} 浏览</span>
                  <span className="inline-flex items-center gap-1"><User className="w-3.5 h-3.5 opacity-80" />{article.author}</span>
                </div>
              </div>
            </div>
          ) : (
            <header className="px-6 sm:px-10 md:px-12 pt-8 sm:pt-10 pb-6 border-b border-theme-border/60 space-y-4">
              <div className="flex flex-wrap items-center gap-2">
                <Link
                  href={`/articles?category=${article.category}`}
                  className="px-2 py-0.5 bg-theme-primary/10 text-theme-primary hover:bg-theme-primary/15 text-xs font-mono font-medium rounded-md transition-colors"
                >
                  {article.categoryName}
                </Link>
                {article.tags?.map((tag) => (
                  <Link
                    key={tag}
                    href={`/articles?tag=${encodeURIComponent(tag)}`}
                    className="text-xs font-mono text-theme-muted hover:text-theme-primary transition-colors"
                  >
                    #{tag}
                  </Link>
                ))}
              </div>

              <h1 className="font-editorial text-2xl sm:text-3xl font-bold tracking-tight text-theme-text leading-tight">
                {article.title}
              </h1>

              <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-theme-muted font-mono">
                <span className="inline-flex items-center gap-1"><Calendar className="w-3.5 h-3.5 text-theme-primary" />{article.createdAt}</span>
                <span className="inline-flex items-center gap-1"><Clock className="w-3.5 h-3.5 text-theme-primary" />{article.readTime}</span>
                <span className="inline-flex items-center gap-1"><Eye className="w-3.5 h-3.5" />{article.views} 浏览</span>
                <span className="inline-flex items-center gap-1"><User className="w-3.5 h-3.5" />{article.author}</span>
              </div>
            </header>
          )}

          <div className="p-6 sm:p-10 md:p-12">
            {article.summary && (
              <div className="pl-4 py-1 border-l-2 border-theme-primary/70 mb-8 text-theme-muted text-sm sm:text-base leading-relaxed">
                {article.summary}
              </div>
            )}

            {tocItems.length > 0 && (
              <TableOfContents items={tocItems} mode="mobile" />
            )}

            <div className="min-w-0">
              <MarkdownRenderer content={article.content} />

              <ArticleInteractions
                key={article.id}
                articleId={article.id}
                title={article.title}
              />

              <ArticleNavigation prevArticle={neighbors.prev} nextArticle={neighbors.next} />

              <div className="mt-10 p-5 bg-theme-surface-hover/55 rounded-lg border border-theme-border/70 flex flex-col sm:flex-row items-center gap-4">
                <BlogLogo className="w-11 h-11 shrink-0 rounded-lg" />
                <div className="text-center sm:text-left flex-1">
                  <div className="flex items-center justify-center sm:justify-start gap-2">
                    <h4 className="font-semibold text-theme-text text-sm">{config.name}</h4>
                    <span className="text-[11px] font-mono text-theme-muted">
                      {config.authorSubtitle}
                    </span>
                  </div>
                  <p className="text-xs text-theme-muted mt-1 leading-relaxed">{config.authorIntro}</p>
                </div>
                <Link
                  href="/about"
                  className="px-3.5 py-1.5 bg-theme-surface hover:border-theme-primary/60 text-theme-text hover:text-theme-primary text-xs font-medium rounded-lg border border-theme-border/80 transition-colors flex-shrink-0"
                >
                  关于
                </Link>
              </div>
            </div>
          </div>
        </article>

        {/* Sticky sidebar TOC inside grid/flex layout (>= 1280px, never clipped) */}
        {tocItems.length > 0 && (
          <aside className="hidden xl:block w-64 shrink-0 sticky top-24">
            <TableOfContents items={tocItems} mode="desktop" />
          </aside>
        )}
      </div>
    </>
  )
}

export default async function ArticleDetailPage({ params }: PageProps) {
  const { id } = await params
  if (!isValidUuid(id)) {
    notFound()
  }

  return (
    <>
      <ReadingProgressBar />

      <div className="relative max-w-5xl xl:max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-12">
        <nav className="flex items-center gap-2 text-xs text-theme-muted font-mono mb-6">
          <Link href="/" className="hover:text-theme-primary transition-colors">
            首页
          </Link>
          <ChevronRight className="w-3.5 h-3.5 opacity-50" />
          <Link href="/articles" className="hover:text-theme-primary transition-colors">
            文章
          </Link>
          <ChevronRight className="w-3.5 h-3.5 opacity-50" />
          <span className="text-theme-text/80 truncate max-w-xs sm:max-w-md">
            正文
          </span>
        </nav>

        <Suspense
          fallback={
            <TacticalLoader
              title="加载中"
              subtitle="正在读取文章内容..."
              mode="inline"
            />
          }
        >
          <ArticleMainContentAsync id={id} />
        </Suspense>

        <Suspense fallback={null}>
          <ArticleRecommendationsAsync id={id} />
        </Suspense>

        <div className="mt-10 text-center">
          <Link
            href="/articles"
            className="inline-flex items-center gap-2 px-4 py-2 bg-theme-surface hover:border-theme-primary/60 text-theme-text hover:text-theme-primary rounded-lg font-medium text-xs border border-theme-border/80 transition-colors"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>返回文章列表</span>
          </Link>
        </div>
      </div>
    </>
  )
}
