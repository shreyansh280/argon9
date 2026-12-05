import type {
  CrossResult,
  Difficulty,
  HistoryEntry,
  JudgeResult,
  Mode,
  Phase,
  Side,
  TurnResult,
} from '../../shared/schema'

/* ================= Config + transcript ================= */

export type MatchConfig = {
  topic: string
  side: Side
  difficulty: Difficulty
  mode: Mode
}

/** A transcript entry: the wire-format HistoryEntry plus display-only metadata. */
export type Entry = HistoryEntry & {
  id: string
  turn?: TurnResult
  assumption?: string
}

let seq = 0
export const entryId = () => `e${Date.now().toString(36)}${(seq++).toString(36)}`

export const toWire = (entries: Entry[]): HistoryEntry[] =>
  entries.map(({ role, phase, text, debate, cross }) => ({ role, phase, text: text.slice(0, 2400), debate, cross }))

/* ================= App machine ================= */

export type AppState =
  | { screen: 'boot' }
  | { screen: 'setup'; last: MatchConfig | null }
  | { screen: 'match'; config: MatchConfig; matchKey: number }
  | { screen: 'judging'; config: MatchConfig; entries: Entry[] }
  | { screen: 'dashboard'; config: MatchConfig; entries: Entry[]; judge: JudgeResult | null }

export type AppEvent =
  | { type: 'BOOT_DONE' }
  | { type: 'START'; config: MatchConfig }
  | { type: 'MATCH_COMPLETE'; entries: Entry[] }
  | { type: 'JUDGED'; judge: JudgeResult | null }
  | { type: 'REMATCH' }
  | { type: 'NEW_TOPIC' }

export function appReducer(state: AppState, event: AppEvent): AppState {
  switch (event.type) {
    case 'BOOT_DONE':
      return state.screen === 'boot' ? { screen: 'setup', last: null } : state
    case 'START':
      return { screen: 'match', config: event.config, matchKey: Date.now() }
    case 'MATCH_COMPLETE':
      return state.screen === 'match' ? { screen: 'judging', config: state.config, entries: event.entries } : state
    case 'JUDGED':
      return state.screen === 'judging'
        ? { screen: 'dashboard', config: state.config, entries: state.entries, judge: event.judge }
        : state
    case 'REMATCH':
      return 'config' in state ? { screen: 'match', config: state.config, matchKey: Date.now() } : state
    case 'NEW_TOPIC':
      return { screen: 'setup', last: 'config' in state ? state.config : null }
  }
}

/* ================= Standard match machine ================= */

export const ROUNDS: { phase: Extract<Phase, 'opening' | 'rebuttal' | 'closing'>; label: string; brief: string }[] = [
  { phase: 'opening', label: 'Opening', brief: 'State your case. Lead with your strongest claim and the reason it holds.' },
  { phase: 'rebuttal', label: 'Rebuttal', brief: 'Answer NEXUS directly. Quote its argument, then dismantle it.' },
  { phase: 'closing', label: 'Closing', brief: 'Weigh the debate. No new arguments: only why your existing case wins.' },
]

export type StdStage = 'user' | 'thinking' | 'reveal' | 'error'

export type StdState = {
  round: number
  stage: StdStage
  entries: Entry[]
  latest: TurnResult | null
  pendingInput: string | null
  error: string | null
}

export type StdEvent =
  | { type: 'SUBMIT'; input: string }
  | { type: 'RESOLVED'; result: TurnResult }
  | { type: 'FAILED'; error: string }
  | { type: 'RETRY'; input: string }
  | { type: 'NEXT_ROUND' }

export const stdInitial: StdState = {
  round: 0,
  stage: 'user',
  entries: [],
  latest: null,
  pendingInput: null,
  error: null,
}

export function stdReducer(s: StdState, e: StdEvent): StdState {
  switch (e.type) {
    case 'SUBMIT':
    case 'RETRY':
      if (s.stage !== 'user' && s.stage !== 'error') return s
      return { ...s, stage: 'thinking', pendingInput: e.input, error: null }
    case 'RESOLVED': {
      if (s.stage !== 'thinking' || s.pendingInput === null) return s
      const phase = ROUNDS[s.round].phase
      const r = e.result
      return {
        ...s,
        stage: 'reveal',
        latest: r,
        pendingInput: null,
        entries: [
          ...s.entries,
          { id: entryId(), role: 'user', phase, text: s.pendingInput, debate: r.scores.user },
          {
            id: entryId(),
            role: 'nexus',
            phase,
            text: `${r.counterargument}\n\n${r.rebuttal_to_strongest_point}`,
            debate: r.scores.nexus,
            turn: r,
          },
        ],
      }
    }
    case 'FAILED':
      return s.stage === 'thinking' ? { ...s, stage: 'error', error: e.error } : s
    case 'NEXT_ROUND':
      if (s.stage !== 'reveal' || s.round >= ROUNDS.length - 1) return s
      return { ...s, round: s.round + 1, stage: 'user' }
  }
}

/* ================= Cross-exam machine ================= */

export const CX_TOTAL = 5
export const CX_PART_A = 3

export type CxStage = 'user' | 'thinking' | 'reveal' | 'swap' | 'error' | 'done'

export type CxState = {
  /** 0-based exchange index (0..4). */
  exchange: number
  part: 'A' | 'B'
  stage: CxStage
  phase: Extract<Phase, 'cx-answer' | 'cx-ask' | 'cx-final'>
  entries: Entry[]
  latest: CrossResult | null
  pendingInput: string | null
  error: string | null
}

export type CxEvent =
  | { type: 'SUBMIT'; input: string }
  | { type: 'ASK' }
  | { type: 'RESOLVED'; result: CrossResult }
  | { type: 'FAILED'; error: string }
  | { type: 'RETRY'; input: string }
  | { type: 'REVEAL_DONE' }

export const cxInitial: CxState = {
  exchange: 0,
  part: 'A',
  stage: 'user',
  phase: 'cx-answer',
  entries: [],
  latest: null,
  pendingInput: null,
  error: null,
}

export function cxReducer(s: CxState, e: CxEvent): CxState {
  switch (e.type) {
    case 'SUBMIT':
    case 'RETRY':
      if (s.stage !== 'user' && s.stage !== 'error') return s
      // A retry of the role-swap question carries no user input.
      if (e.type === 'RETRY' && s.phase === 'cx-ask') return { ...s, stage: 'thinking', error: null }
      return {
        ...s,
        stage: 'thinking',
        phase: s.part === 'A' ? 'cx-answer' : 'cx-final',
        pendingInput: e.input,
        error: null,
      }
    case 'ASK':
      return s.stage === 'swap' ? { ...s, stage: 'thinking', phase: 'cx-ask', pendingInput: '' } : s
    case 'RESOLVED': {
      if (s.stage !== 'thinking') return s
      const r = e.result
      const input = s.pendingInput ?? ''
      if (s.phase === 'cx-answer') {
        return {
          ...s,
          stage: 'reveal',
          latest: r,
          pendingInput: null,
          entries: [
            ...s.entries,
            { id: entryId(), role: 'user', phase: 'cx-answer', text: input, cross: r.scores.user ?? undefined },
            {
              id: entryId(),
              role: 'nexus',
              phase: 'cx-answer',
              text: r.nexus_text,
              cross: r.scores.nexus ?? undefined,
              assumption: r.assumption,
            },
          ],
        }
      }
      if (s.phase === 'cx-ask') {
        return {
          ...s,
          stage: 'reveal',
          latest: r,
          pendingInput: null,
          entries: [
            ...s.entries,
            { id: entryId(), role: 'nexus', phase: 'cx-ask', text: r.nexus_text, cross: r.scores.nexus ?? undefined, assumption: r.assumption },
          ],
        }
      }
      // cx-final: the user's answer is scored; NEXUS may ask the next question.
      const withAnswer: Entry[] = [
        ...s.entries,
        { id: entryId(), role: 'user', phase: 'cx-final', text: input, cross: r.scores.user ?? undefined },
      ]
      const more = s.exchange < CX_TOTAL - 1 && r.nexus_text.trim().length > 0
      if (!more) return { ...s, stage: 'done', latest: null, pendingInput: null, entries: withAnswer }
      return {
        ...s,
        stage: 'reveal',
        exchange: s.exchange + 1,
        latest: r,
        pendingInput: null,
        entries: [
          ...withAnswer,
          { id: entryId(), role: 'nexus', phase: 'cx-ask', text: r.nexus_text, cross: r.scores.nexus ?? undefined, assumption: r.assumption },
        ],
      }
    }
    case 'FAILED':
      return s.stage === 'thinking' ? { ...s, stage: 'error', error: e.error } : s
    case 'REVEAL_DONE':
      if (s.stage !== 'reveal') return s
      if (s.part === 'A') {
        if (s.exchange < CX_PART_A - 1) return { ...s, exchange: s.exchange + 1, stage: 'user' }
        return { ...s, part: 'B', exchange: CX_PART_A, stage: 'swap', latest: null }
      }
      return { ...s, stage: 'user' }
  }
}
