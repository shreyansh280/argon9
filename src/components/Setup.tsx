import { useId, useMemo, useState, type ReactNode } from 'react'
import { motion } from 'framer-motion'
import { ArrowRight, PenLine } from 'lucide-react'
import { DIFFICULTIES, MODES, TOPICS } from '../lib/topics'
import { EASE, useReduced } from '../lib/hooks'
import { LIMITS, type Difficulty, type Mode, type Side } from '../../shared/schema'
import type { MatchConfig } from '../state/machine'

type Props = { initial: MatchConfig | null; onStart: (c: MatchConfig) => void }

export function Setup({ initial, onStart }: Props) {
  const reduced = useReduced()
  const presetMatch = initial ? TOPICS.find((t) => t.motion === initial.topic) : undefined
  const [topicId, setTopicId] = useState<string | null>(initial ? (presetMatch ? presetMatch.id : 'custom') : null)
  const [custom, setCustom] = useState(initial && !presetMatch ? initial.topic : '')
  const [side, setSide] = useState<Side | null>(initial?.side ?? null)
  const [difficulty, setDifficulty] = useState<Difficulty>(initial?.difficulty ?? 'tactical')
  const [mode, setMode] = useState<Mode>(initial?.mode ?? 'standard')
  const customId = useId()

  const topic = topicId === 'custom' ? custom.trim() : (TOPICS.find((t) => t.id === topicId)?.motion ?? '')
  const customLen = custom.trim().length
  const customInvalid = topicId === 'custom' && customLen > 0 && (customLen < LIMITS.topicMin || customLen > LIMITS.topicMax)
  const valid = topic.length >= LIMITS.topicMin && topic.length <= LIMITS.topicMax && side !== null

  const missing = useMemo(() => {
    if (!topic || customInvalid) return 'Choose a motion'
    if (!side) return 'Pick your side'
    return null
  }, [topic, customInvalid, side])

  const rise = (i: number) => ({
    initial: { opacity: 0, y: reduced ? 0 : 14 },
    animate: { opacity: 1, y: 0 },
    transition: { duration: 0.6, delay: reduced ? 0 : 0.06 * i, ease: EASE },
  })

  return (
    <main id="main" className="mx-auto w-full max-w-6xl px-5 pb-24 pt-10 sm:px-8 lg:pt-16">
      <motion.header {...rise(0)} className="max-w-3xl">
        <p className="eyebrow">The arena</p>
        <h1 className="mt-4 text-[2.4rem] leading-[1.05] text-ink sm:text-6xl">
          Argue the motion.
          <br />
          <span className="italic text-gold">Outlast the machine.</span>
        </h1>
        <p className="mt-5 max-w-xl text-[15px] leading-relaxed text-muted">
          NEXUS takes the other side, reads every word, and scores both of you on the same card. Choose your ground.
        </p>
      </motion.header>

      <form
        className="mt-12 grid gap-10 lg:grid-cols-[1.35fr_1fr] lg:gap-14"
        onSubmit={(e) => {
          e.preventDefault()
          if (valid && side) onStart({ topic, side, difficulty, mode })
        }}
      >
        {/* Motions */}
        <motion.fieldset {...rise(1)} className="min-w-0">
          <legend className="eyebrow mb-4 flex w-full items-center justify-between">
            <span>01 / Motion</span>
            <span className="normal-case tracking-normal text-muted/70">{TOPICS.length} curated + your own</span>
          </legend>
          <div className="grid gap-2.5 sm:grid-cols-2">
            {TOPICS.map((t) => (
              <Choice key={t.id} name="topic" checked={topicId === t.id} onChange={() => setTopicId(t.id)}>
                <span className="eyebrow text-[9.5px]">{t.tag}</span>
                <span className="mt-2 block font-display text-[17px] leading-snug text-ink">{t.motion}</span>
              </Choice>
            ))}
          </div>

          <div
            className={`mt-2.5 rounded-xl border p-4 transition-colors duration-300 ease-argon ${
              topicId === 'custom' ? 'border-gold/60 bg-gold-faint' : 'border-line bg-surface'
            }`}
          >
            <label htmlFor={customId} className="eyebrow flex items-center gap-2 text-[9.5px]">
              <PenLine size={13} strokeWidth={1.25} aria-hidden="true" /> Your own motion
            </label>
            <input
              id={customId}
              value={custom}
              maxLength={LIMITS.topicMax + 20}
              onFocus={() => setTopicId('custom')}
              onChange={(e) => {
                setCustom(e.target.value)
                setTopicId('custom')
              }}
              placeholder="e.g. Cities should ban cars from their centres."
              aria-invalid={customInvalid}
              aria-describedby={`${customId}-hint`}
              className="mt-2 w-full bg-transparent font-display text-[17px] text-ink placeholder:text-muted/50 focus:outline-none"
            />
            <p id={`${customId}-hint`} className={`mt-2 font-mono text-[10.5px] tabular ${customInvalid ? 'text-gold' : 'text-muted'}`}>
              {customLen}/{LIMITS.topicMax}
              {customInvalid ? ` — between ${LIMITS.topicMin} and ${LIMITS.topicMax} characters` : ''}
            </p>
          </div>
        </motion.fieldset>

        {/* Configuration */}
        <motion.div {...rise(2)} className="flex min-w-0 flex-col gap-9">
          <fieldset>
            <legend className="eyebrow mb-4">02 / Your side</legend>
            <div className="grid grid-cols-2 gap-2.5">
              {(['for', 'against'] as const).map((s) => (
                <Choice key={s} name="side" checked={side === s} onChange={() => setSide(s)} compact>
                  <span className="font-display text-2xl capitalize text-ink">{s}</span>
                  <span className="mt-1 block text-xs text-muted">NEXUS argues {s === 'for' ? 'against' : 'for'}</span>
                </Choice>
              ))}
            </div>
          </fieldset>

          <fieldset>
            <legend className="eyebrow mb-4">03 / Difficulty</legend>
            <div className="grid gap-2">
              {DIFFICULTIES.map((d, i) => (
                <Choice key={d.id} name="difficulty" checked={difficulty === d.id} onChange={() => setDifficulty(d.id)} compact>
                  <span className="flex items-baseline justify-between gap-3">
                    <span className="font-mono text-[12px] uppercase tracking-[0.2em] text-ink">{d.label}</span>
                    <span className="flex gap-1" aria-hidden="true">
                      {[0, 1, 2].map((n) => (
                        <span key={n} className={`h-1 w-3.5 rounded-full ${n <= i ? 'bg-gold' : 'bg-line'}`} />
                      ))}
                    </span>
                  </span>
                  <span className="mt-1 block text-[13px] leading-snug text-muted">{d.blurb}</span>
                </Choice>
              ))}
            </div>
          </fieldset>

          <fieldset>
            <legend className="eyebrow mb-4">04 / Format</legend>
            <div className="grid grid-cols-2 gap-2.5">
              {MODES.map((m) => (
                <Choice key={m.id} name="mode" checked={mode === m.id} onChange={() => setMode(m.id)} compact>
                  <span className="font-display text-lg text-ink">{m.label}</span>
                  <span className="mt-1 block text-[12.5px] leading-snug text-muted">{m.blurb}</span>
                </Choice>
              ))}
            </div>
          </fieldset>

          <div className="flex flex-col gap-3 border-t border-line pt-7 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-[13px] text-muted" aria-live="polite">
              {missing ?? (
                <>
                  Ready. You argue <span className="text-ink">{side}</span>.
                </>
              )}
            </p>
            <button type="submit" className="btn-primary px-7 py-3" disabled={!valid}>
              Enter the arena <ArrowRight size={16} strokeWidth={1.25} aria-hidden="true" />
            </button>
          </div>
        </motion.div>
      </form>
    </main>
  )
}

/** Visually rich radio option; the native input keeps arrow-key and focus behaviour. */
function Choice({
  name,
  checked,
  onChange,
  children,
  compact = false,
}: {
  name: string
  checked: boolean
  onChange: () => void
  children: ReactNode
  compact?: boolean
}) {
  return (
    <label
      className={`group relative block cursor-pointer rounded-xl border transition-all duration-300 ease-argon has-[:focus-visible]:outline has-[:focus-visible]:outline-1 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-gold ${
        compact ? 'p-4' : 'p-4 sm:p-5'
      } ${checked ? 'border-gold/60 bg-gold-faint shadow-glow' : 'border-line bg-surface hover:border-line-strong hover:bg-raised'}`}
    >
      <input type="radio" name={name} checked={checked} onChange={onChange} className="sr-only" />
      <span
        aria-hidden="true"
        className={`absolute right-4 top-4 h-2 w-2 rounded-full border transition-colors duration-300 ${
          checked ? 'border-gold bg-gold' : 'border-line-strong'
        }`}
      />
      <span className="block pr-5">{children}</span>
    </label>
  )
}
