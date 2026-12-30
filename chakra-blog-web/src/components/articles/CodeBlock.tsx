'use client'

import React, { useEffect, useMemo, useRef, useState } from 'react'
import { Check, Copy } from 'lucide-react'
import Prism from 'prismjs'

// Prevent Prism from mutating DOM attributes automatically on the client.
Prism.manual = true

import 'prismjs/components/prism-csharp'
import 'prismjs/components/prism-python'
import 'prismjs/components/prism-typescript'
import 'prismjs/components/prism-javascript'
import 'prismjs/components/prism-bash'
import 'prismjs/components/prism-json'
import 'prismjs/components/prism-yaml'
import 'prismjs/components/prism-markdown'
import 'prismjs/components/prism-sql'
import 'prismjs/components/prism-docker'
import 'prismjs/components/prism-diff'

interface CodeBlockProps {
  language?: string
  code: string
}

const LANGUAGE_LABELS: Record<string, string> = {
  csharp: 'C#',
  cs: 'C#',
  dotnet: '.NET',
  python: 'Python',
  py: 'Python',
  typescript: 'TypeScript',
  ts: 'TypeScript',
  tsx: 'TSX',
  javascript: 'JavaScript',
  js: 'JavaScript',
  jsx: 'JSX',
  bash: 'Shell',
  sh: 'Shell',
  shell: 'Shell',
  json: 'JSON',
  yaml: 'YAML',
  yml: 'YAML',
  sql: 'SQL',
  docker: 'Dockerfile',
  dockerfile: 'Dockerfile',
  diff: 'Diff',
}

export default function CodeBlock({ language = 'text', code }: CodeBlockProps) {
  const [copied, setCopied] = useState(false)
  const copyTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  useEffect(() => {
    return () => {
      if (copyTimerRef.current) clearTimeout(copyTimerRef.current)
    }
  }, [])

  const normalizedLang = language.toLowerCase().trim()
  const displayLabel = LANGUAGE_LABELS[normalizedLang] || normalizedLang.toUpperCase() || 'CODE'

  const highlightedHtml = useMemo(() => {
    const rawCode = code.trim()
    try {
      const grammar = Prism.languages[normalizedLang] || Prism.languages.javascript
      if (grammar) {
        return Prism.highlight(rawCode, grammar, normalizedLang)
      }
    } catch {
      // Fall back to escaped plain text if Prism fails to tokenize.
    }
    return rawCode
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
  }, [code, normalizedLang])

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(code)
      setCopied(true)
      if (copyTimerRef.current) clearTimeout(copyTimerRef.current)
      copyTimerRef.current = setTimeout(() => setCopied(false), 2000)
    } catch {
      // Ignore clipboard failures in restricted browser contexts.
    }
  }

  return (
    <div className="code-block-surface my-6 rounded-lg overflow-hidden font-mono text-xs">
      <div className="code-block-header flex items-center justify-between px-4 py-2 select-none">
        <span className="text-[11px] font-medium text-[#b5becb] uppercase tracking-wider">
          {displayLabel}
        </span>

        <button
          onClick={handleCopy}
          type="button"
          title="复制代码"
          aria-label="复制代码到剪贴板"
          className="flex items-center gap-1.5 px-2 py-1 rounded-md text-[11px] font-medium text-[#9aa4b4] hover:text-[#ecf0f5] hover:bg-white/10 transition-colors cursor-pointer"
        >
          {copied ? (
            <>
              <Check className="w-3.5 h-3.5 text-[#84c79c]" />
              <span className="text-[#84c79c]">已复制</span>
            </>
          ) : (
            <>
              <Copy className="w-3.5 h-3.5" />
              <span>复制</span>
            </>
          )}
        </button>
      </div>

      <div className="p-4 overflow-x-auto">
        <pre
          suppressHydrationWarning
          className="!bg-transparent !p-0 !m-0 !border-0 !shadow-none"
        >
          <code
            suppressHydrationWarning
            className={`language-${normalizedLang}`}
            dangerouslySetInnerHTML={{ __html: highlightedHtml }}
          />
        </pre>
      </div>
    </div>
  )
}
