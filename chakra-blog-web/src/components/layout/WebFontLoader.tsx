'use client'

import { useEffect } from 'react'

const FONT_HREF = 'https://cdn.jsdelivr.net/npm/lxgw-wenkai-screen-webfont@1.7.0/style.min.css'

/**
 * Loads the WenKai display font asynchronously after hydration so slow or
 * blocked CDN requests never stall initial paint.
 */
export default function WebFontLoader() {
  useEffect(() => {
    if (document.querySelector('link[data-webfont="lxgw-wenkai"]')) return

    const link = document.createElement('link')
    link.rel = 'stylesheet'
    link.href = FONT_HREF
    link.setAttribute('data-webfont', 'lxgw-wenkai')
    document.head.appendChild(link)
  }, [])

  return null
}
