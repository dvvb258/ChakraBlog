import React from 'react'
import Link from 'next/link'
import { siteConfig } from '@/config/site'
import { getSystemVisits } from '@/lib/api'
import { resolveSafeExternalUrl } from '@/lib/url-safety'

export default async function Footer() {
  const safeGithubUrl = resolveSafeExternalUrl(siteConfig.socials?.github)
  let totalVisits: string | null = null
  try {
    totalVisits = await getSystemVisits()
  } catch {
    // Non-critical stat; ignore so footer never blocks rendering.
  }

  return (
    <footer className="border-t border-theme-border/60 bg-theme-surface mt-16">
      <div className="max-w-5xl mx-auto px-4 sm:px-6 py-8 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 text-xs text-slate-500 dark:text-slate-400">
        <div className="space-y-1">
          <p className="font-mono text-slate-700 dark:text-slate-200 font-semibold">
            © {new Date().getFullYear()} {siteConfig.siteName}
          </p>
          <p>{siteConfig.quote}</p>
        </div>

        <div className="flex flex-wrap items-center gap-4 font-mono">
          {totalVisits !== null && (
            <span>
              累计访问 <strong className="text-theme-primary">{BigInt(totalVisits).toLocaleString('zh-CN')}</strong>
            </span>
          )}
          <Link href="/feed.xml" target="_blank" rel="alternate" type="application/rss+xml" className="hover:text-theme-primary transition-colors">
            RSS
          </Link>
          {safeGithubUrl && (
            <Link href={safeGithubUrl} target="_blank" rel="noopener noreferrer" className="hover:text-theme-primary transition-colors">
              GitHub
            </Link>
          )}
          <Link href="/about" className="hover:text-theme-primary transition-colors">
            关于
          </Link>
        </div>
      </div>
    </footer>
  )
}
