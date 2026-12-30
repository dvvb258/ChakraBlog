'use client'

import React, { useState, useEffect, useRef, useCallback } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { Search, Loader2, X, ArrowRight, BookOpen, Clock } from 'lucide-react'
import { getArticles } from '@/lib/api'
import { formatReadingTime } from '@/lib/reading'
import { Article } from '@/types'

interface GlobalSearchModalProps {
  isOpen: boolean
  onClose: () => void
}

export default function GlobalSearchModal({ isOpen, onClose }: GlobalSearchModalProps) {
  const router = useRouter()
  const [query, setQuery] = useState('')
  const [results, setResults] = useState<Article[]>([])
  const [loading, setLoading] = useState(false)
  const [selectedIndex, setSelectedIndex] = useState(0)

  const dialogRef = useRef<HTMLDivElement>(null)
  const inputRef = useRef<HTMLInputElement>(null)
  const resultsContainerRef = useRef<HTMLDivElement>(null)
  const lastFocusedRef = useRef<HTMLElement | null>(null)
  const searchSeqRef = useRef<number>(0)

  // Save/restore focus, lock background scroll, and reset search state when toggled
  useEffect(() => {
    if (!isOpen) {
      searchSeqRef.current++
      document.body.style.overflow = ''
      setQuery('')
      setResults([])
      setSelectedIndex(0)
      setLoading(false)
      if (lastFocusedRef.current && typeof lastFocusedRef.current.focus === 'function') {
        lastFocusedRef.current.focus()
        lastFocusedRef.current = null
      }
      return
    }

    lastFocusedRef.current = document.activeElement as HTMLElement | null
    document.body.style.overflow = 'hidden'
    const focusTimer = setTimeout(() => inputRef.current?.focus(), 40)
    return () => {
      clearTimeout(focusTimer)
      document.body.style.overflow = ''
    }
  }, [isOpen])

  // Fetch default recommendations or debounced keyword matches with race protection
  useEffect(() => {
    if (!isOpen) return

    let cancelled = false
    const trimmed = query.trim()
    const seq = ++searchSeqRef.current
    setLoading(true)

    const isStale = () => cancelled || searchSeqRef.current !== seq

    const runSearch = () => {
      const request = trimmed
        ? getArticles({ keyword: trimmed, pageSize: 8 })
        : getArticles({ pageSize: 5, sortBy: 'latest' })

      request
        .then((res) => {
          if (isStale()) return
          setResults(res.items || [])
          setSelectedIndex(0)
        })
        .catch(() => {
          if (isStale()) return
          setResults([])
        })
        .finally(() => {
          if (isStale()) return
          setLoading(false)
        })
    }

    if (!trimmed) {
      runSearch()
      return () => {
        cancelled = true
      }
    }

    const timer = setTimeout(runSearch, 250)
    return () => {
      cancelled = true
      clearTimeout(timer)
    }
  }, [query, isOpen])

  const navigateToArticle = useCallback(
    (article: Article) => {
      onClose()
      router.push(`/articles/${article.id}`)
    },
    [onClose, router]
  )

  // Keyboard navigation and focus trap inside modal
  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Escape') {
      e.preventDefault()
      onClose()
      return
    }

    if (e.key === 'Tab' && dialogRef.current) {
      const focusable = Array.from(
        dialogRef.current.querySelectorAll<HTMLElement>(
          'a[href], button:not([disabled]), input:not([disabled]), [tabindex]:not([tabindex="-1"])'
        )
      )
      if (focusable.length === 0) return
      const first = focusable[0]
      const last = focusable[focusable.length - 1]
      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault()
        last.focus()
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault()
        first.focus()
      }
      return
    }

    if (e.key === 'ArrowDown') {
      e.preventDefault()
      if (results.length > 0) {
        setSelectedIndex((prev) => (prev + 1) % results.length)
      }
    } else if (e.key === 'ArrowUp') {
      e.preventDefault()
      if (results.length > 0) {
        setSelectedIndex((prev) => (prev - 1 + results.length) % results.length)
      }
    } else if (e.key === 'Enter' && document.activeElement === inputRef.current) {
      e.preventDefault()
      if (results[selectedIndex]) {
        navigateToArticle(results[selectedIndex])
      }
    }
  }

  // Keep selected result visible in scroll viewport
  useEffect(() => {
    if (resultsContainerRef.current) {
      const activeEl = resultsContainerRef.current.querySelector(`[data-index="${selectedIndex}"]`)
      if (activeEl) {
        activeEl.scrollIntoView({ block: 'nearest' })
      }
    }
  }, [selectedIndex])

  if (!isOpen) return null

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="全局文章搜索"
      className="fixed inset-0 z-50 flex items-start justify-center pt-16 sm:pt-24 px-4 bg-black/55"
      onClick={onClose}
    >
      <div
        ref={dialogRef}
        className="relative w-full max-w-2xl bg-theme-surface border border-theme-border rounded-xl shadow-paper-hover overflow-hidden flex flex-col max-h-[80vh]"
        onClick={(e) => e.stopPropagation()}
        onKeyDown={handleKeyDown}
      >
        {/* Search input header */}
        <div className="flex items-center px-4 py-3.5 border-b border-theme-border/80 bg-theme-surface">
          <Search className="w-5 h-5 text-theme-primary shrink-0 mr-3" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="搜索全站文章标题、内容关键词..."
            className="flex-1 bg-transparent text-theme-text placeholder-theme-muted/80 text-sm sm:text-base outline-none border-none focus:ring-0"
          />

          {loading ? (
            <Loader2 className="w-4 h-4 text-theme-primary animate-spin shrink-0 ml-2" />
          ) : query ? (
            <button
              type="button"
              onClick={() => {
                setQuery('')
                inputRef.current?.focus()
              }}
              className="p-1 rounded-full text-theme-muted hover:text-theme-text hover:bg-theme-surface-hover shrink-0 ml-1 transition-colors cursor-pointer"
              aria-label="清空搜索"
            >
              <X className="w-4 h-4" />
            </button>
          ) : null}

          <button
            type="button"
            onClick={onClose}
            className="hidden sm:inline-flex items-center ml-2 px-2 py-0.5 text-[11px] font-mono text-theme-muted hover:text-theme-text bg-theme-surface-hover border border-theme-border/80 rounded-md cursor-pointer transition-colors"
          >
            ESC
          </button>
        </div>

        {/* Search results / latest recommendations */}
        <div ref={resultsContainerRef} className="overflow-y-auto p-2 sm:p-3">
          {results.length > 0 ? (
            <>
              <div className="px-3 py-1.5 text-xs font-medium text-theme-muted flex items-center justify-between">
                <span>{query.trim() ? `搜索结果 (${results.length})` : '最新发布推荐'}</span>
                <span className="hidden sm:inline text-[11px] text-theme-muted/80">↑ ↓ 选择，Enter 打开</span>
              </div>
              <ul className="space-y-1 mt-1">
                {results.map((article, idx) => {
                  const isSelected = idx === selectedIndex
                  return (
                    <li key={article.id}>
                      <button
                        type="button"
                        data-index={idx}
                        onClick={() => navigateToArticle(article)}
                        onMouseEnter={() => setSelectedIndex(idx)}
                        className={`w-full text-left p-3 rounded-lg transition-colors flex items-start justify-between gap-3 cursor-pointer ${
                          isSelected
                            ? 'bg-theme-primary text-theme-primary-ink'
                            : 'hover:bg-theme-surface-hover text-theme-text'
                        }`}
                      >
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2 mb-1">
                            {article.categoryName && (
                              <span
                                className={`text-[11px] px-1.5 py-0.5 rounded font-medium shrink-0 ${
                                  isSelected
                                    ? 'bg-theme-primary-ink/15 text-theme-primary-ink'
                                    : 'bg-theme-surface-hover text-theme-primary border border-theme-border/70'
                                }`}
                              >
                                {article.categoryName}
                              </span>
                            )}
                            <h4 className="font-semibold text-sm truncate">{article.title}</h4>
                          </div>

                          {article.summary && (
                            <p
                              className={`text-xs line-clamp-1 ${
                                isSelected ? 'text-theme-primary-ink/80' : 'text-theme-muted'
                              }`}
                            >
                              {article.summary}
                            </p>
                          )}
                        </div>

                        <div className="shrink-0 flex items-center gap-2 text-xs pt-0.5">
                          {article.readingTime ? (
                            <span
                              className={`hidden sm:inline-flex items-center gap-1 font-mono text-[11px] ${
                                isSelected ? 'text-theme-primary-ink/75' : 'text-theme-muted'
                              }`}
                            >
                              <Clock className="w-3 h-3" />
                              {formatReadingTime(article.readingTime)}
                            </span>
                          ) : null}
                          <ArrowRight
                            className={`w-4 h-4 transition-transform ${
                              isSelected ? 'text-theme-primary-ink translate-x-0.5' : 'text-theme-muted'
                            }`}
                          />
                        </div>
                      </button>
                    </li>
                  )
                })}
              </ul>
            </>
          ) : !loading ? (
            <div className="py-12 px-4 text-center">
              <BookOpen className="w-10 h-10 text-theme-muted/50 mx-auto mb-3" />
              <p className="text-sm font-medium text-theme-text">
                {query.trim() ? `未找到与 “${query}” 相关的文章` : '暂无文章数据'}
              </p>
              <p className="text-xs text-theme-muted mt-1">请尝试更换关键词，或者搜索分类/技术标签</p>
            </div>
          ) : null}
        </div>

        {/* Shortcut hint bar */}
        <div className="px-4 py-2.5 border-t border-theme-border/60 bg-theme-surface-hover/50 text-[11px] text-theme-muted flex items-center justify-between">
          <div className="flex items-center gap-3">
            <span className="flex items-center gap-1">
              <kbd className="px-1.5 py-0.5 bg-theme-surface border border-theme-border/80 rounded font-mono">
                ↑
              </kbd>
              <kbd className="px-1.5 py-0.5 bg-theme-surface border border-theme-border/80 rounded font-mono">
                ↓
              </kbd>
              <span>选择</span>
            </span>
            <span className="flex items-center gap-1">
              <kbd className="px-1.5 py-0.5 bg-theme-surface border border-theme-border/80 rounded font-mono">
                ↵
              </kbd>
              <span>打开</span>
            </span>
            <span className="flex items-center gap-1">
              <kbd className="px-1.5 py-0.5 bg-theme-surface border border-theme-border/80 rounded font-mono">
                ESC
              </kbd>
              <span>关闭</span>
            </span>
          </div>

          <Link
            href="/articles"
            onClick={onClose}
            className="hover:text-theme-primary transition-colors flex items-center gap-1"
          >
            <span>进入文章列表页</span>
            <ArrowRight className="w-3 h-3" />
          </Link>
        </div>
      </div>
    </div>
  )
}
