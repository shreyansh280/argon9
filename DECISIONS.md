# Decisions

One line per decision the brief left open.

- Started from a clean Vite + React + TS project rather than a template: every available template is TanStack Start, and the brief asks for Vite.
- Tailwind v3 with the palette as a full `theme.colors` override, so default Tailwind colours cannot be used even by accident.
- Fonts via `@fontsource-variable/*` (Fraunces, Inter, JetBrains Mono) plus `@fontsource/michroma` for the brand mark and creator credit.
- "CREATED BY SHREYANSH" appears in Michroma on the boot screen, in the top bar (≥768px) and in the setup footer.
- Zod schemas live in `shared/` and are imported by both the client and the function, so the wire contract has one source of truth.
- The deterministic mock engine also lives in `shared/`; the client falls back to it when the function is absent (plain `vite`), and the badge still reads MOCK MODE.
- Default model is `claude-sonnet-5-5`, overridable with `NEXUS_MODEL`.
- On Netlify, AI Gateway injects `ANTHROPIC_API_KEY`/`ANTHROPIC_BASE_URL` automatically, so deployed sites run live; mock mode appears only where no key exists (e.g. local dev without one).
- Anthropic is called with `fetch` rather than the SDK to keep the function small and fast to cold-start.
- Each upstream call has a 24s abort; with one repair retry the worst case stays under Netlify's 60s synchronous limit.
- `max_tokens` is 900 for every action; temperature 0.6.
- Rate limit: 24 requests per IP per rolling minute, in memory per warm function instance (best-effort, no persistence needed for a throttle).
- Cross-exam uses action `turn` with phases `cx-answer` (NEXUS answers), `cx-ask` (NEXUS asks after the swap) and `cx-final` (score the user's answer and, if one remains, ask the next question), returning a separate `CrossResult` schema.
- Cross-exam answers are capped at 400 characters (the brief's 1200 applies to standard rounds); 30s clock as specified.
- Cross-exam NEXUS turns are also scored on the four cross axes so the verdict has a comparable opponent score.
- Winner and margin are computed client-side (and identically server-side for the judge prompt) as the difference of overall means; |margin| < 1 is a draw.
- Judge quotes are validated on the server and again on the client against the user's own turns only (whitespace and curly quotes normalised, case-insensitive); invalid quotes are dropped.
- If the judge call fails, the user can retry or view computed scores without prose.
- Standard rounds wait for a "Begin" click before the next 90s clock starts, so reading NEXUS's reply never costs time.
- Cross-exam hands the floor back automatically once NEXUS finishes typing and speaking.
- Timer turns gold and glows at ≤10s (red is reserved for NEXUS attacks and fallacy flags).
- Screen-reader announcements: 30s and 10s only; typewritten text is aria-hidden, with the full text announced once when complete.
- 768–1023px shows the compact sticky header with user and NEXUS panels side by side; <768px stacks them.
- Setup preselects Tactical and Standard; topic and side must be chosen before Start enables.
- Orb under reduced motion draws one static frame per state; states remain distinct by colour (dim gold, bright gold, ivory-gold, red ring, ivory) and label.
- Speaking state uses a red ring because speech is NEXUS on the attack; judging shifts to ivory.
- Typewriter speed is 75 characters per second; amplitude for the orb comes from speech boundary events, a simulated envelope, or typed characters when voice is off.
- Voice preference is stored in localStorage (`argon.voice`); the boot flag in sessionStorage (`argon.booted`).
- Dashboard is lazy-loaded; framer-motion is split into its own chunk.
- No database: matches are single-session and nothing needs to persist server-side.
- The AI endpoint is `/.netlify/functions/debate` and is POST-only; the GET mock probe was removed, so MOCK MODE is labelled from the first response.
- If the model call or its schema validation fails, the function answers with the deterministic engine (`mock: true`) instead of a 502; only rate limits (429) and internal errors (500) reach the "signal broke" screen.
- The client halves older NEXUS (then user) history text until a request fits under the 10KB body cap.
- The orientation box is dismissed permanently via localStorage (`argon.orientation`).
