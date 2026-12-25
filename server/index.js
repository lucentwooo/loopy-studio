// Loopy Studio server: API under /api, media under /media, published pages under /p, SPA from dist/.
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { config, ROOT } from './lib/env.js';
import { migrate } from './lib/db.js';
import { createRouter, send, sendFile, readJson, HttpError, BASE_HEADERS, sandboxHeaders } from './lib/http.js';
import { MEDIA_DIR } from './lib/storage.js';
import { startWorker } from './lib/jobs.js';
import { recoverAfterRestart } from './lib/recovery.js';
import { applyBrandScope } from './lib/brand-scope.js';

migrate();

const router = createRouter();
export const loadErrors = [];

async function loadDir(dir, fn) {
  const abs = path.join(ROOT, dir);
  if (!fs.existsSync(abs)) return;
  for (const f of fs.readdirSync(abs).filter((f) => f.endsWith('.js') && !f.startsWith('_')).sort()) {
    // One broken module must not take the whole server down.
    try {
      const mod = await import(pathToFileURL(path.join(abs, f)).href);
      await fn(mod, f);
    } catch (e) {
      console.error(`[load] ${dir}/${f} failed: ${e.stack || e.message}`);
      loadErrors.push(`${dir}/${f}: ${e.message}`);
    }
  }
}

// Providers register themselves on import; tools register into the agent registry; routes get the router.
await loadDir('server/providers', () => {});
await loadDir('server/agent/tools', () => {});
await loadDir('server/routes', (mod, f) => {
  if (typeof mod.default !== 'function') throw new Error(`route file ${f} must export default (router) => {}`);
  mod.default(router);
});

const DIST = path.join(ROOT, 'dist');

// The API has no login: it trusts this machine. Refuse requests that a website open in the browser could forge
// (cross-site POSTs) and DNS-rebinding hosts. /api/v1 still accepts a Bearer key from anywhere.
const LOCAL_HOSTS = new Set(['127.0.0.1', 'localhost', '[::1]', '::1']);
const hostOf = (h) => String(h || '').replace(/:\d+$/, '');
const localOrigin = (o) => { try { return LOCAL_HOSTS.has(new URL(o).hostname); } catch { return false; } };
// Published pages are sandboxed (opaque "null" origin); the only write they may make is their own tracking event.
const PAGE_EVENT = /^\/api\/p\/[^/]+\/event\/?$/;
const KEYED = /^\/api\/(v1|mcp)(\/|$)/;
function guardLocal(req, pathname) {
  // Only a Bearer key skips these checks, and only on /api/v1 and /api/mcp, whose routes verify it. A DNS-rebinding
  // page can add any other Authorization header to its fetches.
  if (/^Bearer\s/i.test(req.headers.authorization || '') && KEYED.test(pathname)) return;
  if (!LOCAL_HOSTS.has(hostOf(req.headers.host))) throw new HttpError(403, 'Loopy Studio only answers on localhost');
  // Other sites, and pages running in a sandbox, have no business with the API (their GETs carry no Origin header).
  if (req.headers['sec-fetch-site'] === 'cross-site' && pathname.startsWith('/api/') && !PAGE_EVENT.test(pathname)) throw new HttpError(403, 'Cross-site request blocked');
  const origin = req.headers.origin;
  if (origin && origin !== 'null' && !localOrigin(origin)) throw new HttpError(403, 'Cross-site request blocked');
  if (origin === 'null' && req.method !== 'GET' && !(req.method === 'POST' && PAGE_EVENT.test(pathname))) throw new HttpError(403, 'Cross-site request blocked');
}
// HTML and SVG files in the media folder can carry scripts: serve them sandboxed like published pages.
const ACTIVE_MEDIA = /\.(html?|svg|xml|xhtml)$/i;

const server = http.createServer(async (req, res) => {
  for (const [k, v] of Object.entries(BASE_HEADERS)) res.setHeader(k, v);
  try {
    let url, pathname;
    try { url = new URL(req.url, 'http://localhost'); pathname = decodeURIComponent(url.pathname); } catch { throw new HttpError(400, 'Bad address'); }
    guardLocal(req, pathname);
    if (pathname.startsWith('/media/')) {
      const file = path.join(MEDIA_DIR, pathname.slice('/media/'.length));
      if (!file.startsWith(MEDIA_DIR + path.sep)) throw new HttpError(403, 'Forbidden');
      return sendFile(req, res, file, { 'Cache-Control': 'private, max-age=31536000, immutable', ...(ACTIVE_MEDIA.test(file) ? sandboxHeaders() : {}) });
    }
    if (pathname.startsWith('/api/') || pathname.startsWith('/p/')) {
      const m = router.match(req.method, pathname);
      if (!m) throw new HttpError(404, `No route ${req.method} ${pathname}`);
      let bodyCache;
      const ctx = {
        req, res, url, params: m.params,
        query: Object.fromEntries(url.searchParams),
        json: async () => (bodyCache ??= await readJson(req)),
        brandId: req.headers['x-brand-id'] || url.searchParams.get('brand_id') || null,
        allBrands: false,
      };
      applyBrandScope(ctx, req.method, pathname, m);
      const out = await m.handler(ctx);
      if (out !== undefined && !res.headersSent) send(res, 200, out);
      else if (!res.headersSent && !res.writableEnded) send(res, 204, '');
      return;
    }
    // SPA
    if (fs.existsSync(DIST)) {
      const file = path.join(DIST, pathname);
      if (file.startsWith(DIST + path.sep) && fs.existsSync(file) && fs.statSync(file).isFile()) return sendFile(req, res, file);
      return sendFile(req, res, path.join(DIST, 'index.html'), { 'Cache-Control': 'no-cache' });
    }
    send(res, 200, 'Loopy Studio API is running. Run `npm run build` (or `npm run dev` and open the Vite port) for the app.');
  } catch (e) {
    const status = e.status || 500;
    if (status >= 500) console.error(e);
    if (!res.headersSent) send(res, status, { error: e.message || 'Server error' });
    else try { res.end(); } catch { /* ignore */ }
  }
});

// A bug in background work must not take the app down with it.
process.on('unhandledRejection', (e) => console.error('[server] unhandled error:', e));

// Listen first: a second copy started by mistake must not touch the first one's runs, jobs or pages.
server.on('error', (e) => {
  if (e.code === 'EADDRINUSE') {
    console.error(`Port ${config.port} is already in use. Loopy Studio may already be running: open http://127.0.0.1:${config.port}, or start on another port with PORT=<number> npm start.`);
  } else console.error(`Could not start the server: ${e.message}`);
  process.exit(1);
});

server.listen(config.port, '127.0.0.1', async () => {
  // Only the process that owns the port recovers work interrupted by the last shutdown.
  recoverAfterRestart();
  startWorker();
  const { startScheduler } = await import('./lib/scheduler.js').catch(() => ({}));
  startScheduler?.();
  console.log(`Loopy Studio on http://127.0.0.1:${config.port}  (${router.list().length} API routes)`);
  if (loadErrors.length) console.log(`[load] ${loadErrors.length} module(s) failed to load`);
  import('./lib/doctor.js').then(async ({ machineCheck, aiCheck }) => {
    for (const m of machineCheck()) console.log(`[setup] missing ${m.need}. Fix: ${m.fix}`);
    const ai = await aiCheck().catch(() => null);
    if (ai) console.log(`[setup] missing ${ai.need}. Fix: ${ai.fix}`);
  }).catch(() => {});
});
