'use client'

import React, { useEffect, useState, useRef, useTransition, useCallback } from 'react'
import { usePathname, useSearchParams } from 'next/navigation'

/**
 * Slim top progress bar for client-side route transitions.
 */
function RouteLoadingIndicatorInner() {
  const pathname = usePathname()
  const searchParams = useSearchParams()
  const [, startTransition] = useTransition()

  const [isLoading, setIsLoading] = useState(false)
  const [progress, setProgress] = useState(0)

  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null)
  const safetyTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const completeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const isLoadingRef = useRef<boolean>(false)

  const clearTimers = useCallback(() => {
    if (timerRef.current) {
      clearInterval(timerRef.current)
      timerRef.current = null
    }
    if (safetyTimeoutRef.current) {
      clearTimeout(safetyTimeoutRef.current)
      safetyTimeoutRef.current = null
    }
    if (completeTimerRef.current) {
      clearTimeout(completeTimerRef.current)
      completeTimerRef.current = null
    }
  }, [])

  const completeLoading = useCallback(() => {
    clearTimers()
    isLoadingRef.current = false
    setProgress(100)

    completeTimerRef.current = setTimeout(() => {
      completeTimerRef.current = null
      setIsLoading(false)
      setProgress(0)
    }, 220)
  }, [clearTimers])

  const startLoading = useCallback(() => {
    clearTimers()
    isLoadingRef.current = true
    setIsLoading(true)
    setProgress(18)

    timerRef.current = setInterval(() => {
      setProgress((prev) => {
        if (prev >= 88) {
          if (prev >= 95) return 95
          return prev + 1
        }
        const delta = Math.max(2, Math.floor((90 - prev) * 0.18))
        return prev + delta
      })
    }, 120)

    safetyTimeoutRef.current = setTimeout(() => {
      completeLoading()
    }, 8000)
  }, [clearTimers, completeLoading])

  useEffect(() => {
    if (isLoadingRef.current) {
      completeLoading()
    }
  }, [pathname, searchParams, completeLoading])

  useEffect(() => {
    const handleLinkClick = (e: MouseEvent) => {
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.altKey || e.shiftKey) {
        return
      }

      const target = (e.target as HTMLElement)?.closest('a')
      if (!target || !target.href) return

      if (target.target && target.target !== '_self') return
      if (target.hasAttribute('download') || target.href.startsWith('mailto:') || target.href.startsWith('tel:')) {
        return
      }

      try {
        const targetUrl = new URL(target.href)
        const currentUrl = new URL(window.location.href)
        if (targetUrl.origin !== currentUrl.origin) return
        if (targetUrl.pathname === currentUrl.pathname && targetUrl.search === currentUrl.search) return

        startTransition(() => {
          startLoading()
        })
      } catch {
        // Ignore malformed URLs.
      }
    }

    const handlePopState = () => {
      startTransition(() => {
        startLoading()
      })
    }

    document.addEventListener('click', handleLinkClick, true)
    window.addEventListener('popstate', handlePopState)

    return () => {
      document.removeEventListener('click', handleLinkClick, true)
      window.removeEventListener('popstate', handlePopState)
      clearTimers()
    }
  }, [startLoading, clearTimers])

  if (!isLoading) return null

  return (
    <div
      className="fixed top-0 left-0 right-0 h-[2px] z-[9999] pointer-events-none"
      aria-hidden="true"
    >
      <div
        className="h-full bg-theme-primary transition-all duration-150 ease-out"
        style={{ width: `${progress}%` }}
      />
    </div>
  )
}

export default function RouteLoadingIndicator() {
  return (
    <React.Suspense fallback={null}>
      <RouteLoadingIndicatorInner />
    </React.Suspense>
  )
}
