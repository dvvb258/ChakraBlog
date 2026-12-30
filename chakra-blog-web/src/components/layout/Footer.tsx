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
    // Non-critical stat; keep footer rendering if the API is unreachable.
  }

  return (
    <footer className="border-t border-theme-border/80 bg-theme-bg mt-20">
      <div className="max-w-5xl mx-auto px-4 sm:px-6 py-10 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 text-xs text-theme-muted">
        <div className="space-y-1">
          <p className="font-editorial text-sm font-medium text-theme-text">
            {siteConfig.quote}
          </p>
          <p className="font-mono text-[11px]">
            © {new Date().getFullYear()} {siteConfig.siteName}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-4 text-xs">
          {totalVisits !== null && (
            <span className="font-mono tabular-nums">
              访问 <strong className="text-theme-text font-semibold">{BigInt(totalVisits).toLocaleString('zh-CN')}</strong> 次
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
