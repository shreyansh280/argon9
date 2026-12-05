import { useEffect, useMemo, useReducer, useRef, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { Crosshair, Repeat2, RotateCcw, TriangleAlert } from 'lucide-react'
import { NexusOrb, type OrbState } from './NexusOrb'
import { ArenaLayout, Composer, Panel, Pips, Scorecard, SkipButton, ThinkingLines, TimerDisplay, Typewriter } from './arena'
import { CX_PART_A, CX_TOTAL, cxInitial, cxReducer, toWire, type Entry, type MatchConfig } from '../state/machine'
import { CROSS_AXES, meanScores, overall } from '../../shared/scoring'
import { TIME_EXPIRED } from '../../shared/schema'
import { errorMessage, requestCross } from '../lib/api'
import { EASE, useCountdown, useMediaQuery, useReduced } from '../lib/hooks'
import { useVoice } from '../lib/voice'

const CX_SECONDS = 30
const CX_INPUT_MAX = 400

type Props = { config: MatchConfig; onComplete: (entries: Entry[]) => void }

export function CrossExam({ config, onComplete }: Props) {
  const [s, dispatch] = useReducer(cxReducer, cxInitial)
  const [draft, setDraft] = useState('')
  const [skipped, setSkipped] = useState(false)
  const [revealDone, setRevealDone] = useState(false)
  const [composing, setComposing] = useState(false)
  const voice = useVoice()
  const reduced = useReduced()
  const wide = useMediaQuery('(min-width: 1024px)')
  const nexusRef = useRef<HTMLDivElement>(null)
  const draftRef = useRef(draft)
  draftRef.current = draft

  const running = s.stage === 'user'
  const asking = s.part === 'A'

  const submit = (text: string) => {
    const input = text.trim() || TIME_EXPIRED
    dispatch(s.stage === 'error' ? { type: 'RETRY', input } : { type: 'SUBMIT', input })
  }
  const remaining = useCountdown(CX_SECONDS, running, s.exchange, () => submit(draftRef.current))

  useEffect(() => {
    if (s.stage !== 'thinking') return
    let cancelled = false
    setComposing(false)
    const t = window.setTimeout(() => setComposing(true), 1100)
    requestCross({
      action: 'turn',
      topic: config.topic,
      side: config.side,
      difficulty: config.difficulty,
      mode: 'crossexam',
      phase: s.phase,
      history: toWire(s.entries),
      userInput: s.phase === 'cx-ask' ? '' : (s.pendingInput ?? ''),
    })
      .then((result) => !cancelled && dispatch({ type: 'RESOLVED', result }))
      .catch((err) => !cancelled && dispatch({ type: 'FAILED', error: errorMessage(err) }))
    return () => {
      cancelled = true
      window.clearTimeout(t)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [s.stage, s.phase, s.pendingInput])

  // New NEXUS text: reset the reveal and speak it.
  useEffect(() => {
    if (s.stage !== 'reveal' || !s.latest) return
    setDraft('')
    setSkipped(false)
    setRevealDone(false)
    voice.speak(s.latest.nexus_text)
    if (!wide) nexusRef.current?.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth', block: 'start' })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [s.stage === 'reveal' ? s.latest : null])

  // Once NEXUS finishes (typing and voice), hand the floor back automatically.
  useEffect(() => {
    if (s.stage !== 'reveal' || !revealDone || voice.speaking) return
    const t = window.setTimeout(() => dispatch({ type: 'REVEAL_DONE' }), 700)
    return () => window.clearTimeout(t)
  }, [s.stage, revealDone, voice.speaking])

  // Role-swap banner, then NEXUS asks.
  useEffect(() => {
    if (s.stage !== 'swap') return
    const t = window.setTimeout(() => dispatch({ type: 'ASK' }), 2800)
    return () => window.clearTimeout(t)
  }, [s.stage])

  useEffect(() => {
    if (s.stage === 'done') {
      voice.cancel()
      onComplete(s.entries)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [s.stage])

  useEffect(() => () => voice.cancel(), [voice.cancel])

  const skip = () => {
    setSkipped(true)
    voice.cancel()
  }

  const userMean = useMemo(() => meanScores(s.entries, 'user', 'crossexam'), [s.entries])
  const nexusMean = useMemo(() => meanScores(s.entries, 'nexus', 'crossexam'), [s.entries])

  const orb: OrbState =
    s.stage === 'thinking' ? (composing ? 'generating' : 'thinking') : s.stage === 'reveal' && (!revealDone || voice.speaking) ? 'speaking' : 'idle'
  const orbLabel =
    s.stage === 'error'
      ? 'Signal lost'
      : s.stage === 'swap'
        ? 'Role swap'
        : s.stage === 'user'
          ? asking
            ? 'Awaiting your question'
            : 'Awaiting your answer'
          : orb === 'thinking'
            ? asking
              ? 'Weighing the question'
              : 'Probing assumptions'
            : orb === 'generating'
              ? 'Composing'
              : orb === 'speaking'
                ? asking
                  ? 'Answering'
                  : 'Questioning'
                : 'Your move'

  const partLabel = asking ? 'Part A · You question NEXUS' : 'Part B · NEXUS questions you'
  const pips = (
    <Pips
      labels={Array.from({ length: CX_TOTAL }, (_, i) => `Exchange ${i + 1}`)}
      active={s.exchange}
      done={s.exchange}
    />
  )

  const center = (
    <div className="flex flex-col items-center text-center">
      {pips}
      <p className="eyebrow mt-4">
        Exchange {s.exchange + 1} of {CX_TOTAL}
      </p>
      <p className="mt-1 text-[12px] text-gold">{partLabel}</p>
      <h2 className="mt-3 text-balance text-[1.35rem] leading-snug text-ink">{config.topic}</h2>
      <p className="mt-2 text-xs text-muted">
        You argue <span className="text-gold">{config.side}</span> &middot; <span className="uppercase tracking-wider">{config.difficulty}</span>
      </p>
      <div className="hairline my-6 w-full" />
      <TimerDisplay remaining={remaining} duration={CX_SECONDS} running={running} />
      <NexusOrb state={orb} amplitude={voice.amp} size={200} label={orbLabel} className="my-4" />
      <div className="hairline mb-6 w-full" />
      <div className="w-full text-left">
        <Scorecard axes={CROSS_AXES} user={userMean} nexus={nexusMean} />
      </div>
    </div>
  )

  const compact = (
    <div className="flex items-center gap-3">
      <NexusOrb state={orb} amplitude={voice.amp} size={44} label={null} />
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-2">
          <span className="eyebrow text-ink">
            X{s.exchange + 1}/{CX_TOTAL} &middot; Part {s.part}
          </span>
          <span className="eyebrow truncate">{orbLabel}</span>
        </div>
        <p className="mt-0.5 truncate font-display text-[13px] text-muted">{config.topic}</p>
      </div>
      <div className="text-right">
        <TimerDisplay remaining={remaining} duration={CX_SECONDS} running={running} size="sm" />
        <p className="tabular font-mono text-[10.5px] text-muted">
          <span className="text-gold">{overall(userMean) || '--'}</span> : {overall(nexusMean) || '--'}
        </p>
      </div>
    </div>
  )

  const showComposer = s.stage === 'user' || (s.stage === 'error' && s.phase !== 'cx-ask')
  const pairs = buildLog(s.entries)

  const left = (
    <Panel eyebrow={`You · ${asking ? 'asking' : 'answering'}`} title={<span className="font-display text-sm italic text-muted">Part {s.part}</span>}>
      <p className="text-[13.5px] leading-relaxed text-muted">
        {asking
          ? 'Ask one sharp question. Make NEXUS commit to the assumption its case depends on.'
          : 'Answer the question asked. Directness scores; evasion costs.'}
      </p>
      <div className="mt-5 flex min-h-[220px] flex-col">
        {showComposer ? (
          <Composer
            value={draft}
            onChange={setDraft}
            onSubmit={() => submit(draft)}
            disabled={false}
            canSubmit={s.stage === 'error' || draft.trim().length > 0}
            label={asking ? 'Your question for NEXUS' : 'Your answer to NEXUS'}
            placeholder={asking ? 'What would have to be true for your position to fail?' : 'Answer directly, then justify.'}
            submitLabel={s.stage === 'error' ? 'Retry' : asking ? 'Ask' : 'Answer'}
            max={CX_INPUT_MAX}
            rows={5}
            autoFocusKey={`${s.exchange}-${s.stage}`}
          />
        ) : (
          <div className="flex flex-1 items-center justify-center rounded-xl border border-dashed border-line px-4 text-center text-[13px] text-muted">
            {s.stage === 'thinking' && s.phase !== 'cx-ask' ? 'Submitted. NEXUS has the floor.' : 'NEXUS has the floor. Your clock is paused.'}
          </div>
        )}
      </div>
      {pairs.length > 0 && (
        <div className="mt-6 border-t border-line pt-4">
          <p className="eyebrow mb-3">Exchange log</p>
          <ol className="space-y-3">
            {pairs.map((p, i) => (
              <li key={i} className="text-[12.5px] leading-relaxed">
                <p className="text-ink/90">
                  <span className="mr-1.5 font-mono text-[10.5px] text-gold">{p.label}</span>
                  {p.q}
                </p>
                {p.a && <p className="mt-0.5 pl-6 text-muted">{p.a}</p>}
              </li>
            ))}
          </ol>
        </div>
      )}
    </Panel>
  )

  const latest = s.latest
  const live = s.stage === 'reveal'
  const nexusAsking = s.phase === 'cx-ask' || (s.part === 'B' && latest !== null)

  const right = (
    <div ref={nexusRef} className="h-full scroll-mt-24">
      <Panel
        eyebrow={`NEXUS · ${nexusAsking ? 'asking' : 'answering'}`}
        accent="attack"
        title={live && !revealDone ? <SkipButton onClick={skip} /> : <span className="eyebrow text-[9.5px]">{config.difficulty}</span>}
      >
        {s.stage === 'thinking' ? (
          <div className="flex flex-1 flex-col">
            <p className="eyebrow mb-5">{s.phase === 'cx-answer' ? 'Considering your question' : 'Searching your answer for an assumption'}</p>
            <ThinkingLines />
          </div>
        ) : s.stage === 'error' ? (
          <div className="flex flex-1 flex-col items-start justify-center gap-4" role="alert">
            <TriangleAlert size={22} strokeWidth={1.25} className="text-gold" aria-hidden="true" />
            <div>
              <p className="font-display text-xl text-ink">The signal broke.</p>
              <p className="mt-1.5 text-[13.5px] text-muted">{s.error}</p>
              <p className="mt-1 text-[12.5px] text-muted">Your draft is kept. Your clock is paused.</p>
            </div>
            <button type="button" onClick={() => submit(draft)} className="btn-primary">
              <RotateCcw size={14} strokeWidth={1.25} aria-hidden="true" /> Retry
            </button>
          </div>
        ) : latest && latest.nexus_text ? (
          <div className={`flex flex-1 flex-col ${live || s.stage === 'user' ? '' : 'opacity-60'}`}>
            {latest.assumption && (
              <div className="flex flex-wrap gap-2">
                {nexusAsking ? (
                  <span className="chip border-attack/50 bg-attack-soft text-attack">
                    <Crosshair size={12} strokeWidth={1.25} aria-hidden="true" /> Target locked
                  </span>
                ) : (
                  <span className="chip border-gold/40 text-gold">Assumption admitted</span>
                )}
              </div>
            )}
            {latest.assumption && (
              <p className={`mt-3 border-l pl-3 text-[13px] leading-snug text-ink/80 ${nexusAsking ? 'border-attack/60' : 'border-gold/50'}`}>
                {latest.assumption}
              </p>
            )}
            <Typewriter
              key={latest.nexus_text}
              text={latest.nexus_text}
              skipped={skipped || !live}
              onDone={() => setRevealDone(true)}
              onTick={() => {
                if (!voice.speaking) voice.amp.current = 0.55 + Math.random() * 0.45
              }}
              className="mt-5 font-display text-[18px] leading-[1.6] text-ink"
            />
          </div>
        ) : (
          <div className="flex flex-1 flex-col justify-center">
            <p className="font-display text-2xl leading-snug text-ink">
              Cross-examination.
              <br />
              <span className="italic text-muted">Three questions are yours. Then two are mine.</span>
            </p>
            <p className="mt-6 text-[13px] leading-relaxed text-muted">
              Scored on clarity, directness and how well each exchange exposes a hidden assumption. Thirty seconds a turn.
            </p>
          </div>
        )}
      </Panel>
    </div>
  )

  return (
    <>
      <ArenaLayout compact={compact} center={center} left={left} right={right} />
      <AnimatePresence>
        {s.stage === 'swap' && (
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-labelledby="swap-title"
            className="fixed inset-0 z-40 flex items-center justify-center bg-bg/70 px-5"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.4, ease: EASE }}
          >
            <motion.div
              className="glass w-full max-w-lg rounded-3xl p-8 text-center shadow-glow"
              initial={{ scale: reduced ? 1 : 0.96, y: reduced ? 0 : 10 }}
              animate={{ scale: 1, y: 0 }}
              transition={{ duration: 0.5, ease: EASE }}
            >
              <Repeat2 size={26} strokeWidth={1.25} className="mx-auto text-gold" aria-hidden="true" />
              <p className="eyebrow mt-4">Role swap &middot; Exchanges {CX_PART_A + 1}&ndash;{CX_TOTAL}</p>
              <h2 id="swap-title" className="mt-3 text-3xl text-ink">
                NEXUS asks now.
              </h2>
              <p className="mt-3 text-[14px] leading-relaxed text-muted">
                It will pick an assumption out of your own words. Answer it directly; you have thirty seconds each.
              </p>
              <button type="button" className="btn-primary mt-6" onClick={() => dispatch({ type: 'ASK' })} autoFocus>
                I&rsquo;m ready
              </button>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  )
}

function buildLog(entries: Entry[]) {
  const out: { label: string; q: string; a?: string }[] = []
  let n = 0
  for (const e of entries) {
    const asks = (e.role === 'user' && e.phase === 'cx-answer') || (e.role === 'nexus' && e.phase === 'cx-ask')
    if (asks) {
      n++
      out.push({ label: `Q${n}`, q: `${e.role === 'user' ? 'You' : 'NEXUS'}: ${e.text}` })
    } else if (out.length) {
      out[out.length - 1].a = `${e.role === 'user' ? 'You' : 'NEXUS'}: ${e.text}`
    }
  }
  return out
}
