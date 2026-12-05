import type {
  CrossResult,
  CrossScore,
  DebateScore,
  Difficulty,
  JudgeResult,
  NexusRequest,
  TurnResult,
} from './schema'
import { TIME_EXPIRED } from './schema'
import { computeVerdict } from './scoring'

/* Deterministic, offline stand-in for the NEXUS model. Same input -> same output. */

function hash(s: string): number {
  let h = 2166136261
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i)
    h = Math.imul(h, 16777619)
  }
  return h >>> 0
}

/** Seeded generator so every mock value derives from the input text. */
function rng(seed: string) {
  let x = hash(seed) || 1
  return () => {
    x ^= x << 13
    x ^= x >>> 17
    x ^= x << 5
    return ((x >>> 0) % 10000) / 10000
  }
}

const clamp = (n: number) => Math.max(8, Math.min(94, Math.round(n)))

export function sentences(text: string): string[] {
  return (text.match(/[^.!?\n]+[.!?]*/g) ?? []).map((s) => s.trim()).filter((s) => s.length > 2)
}

export function longestSentence(text: string): string {
  const all = sentences(text)
  if (all.length === 0) return text.trim()
  return all.reduce((a, b) => (b.length > a.length ? b : a))
}

const trimQuote = (s: string, max = 140) => {
  const t = s.trim().replace(/[.!?]+$/, '')
  if (t.length <= max) return t
  const cut = t.slice(0, max)
  return cut.slice(0, cut.lastIndexOf(' ') > 40 ? cut.lastIndexOf(' ') : max)
}

const FALLACY_RULES: { name: string; pattern: RegExp }[] = [
  { name: 'Hasty generalization', pattern: /\b(everyone|everybody|always|never|nobody|all people)\b/i },
  { name: 'Slippery slope', pattern: /\b(will lead to|slippery|inevitably|eventually|next thing)\b/i },
  { name: 'Appeal to authority', pattern: /\b(experts say|scientists agree|studies show|research proves)\b/i },
  { name: 'Ad hominem', pattern: /\b(idiot|stupid|ignorant|you people|naive)\b/i },
  { name: 'False dilemma', pattern: /\b(either .+ or|only two|only option|or else)\b/i },
  { name: 'Bandwagon', pattern: /\b(most people|popular|everyone knows|majority)\b/i },
  { name: 'Appeal to tradition', pattern: /\b(tradition|always been|the way it is)\b/i },
  { name: 'Appeal to nature', pattern: /\b(natural|unnatural)\b/i },
]

export function detectFallacies(text: string) {
  const out: { name: string; quote: string }[] = []
  for (const rule of FALLACY_RULES) {
    const hit = sentences(text).find((s) => rule.pattern.test(s))
    if (hit) out.push({ name: rule.name, quote: trimQuote(hit) })
    if (out.length >= 3) break
  }
  return out
}

function userDebateScore(text: string, r: () => number, fallacyCount: number): DebateScore {
  const expired = text === TIME_EXPIRED || text.trim().length === 0
  if (expired) return { strength: 6, evidence: 4, consistency: 10, rebuttal: 5 }
  const words = text.split(/\s+/).filter(Boolean).length
  const lenFactor = Math.min(1, words / 140)
  const evidence = /\d|percent|%|study|data|report|survey|according/i.test(text) ? 14 : 0
  const reasoning = (text.match(/\b(because|therefore|so|since|which means|thus)\b/gi) ?? []).length
  const engages = /\b(nexus|you said|your point|however|but)\b/i.test(text) ? 10 : 0
  const base = 34 + lenFactor * 22
  return {
    strength: clamp(base + reasoning * 4 + r() * 14 - fallacyCount * 4),
    evidence: clamp(base - 8 + evidence + r() * 16),
    consistency: clamp(base + 6 + r() * 12 - fallacyCount * 7),
    rebuttal: clamp(base - 4 + engages + r() * 14),
  }
}

function nexusDebateScore(difficulty: Difficulty, r: () => number): DebateScore {
  const base = difficulty === 'rookie' ? 46 : difficulty === 'tactical' ? 54 : 60
  return {
    strength: clamp(base + r() * 18),
    evidence: clamp(base - 10 + r() * 18),
    consistency: clamp(base + 2 + r() * 16),
    rebuttal: clamp(base + r() * 20),
  }
}

const stance = (side: NexusRequest['side']) => (side === 'for' ? 'against' : 'for')

const OPENERS = [
  'Let us begin where your case is softest.',
  'A confident line. Confidence is not a warrant.',
  'I have read your argument twice. It does not survive the second reading.',
  'You have built a house. I will check the foundation.',
]

export function mockTurn(req: NexusRequest): TurnResult {
  const text = req.userInput.trim() || TIME_EXPIRED
  const r = rng(`${req.topic}|${req.phase}|${req.difficulty}|${text}`)
  const quote = trimQuote(longestSentence(text))
  const fallacies = text === TIME_EXPIRED ? [] : detectFallacies(text)
  const claims =
    text === TIME_EXPIRED
      ? []
      : sentences(text)
          .slice(0, 3)
          .map((s) => trimQuote(s, 110))
  const opener = OPENERS[Math.floor(r() * OPENERS.length)]
  const position = `I argue ${stance(req.side)} the motion`

  let counter: string
  if (text === TIME_EXPIRED) {
    counter = `Silence is an argument too, and a weak one. ${position}: the clock ran out on you, so the floor is mine. Until you give me a claim and a reason, "${req.topic}" stands undefended on your side.`
  } else if (req.difficulty === 'rookie') {
    counter = `${opener} You said "${quote}". That is a fair start, but it is a claim, not yet a reason. ${position}, and the gap I see is simple: what would we observe if you were right? Hint: one concrete example would make this much harder for me to answer.`
  } else if (req.difficulty === 'tactical') {
    counter = `${opener} Claim: you hold that "${quote}". Warrant: you assume this follows on its own, but you never show why it must. Strike: ${position} because the same reasoning cuts both ways. If "${quote}" is true, then the costs you ignore are just as real as the benefits you list. Remove that unstated premise and the claim stands alone, unsupported.`
  } else {
    const named = fallacies.length ? ` I also flag ${fallacies.map((f) => f.name.toLowerCase()).join(' and ')}.` : ''
    counter = `${opener} You wrote "${quote}". Notice what is missing: a source, a mechanism, a number. That sentence rests on an unsupported premise, namely that your preferred outcome is the default one.${named} ${position}, and I will hold that ground until you produce evidence rather than assertion. In the ${req.phase === 'closing' ? 'last word you have left' : 'next round'}, show me one piece of verifiable evidence that survives the obvious counterexample. Can you?`
  }

  const strongest = claims.length > 1 ? claims[claims.length - 1] : quote
  return {
    claims_identified: claims,
    weakest_point:
      text === TIME_EXPIRED
        ? 'No argument was submitted before time expired.'
        : `"${trimQuote(quote, 90)}" is asserted without a supporting warrant.`,
    fallacies_detected: fallacies,
    counterargument: counter,
    rebuttal_to_strongest_point:
      text === TIME_EXPIRED
        ? 'There is no strongest point to answer, which is itself the point.'
        : `Your strongest line is "${trimQuote(strongest, 100)}". Even granting it, it shows possibility, not necessity, and the motion asks for necessity.`,
    scores: {
      user: userDebateScore(text, r, fallacies.length),
      nexus: nexusDebateScore(req.difficulty, r),
    },
  }
}

function crossScore(text: string, r: () => number): CrossScore {
  if (text === TIME_EXPIRED || !text.trim()) return { clarity: 8, directness: 6, exposure: 4, consistency: 12 }
  const words = text.split(/\s+/).filter(Boolean).length
  const concise = words > 6 && words < 60 ? 12 : 0
  const question = /\?/.test(text) ? 8 : 0
  const assumes = /\b(assume|premise|evidence|why|how do you know|what if)\b/i.test(text) ? 12 : 0
  const base = 40
  return {
    clarity: clamp(base + concise + r() * 18),
    directness: clamp(base + question + r() * 18),
    exposure: clamp(base - 6 + assumes + r() * 18),
    consistency: clamp(base + 4 + r() * 16),
  }
}

export function mockCross(req: NexusRequest): CrossResult {
  const text = req.userInput.trim() || TIME_EXPIRED
  const r = rng(`${req.topic}|${req.phase}|${req.history.length}|${text}`)
  const nexusScore = (): CrossScore => ({
    clarity: clamp(52 + r() * 22),
    directness: clamp(48 + r() * 22),
    exposure: clamp(44 + r() * 20),
    consistency: clamp(54 + r() * 18),
  })

  if (req.phase === 'cx-answer') {
    const q = trimQuote(longestSentence(text), 100)
    return {
      nexus_text:
        text === TIME_EXPIRED
          ? 'No question arrived. I will answer the one you should have asked: my case assumes the status quo carries hidden costs, and I accept the burden of naming them.'
          : `You ask: "${q}". Directly: yes, my position ${stance(req.side)} the motion depends on one assumption, that people respond to incentives more than to intentions. If that is false, my case weakens. I do not think it is false.`,
      assumption: 'People respond to incentives more reliably than to stated intentions.',
      scores: { user: crossScore(text, r), nexus: nexusScore() },
    }
  }

  const lastUser = [...req.history].reverse().find((h) => h.role === 'user')?.text ?? req.topic
  const target = trimQuote(longestSentence(text !== TIME_EXPIRED && req.phase !== 'cx-ask' ? text : lastUser), 100)

  if (req.phase === 'cx-ask') {
    return {
      nexus_text: `My turn. You said "${target}". That only holds if your audience already agrees on what counts as success. What is your measure, and who chose it?`,
      assumption: 'There is a shared, agreed measure of success.',
      scores: { user: null, nexus: nexusScore() },
    }
  }

  // cx-final: score the user's answer; when a further question remains, ask it.
  const remaining = req.history.filter((h) => h.phase === 'cx-ask' && h.role === 'nexus').length < 2
  return {
    nexus_text: remaining
      ? `Noted. Now, you answered "${target}". That assumes the benefit arrives before the cost. What happens to your case if the order is reversed?`
      : '',
    assumption: remaining ? 'Benefits arrive before costs.' : '',
    scores: { user: crossScore(text, r), nexus: remaining ? nexusScore() : null },
  }
}

export function mockJudge(req: NexusRequest): JudgeResult {
  const v = computeVerdict(req.history, req.mode)
  const userTurns = req.history.filter((h) => h.role === 'user' && h.text !== TIME_EXPIRED)
  const userSentences = userTurns.flatMap((t) => sentences(t.text).map(trimQuote)).filter((s) => s.length > 8)
  const r = rng(`${req.topic}|judge|${userSentences.join('|')}`)
  const byLen = [...userSentences].sort((a, b) => b.length - a.length)
  const strong = byLen.slice(0, 3)
  const weak = [...userSentences].sort((a, b) => a.length - b.length).slice(0, 3)
  const who = v.winner === 'user' ? 'You take the match' : v.winner === 'nexus' ? 'NEXUS takes the match' : 'The match is drawn'
  const pick = <T,>(a: T[]) => a[Math.floor(r() * a.length)]
  return {
    verdict_paragraph: `${who}${v.winner === 'draw' ? '' : ` by ${v.margin} points`}. ${
      v.winner === 'user'
        ? 'Your case held its shape under pressure, and the clearest lines landed before NEXUS could reframe them.'
        : 'NEXUS controlled the framing for most of the match; your best lines arrived, but too often without a warrant attached.'
    } ${pick([
      'The deciding factor was evidence: assertions were plentiful, verifiable support was scarce.',
      'The deciding factor was engagement: the side that answered the other directly gained ground.',
      'The deciding factor was structure: claims with explicit reasons outscored claims made with conviction alone.',
    ])}`,
    strongest_moments: strong.map((q) => ({
      quote: q,
      why: pick([
        'A clear, committed claim that set the terms of the round.',
        'You attached a reason to the claim, which is what moves a judge.',
        'Direct engagement with the opposing case rather than restating your own.',
      ]),
    })),
    weaknesses: weak.map((q) => ({
      quote: q,
      issue: pick([
        'Asserted without a supporting reason.',
        'Too broad to defend against a single counterexample.',
        'Restates the motion rather than advancing it.',
      ]),
      fix: pick([
        'Add a "because" clause and one concrete example.',
        'Narrow the claim to a specific group, place, or timeframe.',
        'Name the opposing argument first, then show why yours outweighs it.',
      ]),
    })),
    next_drill: {
      title: 'Claim, warrant, impact in 60 seconds',
      minutes: 5,
      steps: [
        `Write one claim ${req.side} "${req.topic}" in a single sentence.`,
        'Add a warrant: the reason it is true, starting with "because".',
        'Add an impact: why a judge should care, in one sentence.',
        'Write the strongest counterexample NEXUS would raise, then answer it in two sentences.',
        'Repeat twice with new claims, reading each aloud against a 60-second timer.',
      ],
    },
  }
}
