import React from 'react'
import Link from 'next/link'
import type { Metadata } from 'next'
import BlogLogo from '@/components/layout/BlogLogo'
import { resolveSafeExternalUrl } from '@/lib/url-safety'
import { buildCanonicalUrl, buildSiteAlternates, getSiteConfig } from '@/lib/site-config'

export const dynamic = 'force-dynamic'

export async function generateMetadata(): Promise<Metadata> {
  const config = await getSiteConfig()
  const canonicalUrl = buildCanonicalUrl(config, '/about')

  return {
    title: '关于',
    description: config.description,
    alternates: buildSiteAlternates(config, '/about'),
    openGraph: {
      type: 'profile',
      locale: 'zh_CN',
      siteName: config.siteName,
      title: '关于',
      description: config.description,
      url: canonicalUrl,
    },
  }
}

export default async function AboutPage() {
  const config = await getSiteConfig()
  const safeGithubUrl = resolveSafeExternalUrl(config.socials?.github)

  return (
    <div className="max-w-3xl mx-auto px-4 sm:px-6 py-10 sm:py-14 space-y-10">
      <section className="flex flex-col sm:flex-row items-start sm:items-center gap-6 pb-8 border-b border-theme-border/60">
        <BlogLogo className="w-20 h-20 shrink-0 rounded-2xl" />

        <div className="space-y-2 flex-1">
          <div className="flex flex-wrap items-baseline gap-2.5">
            <h1 className="text-2xl font-extrabold text-slate-900 dark:text-slate-100 tracking-tight">
              {config.name}
            </h1>
            <span className="text-xs font-mono text-theme-primary">{config.siteName}</span>
          </div>

          <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
            {config.authorIntro}
          </p>

          <p className="text-xs font-mono text-slate-500 dark:text-slate-400">
            {config.quote}
          </p>

          {safeGithubUrl && (
            <div className="pt-1 flex flex-wrap items-center gap-4 text-xs font-mono">
              <Link
                href={safeGithubUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="text-theme-primary hover:underline"
              >
                GitHub →
              </Link>
              <Link href="/feed.xml" target="_blank" rel="alternate" type="application/rss+xml" className="text-slate-500 hover:text-theme-primary transition-colors">
                RSS 订阅
              </Link>
            </div>
          )}
        </div>
      </section>

      <section className="space-y-4">
        <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
          常用技术栈
        </h2>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {config.about.skills.map((item) => (
            <div
              key={item.label}
              className="p-4 rounded-xl bg-theme-surface border border-theme-border/60 space-y-1"
            >
              <span className="text-[11px] font-mono text-slate-500 dark:text-slate-400">
                {item.label}
              </span>
              <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                {item.value}
              </h3>
              <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                {item.desc}
              </p>
            </div>
          ))}
        </div>

        <p className="text-xs font-mono text-slate-500 dark:text-slate-400 pt-2">
          {config.poweredBy}
        </p>
      </section>
    </div>
  )
}
