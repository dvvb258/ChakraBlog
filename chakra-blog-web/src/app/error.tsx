'use client'

import { useEffect } from 'react'
import Link from 'next/link'
import { RotateCcw, Home } from 'lucide-react'

export default function Error({
  error,
  reset,
}: {
  error: Error & { digest?: string }
  reset: () => void
}) {
  useEffect(() => {
    console.error('[Error Boundary]', error)
  }, [error])

  return (
    <div className="min-h-[60vh] flex flex-col items-center justify-center gap-5 px-4">
      <div className="text-center max-w-md space-y-2">
        <p className="font-mono text-xs text-theme-primary font-medium">连接暂时中断</p>
        <h2 className="text-2xl font-bold tracking-tight text-theme-text">
          页面加载失败
        </h2>
        <p className="text-sm text-theme-muted leading-relaxed">
          可能是网络波动，或者后端服务暂不可用，请稍后再试。
        </p>
        {error.digest && (
          <p className="pt-1 text-[11px] font-mono text-theme-muted/80">
            错误码：{error.digest}
          </p>
        )}
      </div>

      <div className="flex items-center gap-3 pt-1">
        <button
          onClick={reset}
          className="px-4 py-2 bg-theme-primary hover:bg-theme-primary-hover text-theme-primary-ink text-sm font-medium rounded-lg transition-colors flex items-center gap-1.5 cursor-pointer"
        >
          <RotateCcw className="w-4 h-4" />
          <span>重新加载</span>
        </button>
        <Link
          href="/"
          className="px-4 py-2 bg-theme-surface hover:border-theme-primary/60 text-theme-text hover:text-theme-primary text-sm font-medium rounded-lg border border-theme-border/80 transition-colors flex items-center gap-1.5"
        >
          <Home className="w-4 h-4" />
          <span>返回首页</span>
        </Link>
      </div>
    </div>
  )
}
