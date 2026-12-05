import { useEffect, useRef, useState } from 'react'
import { useReducedMotion } from 'framer-motion'

export const EASE = [0.22, 1, 0.36, 1] as const

export function useReduced(): boolean {
  return Boolean(useReducedMotion())
}

export function useOnline(): boolean {
  const [online, setOnline] = useState(() => (typeof navigator === 'undefined' ? true : navigator.onLine))
  useEffect(() => {
    const up = () => setOnline(true)
    const down = () => setOnline(false)
    window.addEventListener('online', up)
    window.addEventListener('offline', down)
    return () => {
      window.removeEventListener('online', up)
      window.removeEventListener('offline', down)
    }
  }, [])
  return online
}

export function useMediaQuery(query: string): boolean {
  const [match, setMatch] = useState(() => (typeof window === 'undefined' ? false : window.matchMedia(query).matches))
  useEffect(() => {
    const mq = window.matchMedia(query)
    const on = () => setMatch(mq.matches)
    on()
    mq.addEventListener('change', on)
    return () => mq.removeEventListener('change', on)
  }, [query])
  return match
}

/**
 * Wall-clock countdown. Pauses (keeping remaining time) while `running` is false.
 * `resetKey` restarts from `duration`. `onExpire` fires once per reset.
 */
export function useCountdown(duration: number, running: boolean, resetKey: string | number, onExpire: () => void) {
  const [remainingMs, setRemainingMs] = useState(duration * 1000)
  const remainingRef = useRef(duration * 1000)
  const expiredRef = useRef(false)
  const expireRef = useRef(onExpire)
  expireRef.current = onExpire

  useEffect(() => {
    remainingRef.current = duration * 1000
    expiredRef.current = false
    setRemainingMs(duration * 1000)
  }, [duration, resetKey])

  useEffect(() => {
    if (!running || expiredRef.current) return
    let last = performance.now()
    const id = window.setInterval(() => {
      const now = performance.now()
      remainingRef.current = Math.max(0, remainingRef.current - (now - last))
      last = now
      setRemainingMs(remainingRef.current)
      if (remainingRef.current <= 0 && !expiredRef.current) {
        expiredRef.current = true
        window.clearInterval(id)
        expireRef.current()
      }
    }, 200)
    return () => window.clearInterval(id)
  }, [running, resetKey])

  return Math.ceil(remainingMs / 1000)
}

/** Animated number that counts from its previous value to `value` over ~600ms. */
export function useCountUp(value: number, duration = 600): number {
  const reduced = useReduced()
  const [shown, setShown] = useState(value)
  const fromRef = useRef(value)
  useEffect(() => {
    if (reduced) {
      fromRef.current = value
      setShown(value)
      return
    }
    const from = fromRef.current
    const start = performance.now()
    let raf = 0
    const tick = (t: number) => {
      const p = Math.min(1, (t - start) / duration)
      const eased = 1 - Math.pow(1 - p, 3)
      const v = Math.round(from + (value - from) * eased)
      setShown(v)
      fromRef.current = v
      if (p < 1) raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [value, duration, reduced])
  return shown
}
