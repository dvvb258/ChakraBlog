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
      <div className="max-w-md w-full bg-theme-surface rounded-xl border border-theme-border/60 p-6 sm:p-8 text-center space-y-4">
        <div className="flex justify-center">
          <div className="relative w-44 h-44 sm:w-52 sm:h-52 rounded-xl overflow-hidden border border-theme-border/60 bg-theme-surface-hover">
            <Image
              src={imageSrc}
              alt={cfg.imageAlt}
              fill
              priority
              unoptimized={isExternalUrl(imageSrc)}
              className="object-cover object-top"
              sizes="208px"
            />
          </div>
        </div>

        <div className="space-y-1">
          <div className="text-3xl font-black font-mono text-theme-primary">404</div>
          <h1 className="text-lg font-bold text-slate-900 dark:text-slate-100">{cfg.title}</h1>
        </div>

        <p className="text-xs font-mono text-slate-600 dark:text-slate-300 leading-relaxed">
          {cfg.quote}
        </p>
        <p className="text-xs text-slate-500 dark:text-slate-400">
          {cfg.description}
        </p>

        <div className="pt-2 flex flex-col sm:flex-row items-center justify-center gap-2.5">
          <Link
            href="/"
            className="w-full sm:w-auto px-4 py-2 bg-theme-primary hover:bg-theme-primary-hover text-white text-xs font-medium rounded-lg transition-colors"
          >
            返回首页
          </Link>
          <Link
            href="/articles"
            className="w-full sm:w-auto px-4 py-2 bg-theme-surface border border-theme-border/80 hover:border-theme-primary text-slate-700 dark:text-slate-200 hover:text-theme-primary text-xs font-medium rounded-lg transition-colors"
          >
            浏览文章
          </Link>
        </div>
      </div>
    </div>
  )
}
