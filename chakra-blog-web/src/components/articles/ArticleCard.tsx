import React from 'react'
import Link from 'next/link'
import Image from 'next/image'
import Badge from '@/components/ui/Badge'
import { Article } from '@/types'
import { isExternalUrl } from '@/lib/api'
import { formatReadingTime } from '@/lib/reading'

interface ArticleCardProps {
  article: Article
}

export default function ArticleCard({ article }: ArticleCardProps) {
  const {
    id,
    title,
    summary,
    coverImage,
    hasCover,
    categoryName,
    tags = [],
    readingTime,
    createdAt,
    views = 0,
  } = article

  const readingTimeText = formatReadingTime(readingTime)

  return (
    <article className="group flex flex-col bg-theme-surface rounded-xl border border-theme-border/60 hover:border-theme-primary transition-colors overflow-hidden">
      {hasCover && (
        <Link
          href={`/articles/${id}`}
          className="relative block w-full h-44 overflow-hidden bg-theme-surface-hover border-b border-theme-border/40"
        >
          <Image
            src={coverImage}
            alt={title}
            fill
            unoptimized={isExternalUrl(coverImage)}
            className="object-cover object-center"
            sizes="(max-width: 768px) 100vw, 50vw"
          />
        </Link>
      )}

      <div className="flex-1 p-5 flex flex-col justify-between gap-4">
        <div className="space-y-2">
          <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs font-mono text-slate-500 dark:text-slate-400">
            {categoryName && <span className="text-theme-primary font-semibold">{categoryName}</span>}
            <span>{createdAt}</span>
            <span>{readingTimeText}</span>
            <span>{views} 阅读</span>
          </div>

          <h3 className="text-base sm:text-lg font-bold text-slate-900 dark:text-slate-100 group-hover:text-theme-primary transition-colors line-clamp-2 leading-snug">
            <Link href={`/articles/${id}`}>{title}</Link>
          </h3>

          <p className="text-sm text-slate-600 dark:text-slate-400 line-clamp-2 leading-relaxed">
            {summary}
          </p>
        </div>

        {tags.length > 0 && (
          <div className="flex flex-wrap gap-1.5 pt-3 border-t border-theme-border/40">
            {tags.slice(0, 3).map((tag) => (
              <Link key={tag} href={`/articles?tag=${encodeURIComponent(tag)}`}>
                <Badge variant="slate">#{tag}</Badge>
              </Link>
            ))}
          </div>
        )}
      </div>
    </article>
  )
}
