import React from 'react'
import Link from 'next/link'
import { ArrowLeft, ArrowRight } from 'lucide-react'
import { Article } from '@/types'

interface ArticleNavigationProps {
  prevArticle?: Pick<Article, 'id' | 'title'> | null
  nextArticle?: Pick<Article, 'id' | 'title'> | null
}

export default function ArticleNavigation({ prevArticle, nextArticle }: ArticleNavigationProps) {
  if (!prevArticle && !nextArticle) return null

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mt-10 pt-8 border-t border-theme-border/60">
      {prevArticle ? (
        <Link
          href={`/articles/${prevArticle.id}`}
          className="group flex flex-col p-4 rounded-2xl bg-theme-surface hover:bg-theme-surface-hover/60 border border-theme-border/80 hover:border-theme-primary/50 transition-colors text-left"
        >
          <div className="flex items-center gap-1.5 text-xs font-mono text-theme-muted group-hover:text-theme-primary transition-colors mb-1.5">
            <ArrowLeft className="w-3.5 h-3.5 transition-transform group-hover:-translate-x-0.5" />
            <span>上一篇</span>
          </div>
          <h4 className="font-display text-base font-bold text-theme-text group-hover:text-theme-primary transition-colors line-clamp-1">
            {prevArticle.title}
          </h4>
        </Link>
      ) : (
        <div className="hidden sm:flex p-4 rounded-2xl border border-dashed border-theme-border/80 text-xs font-mono text-theme-muted items-center justify-center">
          <span>已经是第一篇文章</span>
        </div>
      )}

      {nextArticle ? (
        <Link
          href={`/articles/${nextArticle.id}`}
          className="group flex flex-col p-4 rounded-2xl bg-theme-surface hover:bg-theme-surface-hover/60 border border-theme-border/80 hover:border-theme-primary/50 transition-colors text-right"
        >
          <div className="flex items-center justify-end gap-1.5 text-xs font-mono text-theme-muted group-hover:text-theme-primary transition-colors mb-1.5">
            <span>下一篇</span>
            <ArrowRight className="w-3.5 h-3.5 transition-transform group-hover:translate-x-0.5" />
          </div>
          <h4 className="font-display text-base font-bold text-theme-text group-hover:text-theme-primary transition-colors line-clamp-1">
            {nextArticle.title}
          </h4>
        </Link>
      ) : (
        <div className="hidden sm:flex p-4 rounded-2xl border border-dashed border-theme-border/80 text-xs font-mono text-theme-muted items-center justify-center">
          <span>已经是最新一篇文章</span>
        </div>
      )}
    </div>
  )
}
