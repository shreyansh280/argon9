import { useEffect, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { NexusOrb } from './NexusOrb'
import { Credit, Wordmark } from './Brand'
import { EASE, useReduced } from '../lib/hooks'

const STEPS = [
  { at: 0, text: 'Initializing systems' },
  { at: 1700, text: 'NEXUS online' },
] as const
const TOTAL = 3900

export function Boot({ onDone }: { onDone: () => void }) {
  const reduced = useReduced()
  const [step, setStep] = useState(0)
  const [leaving, setLeaving] = useState(false)

  useEffect(() => {
    const timers = [
      window.setTimeout(() => setStep(1), STEPS[1].at),
      window.setTimeout(() => setLeaving(true), TOTAL - 500),
      window.setTimeout(onDone, TOTAL),
    ]
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' || e.key === 'Enter') {
        e.preventDefault()
        onDone()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => {
      timers.forEach((t) => window.clearTimeout(t))
      window.removeEventListener('keydown', onKey)
    }
  }, [onDone])

  return (
    <motion.div
      className="fixed inset-0 z-40 flex flex-col items-center justify-center bg-bg px-6"
      animate={{ opacity: leaving ? 0 : 1 }}
      transition={{ duration: 0.5, ease: EASE }}
    >
      <button
        type="button"
        onClick={onDone}
        className="btn-ghost absolute right-5 top-5 px-4 py-2 text-xs"
        aria-label="Skip intro (Escape or Enter)"
      >
        Skip <span className="font-mono text-[10px] text-muted">ESC</span>
      </button>

      <div className="absolute left-6 top-6">
        <Wordmark />
      </div>

      <NexusOrb state={step === 0 ? 'thinking' : 'idle'} size={200} label={null} />

      <div className="mt-8 h-16 text-center" aria-live="polite">
        <AnimatePresence mode="wait">
          <motion.p
            key={step}
            initial={{ opacity: 0, y: reduced ? 0 : 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: reduced ? 0 : -6 }}
            transition={{ duration: 0.45, ease: EASE }}
            className={step === 0 ? 'eyebrow' : 'font-display text-3xl text-ink'}
          >
            {STEPS[step].text}
            {step === 0 && <span aria-hidden="true" className="ml-1 inline-block animate-pulse">_</span>}
          </motion.p>
        </AnimatePresence>
      </div>

      <div className="mt-2 h-px w-48 overflow-hidden bg-line" aria-hidden="true">
        <motion.div
          className="h-full bg-gold"
          initial={{ scaleX: 0 }}
          animate={{ scaleX: 1 }}
          style={{ originX: 0 }}
          transition={{ duration: (TOTAL - 600) / 1000, ease: EASE }}
        />
      </div>

      <Credit className="absolute bottom-8" />
    </motion.div>
  )
}
