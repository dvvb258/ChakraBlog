const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

/**
 * Checks whether the given value is a valid RFC 9562 UUID string.
 */
export function isValidUuid(id: string | number | null | undefined): boolean {
  if (typeof id !== 'string') return false
  return UUID_PATTERN.test(id.trim())
}

/**
 * Normalizes a UUID string to lowercase; returns null when invalid.
 */
export function normalizeUuid(id: string | number | null | undefined): string | null {
  if (typeof id !== 'string') return null
  const normalized = id.trim().toLowerCase()
  return UUID_PATTERN.test(normalized) ? normalized : null
}

/**
 * Parses a positive integer route/query parameter safely.
 */
export function parsePositiveInt(value: string | string[] | null | undefined, fallback = 1): number {
  const raw = Array.isArray(value) ? value[0] : value
  if (typeof raw !== 'string') return fallback
  const trimmed = raw.trim()
  if (!/^\d+$/.test(trimmed)) return fallback
  const parsed = Number.parseInt(trimmed, 10)
  return Number.isSafeInteger(parsed) && parsed >= 1 ? parsed : fallback
}

/**
 * Checks whether an image URL should bypass Next.js image optimization.
 */
export function isExternalUrl(url?: string | null): boolean {
  if (!url) return false
  const trimmed = url.trim()
  return /^https?:\/\//i.test(trimmed) || /\.svg(?:[?#]|$)/i.test(trimmed)
}

/**
 * Validates that an image URL is either a safe site-relative path or an HTTP(S) URL.
 */
export function isSafeImageUrl(url?: string | null): url is string {
  if (typeof url !== 'string') return false
  const trimmed = url.trim()
  if (!trimmed) return false

  if (trimmed.startsWith('/')) {
    return !trimmed.startsWith('//')
  }

  try {
    const parsed = new URL(trimmed)
    return parsed.protocol === 'http:' || parsed.protocol === 'https:'
  } catch {
    return false
  }
}

/**
 * Returns a safe image src or falls back to a known local asset.
 */
export function resolveSafeImageUrl(
  url?: string | null,
  fallback = '/favicon.svg'
): string {
  if (isSafeImageUrl(url)) return url.trim()
  if (isSafeImageUrl(fallback)) return fallback.trim()
  return '/favicon.svg'
}

/**
 * Validates external navigation URLs to allow HTTP(S) only.
 */
export function resolveSafeExternalUrl(url?: string | null, fallback = ''): string {
  if (typeof url === 'string') {
    const trimmed = url.trim()
    if (trimmed) {
      try {
        const parsed = new URL(trimmed)
        if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
          return trimmed
        }
      } catch {
        // Invalid URL falls back safely.
      }
    }
  }

  if (fallback && fallback !== url) {
    return resolveSafeExternalUrl(fallback, '')
  }

  return ''
}

/**
 * Sanitizes an email address string.
 */
export function sanitizeEmailAddress(email?: string | null): string {
  if (typeof email !== 'string') return ''
  const stripped = email.trim().replace(/^mailto:/i, '').trim()
  if (!stripped || stripped.length > 254 || /[\s:<>]/.test(stripped) || !stripped.includes('@')) {
    return ''
  }
  return stripped
}
