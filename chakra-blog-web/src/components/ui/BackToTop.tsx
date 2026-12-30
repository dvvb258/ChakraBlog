'use client'

import React, { useEffect, useRef, useState } from 'react'
import { siteConfig } from '@/config/site'

/**
 * Minimal geometric three-prong kunai icon for the Hiraishin back-to-top easter egg.
 */
function KunaiIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" fill="none" className={className} aria-hidden="true">
      <path
        d="M16 3L21 15L27 17L20 19.5H12L5 17L11 15L16 3Z"
        className="fill-stone-700 dark:fill-slate-200 stroke-stone-900 dark:stroke-slate-900"
        strokeWidth="1.2"
        strokeLinejoin="round"
      />
      <rect x="14.5" y="19.5" width="3" height="5.5" rx="1" className="fill-theme-primary" />
      <circle
        cx="16"
        cy="27.2"
        r="2.1"
        className="stroke-stone-700 dark:stroke-slate-200"
        strokeWidth="1.6"
      />
    </svg>
  )
}

export default function BackToTop() {
  const [visible, setVisible] = useState(false)
  const [isTeleporting, setIsTeleporting] = useState(false)
  const [isLanding, setIsLanding] = useState(false)
  const teleportTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const landingTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  useEffect(() => {
    return () => {
      if (teleportTimerRef.current) clearTimeout(teleportTimerRef.current)
      if (landingTimerRef.current) clearTimeout(landingTimerRef.current)
    }
  }, [])

  useEffect(() => {
    const handleScroll = () => {
      if (isTeleporting || isLanding) return
      setVisible(window.scrollY > 240)
    }

    window.addEventListener('scroll', handleScroll, { passive: true })
    handleScroll()
    return () => window.removeEventListener('scroll', handleScroll)
  }, [isTeleporting, isLanding])

  const handleTeleportTop = () => {
    if (isTeleporting || isLanding) return
    setIsTeleporting(true)
    window.scrollTo({ top: 0, behavior: 'smooth' })

    if (teleportTimerRef.current) clearTimeout(teleportTimerRef.current)
    if (landingTimerRef.current) clearTimeout(landingTimerRef.current)
    teleportTimerRef.current = setTimeout(() => {
      setIsTeleporting(false)
      setIsLanding(true)
      landingTimerRef.current = setTimeout(() => {
        setIsLanding(false)
        if (window.scrollY <= 240) setVisible(false)
      }, 650)
    }, 420)
  }

  if (!visible && !isTeleporting && !isLanding) return null

  return (
    <>
      <style>{`
        @keyframes kunaiAscend {
          0% { transform: translateY(0) scale(1); opacity: 1; }
          100% { transform: translateY(-96px) scale(0.5); opacity: 0; }
        }
        @keyframes kunaiDrop {
          0% { transform: translateY(-40px) scale(0.7); opacity: 0; }
          70% { transform: translateY(2px) scale(1.06); opacity: 1; }
          100% { transform: translateY(0) scale(1); opacity: 1; }
        }
      `}</style>

      <div className="fixed bottom-6 right-6 z-40 select-none">
        <button
          onClick={handleTeleportTop}
          type="button"
          aria-label="回到顶部"
          title={siteConfig.backToTop.title}
          className="group relative w-11 h-11 rounded-full bg-theme-surface border border-theme-border/80 hover:border-theme-primary/60 transition-colors flex items-center justify-center cursor-pointer active:scale-95"
        >
          <div
            style={{
              animation: isTeleporting
                ? 'kunaiAscend 0.42s cubic-bezier(0.22, 1, 0.36, 1) forwards'
                : isLanding
                ? 'kunaiDrop 0.45s cubic-bezier(0.22, 1, 0.36, 1) forwards'
                : 'none',
            }}
          >
            <KunaiIcon className="w-6 h-6 transition-transform duration-200 group-hover:-translate-y-0.5" />
          </div>

          <span className="absolute -top-7 left-1/2 -translate-x-1/2 opacity-0 group-hover:opacity-100 transition-opacity duration-200 pointer-events-none whitespace-nowrap text-[10px] font-mono px-2 py-0.5 rounded-full bg-theme-surface border border-theme-border/80 text-theme-primary">
            {siteConfig.backToTop.runeText}
          </span>
        </button>
      </div>
    </>
  )
}
