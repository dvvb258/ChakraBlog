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

  return (
    <section className="border-b border-theme-border/50 bg-theme-bg">
      <div className="max-w-5xl mx-auto px-4 sm:px-6 py-8 sm:py-10">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-8 items-center">
          <div className="md:col-span-7 space-y-5">
            <p className="font-mono text-xs text-theme-primary font-semibold tracking-wide">
              {siteConfig.quote}
            </p>

            <div className="space-y-2.5">
              <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight text-slate-900 dark:text-slate-100">
                {siteConfig.name}
              </h1>
              <p className="text-sm sm:text-base text-slate-600 dark:text-slate-300 leading-relaxed max-w-lg">
                {siteConfig.authorIntro}
              </p>
            </div>

            {(typeof totalArticles === 'number' || typeof totalSeries === 'number') && (
              <div className="flex items-center gap-4 text-xs font-mono text-slate-500 dark:text-slate-400">
                {typeof totalArticles === 'number' && (
                  <span>
                    <strong className="text-slate-800 dark:text-slate-100">{totalArticles}</strong> 篇文章
                  </span>
                )}
                {typeof totalSeries === 'number' && (
                  <span>
                    <strong className="text-slate-800 dark:text-slate-100">{totalSeries}</strong> 个专栏
                  </span>
                )}
              </div>
            )}

            <div className="flex flex-wrap items-center gap-3 pt-1">
              <Link
                href="/articles"
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-theme-primary hover:bg-theme-primary-hover text-white text-sm font-medium transition-colors"
              >
                <span>{siteConfig.hero.readButtonText}</span>
                <ArrowRight className="w-4 h-4" />
              </Link>
              <Link
                href="/series"
                className="inline-flex items-center px-4 py-2 rounded-lg border border-theme-border/80 bg-theme-surface hover:border-theme-primary text-slate-700 dark:text-slate-200 hover:text-theme-primary text-sm font-medium transition-colors"
              >
                {siteConfig.hero.seriesButtonText}
              </Link>
              {safeGithubUrl && (
                <a
                  href={safeGithubUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="px-2 py-2 text-sm text-slate-500 dark:text-slate-400 hover:text-theme-primary font-mono transition-colors"
                >
                  GitHub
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
