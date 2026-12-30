import React from 'react'
import Link from 'next/link'
import Image from 'next/image'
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
    <article className="group flex flex-col bg-theme-surface rounded-lg border border-theme-border/80 hover:border-theme-primary/50 transition-colors overflow-hidden">
      {hasCover && (
        <Link
          href={`/articles/${id}`}
          className="relative block w-full h-44 overflow-hidden bg-theme-surface-hover"
        >
          <Image
            src={coverImage}
            alt={title}
            fill
            unoptimized={isExternalUrl(coverImage)}
            className="object-cover object-center transition-transform duration-500 group-hover:scale-[1.03]"
            sizes="(max-width: 768px) 100vw, 50vw"
          />
        </Link>
      )}

      <div className="flex-1 p-5 flex flex-col justify-between gap-4">
        <div className="space-y-2">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[11px] font-mono text-theme-muted">
            {categoryName && (
              <>
                <span className="text-theme-primary font-medium">{categoryName}</span>
                <span aria-hidden="true">·</span>
              </>
            )}
            <span>{createdAt}</span>
            <span aria-hidden="true">·</span>
            <span>{readingTimeText}</span>
            <span aria-hidden="true">·</span>
            <span>{views} 阅读</span>
          </div>

          <h3 className="font-editorial text-[17px] font-semibold tracking-tight text-theme-text group-hover:text-theme-primary transition-colors line-clamp-2 leading-snug">
            <Link href={`/articles/${id}`}>{title}</Link>
          </h3>

          <p className="text-sm text-theme-muted line-clamp-2 leading-relaxed">
            {summary}
          </p>
        </div>

        {tags.length > 0 && (
          <div className="flex flex-wrap gap-1.5 pt-3 border-t border-theme-border/60">
            {tags.slice(0, 3).map((tag) => (
              <Link
                key={tag}
                href={`/articles?tag=${encodeURIComponent(tag)}`}
                className="inline-flex items-center px-2 py-0.5 text-[11px] font-medium font-mono border rounded-md bg-theme-surface-hover/80 text-theme-muted border-theme-border/60 hover:border-theme-primary/50 hover:text-theme-primary transition-colors"
              >
                #{tag}
              </Link>
            ))}
          </div>
        )}
      </div>
    </article>
  )
}
