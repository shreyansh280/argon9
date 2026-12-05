import { z } from 'zod'

/* ---------- Enumerations ---------- */

export const SideSchema = z.enum(['for', 'against'])
export const DifficultySchema = z.enum(['rookie', 'tactical', 'apex'])
export const ModeSchema = z.enum(['standard', 'crossexam'])
export const PhaseSchema = z.enum([
  'opening',
  'rebuttal',
  'closing',
  'cx-answer',
  'cx-ask',
  'cx-final',
  'verdict',
])
export const ActionSchema = z.enum(['turn', 'judge'])

export type Side = z.infer<typeof SideSchema>
export type Difficulty = z.infer<typeof DifficultySchema>
export type Mode = z.infer<typeof ModeSchema>
export type Phase = z.infer<typeof PhaseSchema>
export type Action = z.infer<typeof ActionSchema>

export const LIMITS = {
  topicMin: 3,
  topicMax: 140,
  inputMax: 2000,
  historyMax: 20,
  historyTextMax: 2400,
} as const

/* ---------- Scores ---------- */

const score = z.number().min(0).max(100).transform((n) => Math.round(n))

export const DebateScoreSchema = z.object({
  strength: score,
  evidence: score,
  consistency: score,
  rebuttal: score,
})
export type DebateScore = z.infer<typeof DebateScoreSchema>

export const CrossScoreSchema = z.object({
  clarity: score,
  directness: score,
  exposure: score,
  consistency: score,
})
export type CrossScore = z.infer<typeof CrossScoreSchema>

/* ---------- Turn result (standard match) ---------- */

export const FallacySchema = z.object({
  name: z.string().min(1).max(60),
  quote: z.string().min(1).max(400),
})

// Field order matters: the model is asked to reason in this order.
export const TurnResultSchema = z.object({
  claims_identified: z.array(z.string().min(1).max(300)).max(6),
  weakest_point: z.string().min(1).max(300),
  fallacies_detected: z.array(FallacySchema).max(4),
  counterargument: z.string().min(1).max(2200),
  rebuttal_to_strongest_point: z.string().min(1).max(1200),
  scores: z.object({
    user: DebateScoreSchema,
    nexus: DebateScoreSchema,
  }),
})
export type TurnResult = z.infer<typeof TurnResultSchema>

/* ---------- Cross-exam result ---------- */

export const CrossResultSchema = z.object({
  // NEXUS's answer (cx-answer) or question (cx-ask). Empty on cx-final.
  nexus_text: z.string().max(1400),
  // The assumption NEXUS reveals (in its answer) or targets (in its question).
  assumption: z.string().max(300),
  scores: z.object({
    user: CrossScoreSchema.nullable(),
    nexus: CrossScoreSchema.nullable(),
  }),
})
export type CrossResult = z.infer<typeof CrossResultSchema>

/* ---------- Judge result (prose only; numbers are computed client-side) ---------- */

export const JudgeResultSchema = z.object({
  verdict_paragraph: z.string().min(1).max(1400),
  strongest_moments: z
    .array(z.object({ quote: z.string().min(1).max(400), why: z.string().min(1).max(400) }))
    .max(5),
  weaknesses: z
    .array(
      z.object({
        quote: z.string().min(1).max(400),
        issue: z.string().min(1).max(400),
        fix: z.string().min(1).max(400),
      }),
    )
    .max(5),
  next_drill: z.object({
    title: z.string().min(1).max(120),
    minutes: z.number().min(1).max(15).transform((n) => Math.round(n)),
    steps: z.array(z.string().min(1).max(300)).min(1).max(6),
  }),
})
export type JudgeResult = z.infer<typeof JudgeResultSchema>

/* ---------- History + request ---------- */

export const HistoryEntrySchema = z.object({
  role: z.enum(['user', 'nexus']),
  phase: PhaseSchema,
  text: z.string().max(LIMITS.historyTextMax),
  debate: DebateScoreSchema.optional(),
  cross: CrossScoreSchema.optional(),
})
export type HistoryEntry = z.infer<typeof HistoryEntrySchema>

export const NexusRequestSchema = z.object({
  action: ActionSchema,
  topic: z.string().trim().min(LIMITS.topicMin).max(LIMITS.topicMax),
  side: SideSchema,
  difficulty: DifficultySchema,
  mode: ModeSchema,
  phase: PhaseSchema,
  history: z.array(HistoryEntrySchema).max(LIMITS.historyMax),
  userInput: z.string().max(LIMITS.inputMax),
})
export type NexusRequest = z.infer<typeof NexusRequestSchema>

export type NexusResponse<T> =
  | { ok: true; mock: boolean; data: T }
  | { ok: false; error: string; retryable: boolean }

export const TIME_EXPIRED = '[no argument: time expired]'
