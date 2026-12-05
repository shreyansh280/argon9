import { useCallback, useEffect, useRef, useState } from 'react'

const KEY = 'argon.voice'

export type AmpRef = { current: number }

const supported = () => typeof window !== 'undefined' && 'speechSynthesis' in window

function splitSentences(text: string): string[] {
  return (text.match(/[^.!?]+[.!?]+["')\]]*|[^.!?]+$/g) ?? [text]).map((s) => s.trim()).filter(Boolean)
}

function pickVoice(): SpeechSynthesisVoice | null {
  const voices = window.speechSynthesis.getVoices()
  const en = voices.filter((v) => v.lang.toLowerCase().startsWith('en'))
  const pref = en.find((v) => /daniel|arthur|google uk english male|male/i.test(v.name))
  return pref ?? en[0] ?? null
}

/**
 * Speech synthesis for NEXUS. Default off, persisted in localStorage.
 * Speaks sentence by sentence; writes a smoothed amplitude into `amp` for the orb:
 * boundary events drive pulses, and a simulated envelope fills in where browsers don't fire them.
 */
export function useSpeech(amp: AmpRef) {
  const [enabled, setEnabled] = useState<boolean>(() => {
    try {
      return localStorage.getItem(KEY) === 'on'
    } catch {
      return false
    }
  })
  const [speaking, setSpeaking] = useState(false)
  const tokenRef = useRef(0)
  const rafRef = useRef(0)
  const lastBoundary = useRef(0)

  const stopEnvelope = () => {
    cancelAnimationFrame(rafRef.current)
    rafRef.current = 0
  }

  const startEnvelope = useCallback(() => {
    stopEnvelope()
    let level = 0
    const tick = (t: number) => {
      const sinceBoundary = t - lastBoundary.current
      // Boundary pulse decays; fallback envelope is a soft syllabic wobble.
      const pulse = Math.max(0, 1 - sinceBoundary / 260)
      const simulated = 0.38 + 0.22 * Math.sin(t / 70) * Math.sin(t / 190) + 0.12 * Math.sin(t / 37)
      const target = sinceBoundary < 900 ? Math.max(pulse, 0.25) : simulated
      level += (target - level) * 0.18
      amp.current = Math.max(amp.current, level)
      rafRef.current = requestAnimationFrame(tick)
    }
    rafRef.current = requestAnimationFrame(tick)
  }, [amp])

  const cancel = useCallback(() => {
    tokenRef.current++
    stopEnvelope()
    if (supported()) window.speechSynthesis.cancel()
    setSpeaking(false)
  }, [])

  const speak = useCallback(
    (text: string) => {
      if (!enabled || !supported() || !text.trim()) return
      cancel()
      const token = ++tokenRef.current
      const chunks = splitSentences(text)
      const voice = pickVoice()
      setSpeaking(true)
      startEnvelope()
      const next = (i: number) => {
        if (token !== tokenRef.current) return
        if (i >= chunks.length) {
          stopEnvelope()
          setSpeaking(false)
          return
        }
        const u = new SpeechSynthesisUtterance(chunks[i])
        if (voice) u.voice = voice
        u.rate = 1.02
        u.pitch = 0.82
        u.onboundary = () => {
          lastBoundary.current = performance.now()
        }
        u.onend = () => next(i + 1)
        u.onerror = () => next(i + 1)
        window.speechSynthesis.speak(u)
      }
      next(0)
    },
    [enabled, cancel, startEnvelope],
  )

  const toggle = useCallback(() => {
    setEnabled((prev) => {
      const nextVal = !prev
      try {
        localStorage.setItem(KEY, nextVal ? 'on' : 'off')
      } catch {
        /* storage unavailable */
      }
      return nextVal
    })
    cancel()
  }, [cancel])

  useEffect(() => () => cancel(), [cancel])

  return { enabled, toggle, speak, cancel, speaking, supported: supported() }
}
