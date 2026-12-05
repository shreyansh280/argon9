# ARGON

A competitive debate arena. You argue a motion against **NEXUS**, an AI opponent that maps your claims, locks onto your weakest point, flags fallacies verbatim and scores both sides on the same card. Two formats:

- **Standard** — three rounds (Opening, Rebuttal, Closing), 90 seconds per turn.
- **Cross-Exam** — five 30-second exchanges: you question NEXUS three times, then the roles swap and NEXUS questions you twice.

Every match ends in a verdict dashboard: radar and bar charts per dimension, strongest moments, weaknesses with fixes, a five-minute drill and the full scored transcript.

## Stack

React 18 · Vite · TypeScript (strict) · Tailwind CSS · Framer Motion · Zod · Lucide · a Netlify Function calling the Anthropic Messages API.

## Setup

```bash
npm install
```

### Environment

| Variable | Purpose |
| --- | --- |
| `ANTHROPIC_API_KEY` | Enables live NEXUS. Without it the app runs in clearly labelled **MOCK MODE** (deterministic local engine). |
| `NEXUS_MODEL` | Optional model override. Defaults to `claude-sonnet-5-5`. |

On Netlify, AI Gateway injects `ANTHROPIC_API_KEY` and `ANTHROPIC_BASE_URL` for functions automatically, so no key needs to be configured for deployed sites. The key is only ever read inside the function; it never reaches the client bundle.

## Run locally

```bash
netlify dev        # app + function at http://localhost:8888
```

`npm run dev` (plain Vite) also works: with no function available the client runs the mock engine and shows MOCK MODE.

## Build & deploy

```bash
npm run build      # tsc --noEmit && vite build
netlify deploy --prod
```

`netlify.toml` sets the build command, the `dist` publish directory, the functions directory and the SPA redirect.

## Project layout

```
shared/            Zod contract, scoring maths, deterministic mock engine (client + server)
netlify/functions/ debate.ts — POST-only; size/type checks, rate limit, prompt building, Anthropic call, repair retry, mock fallback
src/state/         Typed reducers for the app, standard match and cross-exam
src/components/    Boot, Setup, StandardMatch, CrossExam, Judging, Dashboard (lazy), NexusOrb
src/lib/           API client, hooks (countdown, count-up, media), speech synthesis
```

Design decisions are logged one per line in `DECISIONS.md`.
