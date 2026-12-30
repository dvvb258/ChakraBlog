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

  const sceneRef = useRef<HTMLDivElement>(null)
  const jutsuFadeTimerRef = useRef<NodeJS.Timeout | null>(null)
  const jutsuEndTimerRef = useRef<NodeJS.Timeout | null>(null)
  const shakeTimerRef = useRef<NodeJS.Timeout | null>(null)
  const flashTimerRef = useRef<NodeJS.Timeout | null>(null)

  const [jutsuPhase, setJutsuPhase] = useState<'idle' | 'active' | 'fading'>('idle')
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
    setJutsuPhase('active')
    setIsShaking(true)

    if (flashTimerRef.current) clearTimeout(flashTimerRef.current)
    if (isDark) {
      setIsFlashing(true)
      flashTimerRef.current = setTimeout(() => setIsFlashing(false), 380)
    }

    if (shakeTimerRef.current) clearTimeout(shakeTimerRef.current)
    shakeTimerRef.current = setTimeout(() => setIsShaking(false), 400)

    if (jutsuFadeTimerRef.current) clearTimeout(jutsuFadeTimerRef.current)
    if (jutsuEndTimerRef.current) clearTimeout(jutsuEndTimerRef.current)

    jutsuFadeTimerRef.current = setTimeout(() => setJutsuPhase('fading'), 2800)
    jutsuEndTimerRef.current = setTimeout(() => setJutsuPhase('idle'), 3300)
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
      <div
        className={`${styles.stage} ${isShaking ? styles.stageShake : ''}`}
      >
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

        <div className={styles.edgeFade} aria-hidden="true" />

        {isDark && isFlashing && <div className={styles.lightningFlash} aria-hidden="true" />}

        <button
          type="button"
          className={styles.contact}
          title={charConfig.actionPrompt}
          aria-label={charConfig.actionPrompt}
          onClick={handleTouch}
        >
          <ChakraJutsuCanvas
            jutsuType={isDark ? 'chidori' : 'rasengan'}
            active={true}
            mode={isJutsuVisible ? 'full' : 'idle'}
            fading={isJutsuFading}
            width={isDark ? 340 : 200}
            height={isDark ? 340 : 200}
          />

          {!isDark && isJutsuVisible && (
            <div className={`${styles.rasenganGoldenHalo} ${isJutsuFading ? styles.jutsuFading : ''}`} />
          )}

          {jutsuPhase === 'active' && (
            <div className={styles.burst} aria-hidden="true">
              <i />
              <i />
              <i />
            </div>
          )}
        </button>
      </div>
    </div>
  )
}
