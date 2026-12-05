import { z } from 'zod'
import {
  CrossResultSchema,
  JudgeResultSchema,
  TurnResultSchema,
  type CrossResult,
  type JudgeResult,
  type NexusRequest,
  type TurnResult,
} from '../../shared/schema'

const ENDPOINT = '/.netlify/functions/debate'
const MAX_BODY_BYTES = 10 * 1024 - 256 // server rejects >10KB; keep headroom

const bytes = (s: string) => new TextEncoder().encode(s).length

/** Shrinks older history text (NEXUS turns first) until the request fits the server's body cap. */
function fitBody(req: NexusRequest): string {
  let body = JSON.stringify(req)
  if (bytes(body) <= MAX_BODY_BYTES) return body
  const history = req.history.map((h) => ({ ...h }))
  for (const role of ['nexus', 'user'] as const) {
    for (let i = 0; i < history.length && bytes(body) > MAX_BODY_BYTES; i++) {
      const h = history[i]
      if (h.role !== role || h.text.length <= 240) continue
      h.text = h.text.slice(0, Math.max(240, Math.floor(h.text.length / 2)))
      body = JSON.stringify({ ...req, history })
      if (bytes(body) > MAX_BODY_BYTES) i-- // keep halving the same entry
    }
  }
  return body
}

const STATUS_MESSAGE: Record<number, string> = {
  413: 'That argument is too long to send. Trim it and retry.',
  429: 'NEXUS needs a moment. Too many requests; wait a minute, then retry.',
  500: 'NEXUS is unreachable right now. Retry in a moment.',
  502: 'NEXUS is unreachable right now. Retry in a moment.',
  504: 'NEXUS took too long to respond. Retry in a moment.',
}

type Listener = (mock: boolean) => void
let mockMode: boolean | null = null
const listeners = new Set<Listener>()

function setMock(next: boolean) {
  if (mockMode === next) return
  mockMode = next
  listeners.forEach((l) => l(next))
}

export const onMockChange = (l: Listener) => {
  listeners.add(l)
  if (mockMode !== null) l(mockMode)
  return () => {
    listeners.delete(l)
  }
}

export class NexusError extends Error {
  constructor(message: string, public retryable = true) {
    super(message)
  }
}

/** Runs the shared deterministic engine in the browser when no function is reachable (plain `vite`). */
async function localMock(req: NexusRequest): Promise<unknown> {
  const m = await import('../../shared/mock')
  setMock(true)
  if (req.action === 'judge') return m.mockJudge(req)
  return req.mode === 'crossexam' ? m.mockCross(req) : m.mockTurn(req)
}

async function post(req: NexusRequest): Promise<unknown> {
  if (typeof navigator !== 'undefined' && !navigator.onLine) {
    throw new NexusError('You are offline. Reconnect, then retry; your draft is safe.')
  }
  let res: Response
  try {
    res = await fetch(ENDPOINT, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: fitBody(req),
    })
  } catch {
    throw new NexusError('Could not reach NEXUS. Check your connection and retry.')
  }
  const type = res.headers.get('content-type') ?? ''
  // No function behind the endpoint (plain `vite`): run the local engine.
  if (res.status === 404 || (res.ok && !type.includes('application/json'))) return localMock(req)
  // Every failure becomes a NexusError, which the match screens render as "The signal broke." with Retry.
  const fallback = STATUS_MESSAGE[res.status] ?? 'NEXUS faltered. Retry in a moment.'
  let body: { ok?: boolean; mock?: boolean; data?: unknown; error?: string; retryable?: boolean }
  try {
    body = type.includes('application/json') ? await res.json() : {}
  } catch {
    body = {}
  }
  if (!res.ok || !body.ok) throw new NexusError(body.error || fallback, body.retryable ?? res.status !== 400)
  setMock(Boolean(body.mock))
  return body.data
}

function validate<S extends z.ZodTypeAny>(schema: S, data: unknown): z.output<S> {
  const parsed = schema.safeParse(data)
  if (!parsed.success) throw new NexusError('NEXUS returned a malformed response.')
  return parsed.data
}

export const requestTurn = async (req: NexusRequest): Promise<TurnResult> => validate(TurnResultSchema, await post(req))
export const requestCross = async (req: NexusRequest): Promise<CrossResult> => validate(CrossResultSchema, await post(req))
export const requestJudge = async (req: NexusRequest): Promise<JudgeResult> => validate(JudgeResultSchema, await post(req))

export const errorMessage = (err: unknown) => (err instanceof Error ? err.message : 'Something went wrong.')
