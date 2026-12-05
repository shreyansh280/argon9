import { useEffect, useId, useRef, useState, type ReactNode } from 'react'
import { motion } from 'framer-motion'
import { ArrowUpRight, CornerDownLeft, FastForward } from 'lucide-react'
import { EASE, useCountUp, useReduced } from '../lib/hooks'
import type { Axis } from '../../shared/scoring'
import { overall } from '../../shared/scoring'

/* ================= Layout ================= */

/**
 * >=1024px: user | center | NEXUS. 768-1023px: center header, then user | NEXUS.
 * <768px: stacked panels under a sticky compact header.
 */
export function ArenaLayout({
  compact,
  center,
  left,
  right,
}: {
  compact: ReactNode
  center: ReactNode
  left: ReactNode
  right: ReactNode
}) {
  return (
    <main id="main" className="relative mx-auto w-full max-w-[1440px] px-3 pb-20 sm:px-6 lg:pt-8">
      <div className="glass sticky top-0 z-20 -mx-3 mb-4 rounded-none border-x-0 border-t-0 px-4 py-2.5 sm:-mx-6 sm:px-6 lg:hidden">
        {compact}
      </div>
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-[minmax(0,1fr)_minmax(320px,380px)_minmax(0,1fr)] lg:gap-5">
        <section aria-label="Your side" className="order-1 min-w-0">
          {left}
        </section>
        <aside
          aria-label="Match status"
          className="glass order-first hidden self-start rounded-3xl p-6 lg:sticky lg:top-6 lg:order-2 lg:block"
        >
          {center}
        </aside>
        <section aria-label="NEXUS" className="order-3 min-w-0">
          {right}
        </section>
      </div>
    </main>
  )
}

export function Panel({
  eyebrow,
  title,
  accent = 'gold',
  children,
  footer,
}: {
  eyebrow: ReactNode
  title?: ReactNode
  accent?: 'gold' | 'attack'
  children: ReactNode
  footer?: ReactNode
}) {
  return (
    <div className="panel flex h-full min-h-[420px] flex-col lg:min-h-[640px]">
      <div className="flex items-center justify-between gap-3 border-b border-line px-5 py-4 sm:px-6">
        <div className="flex items-center gap-2.5">
          <span
            aria-hidden="true"
            className={`h-1.5 w-1.5 rounded-full ${accent === 'gold' ? 'bg-gold' : 'bg-attack'}`}
          />
          <span className="eyebrow">{eyebrow}</span>
        </div>
        {title}
      </div>
      <div className="flex flex-1 flex-col px-5 py-5 sm:px-6">{children}</div>
      {footer && <div className="border-t border-line px-5 py-4 sm:px-6">{footer}</div>}
    </div>
  )
}

/* ================= Progress pips ================= */

export function Pips({ labels, active, done }: { labels: string[]; active: number; done: number }) {
  return (
    <ol className="flex items-center gap-1.5" aria-label="Progress">
      {labels.map((l, i) => (
        <li key={l + i} className="flex items-center gap-1.5" aria-current={i === active ? 'step' : undefined}>
          <span
            className={`h-1 rounded-full transition-all duration-500 ease-argon ${
              i === active ? 'w-6 bg-gold' : i < done ? 'w-3 bg-gold/50' : 'w-3 bg-line-strong'
            }`}
          />
          <span className="sr-only">
            {l}
            {i < done ? ', complete' : i === active ? ', current' : ''}
          </span>
        </li>
      ))}
    </ol>
  )
}

/* ================= Timer ================= */

const fmt = (s: number) => `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`

export function TimerDisplay({
  remaining,
  duration,
  running,
  size = 'lg',
}: {
  remaining: number
  duration: number
  running: boolean
  size?: 'lg' | 'sm'
}) {
  const warning = remaining <= 10
  const [announce, setAnnounce] = useState('')
  useEffect(() => {
    if (!running) return
    if ((remaining === 30 && duration > 30) || remaining === 10) setAnnounce(`${remaining} seconds remaining`)
  }, [remaining, duration, running])

  return (
    <div className={size === 'lg' ? 'text-center' : 'flex items-center gap-2'}>
      <span
        className={`tabular font-mono transition-colors duration-300 ${
          size === 'lg' ? 'text-5xl font-light tracking-tight' : 'text-lg'
        } ${warning && running ? 'text-gold [text-shadow:0_0_24px_rgba(201,169,106,.55)]' : running ? 'text-ink' : 'text-muted'}`}
        aria-hidden="true"
      >
        {fmt(remaining)}
      </span>
      {size === 'lg' && (
        <div className="mx-auto mt-3 h-px w-40 overflow-hidden bg-line" aria-hidden="true">
          <div
            className={`h-full origin-left transition-transform duration-200 ease-linear ${warning ? 'bg-gold' : 'bg-ink/50'}`}
            style={{ transform: `scaleX(${remaining / duration})` }}
          />
        </div>
      )}
      <span className="sr-only">{running ? 'Your clock is running' : 'Clock paused'}</span>
      <span className="sr-only" aria-live="assertive" aria-atomic="true">
        {announce}
      </span>
      {size === 'lg' && (
        <p className={`eyebrow mt-2 ${warning && running ? 'text-gold' : ''}`}>
          {!running ? 'Clock paused' : warning ? 'Final seconds' : 'Your clock'}
        </p>
      )}
    </div>
  )
}

/* ================= Scorecard ================= */

type ScoreMap = Record<string, number> | null

function Num({ value, className = '' }: { value: number; className?: string }) {
  const v = useCountUp(value)
  return <span className={`tabular font-mono ${className}`}>{value ? v : '--'}</span>
}

export function Scorecard({ axes, user, nexus }: { axes: Axis[]; user: ScoreMap; nexus: ScoreMap }) {
  const u = overall(user)
  const n = overall(nexus)
  return (
    <div>
      <div className="flex items-end justify-between">
        <div>
          <p className="eyebrow">You</p>
          <Num value={u} className="text-3xl text-ink" />
        </div>
        <p className="eyebrow pb-2">Running mean</p>
        <div className="text-right">
          <p className="eyebrow">Nexus</p>
          <Num value={n} className="text-3xl text-ink/80" />
        </div>
      </div>
      <dl className="mt-4 space-y-3">
        {axes.map((a) => (
          <div key={a.key}>
            <div className="flex items-baseline justify-between text-[11.5px]">
              <Num value={user?.[a.key] ?? 0} className="w-7 text-ink" />
              <dt className="text-muted">{a.short}</dt>
              <Num value={nexus?.[a.key] ?? 0} className="w-7 text-right text-ink/70" />
            </div>
            <dd className="mt-1.5 grid grid-cols-2 gap-1" aria-label={`${a.label}: you ${user?.[a.key] ?? 'unscored'}, NEXUS ${nexus?.[a.key] ?? 'unscored'}`}>
              <Bar value={user?.[a.key] ?? 0} dir="rtl" tone="gold" />
              <Bar value={nexus?.[a.key] ?? 0} dir="ltr" tone="muted" />
            </dd>
          </div>
        ))}
      </dl>
    </div>
  )
}

function Bar({ value, dir, tone }: { value: number; dir: 'ltr' | 'rtl'; tone: 'gold' | 'muted' }) {
  return (
    <div className="h-[3px] overflow-hidden rounded-full bg-line" aria-hidden="true">
      <div
        className={`h-full rounded-full transition-transform duration-[600ms] ease-argon ${tone === 'gold' ? 'bg-gold' : 'bg-muted'} ${
          dir === 'rtl' ? 'origin-right' : 'origin-left'
        }`}
        style={{ transform: `scaleX(${value / 100})` }}
      />
    </div>
  )
}

/* ================= Typewriter ================= */

/**
 * Reveals completed text client-side. Visible characters are aria-hidden;
 * the full text is announced once, when finished, through a polite live region.
 */
export function Typewriter({
  text,
  skipped,
  onDone,
  onTick,
  cps = 75,
  className = '',
}: {
  text: string
  skipped: boolean
  onDone: () => void
  onTick?: () => void
  cps?: number
  className?: string
}) {
  const reduced = useReduced()
  const [count, setCount] = useState(reduced || skipped ? text.length : 0)
  const doneRef = useRef(false)
  const doneCb = useRef(onDone)
  const tickCb = useRef(onTick)
  doneCb.current = onDone
  tickCb.current = onTick

  useEffect(() => {
    doneRef.current = false
    if (reduced || skipped) {
      setCount(text.length)
      return
    }
    setCount(0)
    const start = performance.now()
    let raf = 0
    let last = 0
    const step = (t: number) => {
      const n = Math.min(text.length, Math.floor(((t - start) / 1000) * cps))
      if (n !== last) {
        last = n
        setCount(n)
        if (text[n - 1] && /\S/.test(text[n - 1])) tickCb.current?.()
      }
      if (n < text.length) raf = requestAnimationFrame(step)
    }
    raf = requestAnimationFrame(step)
    return () => cancelAnimationFrame(raf)
  }, [text, skipped, reduced, cps])

  const finished = count >= text.length
  useEffect(() => {
    if (finished && !doneRef.current) {
      doneRef.current = true
      doneCb.current()
    }
  }, [finished])

  return (
    <div className={className}>
      <p aria-hidden="true" className="whitespace-pre-line">
        {text.slice(0, count)}
        {!finished && <span className="ml-0.5 inline-block h-[1.05em] w-[2px] translate-y-[3px] bg-gold/80" />}
        {/* Reserve the final height so the panel never jumps while typing. */}
        <span className="invisible">{text.slice(count)}</span>
      </p>
      <div className="sr-only" aria-live="polite">
        {finished ? text : ''}
      </div>
    </div>
  )
}

export function SkipButton({ onClick, label = 'Skip' }: { onClick: () => void; label?: string }) {
  return (
    <button type="button" onClick={onClick} className="btn-ghost px-3.5 py-1.5 text-xs">
      <FastForward size={13} strokeWidth={1.25} aria-hidden="true" /> {label}
    </button>
  )
}

/* ================= Composer ================= */

export function Composer({
  value,
  onChange,
  onSubmit,
  disabled,
  canSubmit,
  label,
  placeholder,
  submitLabel,
  max,
  rows = 9,
  autoFocusKey,
}: {
  value: string
  onChange: (v: string) => void
  onSubmit: () => void
  disabled: boolean
  canSubmit: boolean
  label: string
  placeholder: string
  submitLabel: string
  max: number
  rows?: number
  autoFocusKey?: string | number
}) {
  const id = useId()
  const ref = useRef<HTMLTextAreaElement>(null)
  const isMac = typeof navigator !== 'undefined' && /Mac|iPhone|iPad/.test(navigator.platform)

  useEffect(() => {
    if (!disabled && autoFocusKey !== undefined) ref.current?.focus({ preventScroll: true })
  }, [autoFocusKey, disabled])

  return (
    <div className="flex flex-1 flex-col">
      <label htmlFor={id} className="sr-only">
        {label}
      </label>
      <textarea
        ref={ref}
        id={id}
        value={value}
        rows={rows}
        maxLength={max}
        disabled={disabled}
        placeholder={placeholder}
        aria-describedby={`${id}-meta`}
        onChange={(e) => onChange(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) {
            e.preventDefault()
            if (!disabled && canSubmit) onSubmit()
          }
        }}
        className="w-full flex-1 resize-none rounded-xl border border-line bg-bg/60 px-4 py-3.5 text-[15px] leading-relaxed text-ink transition-colors duration-300 ease-argon placeholder:text-muted/50 focus:border-gold/50 focus:outline-none disabled:opacity-50"
      />
      <div id={`${id}-meta`} className="mt-3 flex items-center justify-between gap-3">
        <span className={`tabular font-mono text-[11px] ${value.length > max * 0.9 ? 'text-gold' : 'text-muted'}`}>
          {value.length}/{max}
        </span>
        <div className="flex items-center gap-3">
          <span className="hidden items-center gap-1 font-mono text-[10.5px] text-muted sm:inline-flex" aria-hidden="true">
            {isMac ? '⌘' : 'Ctrl'} <CornerDownLeft size={11} strokeWidth={1.25} />
          </span>
          <button type="button" onClick={onSubmit} disabled={disabled || !canSubmit} className="btn-primary">
            {submitLabel} <ArrowUpRight size={15} strokeWidth={1.25} aria-hidden="true" />
          </button>
        </div>
      </div>
    </div>
  )
}

/* ================= Misc ================= */

export function FadeIn({ children, delay = 0, className = '' }: { children: ReactNode; delay?: number; className?: string }) {
  const reduced = useReduced()
  return (
    <motion.div
      initial={{ opacity: 0, y: reduced ? 0 : 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5, delay, ease: EASE }}
      className={className}
    >
      {children}
    </motion.div>
  )
}

export function ThinkingLines() {
  return (
    <div className="space-y-3" aria-hidden="true">
      {[92, 78, 86, 60].map((w, i) => (
        <div key={i} className="h-3 overflow-hidden rounded-full bg-raised" style={{ width: `${w}%` }}>
          <div className="h-full w-1/3 animate-shimmer bg-gold-faint" style={{ animationDelay: `${i * 120}ms` }} />
        </div>
      ))}
    </div>
  )
}
