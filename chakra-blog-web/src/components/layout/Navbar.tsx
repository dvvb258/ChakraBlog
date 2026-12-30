'use client'

import React, { useState, useEffect } from 'react'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { Menu, Search, X } from 'lucide-react'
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
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false)
  const [isMac, setIsMac] = useState(false)

  useEffect(() => {
    setIsMac(/(Mac|iPhone|iPod|iPad)/i.test(navigator.userAgent))
  }, [])

  useEffect(() => {
    setIsMobileMenuOpen(false)
  }, [pathname])

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault()
        setIsMobileMenuOpen(false)
        setIsSearchOpen((prev) => !prev)
      } else if (e.key === 'Escape') {
        setIsMobileMenuOpen(false)
      }
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [])

  return (
    <>
      <header className="sticky top-0 z-50 w-full bg-theme-bg border-b border-theme-border/80 transition-colors duration-200">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-3">
          <div className="flex items-center gap-6 sm:gap-9 min-w-0">
            <Link
              href="/"
              className="inline-flex items-center gap-2.5 font-semibold text-base tracking-tight text-theme-text hover:text-theme-primary transition-colors whitespace-nowrap shrink-0"
            >
              <BlogLogo className="w-6 h-6 shrink-0" />
              <span>{siteConfig.siteName}</span>
            </Link>

            <nav className="hidden sm:flex items-center gap-1" aria-label="主导航">
              {NAV_ITEMS.map((item) => {
                const isActive = pathname === item.href || (item.href !== '/' && pathname?.startsWith(item.href))
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    className={`relative px-3 py-1.5 rounded-md text-sm transition-colors whitespace-nowrap ${
                      isActive
                        ? 'text-theme-primary bg-theme-primary/10 font-medium'
                        : 'text-theme-muted hover:text-theme-text hover:bg-theme-surface-hover/70'
                    }`}
                  >
                    {item.label}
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
              className="flex items-center gap-2 h-9 px-2.5 sm:px-3 text-xs text-theme-muted bg-theme-surface hover:text-theme-primary border border-theme-border/80 hover:border-theme-primary/50 rounded-lg transition-colors cursor-pointer"
            >
              <Search className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">搜索文章</span>
              <kbd className="hidden sm:inline-flex items-center px-1.5 py-0.5 text-[10px] font-mono text-theme-muted/80 bg-theme-surface-hover rounded">
                {isMac ? '⌘K' : 'Ctrl K'}
              </kbd>
            </button>

            <ThemeToggle />

            <button
              type="button"
              onClick={() => setIsMobileMenuOpen((prev) => !prev)}
              aria-label={isMobileMenuOpen ? '关闭导航菜单' : '打开导航菜单'}
              aria-expanded={isMobileMenuOpen}
              aria-controls="mobile-nav-menu"
              className="sm:hidden w-9 h-9 inline-flex items-center justify-center rounded-lg border border-theme-border/80 bg-theme-surface text-theme-text hover:text-theme-primary hover:border-theme-primary/50 transition-colors cursor-pointer"
            >
              {isMobileMenuOpen ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
            </button>
          </div>
        </div>

        {isMobileMenuOpen && (
          <nav
            id="mobile-nav-menu"
            aria-label="移动端主导航"
            className="sm:hidden border-t border-theme-border/80 bg-theme-bg px-4 py-3"
          >
            <div className="flex flex-col gap-1">
              {NAV_ITEMS.map((item) => {
                const isActive = pathname === item.href || (item.href !== '/' && pathname?.startsWith(item.href))
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    onClick={() => setIsMobileMenuOpen(false)}
                    className={`px-3 py-2 rounded-md text-sm transition-colors ${
                      isActive
                        ? 'text-theme-primary bg-theme-primary/10 font-medium'
                        : 'text-theme-text/85 hover:text-theme-primary hover:bg-theme-surface-hover/70'
                    }`}
                  >
                    {item.label}
                  </Link>
                )
              })}
            </div>
          </nav>
        )}
      </header>

      <GlobalSearchModal isOpen={isSearchOpen} onClose={() => setIsSearchOpen(false)} />
    </>
  )
}
