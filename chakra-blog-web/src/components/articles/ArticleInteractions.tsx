'use client'

import React, { useState, useEffect, useRef } from 'react'
import { Share2, Check } from 'lucide-react'
import { recordArticleView } from '@/lib/api'

interface ArticleInteractionsProps {
  articleId?: string
  title?: string
}

function readStorage(storage: Storage, key: string): string | null {
  try {
    return storage.getItem(key)
  } catch {
    return null
  }
}

function writeStorage(storage: Storage, key: string, value: string): void {
  try {
    storage.setItem(key, value)
  } catch {
    // Silently ignore storage errors in restricted browser contexts.
  }
}

function removeStorage(storage: Storage, key: string): void {
  try {
    storage.removeItem(key)
  } catch {
    // Silently ignore storage errors in restricted browser contexts.
  }
}

export default function ArticleInteractions({
  articleId,
  title,
}: ArticleInteractionsProps) {
  const [copied, setCopied] = useState<boolean>(false)
  const copyTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const mountedRef = useRef<boolean>(true)

  useEffect(() => {
    if (!articleId) return

    const viewKey = `viewed_art_${articleId}`
    if (!readStorage(window.sessionStorage, viewKey)) {
      writeStorage(window.sessionStorage, viewKey, 'pending')
      void recordArticleView(articleId)
        .then(() => writeStorage(window.sessionStorage, viewKey, '1'))
        .catch((error: unknown) => {
          removeStorage(window.sessionStorage, viewKey)
          console.error('阅读量上报失败', error)
        })
    }
  }, [articleId])

  useEffect(() => {
    mountedRef.current = true
    return () => {
      mountedRef.current = false
      if (copyTimerRef.current) clearTimeout(copyTimerRef.current)
    }
  }, [])

  const handleCopy = async () => {
    if (typeof window === 'undefined' || !navigator.clipboard?.writeText) return
    const shareText = title ? `${title} · ${window.location.href}` : window.location.href
    try {
      await navigator.clipboard.writeText(shareText)
      if (!mountedRef.current) return
      setCopied(true)
      if (copyTimerRef.current) clearTimeout(copyTimerRef.current)
      copyTimerRef.current = setTimeout(() => {
        if (mountedRef.current) setCopied(false)
      }, 2000)
    } catch (err) {
      console.error('复制链接失败', err)
    }
  }

  return (
    <div className="flex flex-wrap items-center justify-between gap-4 pt-6 mt-10 border-t border-theme-border">
      <button
        onClick={handleCopy}
        type="button"
        aria-label="复制本文链接"
        className="flex items-center gap-2 px-3.5 py-2 rounded-lg font-medium text-xs bg-theme-surface hover:border-theme-primary text-slate-700 dark:text-slate-200 hover:text-theme-primary border border-theme-border transition-colors cursor-pointer"
      >
        {copied ? (
          <>
            <Check className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
            <span className="text-emerald-600 dark:text-emerald-400 font-medium">已复制链接</span>
          </>
        ) : (
          <>
            <Share2 className="w-4 h-4 text-slate-400" />
            <span>分享链接</span>
          </>
        )}
      </button>
    </div>
  )
}
