import React, { Suspense } from 'react'
import type { Metadata } from 'next'
import { getArticles, getCategories, isValidUuid } from '@/lib/api'
import { buildCanonicalUrl, buildSiteAlternates, getSiteConfig } from '@/lib/site-config'
import { parsePositiveInt } from '@/lib/url-safety'
import ArticleListClient from '@/components/articles/ArticleListClient'
import TacticalLoader from '@/components/loading/TacticalLoader'

const ARTICLES_DESCRIPTION = '浏览关于 .NET、架构设计、云原生与AI Agent的全部技术文章与思考。'

export async function generateMetadata(): Promise<Metadata> {
  const config = await getSiteConfig()

  return {
    title: '全部文章归档',
    description: ARTICLES_DESCRIPTION,
    alternates: buildSiteAlternates(config, '/articles'),
    openGraph: {
      type: 'website',
      locale: 'zh_CN',
      siteName: config.siteName,
      title: '全部文章归档',
      description: ARTICLES_DESCRIPTION,
      url: buildCanonicalUrl(config, '/articles'),
    },
  }
}

type ArticlesPageProps = {
  searchParams: Promise<{
    category?: string
    tag?: string
    keyword?: string
    page?: string
    sortBy?: string
  }>
}

/**
 * 文章列表数据获取与交互组件
 */
async function ArticlesContentAsync({
  searchParams,
}: {
  searchParams: Promise<{
    category?: string
    tag?: string
    keyword?: string
    page?: string
    sortBy?: string
  }>
}) {
  const resolvedParams = await searchParams
  const rawCategory = resolvedParams.category?.trim()
  const currentCategory =
    rawCategory && rawCategory !== 'all' && isValidUuid(rawCategory)
      ? rawCategory
      : 'all'
  const currentTag = resolvedParams.tag?.trim() || ''
  const currentKeyword = resolvedParams.keyword?.trim() || ''
  const currentPage = parsePositiveInt(resolvedParams.page, 1)
  const rawSort = resolvedParams.sortBy?.toLowerCase()
  const currentSortBy: 'latest' | 'views' =
    rawSort === 'views' ? 'views' : 'latest'
  const pageSize = 10
  const isFiltered = currentCategory !== 'all' || Boolean(currentTag) || Boolean(currentKeyword)

  // 并行请求：当前筛选条件下的真实文章列表、全部分类统计，以及筛选时的全站文章总数
  const [articlesRes, categories, allArticlesRes] = await Promise.all([
    getArticles({
      category: currentCategory === 'all' ? undefined : currentCategory,
      tag: currentTag || undefined,
      keyword: currentKeyword || undefined,
      page: currentPage,
      pageSize,
      sortBy: currentSortBy,
    }),
    getCategories(),
    isFiltered ? getArticles({ page: 1, pageSize: 1 }) : Promise.resolve(null),
  ])

  const allArticlesCount = allArticlesRes ? allArticlesRes.total : articlesRes.total

  return (
    <ArticleListClient
      articles={articlesRes.items}
      total={articlesRes.total}
      allArticlesCount={allArticlesCount}
      currentPage={currentPage}
      pageSize={pageSize}
      currentCategory={currentCategory}
      currentTag={currentTag}
      currentKeyword={currentKeyword}
      currentSortBy={currentSortBy}
      categories={categories}
    />
  )
}

/**
 * 文章归档列表页面
 */
export default function ArticlesPage({ searchParams }: ArticlesPageProps) {
  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 py-8 sm:py-10">
      <div className="mb-8 space-y-1.5">
        <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-slate-100 tracking-tight">
          文章
        </h1>
        <p className="text-sm text-slate-500 dark:text-slate-400">
          按时间、阅读量、分类或标签浏览全部文章。
        </p>
      </div>

      <Suspense
        fallback={
          <TacticalLoader
            mode="inline"
            title="加载中"
            subtitle="正在获取文章列表..."
          />
        }
      >
        <ArticlesContentAsync searchParams={searchParams} />
      </Suspense>
    </div>
  )
}
