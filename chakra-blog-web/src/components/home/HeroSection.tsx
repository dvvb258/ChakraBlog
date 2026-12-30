'use client'

import React from 'react'
import Link from 'next/link'
import { ArrowRight } from 'lucide-react'
import NarutoCharacter from './NarutoCharacter'
import { siteConfig } from '@/config/site'
import { resolveSafeExternalUrl } from '@/lib/url-safety'

interface HeroSectionProps {
  totalArticles?: number
  totalSeries?: number
}

export default function HeroSection({ totalArticles, totalSeries }: HeroSectionProps) {
  const safeGithubUrl = resolveSafeExternalUrl(siteConfig.socials?.github)
  const hasStats = typeof totalArticles === 'number' || typeof totalSeries === 'number'

  return (
    <section className="border-b border-theme-border/80 bg-theme-bg">
      <div className="max-w-5xl mx-auto px-4 sm:px-6 pt-8 pb-6 sm:pt-10 sm:pb-8">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-6 md:gap-10 items-center">
          <div className="md:col-span-7 space-y-5">
            <div className="space-y-3">
              <p className="text-xs font-mono uppercase tracking-wider text-theme-muted">
                {siteConfig.siteName}
              </p>
              <h1 className="text-3xl sm:text-[2.6rem] font-bold tracking-tight text-theme-text leading-tight">
                {siteConfig.name}
              </h1>
              <p className="text-[15px] text-theme-text/80 leading-relaxed max-w-xl">
                {siteConfig.authorIntro}
              </p>
            </div>

            {hasStats && (
              <p className="text-xs sm:text-[13px] text-theme-muted font-mono tabular-nums">
                {typeof totalArticles === 'number' && `共 ${totalArticles} 篇文章`}
                {typeof totalArticles === 'number' && typeof totalSeries === 'number' && ' · '}
                {typeof totalSeries === 'number' && `${totalSeries} 个专栏`}
              </p>
            )}

            <div className="flex flex-wrap items-center gap-x-5 gap-y-3 pt-1">
              <Link
                href="/articles"
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-theme-primary hover:bg-theme-primary-hover text-theme-primary-ink text-sm font-medium transition-colors"
              >
                <span>{siteConfig.hero.readButtonText}</span>
                <ArrowRight className="w-4 h-4" />
              </Link>
              <Link
                href="/series"
                className="inline-flex items-center gap-1 text-sm font-medium text-theme-text/85 hover:text-theme-primary transition-colors underline decoration-theme-border underline-offset-4 hover:decoration-theme-primary"
              >
                {siteConfig.hero.seriesButtonText}
              </Link>
              {safeGithubUrl && (
                <a
                  href={safeGithubUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-sm text-theme-muted hover:text-theme-primary transition-colors"
                >
                  GitHub ↗
                </a>
              )}
            </div>
          </div>

          <div className="md:col-span-5 max-w-[340px] mx-auto w-full">
            <NarutoCharacter />
          </div>
        </div>
      </div>
    </section>
  )
}
