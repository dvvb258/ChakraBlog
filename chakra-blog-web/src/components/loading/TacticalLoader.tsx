'use client'

import React from 'react'

interface TacticalLoaderProps {
  title?: string
  subtitle?: string
  mode?: 'full' | 'inline'
  className?: string
}

export default function TacticalLoader({
  title = '加载中',
  subtitle = '正在读取内容...',
  mode = 'full',
  className = '',
}: TacticalLoaderProps) {
  const isFull = mode === 'full'

  return (
    <div
      className={`flex flex-col items-center justify-center select-none ${
        isFull ? 'min-h-[60vh] py-16 px-4' : 'py-12 px-4'
      } ${className}`}
      role="status"
      aria-label={subtitle}
    >
      <div className="w-6 h-6 rounded-full border-2 border-theme-border border-t-theme-primary animate-spin mb-3" />
      <p className="text-sm font-medium text-slate-700 dark:text-slate-200">{title}</p>
      <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">{subtitle}</p>
    </div>
  )
}
