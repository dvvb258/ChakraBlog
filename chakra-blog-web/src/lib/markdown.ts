export function stripMarkdown(text: string): string {
  if (!text) return ''
  return text
    .replace(/`([^`]+)`/g, '$1')
    .replace(/\*\*\*([^*]+)\*\*\*/g, '$1')
    .replace(/\*\*([^*]+)\*\*/g, '$1')
    .replace(/\*([^*]+)\*/g, '$1')
    .replace(/___([^_]+)___/g, '$1')
    .replace(/__([^_]+)__/g, '$1')
    .replace(/_([^_]+)_/g, '$1')
    .replace(/~~([^~]+)~~/g, '$1')
    .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
    .replace(/<[^>]+>/g, '')
    .trim()
}

export function slugify(text: string): string {
  return String(text)
    .toLowerCase()
    .replace(/[^\w\u4e00-\u9fa5]+/g, '-')
    .replace(/^-+|-+$/g, '')
}

export interface TocItem {
  id: string
  text: string
  level: number
  line: number
}

// Allocate deterministic unique anchor IDs across repeated or punctuation-only headings.
export function createHeadingSlugger(): (text: string) => string {
  const counts = new Map<string, number>()

  return (text: string) => {
    const base = slugify(text) || 'section'
    const currentCount = (counts.get(base) ?? 0) + 1
    counts.set(base, currentCount)
    return currentCount === 1 ? base : `${base}-${currentCount}`
  }
}

export function extractToc(markdown: string): TocItem[] {
  if (!markdown) return []
  const lines = markdown.replace(/\r\n/g, '\n').split('\n')
  const items: TocItem[] = []
  const allocateId = createHeadingSlugger()

  let activeFenceChar: '`' | '~' | null = null
  let activeFenceLen = 0

  lines.forEach((rawLine, index) => {
    const fenceMatch = /^\s*(`{3,}|~{3,})/.exec(rawLine)
    if (fenceMatch) {
      const marker = fenceMatch[1]
      const ch = marker[0] as '`' | '~'
      if (!activeFenceChar) {
        activeFenceChar = ch
        activeFenceLen = marker.length
      } else if (activeFenceChar === ch && marker.length >= activeFenceLen && /^\s*(`{3,}|~{3,})\s*$/.test(rawLine)) {
        activeFenceChar = null
        activeFenceLen = 0
      }
      return
    }

    if (activeFenceChar) return

    const headingMatch = /^(#{2,3})\s+(.+)$/.exec(rawLine)
    if (!headingMatch) return

    const level = headingMatch[1].length
    const rawText = headingMatch[2].replace(/\s+#+\s*$/, '').trim()
    const text = stripMarkdown(rawText)
    const id = allocateId(text)
    items.push({ id, text, level, line: index + 1 })
  })

  return items
}

export const extractHeadings = extractToc
