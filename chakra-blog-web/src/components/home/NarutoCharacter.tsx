'use client'

import React, { useEffect, useRef, useState } from 'react'
import Image from 'next/image'
import { useTheme } from 'next-themes'
import styles from './naruto-visual.module.css'
import { siteConfig } from '@/config/site'
import ChakraJutsuCanvas from './ChakraJutsuCanvas'

export default function NarutoCharacter() {
  const { resolvedTheme } = useTheme()
  const [mounted, setMounted] = useState(false)
  const isDark = mounted && resolvedTheme === 'dark'
  const character = isDark ? 'sasuke' : 'naruto'
  const charConfig = isDark ? siteConfig.character.dark : siteConfig.character.light

  // Pixel-measured centers aligned to naruto.webp orb & sasuke.webp fingertip lightning core
  const originX = isDark ? 0.775 : 0.2
  const originY = isDark ? 0.63 : 0.59

  const sceneRef = useRef<HTMLDivElement>(null)
  const jutsuFadeTimerRef = useRef<NodeJS.Timeout | null>(null)
  const jutsuEndTimerRef = useRef<NodeJS.Timeout | null>(null)
  const shakeTimerRef = useRef<NodeJS.Timeout | null>(null)
  const flashTimerRef = useRef<NodeJS.Timeout | null>(null)

  const [jutsuPhase, setJutsuPhase] = useState<'idle' | 'active' | 'fading'>('idle')
  const [burstKey, setBurstKey] = useState(0)
  const [isShaking, setIsShaking] = useState(false)
  const [isFlashing, setIsFlashing] = useState(false)

  useEffect(() => {
    setMounted(true)
  }, [])

  useEffect(() => {
    setJutsuPhase('idle')
    setIsShaking(false)
    setIsFlashing(false)
    if (jutsuFadeTimerRef.current) clearTimeout(jutsuFadeTimerRef.current)
    if (jutsuEndTimerRef.current) clearTimeout(jutsuEndTimerRef.current)
    if (shakeTimerRef.current) clearTimeout(shakeTimerRef.current)
    if (flashTimerRef.current) clearTimeout(flashTimerRef.current)

    return () => {
      if (jutsuFadeTimerRef.current) clearTimeout(jutsuFadeTimerRef.current)
      if (jutsuEndTimerRef.current) clearTimeout(jutsuEndTimerRef.current)
      if (shakeTimerRef.current) clearTimeout(shakeTimerRef.current)
      if (flashTimerRef.current) clearTimeout(flashTimerRef.current)
    }
  }, [resolvedTheme])

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerType !== 'mouse') return
    const bounds = e.currentTarget.getBoundingClientRect()
    const x = (e.clientX - bounds.left) / bounds.width - 0.5
    const y = (e.clientY - bounds.top) / bounds.height - 0.5
    sceneRef.current?.style.setProperty('--look-x', `${x * 6}px`)
    sceneRef.current?.style.setProperty('--look-y', `${y * 4}px`)
  }

  const handlePointerLeave = () => {
    sceneRef.current?.style.setProperty('--look-x', '0px')
    sceneRef.current?.style.setProperty('--look-y', '0px')
  }

  const handleTouch = () => {
    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches

    if (prefersReducedMotion) return

    setJutsuPhase('active')
    setBurstKey((prev) => prev + 1)
    setIsShaking(true)

    if (flashTimerRef.current) clearTimeout(flashTimerRef.current)
    if (isDark) {
      setIsFlashing(true)
      flashTimerRef.current = setTimeout(() => setIsFlashing(false), 320)
    }

    if (shakeTimerRef.current) clearTimeout(shakeTimerRef.current)
    shakeTimerRef.current = setTimeout(() => setIsShaking(false), 360)

    if (jutsuFadeTimerRef.current) clearTimeout(jutsuFadeTimerRef.current)
    if (jutsuEndTimerRef.current) clearTimeout(jutsuEndTimerRef.current)

    jutsuFadeTimerRef.current = setTimeout(() => setJutsuPhase('fading'), 2600)
    jutsuEndTimerRef.current = setTimeout(() => setJutsuPhase('idle'), 3150)
  }

  const isJutsuVisible = jutsuPhase === 'active' || jutsuPhase === 'fading'
  const isJutsuFading = jutsuPhase === 'fading'

  return (
    <div
      ref={sceneRef}
      className={styles.scene}
      data-character={character}
      onPointerMove={handlePointerMove}
      onPointerLeave={handlePointerLeave}
    >
      <div className={`${styles.stage} ${isShaking ? styles.stageShake : ''}`}>
        <Image
          unoptimized
          key={charConfig.src}
          className={`${styles.portrait} ${!isDark ? 'mix-blend-multiply' : ''}`}
          src={charConfig.src}
          width={800}
          height={800}
          alt={charConfig.name}
          priority
          draggable={false}
        />

        {/* Subtle ambient lightning flash lighting Sasuke's sleeve and backdrop */}
        {isDark && isFlashing && <div className={styles.lightningFlash} aria-hidden="true" />}

        {/* Stage-sized jutsu canvas prevents clipping on both desktop and narrow phones */}
        <ChakraJutsuCanvas
          jutsuType={isDark ? 'chidori' : 'rasengan'}
          mode={isJutsuVisible ? 'full' : 'idle'}
          fading={isJutsuFading}
          originX={originX}
          originY={originY}
          burstKey={burstKey}
          className={styles.jutsuCanvas}
        />

        <div className={styles.edgeFade} aria-hidden="true" />

        <button
          type="button"
          className={styles.contact}
          title={charConfig.actionPrompt}
          aria-label={charConfig.actionPrompt}
          onClick={handleTouch}
        />
      </div>
    </div>
  )
}
