import { useEffect, useState } from 'react'
import { RotateCcw, TriangleAlert } from 'lucide-react'
import { NexusOrb } from './NexusOrb'
import { FadeIn } from './arena'
import { errorMessage, requestJudge } from '../lib/api'
import { toWire, type Entry, type MatchConfig } from '../state/machine'
import type { JudgeResult } from '../../shared/schema'

const MIN_DELIBERATION = 1800

export function Judging({
  config,
  entries,
  onDone,
}: {
  config: MatchConfig
  entries: Entry[]
  onDone: (j: JudgeResult | null) => void
}) {
  const [attempt, setAttempt] = useState(0)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let cancelled = false
    setError(null)
    const started = performance.now()
    requestJudge({
      action: 'judge',
      topic: config.topic,
      side: config.side,
      difficulty: config.difficulty,
      mode: config.mode,
      phase: 'verdict',
      history: toWire(entries),
      userInput: '',
    })
      .then((j) => {
        const wait = Math.max(0, MIN_DELIBERATION - (performance.now() - started))
        window.setTimeout(() => !cancelled && onDone(j), wait)
      })
      .catch((err) => !cancelled && setError(errorMessage(err)))
    return () => {
      cancelled = true
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [attempt])

  return (
    <main id="main" className="mx-auto flex min-h-[calc(100dvh-3.5rem)] max-w-xl flex-col items-center justify-center px-6 text-center">
      <NexusOrb state={error ? 'idle' : 'judging'} size={220} label={error ? 'Verdict delayed' : 'Deliberating'} />
      <p className="eyebrow mt-8">The adjudicator</p>
      <h1 className="mt-3 text-3xl text-ink sm:text-4xl">{error ? 'The verdict is held up.' : 'Weighing the match.'}</h1>
      <p className="mt-3 font-display text-[15px] italic text-muted">{config.topic}</p>
      {error && (
        <FadeIn className="mt-8 flex flex-col items-center gap-4" >
          <p role="alert" className="flex items-center gap-2 text-[13.5px] text-muted">
            <TriangleAlert size={16} strokeWidth={1.25} className="text-gold" aria-hidden="true" /> {error}
          </p>
          <div className="flex flex-wrap justify-center gap-2">
            <button type="button" className="btn-primary" onClick={() => setAttempt((a) => a + 1)}>
              <RotateCcw size={14} strokeWidth={1.25} aria-hidden="true" /> Retry verdict
            </button>
            <button type="button" className="btn-ghost" onClick={() => onDone(null)}>
              See scores without commentary
            </button>
          </div>
        </FadeIn>
      )}
    </main>
  )
}
