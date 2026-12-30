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
    <div className="max-w-3xl mx-auto px-4 sm:px-6 py-12 sm:py-16 space-y-12">
      <section className="flex flex-col sm:flex-row items-start sm:items-center gap-6 pb-8 border-b border-theme-border/80">
        <BlogLogo className="w-16 h-16 shrink-0 rounded-2xl" />

        <div className="space-y-2.5 flex-1">
          <div className="flex flex-wrap items-baseline gap-2.5">
            <h1 className="font-display text-3xl font-bold text-theme-text tracking-tight">
              {config.name}
            </h1>
            <span className="text-xs font-mono text-theme-primary">{config.siteName}</span>
          </div>

          <p className="text-[15px] text-theme-text/85 leading-relaxed">
            {config.authorIntro}
          </p>

          <p className="font-display text-sm text-theme-muted">
            {config.quote}
          </p>

          {safeGithubUrl && (
            <div className="pt-1 flex flex-wrap items-center gap-5 text-xs font-mono">
              <Link
                href={safeGithubUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="text-theme-primary hover:underline underline-offset-4"
              >
                GitHub ↗
              </Link>
              <Link
                href="/feed.xml"
                target="_blank"
                rel="alternate"
                type="application/rss+xml"
                className="text-theme-muted hover:text-theme-primary transition-colors"
              >
                RSS 订阅
              </Link>
            </div>
          )}
        </div>
      </section>

      <section className="space-y-2">
        <h2 className="font-display text-2xl font-bold text-theme-text pb-3 border-b border-theme-border/80">
          常用技术栈
        </h2>

        <dl className="divide-y divide-theme-border/60">
          {config.about.skills.map((item) => (
            <div
              key={item.label}
              className="py-4 flex flex-col sm:flex-row sm:items-baseline gap-1.5 sm:gap-8"
            >
              <dt className="text-xs font-mono text-theme-muted sm:w-20 shrink-0">
                {item.label}
              </dt>
              <dd className="flex-1 space-y-1">
                <div className="font-display text-base font-bold text-theme-text">
                  {item.value}
                </div>
                <p className="text-sm text-theme-muted leading-relaxed">
                  {item.desc}
                </p>
              </dd>
            </div>
          ))}
        </dl>

        <p className="text-xs font-mono text-theme-muted pt-4">
          {config.poweredBy}
        </p>
      </section>
    </div>
  )
}
