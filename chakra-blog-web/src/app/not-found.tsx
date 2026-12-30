'use client'

import React from 'react'
import Link from 'next/link'
import Image from 'next/image'
import { siteConfig } from '@/config/site'
import { isExternalUrl, resolveSafeImageUrl } from '@/lib/url-safety'

export default function NotFound() {
  const cfg = siteConfig.notFound
  const imageSrc = resolveSafeImageUrl(cfg.image)

  return (
    <div className="min-h-[calc(100vh-14rem)] flex items-center justify-center px-4 sm:px-6 py-12">
      <div className="max-w-md w-full text-center space-y-5">
        <div className="flex justify-center">
          <div className="relative w-52 h-52 sm:w-60 sm:h-60 dark:rounded-2xl dark:overflow-hidden dark:border dark:border-theme-border/80">
            <Image
              src={imageSrc}
              alt={cfg.imageAlt}
              fill
              priority
              unoptimized={isExternalUrl(imageSrc)}
              className="object-cover object-top mix-blend-multiply dark:mix-blend-normal"
              sizes="240px"
            />
            <div
              className="absolute -inset-px pointer-events-none dark:hidden"
              style={{ boxShadow: 'inset 0 0 26px 14px rgb(var(--theme-bg))' }}
              aria-hidden="true"
            />
          </div>
        </div>

        <div className="space-y-1.5">
          <div className="text-sm font-mono text-theme-primary font-semibold tracking-wider">404</div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-theme-text">{cfg.title}</h1>
        </div>

        <p className="font-display text-sm sm:text-[15px] text-theme-text/80 leading-relaxed">
          {cfg.quote}
        </p>
        <p className="text-xs text-theme-muted">
          {cfg.description}
        </p>

        <div className="pt-2 flex flex-wrap items-center justify-center gap-3">
          <Link
            href="/"
            className="px-5 py-2.5 bg-theme-primary hover:bg-theme-primary-hover text-theme-primary-ink text-sm font-medium rounded-full transition-colors"
          >
            返回首页
          </Link>
          <Link
            href="/articles"
            className="px-5 py-2.5 bg-theme-surface border border-theme-border/80 hover:border-theme-primary/60 text-theme-text hover:text-theme-primary text-sm font-medium rounded-full transition-colors"
          >
            去翻翻文章
          </Link>
        </div>
      </div>
    </div>
  )
}
