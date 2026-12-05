import type { CrossScore, DebateScore, HistoryEntry, Mode } from './schema'

export type Axis = { key: string; label: string; short: string }

export const DEBATE_AXES: Axis[] = [
  { key: 'strength', label: 'Argument Strength', short: 'Strength' },
  { key: 'evidence', label: 'Evidence Quality', short: 'Evidence' },
  { key: 'consistency', label: 'Logical Consistency', short: 'Consistency' },
  { key: 'rebuttal', label: 'Rebuttal Effectiveness', short: 'Rebuttal' },
]

export const CROSS_AXES: Axis[] = [
  { key: 'clarity', label: 'Clarity', short: 'Clarity' },
  { key: 'directness', label: 'Directness', short: 'Directness' },
  { key: 'exposure', label: 'Assumption Exposure', short: 'Exposure' },
  { key: 'consistency', label: 'Consistency', short: 'Consistency' },
]

export const axesFor = (mode: Mode): Axis[] => (mode === 'standard' ? DEBATE_AXES : CROSS_AXES)

type ScoreMap = Record<string, number>

const scoreOf = (e: HistoryEntry, mode: Mode): ScoreMap | undefined => {
  const s: DebateScore | CrossScore | undefined = mode === 'standard' ? e.debate : e.cross
  return s as ScoreMap | undefined
}

/** Running mean per axis for one side. Returns null when no scored entries exist yet. */
export function meanScores(history: HistoryEntry[], role: 'user' | 'nexus', mode: Mode): ScoreMap | null {
  const axes = axesFor(mode)
  const scored = history.filter((e) => e.role === role).map((e) => scoreOf(e, mode)).filter(Boolean) as ScoreMap[]
  if (scored.length === 0) return null
  const out: ScoreMap = {}
  for (const a of axes) {
    out[a.key] = Math.round(scored.reduce((s, x) => s + (x[a.key] ?? 0), 0) / scored.length)
  }
  return out
}

export const overall = (m: ScoreMap | null): number => {
  if (!m) return 0
  const v = Object.values(m)
  return v.length ? Math.round(v.reduce((a, b) => a + b, 0) / v.length) : 0
}

export type Verdict = { winner: 'user' | 'nexus' | 'draw'; margin: number; user: number; nexus: number }

export function computeVerdict(history: HistoryEntry[], mode: Mode): Verdict {
  const user = overall(meanScores(history, 'user', mode))
  const nexus = overall(meanScores(history, 'nexus', mode))
  const margin = Math.abs(user - nexus)
  return { winner: margin < 1 ? 'draw' : user > nexus ? 'user' : 'nexus', margin, user, nexus }
}

/* ---------- Verbatim quote validation ---------- */

const normalize = (s: string) =>
  s
    .replace(/[‘’]/g, "'")
    .replace(/[“”]/g, '"')
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase()

const stripWrapping = (q: string) => q.trim().replace(/^["'“‘]+|["'”’]+$/g, '').replace(/\.{3}$|…$/, '').trim()

/** True when the quote (minus wrapping quote marks) appears verbatim in the transcript. */
export function isVerbatim(quote: string, transcript: string): boolean {
  const q = normalize(stripWrapping(quote))
  if (q.length < 4) return false
  return normalize(transcript).includes(q)
}

export const transcriptText = (history: HistoryEntry[]) => history.map((h) => h.text).join('\n')
