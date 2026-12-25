# Contributing to Loopy Studio

Thanks for helping. This page covers how the code is laid out, the conventions it follows, and how to run the checks before you open a pull request.

## Setup

Install the tools listed under Requirements in the [README](README.md), then:

```bash
npm install
cp .env.example .env.local   # optional: keys can also be added in Settings → General
npm run dev                  # API on 127.0.0.1:48174, UI with hot reload on http://localhost:5173
```

To keep test data away from your real workspace, point the server at another data folder and port:

```bash
PORT=48200 LB_DATA_DIR=/tmp/loopy-dev npm start
```

## Stack

- **Server:** Node 22 with ES modules and no web framework (`server/index.js`). SQLite through the built-in `node:sqlite` (`server/lib/db.js`). Please avoid new runtime dependencies unless there is no reasonable alternative.
- **Web:** React 19, React Router 7, Tailwind 3, lucide-react and react-markdown. Vite builds `web/` into `dist/`.
- **Outside tools:** ffmpeg, ffprobe, whisper-cli, Chrome, zip and python3, called as child processes.
- **AI providers:** Claude Code, Codex or OpenRouter for language and vision; Revana or KIE for images, video and voice. Sign-ins stay in the official apps, and keys come from Settings or `.env.local`.

## Layout

```
server/
  index.js          HTTP server, static files, route loading
  routes/           one file per API area; files starting with _ are helpers
  lib/              shared server code (db, storage, jobs, LLM calls, video, pages)
  agent/            chat agent: system prompt, runner and tools
  migrations/       numbered SQL files, applied once in name order
  test/             node:test suites
web/src/
  pages/            one component per route
  components/       shared UI (ui.tsx), the sidebar and per-area components
  lib/              API client and app store
```

## Server conventions

- **Routes:** `server/routes/<name>.js` exports `(router) => { router.get('/api/x/:id', (ctx) => result) }`. `ctx` has `req`, `res`, `url`, `params`, `query`, `json()` and `brandId`. Return a value to send JSON, or throw `new HttpError(status, message)` from `server/lib/http.js`. For streams or files, write to `ctx.res` and return nothing.
- **Database:** add tables or columns in a new migration file with the next free number. Helpers in `server/lib/db.js`: `db`, `id(prefix)`, `now()`, `row()`, `rows()`, `insert()`, `update()`.
- **Media:** save and read files through `server/lib/storage.js` (`saveAsset`, `getAsset`, `assetFile`, and friends).
- **Paid generation:** always go through `server/lib/jobs.js` (`submitJob`), which checks the daily budget and records usage. Never call a paid provider directly from a route.
- **Live updates:** `bus.emit(type, data)` from `server/lib/bus.js` reaches the browser through `GET /api/events`.
- **Asking first:** a tool that makes paid media, schedules work or saves a rule sets `ask` in `registerTool`. The app shows the question and waits for a yes.
- **Outside links:** fetch any address that came from a user, a page or a model with `safeFetch` in `server/lib/net.js`. It refuses private addresses. In an agent tool, name the argument so it ends in `url`: the app then asks before opening an address the model made up.
- **Agent tools:** `server/agent/tools/<name>.js` calls `registerTool({ name, label, group, description, parameters, run })`. Return a string, or `{ summary, content, assets }`. Long tools should report progress with `ctx.progress('...')`.
- **Skills:** see the Skills section of the README. The Director matches skills to formats and styles through `formats:` and `styles:` in `SKILL.md` front matter.

## Web conventions

- Call the API through `web/src/lib/api.ts`. The current brand id is sent for you as `x-brand-id`.
- Use the shared pieces in `web/src/components/ui.tsx` (buttons, popovers, modals, inputs) before making new ones.
- Put page-specific components in `web/src/components/<area>/`.

## Writing style for UI text and prompts

- Plain, friendly English. Short sentences. No hype words.
- No em dashes or en dashes. Use a comma, a full stop or "to".
- Labels say what a thing does ("Copy Layout", "Ad Insights"), not a brand name for it.

## Checks

Run these before you open a pull request:

```bash
npm test           # server tests (node:test)
npm run typecheck  # TypeScript for the web app
npm run build      # production build of the web app
```

Tests create their own temporary data folders and do not call paid APIs. The video tests need ffmpeg. If you add a route or a library function, add a test next to the others in `server/test/`.

## Pull requests

- Keep each pull request to one change, and describe what it does and how you checked it.
- Do not commit `.env`, `.env.local`, `data/` or anything with keys or customer data in it.
