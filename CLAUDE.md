# Loopy Studio

Open-source AI ad studio. Runs locally: Node server + React web app. Users bring their own keys and their
own Claude Code or Codex sign-in; the app never pays for anything on their behalf.

## Commands

- `npm run dev`: server (127.0.0.1) and Vite, with reload.
- `npm start`: serve the built app from `dist/`. Builds it only when `dist/` is missing.
- `npm test`: Node test runner, `server/test/*.test.js`. Tests never call real providers.
- `npm run typecheck`: TypeScript for `web/`.
- Before every commit: `npm test && npm run typecheck && npm run build` all pass.

Set `LB_DATA_DIR=<dir>` to keep a run's database and media separate. `PORT` changes the port.

## Layout

- `server/index.js`: HTTP server. Routes in `server/routes/*.js` load automatically.
- `server/lib/`: shared logic. `env.js` (settings and keys), `jobs.js` (job queue), `llm-cli.js` (Claude Code /
  Codex CLIs), `revana.js` (Revana API), `db.js` (`node:sqlite`).
- `server/providers/`: one file per job type (image, video, tts, ...). `_kieutil.js` picks the media backend.
- `server/agent/`: the chat agent and its tools. `server/lib/templates/`: built-in page templates.
- `server/migrations/`: SQL migrations, numbered, never edited after release.
- `web/src/`: React 19 + Tailwind. `pages/` per route, `components/` shared, `lib/store.tsx` app state.

## Providers

- Chat: `LB_AI_PROVIDER` = auto | claude | codex | openrouter. Auto tries Claude Code, Codex, then OpenRouter.
- Media: `LB_MEDIA_PROVIDER` = auto | revana | kie. Auto prefers Revana when `REVANA_API_KEY` is set.
  Revana task ids are stored as `rv:<id>`. Every Revana job sends `max_cost_usd` and an idempotency key.

## Rules

- Never print, log or commit keys. `.env` and `.env.local` are gitignored.
- Anything that costs money: state what it makes and the estimated cost, and get a yes first.
- No real Meta launches in development or tests.
- Copy in the UI: plain, sentence case, says what happens.
- Keep the repo free of personal paths, client material and third-party product names in code or copy.
