# AGENTS.md

## What this is
ARGON: a single-page debate game (React + Vite + TS strict) where the user debates NEXUS, an LLM opponent served by one Netlify Function. No database; all match state is client-side and per-session.

## Architecture
- `shared/schema.ts` — the wire contract (Zod). Request `{action, topic, side, difficulty, mode, phase, history, userInput}`; responses `TurnResult`, `CrossResult`, `JudgeResult`. Change the contract here only.
- `shared/scoring.ts` — axes, running means, verdict, verbatim-quote validation. Used by the dashboard, the scorecard and the judge prompt so numbers always agree.
- `shared/mock.ts` — deterministic mock engine (quotes the longest sentence, keyword fallacies, seeded scores). Used by the function when no key exists, and by the client when the function is unreachable (404 / non-JSON).
- `netlify/functions/debate.ts` — POST only (405 otherwise), JSON-only, 10KB body cap, control chars stripped; rate-limits (10/min/IP), builds the system prompt server-side (difficulty and phase briefs, data-not-instructions rule), calls Anthropic via fetch, validates with Zod, performs one repair retry, then falls back to the mock engine (`mock: true`).
- `src/state/machine.ts` — typed reducers: `appReducer` (boot → setup → match → judging → dashboard), `stdReducer`, `cxReducer`. Components dispatch events; network calls run in effects keyed on the `thinking` stage.
- `src/components/arena.tsx` — shared match UI: layout, panel, timer, scorecard, typewriter, composer.
- `src/components/NexusOrb.tsx` — canvas orb, five states, rAF loop paused when the tab is hidden; amplitude may be a number or a ref.
- `src/lib/speech.ts` + `voice.tsx` — speechSynthesis toggle (context), sentence chunking, amplitude envelope.

## Conventions
- Palette is a full Tailwind colour override (`bg`, `surface`, `raised`, `line`, `ink`, `muted`, `gold`, `attack`). Gold is the only accent; `attack` red is only for NEXUS attacks and fallacy flags.
- Lucide icons always `strokeWidth={1.25}`. Easing `cubic-bezier(.22,1,.36,1)` (`EASE` / `ease-argon`).
- Respect `useReduced()`: fades only, no translate/scale.
- No per-character aria-live; timers announce only at 30s and 10s.
- Log any new unspecified product decision as one line in `DECISIONS.md`.
