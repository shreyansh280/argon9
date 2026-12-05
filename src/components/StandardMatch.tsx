import { useEffect, useMemo, useReducer, useRef, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { ArrowRight, Crosshair, Flag, RotateCcw, TriangleAlert } from 'lucide-react'
import { NexusOrb, type OrbState } from './NexusOrb'
import {
  ArenaLayout,
  Composer,
  FadeIn,
  Panel,
  Pips,
  Scorecard,
  SkipButton,
  ThinkingLines,
  TimerDisplay,
  Typewriter,
} from './arena'
import { ROUNDS, stdInitial, stdReducer, toWire, type Entry, type MatchConfig, type StdStage } from '../state/machine'
import { DEBATE_AXES, meanScores, overall } from '../../shared/scoring'
import { LIMITS, TIME_EXPIRED, type TurnResult } from '../../shared/schema'
import { errorMessage, requestTurn } from '../lib/api'
import { EASE, useCountdown, useMediaQuery, useReduced } from '../lib/hooks'
import { useVoice } from '../lib/voice'

const TURN_SECONDS = 90

type Props = { config: MatchConfig; onComplete: (entries: Entry[]) => void }

export function StandardMatch({ config, onComplete }: Props) {
  const [s, dispatch] = useReducer(stdReducer, stdInitial)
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

  const round = ROUNDS[s.round]
  const running = s.stage === 'user'
  const last = s.round === ROUNDS.length - 1

  const submit = (text: string) => {
    const input = text.trim() || TIME_EXPIRED
    dispatch(s.stage === 'error' ? { type: 'RETRY', input } : { type: 'SUBMIT', input })
  }
  const remaining = useCountdown(TURN_SECONDS, running, s.round, () => submit(draftRef.current))

  // Network call whenever the machine enters `thinking`.
  useEffect(() => {
    if (s.stage !== 'thinking' || s.pendingInput === null) return
    let cancelled = false
    setComposing(false)
    const t = window.setTimeout(() => setComposing(true), 1400)
    requestTurn({
      action: 'turn',
      topic: config.topic,
      side: config.side,
      difficulty: config.difficulty,
      mode: 'standard',
      phase: round.phase,
      history: toWire(s.entries),
      userInput: s.pendingInput,
    })
      .then((result) => !cancelled && dispatch({ type: 'RESOLVED', result }))
      .catch((err) => !cancelled && dispatch({ type: 'FAILED', error: errorMessage(err) }))
    return () => {
      cancelled = true
      window.clearTimeout(t)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [s.stage, s.pendingInput])

  // A new NEXUS response: clear the draft, start the reveal, speak it.
  useEffect(() => {
    if (s.stage !== 'reveal' || !s.latest) return
    setDraft('')
    setSkipped(false)
    setRevealDone(false)
    voice.speak(s.latest.counterargument)
    if (!wide) nexusRef.current?.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth', block: 'start' })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [s.stage === 'reveal' ? s.latest : null])

  useEffect(() => () => voice.cancel(), [voice.cancel])

  const skip = () => {
    setSkipped(true)
    voice.cancel()
  }

  const advance = () => {
    voice.cancel()
    if (last) onComplete(s.entries)
    else dispatch({ type: 'NEXT_ROUND' })
  }

  const userMean = useMemo(() => meanScores(s.entries, 'user', 'standard'), [s.entries])
  const nexusMean = useMemo(() => meanScores(s.entries, 'nexus', 'standard'), [s.entries])

  const orb: OrbState =
    s.stage === 'thinking' ? (composing ? 'generating' : 'thinking') : s.stage === 'reveal' && (!revealDone || voice.speaking) ? 'speaking' : 'idle'
  const orbLabel =
    s.stage === 'error'
      ? 'Signal lost'
      : s.stage === 'user'
        ? 'Listening'
        : orb === 'thinking'
          ? 'Analysing your argument'
          : orb === 'generating'
            ? 'Composing counter'
            : orb === 'speaking'
              ? 'On the attack'
              : 'Your move'

  const submittedText =
    s.stage === 'thinking' || s.stage === 'error'
      ? s.pendingInput
      : s.stage === 'reveal'
        ? [...s.entries].reverse().find((e) => e.role === 'user')?.text
        : null
  const previous = s.entries.filter((e) => e.role === 'user' && e.phase !== round.phase)

  const pips = <Pips labels={ROUNDS.map((r) => r.label)} active={s.round} done={s.round + (s.stage === 'reveal' ? 1 : 0)} />

  const center = (
    <div className="flex flex-col items-center text-center">
      {pips}
      <p className="eyebrow mt-4">
        Round {s.round + 1} of 3 &middot; {round.label}
      </p>
      <h2 className="mt-3 text-balance text-[1.35rem] leading-snug text-ink">{config.topic}</h2>
      <p className="mt-2 text-xs text-muted">
        You argue <span className="text-gold">{config.side}</span> &middot; NEXUS argues {config.side === 'for' ? 'against' : 'for'} &middot;{' '}
        <span className="uppercase tracking-wider">{config.difficulty}</span>
      </p>
      <div className="hairline my-6 w-full" />
      <TimerDisplay remaining={remaining} duration={TURN_SECONDS} running={running} />
      <NexusOrb state={orb} amplitude={voice.amp} size={200} label={orbLabel} className="my-4" />
      <div className="hairline mb-6 w-full" />
      <div className="w-full text-left">
        <Scorecard axes={DEBATE_AXES} user={userMean} nexus={nexusMean} />
      </div>
    </div>
  )

  const compact = (
    <div className="flex items-center gap-3">
      <NexusOrb state={orb} amplitude={voice.amp} size={44} label={null} />
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-2">
          <span className="eyebrow text-ink">R{s.round + 1} &middot; {round.label}</span>
          <span className="eyebrow truncate">{orbLabel}</span>
        </div>
        <p className="mt-0.5 truncate font-display text-[13px] text-muted">{config.topic}</p>
      </div>
      <div className="text-right">
        <TimerDisplay remaining={remaining} duration={TURN_SECONDS} running={running} size="sm" />
        <p className="tabular font-mono text-[10.5px] text-muted">
          <span className="text-gold">{overall(userMean) || '--'}</span> : {overall(nexusMean) || '--'}
        </p>
      </div>
    </div>
  )

  const left = (
    <Panel
      eyebrow={`You · ${config.side}`}
      title={<span className="font-display text-sm italic text-muted">{round.label}</span>}
    >
      <p className="text-[13.5px] leading-relaxed text-muted">{round.brief}</p>
      <div className="mt-5 flex flex-1 flex-col">
        {s.stage === 'user' || s.stage === 'error' ? (
          <Composer
            value={draft}
            onChange={setDraft}
            onSubmit={() => submit(draft)}
            disabled={false}
            canSubmit={s.stage === 'error' || draft.trim().length > 0}
            label={`Your ${round.label.toLowerCase()} argument`}
            placeholder={
              s.round === 0
                ? 'Make your case. Claim, reason, evidence.'
                : s.round === 1
                  ? 'Quote NEXUS, then take it apart.'
                  : 'Weigh the debate. Why does your case win?'
            }
            submitLabel={s.stage === 'error' ? 'Retry' : `Submit ${round.label.toLowerCase()}`}
            max={LIMITS.inputMax}
            autoFocusKey={s.round}
          />
        ) : (
          <div className="flex flex-1 flex-col">
            <p className="eyebrow mb-3">Submitted</p>
            <blockquote className="rounded-xl border border-line bg-bg/50 px-4 py-3.5 text-[15px] leading-relaxed text-ink/90">
              {submittedText}
            </blockquote>
            <div className="mt-auto pt-6">
              <AnimatePresence>
                {s.stage === 'reveal' && revealDone && (
                  <motion.div
                    initial={{ opacity: 0, y: reduced ? 0 : 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.45, ease: EASE }}
                  >
                    <button type="button" onClick={advance} className="btn-primary w-full py-3" autoFocus>
                      {last ? (
                        <>
                          Hear the verdict <Flag size={15} strokeWidth={1.25} aria-hidden="true" />
                        </>
                      ) : (
                        <>
                          Begin {ROUNDS[s.round + 1].label.toLowerCase()} <ArrowRight size={15} strokeWidth={1.25} aria-hidden="true" />
                        </>
                      )}
                    </button>
                    <p className="mt-2 text-center text-[11.5px] text-muted">Your {TURN_SECONDS}-second clock starts when you begin.</p>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          </div>
        )}
      </div>
      {previous.length > 0 && (
        <details className="group mt-6 border-t border-line pt-4">
          <summary className="eyebrow cursor-pointer list-none rounded-md hover:text-ink">
            Your earlier rounds ({previous.length})
          </summary>
          <div className="mt-3 space-y-3">
            {previous.map((e) => (
              <div key={e.id}>
                <p className="eyebrow text-[9.5px]">{ROUNDS.find((r) => r.phase === e.phase)?.label}</p>
                <p className="mt-1 text-[13px] leading-relaxed text-muted">{e.text}</p>
              </div>
            ))}
          </div>
        </details>
      )}
    </Panel>
  )

  const right = (
    <div ref={nexusRef} className="h-full scroll-mt-24">
      <Panel
        eyebrow={`NEXUS · ${config.side === 'for' ? 'against' : 'for'}`}
        accent="attack"
        title={
          s.stage === 'reveal' && !revealDone ? <SkipButton onClick={skip} /> : <span className="eyebrow text-[9.5px]">{config.difficulty}</span>
        }
      >
        <NexusBody
          stage={s.stage}
          latest={s.latest}
          error={s.error}
          skipped={skipped}
          revealDone={revealDone}
          onRevealDone={() => setRevealDone(true)}
          onTick={() => {
            if (!voice.speaking) voice.amp.current = 0.55 + Math.random() * 0.45
          }}
          onRetry={() => submit(draft)}
          roundLabel={round.label}
        />
      </Panel>
    </div>
  )

  return <ArenaLayout compact={compact} center={center} left={left} right={right} />
}

function NexusBody({
  stage,
  latest,
  error,
  skipped,
  revealDone,
  onRevealDone,
  onTick,
  onRetry,
  roundLabel,
}: {
  stage: StdStage
  latest: TurnResult | null
  error: string | null
  skipped: boolean
  revealDone: boolean
  onRevealDone: () => void
  onTick: () => void
  onRetry: () => void
  roundLabel: string
}) {
  if (stage === 'thinking') {
    return (
      <div className="flex flex-1 flex-col">
        <p className="eyebrow mb-5">Reading your {roundLabel.toLowerCase()}</p>
        <ThinkingLines />
        <p className="mt-auto pt-8 text-[12.5px] text-muted">NEXUS is mapping your claims and looking for the weakest link.</p>
      </div>
    )
  }

  if (stage === 'error') {
    return (
      <div className="flex flex-1 flex-col items-start justify-center gap-4" role="alert">
        <TriangleAlert size={22} strokeWidth={1.25} className="text-gold" aria-hidden="true" />
        <div>
          <p className="font-display text-xl text-ink">The signal broke.</p>
          <p className="mt-1.5 text-[13.5px] text-muted">{error}</p>
          <p className="mt-1 text-[12.5px] text-muted">Your draft is kept and still editable. Your clock is paused.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button type="button" onClick={onRetry} className="btn-primary">
            <RotateCcw size={14} strokeWidth={1.25} aria-hidden="true" /> Retry
          </button>
        </div>
      </div>
    )
  }

  if (!latest) {
    return (
      <div className="flex flex-1 flex-col justify-center">
        <p className="font-display text-2xl leading-snug text-ink">
          NEXUS is listening.
          <br />
          <span className="italic text-muted">Your opening sets the terms.</span>
        </p>
        <ul className="mt-8 space-y-2.5 text-[13px] text-muted">
          {['Maps every claim you make', 'Locks onto your weakest point', 'Flags fallacies, verbatim', 'Scores both sides on one card'].map((t) => (
            <li key={t} className="flex items-center gap-3">
              <span aria-hidden="true" className="h-px w-4 bg-line-strong" /> {t}
            </li>
          ))}
        </ul>
      </div>
    )
  }

  const live = stage === 'reveal'
  return (
    <div className={`flex flex-1 flex-col ${live ? '' : 'opacity-60'}`}>
      {!live && <p className="eyebrow mb-3">Previous round</p>}
      <div className="flex flex-wrap gap-2">
        <span className="chip max-w-full border-attack/50 bg-attack-soft text-ink" title="Weakest point">
          <Crosshair size={12} strokeWidth={1.25} className="shrink-0 text-attack" aria-hidden="true" />
          <span className="text-attack">Target locked</span>
        </span>
        {latest.fallacies_detected.map((f) => (
          <span key={f.name + f.quote} className="chip border-attack/40 text-attack" title={`"${f.quote}"`}>
            {f.name}
          </span>
        ))}
      </div>
      <p className="mt-3 border-l border-attack/60 pl-3 text-[13px] leading-snug text-ink/80">{latest.weakest_point}</p>

      <Typewriter
        key={latest.counterargument}
        text={latest.counterargument}
        skipped={skipped || !live}
        onDone={onRevealDone}
        onTick={onTick}
        className="mt-5 font-display text-[17.5px] leading-[1.6] text-ink"
      />

      {(revealDone || !live) && (
        <FadeIn className="mt-6 space-y-5">
          <div className="rounded-xl border border-line bg-bg/50 p-4">
            <p className="eyebrow mb-2">Against your strongest point</p>
            <p className="text-[14px] leading-relaxed text-ink/90">{latest.rebuttal_to_strongest_point}</p>
          </div>
          {latest.fallacies_detected.length > 0 && (
            <div>
              <p className="eyebrow mb-2">Fallacies flagged</p>
              <ul className="space-y-2">
                {latest.fallacies_detected.map((f) => (
                  <li key={f.name + f.quote} className="text-[13px] leading-snug">
                    <span className="text-attack">{f.name}</span>
                    <span className="text-muted"> &mdash; &ldquo;{f.quote}&rdquo;</span>
                  </li>
                ))}
              </ul>
            </div>
          )}
          {latest.claims_identified.length > 0 && (
            <details>
              <summary className="eyebrow cursor-pointer rounded-md hover:text-ink">Claims NEXUS identified ({latest.claims_identified.length})</summary>
              <ul className="mt-2 list-inside list-decimal space-y-1 text-[13px] text-muted">
                {latest.claims_identified.map((c) => (
                  <li key={c}>{c}</li>
                ))}
              </ul>
            </details>
          )}
        </FadeIn>
      )}
    </div>
  )
}
