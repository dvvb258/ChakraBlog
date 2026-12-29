'use client'

import React, { useState, useEffect } from 'react'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { Search } from 'lucide-react'
import BlogLogo from '@/components/layout/BlogLogo'
import ThemeToggle from '@/components/theme/ThemeToggle'
import GlobalSearchModal from '@/components/search/GlobalSearchModal'
import { siteConfig } from '@/config/site'

const NAV_ITEMS = [
  { href: '/', label: '首页' },
  { href: '/articles', label: '文章' },
  { href: '/series', label: '专栏' },
  { href: '/about', label: '关于' },
]

export default function Navbar() {
  const pathname = usePathname()
  const [isSearchOpen, setIsSearchOpen] = useState(false)
  const [isMac, setIsMac] = useState(false)

  useEffect(() => {
    if (typeof window !== 'undefined') {
      setIsMac(/(Mac|iPhone|iPod|iPad)/i.test(navigator.userAgent))
    }
  }, [])

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault()
        setIsSearchOpen((prev) => !prev)
      }
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [])

  return (
    <>
      <header className="sticky top-0 z-50 w-full border-b border-theme-border/60 bg-theme-surface">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 h-14 flex items-center justify-between gap-4">
          <div className="flex items-center gap-6 sm:gap-8 min-w-0">
            <Link
              href="/"
              className="inline-flex items-center gap-2 font-mono font-bold text-sm tracking-tight text-slate-900 dark:text-slate-100 hover:text-theme-primary transition-colors whitespace-nowrap"
            >
              <BlogLogo className="w-6 h-6 shrink-0" />
              <span>{siteConfig.siteName}</span>
            </Link>

            <nav className="flex items-center gap-1 sm:gap-2" aria-label="主导航">
              {NAV_ITEMS.map((item) => {
                const isActive = pathname === item.href || (item.href !== '/' && pathname?.startsWith(item.href))
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    className={`relative px-2.5 py-1.5 text-sm transition-colors whitespace-nowrap ${
                      isActive
                        ? 'text-theme-primary font-semibold'
                        : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-slate-100'
                    }`}
                  >
                    {item.label}
                    {isActive && (
                      <span className="absolute inset-x-2.5 -bottom-[11px] h-0.5 bg-theme-primary" />
                    )}
                  </Link>
                )
              })}
            </nav>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setIsSearchOpen(true)}
              aria-label="搜索文章"
              className="flex items-center gap-2 px-2.5 py-1.5 text-xs text-slate-500 dark:text-slate-400 bg-theme-bg hover:text-theme-primary border border-theme-border/70 hover:border-theme-primary/50 rounded-lg transition-colors cursor-pointer"
            >
              <Search className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">搜索</span>
              <kbd className="hidden sm:inline-flex items-center px-1 text-[10px] font-mono text-slate-400 border border-theme-border/70 rounded">
                {isMac ? '⌘K' : 'Ctrl K'}
              </kbd>
            </button>

            <ThemeToggle />
          </div>
        </div>
      </header>

      <GlobalSearchModal isOpen={isSearchOpen} onClose={() => setIsSearchOpen(false)} />
    </>
  )
}
