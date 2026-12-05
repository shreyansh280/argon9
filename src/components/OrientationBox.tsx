import { useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { Gauge, Swords, Timer, X } from 'lucide-react'
import { EASE, useReduced } from '../lib/hooks'

const KEY = 'argon.orientation'

const ITEMS = [
  { icon: Swords, title: 'Argue against NEXUS', text: 'Pick a motion and a side. NEXUS takes the other and attacks your weakest point.' },
  { icon: Timer, title: 'Timer', text: 'Each round is on the clock. When it runs out, your turn is gone.' },
  { icon: Gauge, title: 'Scoring', text: 'Every turn is scored 0–100 on strength, evidence, consistency and rebuttal.' },
] as const

function initiallyOpen(): boolean {
  try {
    return localStorage.getItem(KEY) !== 'dismissed'
  } catch {
    return true
  }
}

/** Dismissible first-run guide, fixed top-right below the top bar. */
export function OrientationBox() {
  const [open, setOpen] = useState(initiallyOpen)
  const reduced = useReduced()

  const dismiss = () => {
    setOpen(false)
    try {
      localStorage.setItem(KEY, 'dismissed')
    } catch {
      /* storage unavailable: hide for this session only */
    }
  }

  return (
    <AnimatePresence>
      {open && (
        <motion.aside
          aria-label="Orientation"
          initial={reduced ? { opacity: 0 } : { opacity: 0, x: 24 }}
          animate={reduced ? { opacity: 1 } : { opacity: 1, x: 0 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.45, delay: reduced ? 0 : 0.3, ease: EASE }}
          className="fixed right-4 top-[4.5rem] z-40 w-[min(19rem,calc(100vw-2rem))] rounded-xl border border-line-strong bg-surface/95 p-4 shadow-glow backdrop-blur sm:right-6"
        >
          <div className="mb-3 flex items-start justify-between gap-3">
            <p className="eyebrow text-gold">Orientation</p>
            <button
              type="button"
              onClick={dismiss}
              aria-label="Dismiss orientation"
              className="-m-1 rounded-md p-1 text-muted transition-colors duration-200 ease-argon hover:text-ink"
            >
              <X size={16} strokeWidth={1.25} aria-hidden="true" />
            </button>
          </div>
          <ul className="space-y-3">
            {ITEMS.map(({ icon: Icon, title, text }) => (
              <li key={title} className="flex gap-3">
                <Icon size={16} strokeWidth={1.25} className="mt-0.5 shrink-0 text-gold" aria-hidden="true" />
                <div>
                  <p className="text-[13px] font-medium text-ink">{title}</p>
                  <p className="mt-0.5 text-[12.5px] leading-relaxed text-muted">{text}</p>
                </div>
              </li>
            ))}
          </ul>
        </motion.aside>
      )}
    </AnimatePresence>
  )
}
