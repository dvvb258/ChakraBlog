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

// 说明：RootLayout 已声明 force-dynamic（用于运行期站点配置），此处无需再声明 revalidate

/**
 * 动态 SEO 元数据生成
 */
export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { id } = await params
  if (!isValidUuid(id)) {
    return { title: '文章未找到' }
  }

  // 确保站点配置已就绪（命中缓存时无额外网络开销），避免冷启动时读到默认站名/封面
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

/**
 * 底部推荐阅读异步组件
 */
async function ArticleRecommendationsAsync({ id }: { id: string }) {
  try {
    const recentRes = await getArticles({ pageSize: 4 })
    const otherArticles = (recentRes.items || []).filter((a) => String(a.id) !== String(id)).slice(0, 2)

    if (otherArticles.length === 0) return null

    return (
      <section className="mt-12">
        <h3 className="text-base font-bold text-slate-900 dark:text-slate-100 mb-4">
          继续阅读
        </h3>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {otherArticles.map((item) => (
            <Link
              key={item.id}
              href={`/articles/${item.id}`}
              className="group flex gap-4 p-4 bg-theme-surface rounded-xl border border-theme-border/60 hover:border-theme-primary transition-colors"
            >
              {item.hasCover && (
                <div className="relative w-24 h-16 rounded-lg overflow-hidden bg-theme-surface-hover flex-shrink-0 border border-theme-border/40">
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
                <h4 className="text-sm font-semibold text-slate-900 dark:text-slate-100 group-hover:text-theme-primary transition-colors line-clamp-2">
                  {item.title}
                </h4>
                <div className="flex items-center gap-2 text-xs font-mono text-slate-500 dark:text-slate-400">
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

/**
 * 核心文章正文异步流式组件
 */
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
      {/* 核心文章主卡片 */}
      <article className="w-full bg-theme-surface rounded-xl border border-theme-border/60 overflow-hidden">
        {article.hasCover ? (
          <div className="relative w-full h-64 sm:h-80 md:h-96 bg-theme-surface-hover">
            <Image
              src={resolveCoverImage(article.coverImage)}
              alt={article.title}
              fill
              priority
              unoptimized={isExternalUrl(resolveCoverImage(article.coverImage))}
              className="object-cover object-center"
              sizes="(max-width: 1200px) 100vw, 1200px"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-slate-950/85 via-slate-950/30 to-transparent" />
            <div className="absolute bottom-0 left-0 right-0 p-6 sm:p-8 text-white">
              <div className="flex flex-wrap items-center gap-2 mb-3">
                <span className="px-2.5 py-0.5 bg-theme-primary text-white text-xs font-mono font-bold rounded">
                  {article.categoryName}
                </span>
                {article.tags?.map((tag, idx) => (
                  <Link
                    key={idx}
                    href={`/articles?tag=${encodeURIComponent(tag)}`}
                    className="px-2 py-0.5 bg-black/40 hover:bg-theme-primary text-slate-100 text-xs font-mono rounded transition-colors"
                  >
                    #{tag}
                  </Link>
                ))}
              </div>
              <h1 className="text-2xl sm:text-3xl md:text-4xl font-extrabold tracking-tight leading-tight">
                {article.title}
              </h1>
              <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-200 font-mono">
                <span>{article.createdAt}</span>
                <span>{article.readTime}</span>
                <span>{article.views} 浏览</span>
                <span>{article.author}</span>
              </div>
            </div>
          </div>
        ) : (
          <header className="px-6 sm:px-10 md:px-12 pt-8 sm:pt-10 pb-6 border-b border-theme-border/50 space-y-4">
            <div className="flex flex-wrap items-center gap-2">
              <Link
                href={`/articles?category=${article.category}`}
                className="px-2.5 py-0.5 bg-theme-surface-hover text-theme-primary text-xs font-mono font-semibold rounded border border-theme-border/70"
              >
                {article.categoryName}
              </Link>
              {article.tags?.map((tag) => (
                <Link
                  key={tag}
                  href={`/articles?tag=${encodeURIComponent(tag)}`}
                  className="text-xs font-mono text-slate-500 dark:text-slate-400 hover:text-theme-primary transition-colors"
                >
                  #{tag}
                </Link>
              ))}
            </div>

            <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-900 dark:text-slate-100 leading-tight">
              {article.title}
            </h1>

            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-500 dark:text-slate-400 font-mono">
              <span className="inline-flex items-center gap-1"><Calendar className="w-3.5 h-3.5 text-theme-primary" />{article.createdAt}</span>
              <span className="inline-flex items-center gap-1"><Clock className="w-3.5 h-3.5 text-theme-primary" />{article.readTime}</span>
              <span className="inline-flex items-center gap-1"><Eye className="w-3.5 h-3.5" />{article.views} 浏览</span>
              <span className="inline-flex items-center gap-1"><User className="w-3.5 h-3.5" />{article.author}</span>
            </div>
          </header>
        )}

        {/* 正文区域 */}
        <div className="p-6 sm:p-10 md:p-12">
          {/* 导语引用框 */}
          {article.summary && (
            <div className="pl-4 py-1 border-l-2 border-theme-primary mb-8 text-slate-600 dark:text-slate-300 text-sm sm:text-base leading-relaxed">
              {article.summary}
            </div>
          )}

          {/* 移动端与小宽屏 (< 1440px) 目录折叠框 */}
          {tocItems.length > 0 && (
            <TableOfContents items={tocItems} mode="mobile" />
          )}

          {/* 正文渲染器（支持代码高亮与复制） */}
          <div className="min-w-0">
            <MarkdownRenderer content={article.content} />

            {/* 分享与阅读统计上报 */}
            <ArticleInteractions
              key={article.id}
              articleId={article.id}
              title={article.title}
            />

            {/* 上一篇 / 下一篇 翻阅卡片 */}
            <ArticleNavigation prevArticle={neighbors.prev} nextArticle={neighbors.next} />

            {/* 作者名片 */}
            <div className="mt-10 p-5 bg-theme-surface-hover/70 rounded-xl border border-theme-border flex flex-col sm:flex-row items-center gap-4">
              <BlogLogo className="w-12 h-12 shrink-0 rounded-xl" />
              <div className="text-center sm:text-left flex-1">
                <div className="flex items-center justify-center sm:justify-start gap-2">
                  <h4 className="font-bold text-slate-900 dark:text-slate-100 text-sm">{config.name}</h4>
                  <span className="text-[11px] font-mono text-slate-500 dark:text-slate-400">
                    {config.authorSubtitle}
                  </span>
                </div>
                <p className="text-xs text-slate-600 dark:text-slate-400 mt-1">{config.authorIntro}</p>
              </div>
              <Link
                href="/about"
                className="px-3.5 py-2 bg-theme-surface hover:border-theme-primary text-slate-700 dark:text-slate-200 hover:text-theme-primary text-xs font-medium rounded-lg border border-theme-border transition-colors flex-shrink-0"
              >
                关于
              </Link>
            </div>
          </div>
        </div>
      </article>

      {/* 悬浮外挂于居中文章卡片右侧留白处 (≥ 1440px 宽屏展示) */}
      {tocItems.length > 0 && (
        <div className="hidden min-[1440px]:block absolute left-[calc(100%+24px)] top-28 w-72 h-[calc(100%-140px)] pointer-events-none">
          <div className="sticky top-24 pointer-events-auto">
            <TableOfContents items={tocItems} mode="desktop" />
          </div>
        </div>
      )}
    </>
  )
}

/**
 * 流式文章详情页
 */
export default async function ArticleDetailPage({ params }: PageProps) {
  const { id } = await params
  if (!isValidUuid(id)) {
    notFound()
  }

  return (
    <>
      {/* 顶部滚动阅读进度条 */}
      <ReadingProgressBar />

      <div className="relative max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-12">
        {/* 顶部面包屑 */}
        <nav className="flex items-center gap-2 text-xs text-slate-400 dark:text-slate-500 font-mono mb-6">
          <Link href="/" className="hover:text-theme-primary transition-colors">
            首页
          </Link>
          <ChevronRight className="w-3.5 h-3.5 text-slate-300 dark:text-slate-600" />
          <Link href="/articles" className="hover:text-theme-primary transition-colors">
            文章
          </Link>
          <ChevronRight className="w-3.5 h-3.5 text-slate-300 dark:text-slate-600" />
          <span className="text-slate-600 dark:text-slate-300 truncate max-w-xs sm:max-w-md">
            文章详情
          </span>
        </nav>

        {/* 核心正文区 */}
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

        {/* 底部推荐阅读 */}
        <Suspense fallback={null}>
          <ArticleRecommendationsAsync id={id} />
        </Suspense>

        {/* 返回列表按钮 */}
        <div className="mt-10 text-center">
          <Link
            href="/articles"
            className="inline-flex items-center gap-2 px-5 py-2.5 bg-theme-surface hover:bg-theme-surface-hover text-slate-700 dark:text-slate-200 hover:text-theme-primary rounded-xl font-bold text-xs border border-theme-border/60 hover:border-theme-primary transition-colors"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>返回全部文章列表</span>
          </Link>
        </div>
      </div>
    </>
  )
}
