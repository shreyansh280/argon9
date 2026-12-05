import { useMemo, useState } from 'react'
import { motion } from 'framer-motion'
import { Check, ChevronDown, Copy, Dumbbell, Repeat, Shuffle } from 'lucide-react'
import { FadeIn } from './arena'
import { EASE, useCountUp, useReduced } from '../lib/hooks'
import { axesFor, computeVerdict, isVerbatim, meanScores, transcriptText, type Axis } from '../../shared/scoring'
import type { JudgeResult, Phase } from '../../shared/schema'
import type { Entry, MatchConfig } from '../state/machine'

type Props = {
  config: MatchConfig
  entries: Entry[]
  judge: JudgeResult | null
  onRematch: () => void
  onNewTopic: () => void
}

const PHASE_LABEL: Record<Phase, { user: string; nexus: string }> = {
  opening: { user: 'Your opening', nexus: 'NEXUS opening' },
  rebuttal: { user: 'Your rebuttal', nexus: 'NEXUS rebuttal' },
  closing: { user: 'Your closing', nexus: 'NEXUS closing' },
  'cx-answer': { user: 'Your question', nexus: 'NEXUS answers' },
  'cx-ask': { user: 'Your answer', nexus: 'NEXUS asks' },
  'cx-final': { user: 'Your answer', nexus: 'NEXUS asks' },
  verdict: { user: 'You', nexus: 'NEXUS' },
}

export default function Dashboard({ config, entries, judge, onRematch, onNewTopic }: Props) {
  const axes = axesFor(config.mode)
  const verdict = useMemo(() => computeVerdict(entries, config.mode), [entries, config.mode])
  const user = useMemo(() => meanScores(entries, 'user', config.mode), [entries, config.mode])
  const nexus = useMemo(() => meanScores(entries, 'nexus', config.mode), [entries, config.mode])

  // Every quote must be a verbatim substring of what the user actually wrote; drop the rest.
  const userTranscript = useMemo(() => transcriptText(entries.filter((e) => e.role === 'user')), [entries])
  const moments = (judge?.strongest_moments ?? []).filter((m) => isVerbatim(m.quote, userTranscript)).slice(0, 3)
  const weaknesses = (judge?.weaknesses ?? []).filter((w) => isVerbatim(w.quote, userTranscript)).slice(0, 3)

  const title = verdict.winner === 'user' ? 'Victory.' : verdict.winner === 'nexus' ? 'Defeat.' : 'Dead heat.'
  const userScore = useCountUp(verdict.user, 900)
  const nexusScore = useCountUp(verdict.nexus, 900)

  const summary = useMemo(
    () =>
      [
        `ARGON — ${config.mode === 'standard' ? 'Standard match' : 'Cross-examination'} (${config.difficulty.toUpperCase()})`,
        `Motion: ${config.topic}`,
        `You argued ${config.side.toUpperCase()}.`,
        `Result: ${verdict.winner === 'draw' ? 'Draw' : verdict.winner === 'user' ? `You won by ${verdict.margin}` : `NEXUS won by ${verdict.margin}`} (You ${verdict.user} / NEXUS ${verdict.nexus})`,
        '',
        ...axes.map((a) => `${a.label}: ${user?.[a.key] ?? '-'} vs ${nexus?.[a.key] ?? '-'}`),
        ...(judge ? ['', judge.verdict_paragraph, '', `Next drill: ${judge.next_drill.title} (~${judge.next_drill.minutes} min)`] : []),
      ].join('\n'),
    [config, verdict, axes, user, nexus, judge],
  )

  return (
    <main id="main" className="mx-auto w-full max-w-6xl px-5 pb-28 pt-10 sm:px-8 lg:pt-14">
      {/* Verdict */}
      <FadeIn>
        <p className="eyebrow">
          Verdict &middot; {config.mode === 'standard' ? 'Three rounds' : 'Cross-examination'} &middot; {config.difficulty}
        </p>
        <div className="mt-4 grid gap-8 lg:grid-cols-[1.4fr_1fr] lg:items-end">
          <div>
            <h1 className={`text-6xl leading-none sm:text-7xl ${verdict.winner === 'user' ? 'text-gold' : 'text-ink'}`}>{title}</h1>
            <p className="mt-4 font-display text-lg italic text-muted">{config.topic}</p>
          </div>
          <div className="flex items-end gap-6 lg:justify-end">
            <ScoreBlock label="You" value={userScore} accent />
            <span className="pb-3 font-display text-2xl text-muted">vs</span>
            <ScoreBlock label="NEXUS" value={nexusScore} />
            <div className="pb-2">
              <p className="eyebrow">Margin</p>
              <p className="tabular font-mono text-xl text-ink">{verdict.winner === 'draw' ? '0' : `${verdict.winner === 'user' ? '+' : '−'}${verdict.margin}`}</p>
            </div>
          </div>
        </div>
        <div className="hairline my-8" />
        <p className="max-w-3xl font-display text-[19px] leading-[1.65] text-ink/90">
          {judge?.verdict_paragraph ??
            'The adjudicator’s commentary is unavailable for this match, but every score below was computed from your turns.'}
        </p>
      </FadeIn>

      {/* Charts */}
      <section aria-labelledby="dims" className="mt-14 grid gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)]">
        <h2 id="dims" className="sr-only">
          Dimension scores
        </h2>
        <div className="panel flex flex-col items-center p-6">
          <div className="mb-2 flex w-full items-center justify-between">
            <p className="eyebrow">Profile</p>
            <Legend />
          </div>
          <Radar axes={axes} user={user} nexus={nexus} />
        </div>
        <div className="panel p-6">
          <div className="mb-6 flex items-center justify-between">
            <p className="eyebrow">Dimensions &middot; 0&ndash;100</p>
            <Legend />
          </div>
          <Bars axes={axes} user={user} nexus={nexus} />
        </div>
      </section>

      {/* Moments + weaknesses */}
      <section className="mt-5 grid gap-5 lg:grid-cols-2">
        <div className="panel p-6">
          <h2 className="text-xl text-ink">Strongest moments</h2>
          {moments.length === 0 ? (
            <Empty text="No verifiable highlights this time. Longer, reasoned turns give the adjudicator more to quote." />
          ) : (
            <ol className="mt-5 space-y-5">
              {moments.map((m, i) => (
                <li key={i} className="grid grid-cols-[1.5rem_1fr] gap-3">
                  <span className="tabular pt-0.5 font-mono text-[11px] text-gold">0{i + 1}</span>
                  <div>
                    <blockquote className="font-display text-[16px] leading-snug text-ink">&ldquo;{m.quote}&rdquo;</blockquote>
                    <p className="mt-1.5 text-[13px] leading-relaxed text-muted">{m.why}</p>
                  </div>
                </li>
              ))}
            </ol>
          )}
        </div>
        <div className="panel p-6">
          <h2 className="text-xl text-ink">Weaknesses &amp; fixes</h2>
          {weaknesses.length === 0 ? (
            <Empty text="No verifiable weaknesses were quoted." />
          ) : (
            <ol className="mt-5 space-y-5">
              {weaknesses.map((w, i) => (
                <li key={i} className="grid grid-cols-[1.5rem_1fr] gap-3">
                  <span className="tabular pt-0.5 font-mono text-[11px] text-muted">0{i + 1}</span>
                  <div>
                    <blockquote className="font-display text-[16px] leading-snug text-ink/90">&ldquo;{w.quote}&rdquo;</blockquote>
                    <p className="mt-1.5 text-[13px] leading-relaxed text-muted">{w.issue}</p>
                    <p className="mt-2 text-[13px] leading-relaxed text-ink">
                      <span className="eyebrow mr-2 text-gold">Fix</span>
                      {w.fix}
                    </p>
                  </div>
                </li>
              ))}
            </ol>
          )}
        </div>
      </section>

      {/* Drill */}
      {judge && (
        <section className="glass mt-5 rounded-2xl p-6 sm:p-8" aria-labelledby="drill">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="eyebrow flex items-center gap-2">
              <Dumbbell size={14} strokeWidth={1.25} className="text-gold" aria-hidden="true" /> Next drill
            </p>
            <span className="chip border-line text-muted">~{judge.next_drill.minutes} min</span>
          </div>
          <h2 id="drill" className="mt-3 text-2xl text-ink">
            {judge.next_drill.title}
          </h2>
          <ol className="mt-5 grid gap-3 sm:grid-cols-2">
            {judge.next_drill.steps.map((step, i) => (
              <li key={i} className="flex gap-3 rounded-xl border border-line bg-bg/40 p-4 text-[13.5px] leading-relaxed text-ink/90">
                <span className="tabular font-mono text-[11px] text-gold">{i + 1}</span>
                {step}
              </li>
            ))}
          </ol>
        </section>
      )}

      {/* Transcript */}
      <section className="mt-14" aria-labelledby="transcript">
        <h2 id="transcript" className="text-2xl text-ink">
          Transcript
        </h2>
        <p className="mt-1 text-[13px] text-muted">Expand any turn to see how it was scored.</p>
        <ol className="mt-6 space-y-2.5">
          {entries.map((e) => (
            <TranscriptRow key={e.id} entry={e} axes={axes} mode={config.mode} />
          ))}
        </ol>
      </section>

      <ActionBar summary={summary} onRematch={onRematch} onNewTopic={onNewTopic} />
    </main>
  )
}

function ScoreBlock({ label, value, accent = false }: { label: string; value: number; accent?: boolean }) {
  return (
    <div>
      <p className="eyebrow">{label}</p>
      <p className={`tabular font-mono text-5xl font-light ${accent ? 'text-gold' : 'text-ink/80'}`}>{value}</p>
    </div>
  )
}

function Legend() {
  return (
    <div className="flex items-center gap-4 text-[11.5px] text-muted" aria-hidden="true">
      <span className="flex items-center gap-1.5">
        <span className="h-2 w-2 rounded-full bg-gold" /> You
      </span>
      <span className="flex items-center gap-1.5">
        <span className="h-2 w-2 rounded-full border border-muted" /> NEXUS
      </span>
    </div>
  )
}

function Empty({ text }: { text: string }) {
  return <p className="mt-5 rounded-xl border border-dashed border-line p-4 text-[13px] text-muted">{text}</p>
}

/* ---------- Radar (custom SVG) ---------- */

function Radar({ axes, user, nexus }: { axes: Axis[]; user: Record<string, number> | null; nexus: Record<string, number> | null }) {
  const reduced = useReduced()
  const size = 340
  const c = size / 2
  const R = 112
  const angle = (i: number) => -Math.PI / 2 + (i / axes.length) * Math.PI * 2
  const point = (i: number, v: number) => [c + Math.cos(angle(i)) * R * (v / 100), c + Math.sin(angle(i)) * R * (v / 100)] as const
  const poly = (m: Record<string, number> | null) => axes.map((a, i) => point(i, m?.[a.key] ?? 0).join(',')).join(' ')

  const desc = axes.map((a) => `${a.label}: you ${user?.[a.key] ?? 0}, NEXUS ${nexus?.[a.key] ?? 0}`).join('; ')

  return (
    <svg viewBox={`0 0 ${size} ${size}`} className="w-full max-w-[360px]" role="img" aria-label={`Radar chart. ${desc}`}>
      {[25, 50, 75, 100].map((r) => (
        <polygon
          key={r}
          points={axes.map((_, i) => point(i, r).join(',')).join(' ')}
          fill="none"
          stroke="rgba(255,255,255,0.08)"
          strokeWidth={1}
        />
      ))}
      {axes.map((a, i) => {
        const [x, y] = point(i, 100)
        const [lx, ly] = point(i, 128)
        const anchor = Math.abs(lx - c) < 4 ? 'middle' : lx > c ? 'start' : 'end'
        return (
          <g key={a.key}>
            <line x1={c} y1={c} x2={x} y2={y} stroke="rgba(255,255,255,0.08)" />
            <text x={lx} y={ly + (ly > c ? 10 : ly < c - 4 ? -2 : 4)} textAnchor={anchor} className="fill-muted font-mono" style={{ fontSize: 10, letterSpacing: '0.12em' }}>
              {a.short.toUpperCase()}
            </text>
          </g>
        )
      })}
      <motion.g
        style={{ transformOrigin: `${c}px ${c}px` }}
        initial={{ opacity: 0, scale: reduced ? 1 : 0.4 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={{ duration: 0.6, delay: 0.25, ease: EASE }}
      >
        <polygon points={poly(nexus)} fill="rgba(139,135,128,0.06)" stroke="#8B8780" strokeWidth={1.25} strokeDasharray="3 4" />
      </motion.g>
      <motion.g
        style={{ transformOrigin: `${c}px ${c}px` }}
        initial={{ opacity: 0, scale: reduced ? 1 : 0.4 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={{ duration: 0.6, delay: 0.4, ease: EASE }}
      >
        <polygon points={poly(user)} fill="rgba(201,169,106,0.14)" stroke="#C9A96A" strokeWidth={1.5} style={{ filter: 'drop-shadow(0 0 12px rgba(201,169,106,.35))' }} />
        {axes.map((a, i) => {
          const [x, y] = point(i, user?.[a.key] ?? 0)
          return <circle key={a.key} cx={x} cy={y} r={2.5} fill="#C9A96A" />
        })}
      </motion.g>
    </svg>
  )
}

/* ---------- Bars ---------- */

function Bars({ axes, user, nexus }: { axes: Axis[]; user: Record<string, number> | null; nexus: Record<string, number> | null }) {
  return (
    <dl className="space-y-6">
      {axes.map((a, i) => (
        <BarRow key={a.key} label={a.label} you={user?.[a.key] ?? 0} them={nexus?.[a.key] ?? 0} delay={0.15 + i * 0.08} />
      ))}
    </dl>
  )
}

function BarRow({ label, you, them, delay }: { label: string; you: number; them: number; delay: number }) {
  const reduced = useReduced()
  const y = useCountUp(you)
  return (
    <div>
      <div className="flex items-baseline justify-between">
        <dt className="text-[13.5px] text-ink">{label}</dt>
        <dd className="tabular font-mono text-[13px]">
          <span className="text-gold">{y}</span>
          <span className="text-muted"> / {them}</span>
          <span className="sr-only"> (you {you}, NEXUS {them})</span>
        </dd>
      </div>
      <div className="mt-2 space-y-1" aria-hidden="true">
        {[
          { v: you, cls: 'bg-gold h-1.5' },
          { v: them, cls: 'bg-muted/60 h-[3px]' },
        ].map((b, k) => (
          <div key={k} className="overflow-hidden rounded-full bg-line">
            <motion.div
              className={`${b.cls} origin-left rounded-full`}
              initial={{ scaleX: 0, opacity: reduced ? 0 : 1 }}
              animate={{ scaleX: b.v / 100, opacity: 1 }}
              transition={{ duration: reduced ? 0.3 : 0.6, delay: reduced ? 0 : delay + k * 0.05, ease: EASE }}
            />
          </div>
        ))}
      </div>
    </div>
  )
}

/* ---------- Transcript ---------- */

function TranscriptRow({ entry, axes, mode }: { entry: Entry; axes: Axis[]; mode: MatchConfig['mode'] }) {
  const [open, setOpen] = useState(false)
  const reduced = useReduced()
  const scores = (mode === 'standard' ? entry.debate : entry.cross) as Record<string, number> | undefined
  const isUser = entry.role === 'user'
  const id = `scores-${entry.id}`
  return (
    <li className={`panel overflow-hidden ${isUser ? '' : 'bg-bg'}`}>
      <div className="grid gap-3 p-4 sm:grid-cols-[9rem_1fr_auto] sm:items-start sm:gap-5 sm:p-5">
        <p className={`eyebrow pt-0.5 ${isUser ? 'text-gold' : ''}`}>{PHASE_LABEL[entry.phase][entry.role]}</p>
        <p className="whitespace-pre-line text-[14px] leading-relaxed text-ink/90">{entry.text}</p>
        {scores ? (
          <button
            type="button"
            onClick={() => setOpen((o) => !o)}
            aria-expanded={open}
            aria-controls={id}
            className="btn-ghost justify-self-start px-3 py-1.5 text-xs sm:justify-self-end"
          >
            Scores
            <ChevronDown size={13} strokeWidth={1.25} className={`transition-transform duration-300 ${open ? 'rotate-180' : ''}`} aria-hidden="true" />
          </button>
        ) : (
          <span />
        )}
      </div>
      {scores && open && (
        <motion.div
          id={id}
          initial={{ opacity: 0, y: reduced ? 0 : -4 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.3, ease: EASE }}
          className="grid grid-cols-2 gap-3 border-t border-line px-4 py-4 sm:grid-cols-4 sm:px-5"
        >
          {axes.map((a) => (
            <div key={a.key}>
              <p className="eyebrow text-[9.5px]">{a.short}</p>
              <p className="tabular mt-1 font-mono text-lg text-ink">{scores[a.key] ?? '--'}</p>
            </div>
          ))}
          {entry.turn && entry.turn.fallacies_detected.length > 0 && (
            <div className="col-span-full flex flex-wrap gap-2">
              {entry.turn.fallacies_detected.map((f) => (
                <span key={f.name + f.quote} className="chip border-attack/40 text-attack">
                  {f.name}
                </span>
              ))}
            </div>
          )}
        </motion.div>
      )}
    </li>
  )
}

/* ---------- Actions ---------- */

function ActionBar({ summary, onRematch, onNewTopic }: { summary: string; onRematch: () => void; onNewTopic: () => void }) {
  const [copied, setCopied] = useState<'idle' | 'ok' | 'fail'>('idle')
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(summary)
      setCopied('ok')
    } catch {
      setCopied('fail')
    }
    window.setTimeout(() => setCopied('idle'), 2200)
  }
  return (
    <div className="glass fixed inset-x-0 bottom-0 z-20 border-x-0 border-b-0">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-end gap-2 px-5 py-3 sm:px-8">
        <span className="sr-only" aria-live="polite">
          {copied === 'ok' ? 'Summary copied to clipboard' : copied === 'fail' ? 'Copy failed' : ''}
        </span>
        <button type="button" onClick={copy} className="btn-ghost px-4">
          {copied === 'ok' ? <Check size={15} strokeWidth={1.25} aria-hidden="true" /> : <Copy size={15} strokeWidth={1.25} aria-hidden="true" />}
          {copied === 'ok' ? 'Copied' : copied === 'fail' ? 'Copy blocked' : 'Copy summary'}
        </button>
        <button type="button" onClick={onNewTopic} className="btn-ghost px-4">
          <Shuffle size={15} strokeWidth={1.25} aria-hidden="true" /> New topic
        </button>
        <button type="button" onClick={onRematch} className="btn-primary px-5">
          <Repeat size={15} strokeWidth={1.25} aria-hidden="true" /> Rematch
        </button>
      </div>
    </div>
  )
}
