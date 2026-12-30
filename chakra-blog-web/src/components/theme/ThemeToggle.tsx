'use client'

import React, { useEffect, useState } from 'react'
import { useTheme } from 'next-themes'
import { Moon, Sun } from 'lucide-react'

export default function ThemeToggle() {
  const { resolvedTheme, setTheme } = useTheme()
  const [mounted, setMounted] = useState(false)

  useEffect(() => {
    setMounted(true)
  }, [])

  if (!mounted) {
    return (
      <div className="w-9 h-9 rounded-lg border border-theme-border/60 bg-theme-surface/60" />
    )
  }

  const isDark = resolvedTheme === 'dark'
  const toggleTitle = isDark ? '切换为浅色模式' : '切换为深色模式'

  return (
    <button
      onClick={() => setTheme(isDark ? 'light' : 'dark')}
      type="button"
      aria-label={toggleTitle}
      title={toggleTitle}
      className="w-9 h-9 rounded-lg border border-theme-border/80 bg-theme-surface hover:border-theme-primary/60 text-theme-text hover:text-theme-primary transition-colors cursor-pointer flex items-center justify-center"
    >
      {isDark ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
    </button>
  )
}
