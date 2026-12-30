'use client'

import React, { useState, useTransition, useEffect } from 'react'
import { useRouter } from 'next/navigation'
import ArticleCard from '@/components/articles/ArticleCard'
import { Search, X, ChevronLeft, ChevronRight, FileQuestion } from 'lucide-react'
import { CATEGORIES } from '@/config/site'
import { Article, Category } from '@/types'

interface ArticleListClientProps {
  articles: Article[]
  total: number
  allArticlesCount?: number
  currentPage: number
  pageSize: number
  currentCategory: string
  currentTag?: string
  currentKeyword: string
  currentSortBy?: 'latest' | 'views'
  categories?: Category[]
  categoryCounts?: Record<string, number>
}

type SortOption = 'latest' | 'views'

export default function ArticleListClient({
  articles = [],
  total = 0,
  allArticlesCount,
  currentPage = 1,
  pageSize = 10,
  currentCategory = 'all',
  currentTag = '',
  currentKeyword = '',
  currentSortBy = 'latest',
  categories,
  categoryCounts = {},
}: ArticleListClientProps) {
  const router = useRouter()
  const [isPending, startTransition] = useTransition()
  const [search, setSearch] = useState<string>(currentKeyword)
  const [sortBy, setSortBy] = useState<SortOption>(currentSortBy)
  const resolvedAllCount = allArticlesCount ?? total

  const categoryList: Category[] = categories && categories.length > 0
    ? [{ key: 'all', label: '全部文章', icon: 'Sparkles', count: resolvedAllCount }, ...categories.filter(c => c.key !== 'all')]
    : CATEGORIES

  // 同步外部 keyword 与 sortBy 变化
  useEffect(() => {
    setSearch(currentKeyword)
  }, [currentKeyword])

  useEffect(() => {
    setSortBy(currentSortBy)
  }, [currentSortBy])

  // 后端接口已按置顶及多维排序完整处理，直接渲染服务端分页结果
  const sortedArticles = articles

  // 总页数（基于后端的真实 total）
  const totalPages = Math.max(1, Math.ceil(total / pageSize))

  // 更新路由参数辅助函数
  const updateQuery = (
    newCategory?: string,
    newKeyword?: string,
    newPage?: number,
    newSort?: SortOption,
    newTag?: string
  ) => {
    const params = new URLSearchParams()
    const targetCat = newCategory !== undefined ? newCategory : currentCategory
    const targetTag = newTag !== undefined ? newTag : currentTag
    const targetKw = newKeyword !== undefined ? newKeyword : currentKeyword
    const targetPage = newPage !== undefined ? newPage : 1
    const targetSort = newSort !== undefined ? newSort : sortBy

    if (targetCat && targetCat !== 'all') {
      params.set('category', targetCat)
    }
    if (targetTag && targetTag.trim()) {
      params.set('tag', targetTag.trim())
    }
    if (targetKw && targetKw.trim()) {
      params.set('keyword', targetKw.trim())
    }
    if (targetPage > 1) {
      params.set('page', String(targetPage))
    }
    if (targetSort && targetSort !== 'latest') {
      params.set('sortBy', targetSort)
    }

    const qs = params.toString()
    startTransition(() => {
      router.push(`/articles${qs ? `?${qs}` : ''}`)
    })
  }

  // 切换排序方式
  const handleSortChange = (key: SortOption) => {
    setSortBy(key)
    updateQuery(undefined, undefined, 1, key)
  }

  // 切换分类
  const handleCategoryChange = (key: string) => {
    updateQuery(key, undefined, 1)
  }

  // 提交搜索
  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    updateQuery(undefined, search, 1)
  }

  // 清空搜索
  const handleClearSearch = () => {
    setSearch('')
    updateQuery(undefined, '', 1)
  }

  // 翻页
  const handlePageChange = (page: number) => {
    updateQuery(undefined, undefined, page)
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  // 重置所有条件
  const handleResetAll = () => {
    setSearch('')
    setSortBy('latest')
    updateQuery('all', '', 1, 'latest', '')
  }

  return (
    <div>
      {/* 搜索与分类导航栏 */}
      <div className="bg-theme-surface rounded-2xl border border-theme-border/80 p-4 mb-6 flex flex-col gap-3">
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-4">
          {/* 分类标签组 */}
          <div className="flex flex-wrap items-center gap-1.5">
            {categoryList.map((cat) => {
              const isCurrentCat = (cat.key === 'all' && currentCategory === 'all') || currentCategory === cat.key
              const count = cat.key === 'all' ? resolvedAllCount : (cat.count ?? categoryCounts[cat.key] ?? 0)
              return (
                <button
                  key={cat.key}
                  onClick={() => handleCategoryChange(cat.key)}
                  className={`px-3 py-1.5 rounded-full text-xs font-medium transition-colors cursor-pointer flex items-center gap-1.5 ${
                    isCurrentCat
                      ? 'bg-theme-primary text-theme-primary-ink'
                      : 'bg-theme-surface-hover/70 text-theme-text/80 hover:text-theme-primary hover:bg-theme-surface-hover'
                  }`}
                >
                  <span>{cat.label}</span>
                  <span
                    className={`text-[10px] font-mono tabular-nums ${
                      isCurrentCat ? 'text-theme-primary-ink/80' : 'text-theme-muted'
                    }`}
                  >
                    {count}
                  </span>
                </button>
              )
            })}
          </div>

          {/* 搜索输入框与排序选择 */}
          <div className="flex items-center gap-2">
            <form onSubmit={handleSearchSubmit} className="relative flex-1 sm:w-64">
              <Search className="w-4 h-4 text-theme-muted absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="搜索标题、关键词..."
                aria-label="搜索文章标题与关键词"
                className="w-full pl-9 pr-8 py-2 text-xs rounded-full bg-theme-bg border border-theme-border/80 focus:outline-none focus:border-theme-primary text-theme-text placeholder-theme-muted/80 transition-colors font-sans"
              />
              {search && (
                <button
                  type="button"
                  onClick={handleClearSearch}
                  aria-label="清空搜索内容"
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-theme-muted hover:text-theme-text cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </form>

            {/* 排序按钮 */}
            <div className="flex items-center bg-theme-bg rounded-full border border-theme-border/80 p-0.5">
              {(['latest', 'views'] as const).map((key) => {
                const label = key === 'latest' ? '最新' : '最热'
                return (
                  <button
                    key={key}
                    onClick={() => handleSortChange(key)}
                    className={`px-3 py-1.5 text-[11px] font-medium rounded-full transition-colors cursor-pointer ${
                      sortBy === key
                        ? 'bg-theme-surface text-theme-primary font-semibold'
                        : 'text-theme-muted hover:text-theme-text'
                    }`}
                  >
                    {label}
                  </button>
                )
              })}
            </div>
          </div>
        </div>

        {/* 检索结果统计 */}
        <div className="pt-3 border-t border-theme-border/60 flex flex-wrap items-center justify-between gap-2 text-xs font-mono">
          <span className="text-theme-muted flex items-center gap-2">
            {isPending && <span className="text-theme-primary">加载中…</span>}
            <span>文章目录</span>
            {currentTag && (
              <button
                type="button"
                onClick={() => updateQuery(undefined, undefined, 1, undefined, '')}
                className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-theme-primary/10 text-theme-primary hover:bg-theme-primary/15 cursor-pointer"
                aria-label="清除标签筛选"
              >
                <span>#{currentTag}</span>
                <X className="w-3 h-3" />
              </button>
            )}
          </span>
          <div className="text-[11px] text-theme-muted">
            共找到 <strong className="text-theme-primary font-semibold">{total}</strong> 篇文章
          </div>
        </div>
      </div>

      {/* 文章卡片网格 */}
      {sortedArticles.length > 0 ? (
        <>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {sortedArticles.map((article) => (
              <ArticleCard key={article.id} article={article} />
            ))}
          </div>

          {/* 分页控制栏 (智能折叠防移动端溢出) */}
          {totalPages > 1 && (
            <div className="mt-12 flex flex-wrap items-center justify-center gap-1.5 sm:gap-2">
              <button
                onClick={() => handlePageChange(Math.max(1, currentPage - 1))}
                disabled={currentPage === 1 || isPending}
                aria-label="上一页"
                className="px-4 py-2 rounded-full bg-theme-surface border border-theme-border/80 text-theme-text disabled:opacity-40 disabled:cursor-not-allowed hover:border-theme-primary/60 hover:text-theme-primary transition-colors flex items-center gap-1 text-xs font-medium cursor-pointer"
              >
                <ChevronLeft className="w-4 h-4" />
                <span className="hidden sm:inline">上一页</span>
              </button>

              {/* 动态计算精简页码列表 */}
              {(() => {
                const pages: (number | string)[] = []
                if (totalPages <= 7) {
                  for (let i = 1; i <= totalPages; i++) pages.push(i)
                } else {
                  pages.push(1)
                  if (currentPage > 3) pages.push('ellipsis-left')
                  
                  const start = Math.max(2, currentPage - 1)
                  const end = Math.min(totalPages - 1, currentPage + 1)
                  for (let i = start; i <= end; i++) {
                    pages.push(i)
                  }
                  
                  if (currentPage < totalPages - 2) pages.push('ellipsis-right')
                  pages.push(totalPages)
                }

                return pages.map((p, idx) => {
                  if (typeof p === 'string') {
                    return (
                      <span
                        key={`${p}-${idx}`}
                        className="w-8 h-8 sm:w-9 sm:h-9 flex items-center justify-center text-xs font-mono text-theme-muted select-none"
                      >
                        …
                      </span>
                    )
                  }

                  const isCurrent = currentPage === p
                  return (
                    <button
                      key={p}
                      onClick={() => handlePageChange(p)}
                      disabled={isPending}
                      aria-current={isCurrent ? 'page' : undefined}
                      className={`w-8 h-8 sm:w-9 sm:h-9 rounded-full text-xs font-mono font-medium transition-colors cursor-pointer flex items-center justify-center ${
                        isCurrent
                          ? 'bg-theme-primary text-theme-primary-ink'
                          : 'bg-theme-surface hover:bg-theme-surface-hover text-theme-text border border-theme-border/80 hover:border-theme-primary/50'
                      }`}
                    >
                      {p}
                    </button>
                  )
                })
              })()}

              <button
                onClick={() => handlePageChange(Math.min(totalPages, currentPage + 1))}
                disabled={currentPage === totalPages || isPending}
                aria-label="下一页"
                className="px-4 py-2 rounded-full bg-theme-surface border border-theme-border/80 text-theme-text disabled:opacity-40 disabled:cursor-not-allowed hover:border-theme-primary/60 hover:text-theme-primary transition-colors flex items-center gap-1 text-xs font-medium cursor-pointer"
              >
                <span className="hidden sm:inline">下一页</span>
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          )}
        </>
      ) : (
        /* 空状态提示 */
        <div className="text-center py-20 bg-theme-surface rounded-2xl border border-theme-border/80 p-8 flex flex-col items-center justify-center">
          <div className="w-12 h-12 rounded-full bg-theme-surface-hover flex items-center justify-center text-theme-primary mb-2">
            <FileQuestion className="w-6 h-6" />
          </div>
          <h3 className="font-display text-lg font-bold text-theme-text mt-2">
            没有找到匹配的文章
          </h3>
          <p className="text-xs text-theme-muted mt-1 max-w-sm leading-relaxed">
            换个关键词试试，或者先清空筛选条件看看全部内容。
          </p>
          {(currentKeyword || currentTag || currentCategory !== 'all') && (
            <button
              onClick={handleResetAll}
              className="mt-5 px-5 py-2 bg-theme-primary hover:bg-theme-primary-hover text-theme-primary-ink text-xs font-medium rounded-full transition-colors cursor-pointer"
            >
              清空全部筛选条件
            </button>
          )}
        </div>
      )}
    </div>
  )
}
