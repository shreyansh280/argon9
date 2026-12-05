import { useEffect, useRef } from 'react'
import { useReduced } from '../lib/hooks'

export type OrbState = 'idle' | 'thinking' | 'generating' | 'speaking' | 'judging'

type RGB = [number, number, number]

/* Per-state palette. Colours alone distinguish states under reduced motion. */
const PALETTE: Record<OrbState, { core: RGB; ring: RGB; glow: number }> = {
  idle: { core: [168, 142, 92], ring: [139, 135, 128], glow: 0.35 },
  thinking: { core: [222, 192, 128], ring: [201, 169, 106], glow: 0.7 },
  generating: { core: [236, 220, 180], ring: [201, 169, 106], glow: 0.6 },
  speaking: { core: [214, 168, 112], ring: [181, 72, 63], glow: 0.75 },
  judging: { core: [236, 231, 221], ring: [176, 170, 160], glow: 0.5 },
}

export const ORB_LABEL: Record<OrbState, string> = {
  idle: 'Standing by',
  thinking: 'Analysing',
  generating: 'Composing',
  speaking: 'Speaking',
  judging: 'Deliberating',
}

type Props = {
  state: OrbState
  /** 0..1, or a mutable ref read every frame (avoids React re-renders at 60fps). */
  amplitude?: number | { current: number }
  size?: number
  label?: string | null
  className?: string
}

const lerp = (a: number, b: number, t: number) => a + (b - a) * t
const rgba = (c: RGB, a: number) => `rgba(${c[0] | 0},${c[1] | 0},${c[2] | 0},${a})`

export function NexusOrb({ state, amplitude = 0, size = 220, label, className = '' }: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const reduced = useReduced()
  const stateRef = useRef(state)
  const ampRef = useRef(amplitude)
  stateRef.current = state
  ampRef.current = amplitude

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return
    const dpr = Math.min(window.devicePixelRatio || 1, 2)
    canvas.width = size * dpr
    canvas.height = size * dpr
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0)

    const c = size / 2
    const R = size * 0.2 // core radius
    const start = PALETTE[stateRef.current]
    const col = { core: [...start.core] as RGB, ring: [...start.ring] as RGB, glow: start.glow }
    let smoothAmp = 0
    let raf = 0
    let running = false
    let t0 = performance.now()
    let elapsed = 0

    const readAmp = () => {
      const a = ampRef.current
      if (typeof a === 'number') return a
      const v = a.current
      a.current *= 0.9 // consume: pulses written by producers decay here
      return v
    }

    const draw = (time: number, animate: boolean) => {
      const s = stateRef.current
      const p = PALETTE[s]
      const k = animate ? 0.06 : 1
      for (let i = 0; i < 3; i++) {
        col.core[i] = lerp(col.core[i], p.core[i], k)
        col.ring[i] = lerp(col.ring[i], p.ring[i], k)
      }
      col.glow = lerp(col.glow, p.glow, k)
      const t = animate ? time / 1000 : 0
      smoothAmp = lerp(smoothAmp, Math.min(1, Math.max(0, readAmp())), 0.2)

      ctx.clearRect(0, 0, size, size)

      // Breathing / pulse rate per state.
      const rate = s === 'thinking' ? 3.6 : s === 'idle' ? 0.9 : s === 'judging' ? 0.6 : 1.6
      const breath = animate ? Math.sin(t * rate) * 0.5 + 0.5 : 0.5
      const speakBoost = s === 'speaking' ? smoothAmp : 0

      // Outer glow.
      const glowR = R * (2.5 + breath * 0.25 + speakBoost * 0.5)
      const g = ctx.createRadialGradient(c, c, R * 0.4, c, c, glowR)
      g.addColorStop(0, rgba(col.core, 0.32 * col.glow))
      g.addColorStop(0.5, rgba(col.core, 0.08 * col.glow))
      g.addColorStop(1, rgba(col.core, 0))
      ctx.fillStyle = g
      ctx.beginPath()
      ctx.arc(c, c, glowR, 0, Math.PI * 2)
      ctx.fill()

      // Pulsing ring (audio-reactive when speaking).
      const ringR = R * (1.75 + breath * (s === 'thinking' ? 0.14 : 0.07))
      ctx.lineWidth = 1.25
      if (s === 'speaking' && animate) {
        for (let layer = 0; layer < 3; layer++) {
          ctx.beginPath()
          const amp = (3 + smoothAmp * 14) * (1 - layer * 0.28)
          for (let a = 0; a <= Math.PI * 2 + 0.01; a += Math.PI / 90) {
            const wobble =
              Math.sin(a * 6 + t * (3 + layer)) * amp * 0.6 + Math.sin(a * 11 - t * 4.2 + layer) * amp * 0.4
            const rr = ringR + layer * 7 + wobble
            const x = c + Math.cos(a) * rr
            const y = c + Math.sin(a) * rr
            if (a === 0) ctx.moveTo(x, y)
            else ctx.lineTo(x, y)
          }
          ctx.strokeStyle = rgba(col.ring, 0.55 - layer * 0.15)
          ctx.stroke()
        }
      } else {
        ctx.beginPath()
        ctx.arc(c, c, ringR, 0, Math.PI * 2)
        ctx.strokeStyle = rgba(col.ring, 0.35 + breath * 0.25)
        ctx.stroke()
        ctx.beginPath()
        ctx.arc(c, c, ringR + 9, 0, Math.PI * 2)
        ctx.strokeStyle = rgba(col.ring, 0.1 + breath * 0.08)
        ctx.stroke()
      }

      // Thinking: orbiting particles.
      if (s === 'thinking') {
        for (let i = 0; i < 9; i++) {
          const orbit = ringR + 4 + (i % 3) * 10
          const speed = 1.1 + (i % 4) * 0.35
          const a = (animate ? t * speed : 0) + (i / 9) * Math.PI * 2
          const x = c + Math.cos(a) * orbit
          const y = c + Math.sin(a) * orbit * 0.92
          ctx.beginPath()
          ctx.arc(x, y, 1.4 + (i % 2) * 0.8, 0, Math.PI * 2)
          ctx.fillStyle = rgba(col.ring, 0.85)
          ctx.fill()
        }
      }

      // Judging: rotating scan sweep.
      if (s === 'judging') {
        const a = animate ? t * 0.9 : -Math.PI / 4
        const sweep = ctx.createLinearGradient(c, c, c + Math.cos(a) * ringR * 1.3, c + Math.sin(a) * ringR * 1.3)
        sweep.addColorStop(0, rgba(col.core, 0))
        sweep.addColorStop(1, rgba(col.core, 0.5))
        ctx.save()
        ctx.beginPath()
        ctx.moveTo(c, c)
        ctx.arc(c, c, ringR * 1.25, a - 0.5, a)
        ctx.closePath()
        ctx.fillStyle = sweep
        ctx.fill()
        ctx.restore()
        ctx.beginPath()
        ctx.moveTo(c, c)
        ctx.lineTo(c + Math.cos(a) * ringR * 1.25, c + Math.sin(a) * ringR * 1.25)
        ctx.strokeStyle = rgba(col.core, 0.7)
        ctx.stroke()
      }

      // Core.
      const coreR = R * (0.94 + breath * (s === 'thinking' ? 0.1 : 0.05) + speakBoost * 0.12)
      const cg = ctx.createRadialGradient(c - coreR * 0.3, c - coreR * 0.35, coreR * 0.1, c, c, coreR)
      cg.addColorStop(0, rgba([250, 244, 230], 0.95))
      cg.addColorStop(0.35, rgba(col.core, 0.95))
      cg.addColorStop(1, rgba(col.core.map((v) => v * 0.45) as RGB, 0.9))
      ctx.fillStyle = cg
      ctx.beginPath()
      ctx.arc(c, c, coreR, 0, Math.PI * 2)
      ctx.fill()

      // Generating: flowing waveform lines through the core.
      if (s === 'generating') {
        ctx.save()
        ctx.beginPath()
        ctx.arc(c, c, coreR * 1.9, 0, Math.PI * 2)
        ctx.clip()
        for (let line = 0; line < 4; line++) {
          ctx.beginPath()
          const off = (line - 1.5) * 7
          for (let x = c - coreR * 2; x <= c + coreR * 2; x += 2) {
            const nx = (x - c) / (coreR * 2)
            const envelope = Math.cos(nx * Math.PI * 0.5) ** 2
            const y = c + off + Math.sin(nx * 9 + t * (2.4 + line * 0.5) + line) * 10 * envelope
            if (x === c - coreR * 2) ctx.moveTo(x, y)
            else ctx.lineTo(x, y)
          }
          ctx.strokeStyle = rgba(line % 2 ? col.ring : col.core, 0.55)
          ctx.lineWidth = 1
          ctx.stroke()
        }
        ctx.restore()
      }
    }

    const loop = (now: number) => {
      elapsed += now - t0
      t0 = now
      draw(elapsed, true)
      raf = requestAnimationFrame(loop)
    }

    const play = () => {
      if (running || reduced) return
      running = true
      t0 = performance.now()
      raf = requestAnimationFrame(loop)
    }
    const pause = () => {
      running = false
      cancelAnimationFrame(raf)
    }
    const onVisibility = () => (document.hidden ? pause() : play())

    const repaint = () => draw(0, false)
    if (reduced) repaint()
    else play()
    document.addEventListener('visibilitychange', onVisibility)
    canvas.addEventListener('argon:repaint', repaint)

    return () => {
      pause()
      document.removeEventListener('visibilitychange', onVisibility)
      canvas.removeEventListener('argon:repaint', repaint)
    }
  }, [size, reduced])

  // Under reduced motion, repaint a single static frame whenever the state changes.
  useEffect(() => {
    if (!reduced) return
    const canvas = canvasRef.current
    if (!canvas) return
    canvas.dispatchEvent(new Event('argon:repaint'))
  }, [state, reduced])

  return (
    <div className={`flex flex-col items-center ${className}`}>
      <div className="relative" style={{ width: size, height: size }}>
        <canvas
          ref={canvasRef}
          aria-hidden="true"
          style={{ width: size, height: size }}
          className={reduced ? 'transition-opacity duration-500' : ''}
        />
      </div>
      {label !== null && (
        <div role="status" className="mt-1 flex items-center gap-2">
          <span
            aria-hidden="true"
            className="h-1.5 w-1.5 rounded-full"
            style={{ background: rgba(PALETTE[state].ring, 1), boxShadow: `0 0 10px ${rgba(PALETTE[state].ring, 0.8)}` }}
          />
          <span className="eyebrow text-ink/80">{label ?? ORB_LABEL[state]}</span>
        </div>
      )}
    </div>
  )
}
