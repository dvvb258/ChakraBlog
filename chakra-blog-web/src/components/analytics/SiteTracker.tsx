'use client'

import { useEffect } from 'react'
import { recordSystemVisit } from '@/lib/api'

export default function SiteTracker() {
  useEffect(() => {
    // Report once per browser session so client-side route transitions do not inflate visits.
    let hasReported: string | null = null
    try {
      hasReported = sessionStorage.getItem('ba_visit_reported')
      if (!hasReported) {
        sessionStorage.setItem('ba_visit_reported', 'pending')
      }
    } catch {
      // Proceed once even when sessionStorage is unavailable.
    }

    if (!hasReported) {
      void recordSystemVisit()
        .then(() => {
          try {
            sessionStorage.setItem('ba_visit_reported', '1')
          } catch {
            // Ignore restricted storage errors.
          }
        })
        .catch((error: unknown) => {
          try {
            sessionStorage.removeItem('ba_visit_reported')
          } catch {
            // Ignore restricted storage errors.
          }
          console.error('[SiteTracker] Failed to report visit', error)
        })
    }
  }, [])

  return null
}
