'use client'

import React, { useEffect, useRef } from 'react'

interface ChakraJutsuCanvasProps {
  jutsuType: 'rasengan' | 'chidori'
  mode: 'full' | 'idle'
  fading: boolean
  originX: number
  originY: number
  burstKey?: number
  className?: string
}

interface Point {
  x: number
  y: number
}

interface BoltSegment {
  x1: number
  y1: number
  x2: number
  y2: number
  width: number
  /** Taper weight 1 (root) -> 0.2 (tip). */
  taper: number
  isBranch: boolean
}

interface LightningBolt {
  segments: BoltSegment[]
  life: number
  maxLife: number
  intensity: number
  flickerPhase: number
  jitterScale: number
  kind: 'core' | 'leader' | 'arc'
}

interface SparkStreak {
  x: number
  y: number
  vx: number
  vy: number
  len: number
  life: number
  maxLife: number
  width: number
  hue: 'white' | 'cyan' | 'blue'
}

interface RasenganMote {
  angle: number
  radius: number
  speed: number
  size: number
  alpha: number
  tint: 'white' | 'ice' | 'sky' | 'amber'
  direction: 1 | -1
}

/** Pixel-measured fingertip, knuckle, and painted-arc anchors relative to (0.775, 0.630) in sasuke.webp. */
const SASUKE_HAND_ANCHORS: ReadonlyArray<Point> = [
  { x: -0.125, y: 0.005 },  // arc crest over thumb/index back
  { x: -0.12, y: 0.045 },   // index knuckle
  { x: -0.075, y: 0.0 },    // index mid-joint
  { x: 0.0, y: -0.03 },     // index fingertip
  { x: 0.04, y: 0.032 },    // middle fingertip
  { x: 0.02, y: 0.105 },    // ring fingertip
  { x: 0.01, y: 0.16 },     // pinky fingertip
  { x: 0.02, y: -0.125 },   // upper painted bolt peak
]

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v))
}

function rand(min: number, max: number): number {
  return min + Math.random() * (max - min)
}

/**
 * Generates a jagged lightning bolt tree using perpendicular normal displacement
 * and recursive acute branching. Width tapers cleanly from root to tip.
 */
function buildBoltTree(
  ax: number,
  ay: number,
  bx: number,
  by: number,
  baseWidth: number,
  roughness: number,
  maxDepth: number,
  branchChance: number,
  pinEnds: boolean
): BoltSegment[] {
  const segments: BoltSegment[] = []

  const subdivide = (
    p1x: number,
    p1y: number,
    p2x: number,
    p2y: number,
    disp: number,
    width: number,
    t1: number,
    t2: number,
    depth: number,
    isBranch: boolean
  ) => {
    const dx = p2x - p1x
    const dy = p2y - p1y
    const dist = Math.hypot(dx, dy)

    if (depth <= 0 || dist < 6) {
      segments.push({
        x1: p1x,
        y1: p1y,
        x2: p2x,
        y2: p2y,
        width,
        taper: (t1 + t2) * 0.5,
        isBranch,
      })
      return
    }

    // Normal vector perpendicular to segment for physically plausible kinks
    const nx = -dy / (dist || 1)
    const ny = dx / (dist || 1)
    const env = pinEnds ? Math.sin(((t1 + t2) * 0.5) * Math.PI) * 0.8 + 0.25 : 1
    const offset = (Math.random() - 0.5) * 2 * disp * env
    const midX = (p1x + p2x) * 0.5 + nx * offset
    const midY = (p1y + p2y) * 0.5 + ny * offset
    const midT = (t1 + t2) * 0.5

    subdivide(p1x, p1y, midX, midY, disp * 0.54, width, t1, midT, depth - 1, isBranch)
    subdivide(midX, midY, p2x, p2y, disp * 0.54, width, midT, t2, depth - 1, isBranch)

    // Fork sharp secondary leaders forward at acute angles (20-48 deg)
    if (!isBranch && depth >= 2 && Math.random() < branchChance) {
      const baseAngle = Math.atan2(dy, dx)
      const side = Math.random() > 0.5 ? 1 : -1
      const forkAngle = baseAngle + side * rand(0.35, 0.84)
      const forkLen = dist * rand(0.38, 0.72)
      const fx = midX + Math.cos(forkAngle) * forkLen
      const fy = midY + Math.sin(forkAngle) * forkLen
      subdivide(
        midX,
        midY,
        fx,
        fy,
        disp * 0.48,
        Math.max(0.7, width * 0.58),
        midT * 0.85,
        0.16,
        Math.max(1, depth - 2),
        true
      )
    }
  }

  subdivide(ax, ay, bx, by, roughness, baseWidth, 1.0, 0.2, maxDepth, false)
  return segments
}

/**
 * Generates an open jagged electric ring segment hugging the palm or wrist.
 */
function buildArcBolt(
  cx: number,
  cy: number,
  radius: number,
  startAngle: number,
  arcSpan: number,
  steps: number,
  jitter: number,
  baseWidth: number
): BoltSegment[] {
  const segments: BoltSegment[] = []
  let prevX = cx + Math.cos(startAngle) * radius
  let prevY = cy + Math.sin(startAngle) * radius

  for (let i = 1; i <= steps; i++) {
    const u = i / steps
    const angle = startAngle + arcSpan * u
    const r = radius + (Math.random() - 0.5) * 2 * jitter
    const x = cx + Math.cos(angle) * r
    const y = cy + Math.sin(angle) * r
    const taper = 0.25 + Math.sin(u * Math.PI) * 0.75
    segments.push({ x1: prevX, y1: prevY, x2: x, y2: y, width: baseWidth, taper, isBranch: false })
    prevX = x
    prevY = y
  }
  return segments
}

/**
 * Draws lightning bolts using 3 batched additive passes (cobalt aura -> cyan corona -> white core)
 * instead of slow/muddy per-segment shadowBlur calls.
 */
function renderBoltsAdditive(
  ctx: CanvasRenderingContext2D,
  bolts: LightningBolt[],
  globalAlpha: number,
  time: number
): void {
  if (bolts.length === 0 || globalAlpha <= 0.01) return

  const passes: ReadonlyArray<{ color: string; widthMul: number; alphaMul: number }> = [
    { color: '37, 99, 235', widthMul: 5.0, alphaMul: 0.22 },   // cobalt aura
    { color: '56, 189, 248', widthMul: 2.2, alphaMul: 0.56 },  // electric cyan corona
    { color: '245, 251, 255', widthMul: 0.85, alphaMul: 0.96 }, // incandescent white core
  ]

  ctx.save()
  ctx.globalCompositeOperation = 'lighter'
  ctx.lineCap = 'round'
  ctx.lineJoin = 'round'

  for (const pass of passes) {
    for (const bolt of bolts) {
      const lifeRatio = bolt.life / bolt.maxLife
      // Crisp birth flash + subtle strobe + fast tail snap-out
      const birthBoost = lifeRatio > 0.82 ? 1.2 : 1.0
      const flicker = 0.78 + 0.22 * Math.sin(time * 0.95 + bolt.flickerPhase)
      const fade = lifeRatio < 0.35 ? lifeRatio / 0.35 : 1.0
      const boltAlpha = clamp(
        globalAlpha * bolt.intensity * fade * flicker * birthBoost * pass.alphaMul,
        0,
        1
      )
      if (boltAlpha <= 0.01) continue

      const jAmp = bolt.jitterScale
      ctx.strokeStyle = `rgba(${pass.color}, ${boltAlpha})`

      const jitterX = (px: number, py: number) =>
        Math.sin(time * 1.7 + px * 0.13 + py * 0.07 + bolt.flickerPhase) * 0.5 * jAmp
      const jitterY = (px: number, py: number) =>
        Math.cos(time * 1.9 + py * 0.17 + px * 0.05 + bolt.flickerPhase) * 0.5 * jAmp

      for (const seg of bolt.segments) {
        const lineW = Math.max(0.45, seg.width * seg.taper * pass.widthMul * (seg.isBranch ? 0.82 : 1))
        ctx.lineWidth = lineW
        ctx.beginPath()
        ctx.moveTo(seg.x1 + jitterX(seg.x1, seg.y1), seg.y1 + jitterY(seg.x1, seg.y1))
        ctx.lineTo(seg.x2 + jitterX(seg.x2, seg.y2), seg.y2 + jitterY(seg.x2, seg.y2))
        ctx.stroke()
      }
    }
  }

  ctx.restore()
}

export default function ChakraJutsuCanvas({
  jutsuType,
  mode,
  fading,
  originX,
  originY,
  burstKey = 0,
  className = '',
}: ChakraJutsuCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const modeRef = useRef(mode)
  const fadingRef = useRef(fading)
  const opacityRef = useRef(mode === 'full' ? 1 : 0)
  const burstAgeRef = useRef(0)
  const boltsRef = useRef<LightningBolt[]>([])
  const sparksRef = useRef<SparkStreak[]>([])
  const motesRef = useRef<RasenganMote[]>([])
  const frameRef = useRef(0)

  // Keep latest mode/fading readable inside the single persistent rAF loop
  useEffect(() => {
    modeRef.current = mode
    fadingRef.current = fading
  }, [mode, fading])

  // Trigger opening snap ring and initial violent arcs on each click burst
  useEffect(() => {
    if (burstKey === 0) return
    burstAgeRef.current = 0
    opacityRef.current = 1

    const canvas = canvasRef.current
    if (!canvas || jutsuType !== 'chidori') return

    const rect = canvas.getBoundingClientRect()
    const w = rect.width || 360
    const h = rect.height || 360
    const s = Math.min(w, h) / 360
    const cx = w * originX
    const cy = h * originY

    // Opening fractured electric shockwave arcs around Sasuke's palm
    const nextBolts: LightningBolt[] = []
    for (let i = 0; i < 2; i++) {
      const start = i * Math.PI + rand(-0.4, 0.4)
      nextBolts.push({
        segments: buildArcBolt(cx, cy, 26 * s, start, rand(1.1, 1.8), 10, 6 * s, 2.2 * s),
        life: 9,
        maxLife: 9,
        intensity: 1.0,
        flickerPhase: rand(0, 6.28),
        jitterScale: 1.8 * s,
        kind: 'arc',
      })
    }

    // Immediate opening spark needle burst
    for (let i = 0; i < 18; i++) {
      const angle = rand(-Math.PI * 0.9, Math.PI * 0.7)
      const speed = rand(3.5, 8.8) * s
      sparksRef.current.push({
        x: cx + Math.cos(angle) * rand(4, 14) * s,
        y: cy + Math.sin(angle) * rand(4, 14) * s,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        len: rand(10, 22) * s,
        life: rand(12, 24),
        maxLife: 24,
        width: rand(0.9, 1.8) * s,
        hue: i % 3 === 0 ? 'white' : i % 3 === 1 ? 'cyan' : 'blue',
      })
    }

    boltsRef.current = [...nextBolts, ...boltsRef.current.slice(0, 8)]
  }, [burstKey, jutsuType, originX, originY])

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return

    let width = 360
    let height = 360
    let rafId: number | null = null
    let isVisible = true
    let isTabVisible = typeof document !== 'undefined' ? !document.hidden : true

    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches

    const resize = () => {
      const rect = canvas.getBoundingClientRect()
      if (rect.width === 0 || rect.height === 0) return
      const dpr = Math.min(window.devicePixelRatio || 1, 2)
      width = rect.width
      height = rect.height
      canvas.width = Math.round(width * dpr)
      canvas.height = Math.round(height * dpr)
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    }

    resize()
    const resizeObserver = new ResizeObserver(resize)
    resizeObserver.observe(canvas)

    // Seed orbiting chakra motes for Naruto's Rasengan
    const tints: RasenganMote['tint'][] = ['white', 'ice', 'sky', 'amber']
    motesRef.current = Array.from({ length: 34 }).map((_, i) => ({
      angle: rand(0, Math.PI * 2),
      radius: rand(10, 44),
      speed: rand(0.045, 0.095),
      size: rand(0.8, 1.9),
      alpha: rand(0.35, 0.85),
      tint: tints[i % tints.length],
      direction: Math.random() > 0.18 ? 1 : -1,
    }))

    // Clear stale bolts when switching between characters
    boltsRef.current = []
    sparksRef.current = []
    frameRef.current = 0

    const drawStaticReducedMotion = () => {
      const s = Math.min(width, height) / 360
      const cx = width * originX
      const cy = height * originY
      ctx.clearRect(0, 0, width, height)
      ctx.save()
      ctx.globalCompositeOperation = 'lighter'
      const grad = ctx.createRadialGradient(cx, cy, 1, cx, cy, 34 * s)
      if (jutsuType === 'chidori') {
        grad.addColorStop(0, 'rgba(240, 249, 255, 0.65)')
        grad.addColorStop(0.35, 'rgba(56, 189, 248, 0.25)')
        grad.addColorStop(1, 'rgba(37, 99, 235, 0)')
      } else {
        grad.addColorStop(0, 'rgba(255, 255, 255, 0.55)')
        grad.addColorStop(0.5, 'rgba(56, 189, 248, 0.22)')
        grad.addColorStop(1, 'rgba(2, 132, 199, 0)')
      }
      ctx.fillStyle = grad
      ctx.beginPath()
      ctx.arc(cx, cy, 34 * s, 0, Math.PI * 2)
      ctx.fill()
      ctx.restore()
    }

    if (prefersReducedMotion) {
      drawStaticReducedMotion()
      return () => {
        resizeObserver.disconnect()
      }
    }

    const spawnChidoriBolts = (cx: number, cy: number, s: number, isFull: boolean) => {
      const bolts = boltsRef.current

      if (isFull) {
        // 1. Palm-hugging fingertip arcs (connect actual splayed fingers and wrist)
        if (bolts.filter((b) => b.kind === 'core').length < 5) {
          const idxA = Math.floor(rand(0, SASUKE_HAND_ANCHORS.length))
          const idxB = (idxA + Math.floor(rand(1, 4))) % SASUKE_HAND_ANCHORS.length
          const a = SASUKE_HAND_ANCHORS[idxA]
          const b = SASUKE_HAND_ANCHORS[idxB]
          bolts.push({
            segments: buildBoltTree(
              cx + a.x * width,
              cy + a.y * height,
              cx + b.x * width,
              cy + b.y * height,
              rand(1.4, 2.3) * s,
              rand(8, 15) * s,
              4,
              0.38,
              true
            ),
            life: Math.floor(rand(5, 10)),
            maxLife: 10,
            intensity: rand(0.85, 1.05),
            flickerPhase: rand(0, 6.28),
            jitterScale: 1.5 * s,
            kind: 'core',
          })
        }

        // 2. Asymmetric primary discharge leaders fanning from the fingertips
        // into the dark upper/right backdrop while keeping Sasuke's face clear.
        if (bolts.filter((b) => b.kind === 'leader').length < 7) {
          const roll = Math.random()
          let angle: number
          let maxReach: number
          if (roll < 0.45) {
            // Sweeping upward into open backdrop space above his hand
            angle = rand(-Math.PI * 0.62, -Math.PI * 0.2)
            maxReach = rand(72, 132) * s
          } else if (roll < 0.8) {
            // Right / lower-right discharge off middle and ring fingertips
            angle = rand(-Math.PI * 0.2, Math.PI * 0.48)
            maxReach = rand(48, 86) * s
          } else {
            // Curling downward past pinky / back toward index knuckle
            angle = rand(Math.PI * 0.48, Math.PI * 0.88)
            maxReach = rand(44, 78) * s
          }

          const startOffset = rand(4, 12) * s
          const sx = cx + Math.cos(angle) * startOffset
          const sy = cy + Math.sin(angle) * startOffset
          const ex = clamp(cx + Math.cos(angle) * maxReach, width * 0.05, width * 0.96)
          const ey = clamp(cy + Math.sin(angle) * maxReach, height * 0.06, height * 0.94)

          bolts.push({
            segments: buildBoltTree(
              sx,
              sy,
              ex,
              ey,
              rand(1.6, 2.7) * s,
              rand(18, 30) * s,
              4,
              0.62,
              false
            ),
            life: Math.floor(rand(4, 9)),
            maxLife: 9,
            intensity: rand(0.85, 1.1),
            flickerPhase: rand(0, 6.28),
            jitterScale: 1.9 * s,
            kind: 'leader',
          })
        }

        // 3. Tight crackling circular arc orbiting just off Sasuke's knuckles
        if (Math.random() < 0.35 && bolts.filter((b) => b.kind === 'arc').length < 3) {
          const r = rand(18, 38) * s
          bolts.push({
            segments: buildArcBolt(cx, cy, r, rand(0, Math.PI * 2), rand(0.9, 1.9), 8, 5.5 * s, 1.45 * s),
            life: Math.floor(rand(5, 8)),
            maxLife: 8,
            intensity: 0.9,
            flickerPhase: rand(0, 6.28),
            jitterScale: 1.3 * s,
            kind: 'arc',
          })
        }
      } else {
        // Idle mode: ultra-refined fingertip wisps matching sasuke.webp's hand-drawn ink lines
        if (bolts.length < 2 && Math.random() < 0.24) {
          const idxA = Math.floor(rand(0, 6))
          const idxB = (idxA + Math.floor(rand(1, 3))) % 6
          const a = SASUKE_HAND_ANCHORS[idxA]
          const b = SASUKE_HAND_ANCHORS[idxB]
          bolts.push({
            segments: buildBoltTree(
              cx + a.x * width,
              cy + a.y * height,
              cx + b.x * width,
              cy + b.y * height,
              rand(0.9, 1.35) * s,
              rand(5, 10) * s,
              3,
              0.28,
              true
            ),
            life: Math.floor(rand(6, 13)),
            maxLife: 13,
            intensity: rand(0.6, 0.85),
            flickerPhase: rand(0, 6.28),
            jitterScale: 0.65 * s,
            kind: 'core',
          })
        }
      }
    }

    const renderChidori = (time: number, isFull: boolean, currentAlpha: number, s: number) => {
      const cx = width * originX
      const cy = height * originY

      // Update spark lifetimes & spawn velocity-aligned needle streaks
      if (isFull && sparksRef.current.length < 34) {
        const angle = rand(-Math.PI * 0.65, Math.PI * 0.62)
        const speed = rand(2.2, 6.2) * s
        sparksRef.current.push({
          x: cx + Math.cos(angle) * rand(4, 18) * s,
          y: cy + Math.sin(angle) * rand(4, 18) * s,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed,
          len: rand(7, 17) * s,
          life: rand(10, 22),
          maxLife: 22,
          width: rand(0.8, 1.55) * s,
          hue: Math.random() > 0.45 ? 'white' : Math.random() > 0.4 ? 'cyan' : 'blue',
        })
      } else if (!isFull && currentAlpha > 0.35 && sparksRef.current.length < 4 && Math.random() < 0.08) {
        const angle = rand(-Math.PI * 0.55, Math.PI * 0.45)
        const speed = rand(0.8, 1.9) * s
        sparksRef.current.push({
          x: cx + Math.cos(angle) * rand(10, 22) * s,
          y: cy + Math.sin(angle) * rand(10, 22) * s,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed,
          len: rand(4, 8) * s,
          life: rand(14, 24),
          maxLife: 24,
          width: 0.9 * s,
          hue: 'cyan',
        })
      }

      // Advance active bolt lifetimes & replenish
      if (isFull || currentAlpha > 0.14) {
        spawnChidoriBolts(cx, cy, s, isFull)
      }

      for (const bolt of boltsRef.current) {
        bolt.life -= 1
      }
      boltsRef.current = boltsRef.current.filter((b) => b.life > 0)

      // 1. Soft atmospheric bounce light illuminating hand, collar, and slate halo
      ctx.save()
      ctx.globalCompositeOperation = 'lighter'

      const ambientRadius = (isFull ? 158 : 74) * s
      const ambientPulse = isFull ? 0.9 + Math.sin(time * 0.55) * 0.1 : 1
      const ambientGrad = ctx.createRadialGradient(cx, cy, 2 * s, cx, cy, ambientRadius * ambientPulse)
      ambientGrad.addColorStop(0, `rgba(186, 230, 253, ${0.42 * currentAlpha * (isFull ? 1 : 0.4)})`)
      ambientGrad.addColorStop(0.24, `rgba(56, 189, 248, ${0.24 * currentAlpha * (isFull ? 1 : 0.35)})`)
      ambientGrad.addColorStop(0.55, `rgba(37, 99, 235, ${0.1 * currentAlpha * (isFull ? 1 : 0.25)})`)
      ambientGrad.addColorStop(1, 'rgba(37, 99, 235, 0)')
      ctx.fillStyle = ambientGrad
      ctx.beginPath()
      ctx.arc(cx, cy, ambientRadius * ambientPulse, 0, Math.PI * 2)
      ctx.fill()

      // Tight white-hot ionized palm nucleus (replaces the old crude 4-point star)
      if (isFull) {
        const coreJitterX = (Math.random() - 0.5) * 2.2 * s
        const coreJitterY = (Math.random() - 0.5) * 2.2 * s
        const coreR = (26 + Math.sin(time * 0.72) * 4) * s
        const coreGrad = ctx.createRadialGradient(
          cx + coreJitterX,
          cy + coreJitterY,
          0.5,
          cx,
          cy,
          coreR
        )
        coreGrad.addColorStop(0, `rgba(255, 255, 255, ${0.92 * currentAlpha})`)
        coreGrad.addColorStop(0.22, `rgba(224, 242, 254, ${0.72 * currentAlpha})`)
        coreGrad.addColorStop(0.52, `rgba(56, 189, 248, ${0.28 * currentAlpha})`)
        coreGrad.addColorStop(1, 'rgba(37, 99, 235, 0)')
        ctx.fillStyle = coreGrad
        ctx.beginPath()
        ctx.arc(cx, cy, coreR, 0, Math.PI * 2)
        ctx.fill()
      }

      ctx.restore()

      // 2. Crisp 3-pass additive lightning bolts
      renderBoltsAdditive(ctx, boltsRef.current, currentAlpha, time)

      // 3. Velocity-aligned flying spark needles
      if (sparksRef.current.length > 0) {
        ctx.save()
        ctx.globalCompositeOperation = 'lighter'
        ctx.lineCap = 'round'

        for (const sp of sparksRef.current) {
          sp.x += sp.vx
          sp.y += sp.vy
          sp.vx *= 0.96
          sp.vy *= 0.96
          sp.life -= 1
          const r = clamp(sp.life / sp.maxLife, 0, 1)
          const speed = Math.hypot(sp.vx, sp.vy) || 1
          const nx = sp.vx / speed
          const ny = sp.vy / speed
          const tailLen = sp.len * (0.45 + 0.55 * r)
          const rgb = sp.hue === 'white' ? '255, 255, 255' : sp.hue === 'cyan' ? '125, 211, 252' : '59, 130, 246'
          ctx.strokeStyle = `rgba(${rgb}, ${r * currentAlpha * 0.9})`
          ctx.lineWidth = Math.max(0.5, sp.width * r)
          ctx.beginPath()
          ctx.moveTo(sp.x - nx * tailLen, sp.y - ny * tailLen)
          ctx.lineTo(sp.x, sp.y)
          ctx.stroke()
        }

        sparksRef.current = sparksRef.current.filter((sp) => sp.life > 0)
        ctx.restore()
      }
    }

    const renderRasengan = (time: number, isFull: boolean, currentAlpha: number, s: number) => {
      const cx = width * originX
      const cy = height * originY

      const baseR = (isFull ? 32 : 24) * s
      const pulse = Math.sin(time * 0.2) * (isFull ? 3.5 : 2.2) * s
      const coreR = Math.max(1, baseR + pulse)
      const jitterX = isFull ? (Math.random() - 0.5) * 1.8 * s : 0
      const jitterY = isFull ? (Math.random() - 0.5) * 1.8 * s : 0

      // Soft chakra plasma sphere layered over the hand-painted illustration
      ctx.save()
      ctx.globalCompositeOperation = 'screen'

      const sphereGrad = ctx.createRadialGradient(
        cx + jitterX,
        cy + jitterY,
        1,
        cx,
        cy,
        coreR * (isFull ? 1.45 : 1.2)
      )
      sphereGrad.addColorStop(0, `rgba(255, 255, 255, ${0.88 * currentAlpha})`)
      sphereGrad.addColorStop(0.28, `rgba(224, 242, 254, ${0.68 * currentAlpha})`)
      sphereGrad.addColorStop(0.58, `rgba(56, 189, 248, ${0.38 * currentAlpha})`)
      sphereGrad.addColorStop(0.84, `rgba(2, 132, 199, ${0.14 * currentAlpha})`)
      sphereGrad.addColorStop(1, 'rgba(2, 132, 199, 0)')

      ctx.fillStyle = sphereGrad
      ctx.beginPath()
      ctx.arc(cx, cy, coreR * (isFull ? 1.45 : 1.2), 0, Math.PI * 2)
      ctx.fill()

      // Smooth counter-rotating wind-shear spiral arcs (no flat dashed stroke)
      ctx.translate(cx, cy)
      ctx.rotate(time * (isFull ? 0.14 : 0.065))
      const blades = isFull ? 3 : 2
      ctx.lineCap = 'round'
      for (let i = 0; i < blades; i++) {
        ctx.save()
        ctx.rotate((Math.PI * 2 * i) / blades)
        const r = (isFull ? 38 : 29) * s + Math.sin(time * 0.12 + i) * 2 * s
        ctx.strokeStyle = `rgba(224, 242, 254, ${(isFull ? 0.78 : 0.5) * currentAlpha})`
        ctx.lineWidth = (isFull ? 2.6 : 1.5) * s
        ctx.beginPath()
        ctx.arc(0, 0, r, 0, isFull ? Math.PI * 0.75 : Math.PI * 0.58)
        ctx.stroke()

        if (isFull) {
          ctx.strokeStyle = `rgba(56, 189, 248, ${0.52 * currentAlpha})`
          ctx.lineWidth = 4.5 * s
          ctx.beginPath()
          ctx.arc(0, 0, r + 2 * s, 0.1, Math.PI * 0.62)
          ctx.stroke()
        }
        ctx.restore()
      }

      if (isFull) {
        ctx.rotate(-time * 0.24)
        for (let i = 0; i < 2; i++) {
          ctx.rotate(Math.PI)
          ctx.strokeStyle = `rgba(125, 211, 252, ${0.42 * currentAlpha})`
          ctx.lineWidth = 1.8 * s
          ctx.beginPath()
          ctx.arc(0, 0, 50 * s, 0, Math.PI * 0.52)
          ctx.stroke()
        }
      }

      ctx.restore()

      // Orbiting fine chakra motes without per-particle shadowBlur
      ctx.save()
      ctx.globalCompositeOperation = 'lighter'
      const count = isFull ? motesRef.current.length : 14
      for (let i = 0; i < count; i++) {
        const m = motesRef.current[i]
        m.angle += m.speed * m.direction * (isFull ? 1 : 0.55)
        const wobble = Math.sin(time * 0.09 + m.angle * 2) * (isFull ? 5 : 2.5) * s
        const dist = m.radius * (isFull ? 1.15 : 0.72) * s + wobble
        const px = cx + Math.cos(m.angle) * dist
        const py = cy + Math.sin(m.angle) * dist
        const rgb =
          m.tint === 'white'
            ? '255, 255, 255'
            : m.tint === 'ice'
            ? '186, 230, 253'
            : m.tint === 'sky'
            ? '56, 189, 248'
            : '245, 198, 120'

        ctx.fillStyle = `rgba(${rgb}, ${m.alpha * currentAlpha * (isFull ? 0.9 : 0.55)})`
        ctx.beginPath()
        ctx.arc(px, py, Math.max(0.6, m.size * s), 0, Math.PI * 2)
        ctx.fill()
      }
      ctx.restore()
    }

    const render = () => {
      if (!isVisible || !isTabVisible) {
        rafId = null
        return
      }

      frameRef.current += 1
      burstAgeRef.current += 1
      const time = frameRef.current
      const isFull = modeRef.current === 'full'
      const isFading = fadingRef.current
      const s = Math.min(width, height) / 360

      ctx.clearRect(0, 0, width, height)

      // Smooth intensity envelope
      let currentAlpha = 0
      if (isFull) {
        if (isFading) {
          opacityRef.current = Math.max(0, opacityRef.current - 0.045)
        } else {
          opacityRef.current = Math.min(1, opacityRef.current + 0.14)
        }
        currentAlpha = opacityRef.current
      } else {
        // Gentle breathing idle cycle (~5.6s) matching the calm editorial mood
        const cycle = time % 336
        if (cycle < 70) {
          currentAlpha = 0.08
        } else if (cycle < 130) {
          currentAlpha = 0.08 + ((cycle - 70) / 60) * 0.62
        } else if (cycle < 225) {
          currentAlpha = 0.66 + Math.sin(time * 0.12) * 0.06
        } else if (cycle < 285) {
          currentAlpha = 0.66 * (1 - (cycle - 225) / 60)
        } else {
          currentAlpha = 0.02
        }
      }

      if (jutsuType === 'chidori') {
        renderChidori(time, isFull, clamp(currentAlpha, 0, 1), s)
      } else {
        renderRasengan(time, isFull, clamp(currentAlpha, 0, 1), s)
      }

      rafId = requestAnimationFrame(render)
    }

    const startLoop = () => {
      if (rafId === null && isVisible && isTabVisible) {
        rafId = requestAnimationFrame(render)
      }
    }

    const stopLoop = () => {
      if (rafId !== null) {
        cancelAnimationFrame(rafId)
        rafId = null
      }
    }

    const intersectionObserver = new IntersectionObserver(
      (entries) => {
        isVisible = entries.some((entry) => entry.isIntersecting)
        if (isVisible) startLoop()
        else stopLoop()
      },
      { threshold: 0.05 }
    )
    intersectionObserver.observe(canvas)

    const handleVisibility = () => {
      isTabVisible = !document.hidden
      if (isTabVisible) startLoop()
      else stopLoop()
    }
    document.addEventListener('visibilitychange', handleVisibility)

    startLoop()

    return () => {
      stopLoop()
      resizeObserver.disconnect()
      intersectionObserver.disconnect()
      document.removeEventListener('visibilitychange', handleVisibility)
    }
  }, [jutsuType, originX, originY])

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className={`pointer-events-none absolute inset-0 w-full h-full ${className}`}
    />
  )
}
