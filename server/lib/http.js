// Tiny router + helpers on node:http. Routes: router.get('/api/x/:id', (ctx) => result).
import fs from 'node:fs';
import path from 'node:path';

export class HttpError extends Error {
  constructor(status, message) { super(message); this.status = status; }
}

export function createRouter() {
  const routes = [];
  const add = (method) => (pattern, handler) => {
    const keys = [];
    const rx = new RegExp('^' + pattern.replace(/\/:([a-zA-Z_]+)/g, (_, k) => { keys.push(k); return '/([^/]+)'; }).replace(/\*$/, '(.*)') + '/?$');
    routes.push({ method, rx, keys, handler, pattern });
  };
  return {
    get: add('GET'), post: add('POST'), put: add('PUT'), patch: add('PATCH'), delete: add('DELETE'),
    match(method, pathname) {
      for (const r of routes) {
        if (r.method !== method) continue;
        const m = pathname.match(r.rx);
        if (!m) continue;
        const params = {};
        r.keys.forEach((k, i) => { params[k] = decodeURIComponent(m[i + 1]); });
        return { handler: r.handler, params };
      }
      return null;
    },
    list: () => routes.map((r) => `${r.method} ${r.pattern}`),
  };
}

export async function readBody(req, limit = 200 * 1024 * 1024) {
  const chunks = [];
  let size = 0;
  for await (const c of req) {
    size += c.length;
    if (size > limit) throw new HttpError(413, 'Request too large');
    chunks.push(c);
  }
  return Buffer.concat(chunks);
}

export async function readJson(req) {
  const buf = await readBody(req, 50 * 1024 * 1024);
  if (!buf.length) return {};
  try { return JSON.parse(buf.toString('utf8')); } catch { throw new HttpError(400, 'Invalid JSON'); }
}

// Sent with every response: no MIME guessing, and no other site may put the app in a frame (it has no login, so a
// hidden frame could trick someone into clicking its buttons).
const FRAME = "frame-ancestors 'self'";
export const BASE_HEADERS = { 'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'same-origin', 'Content-Security-Policy': `${FRAME}; object-src 'none'; base-uri 'self'` };
/** The header for pages whose HTML the app did not write: own opaque origin, plus the frame rule. */
export const sandboxHeaders = (allow = '') => ({ 'Content-Security-Policy': `sandbox${allow ? ` ${allow}` : ''}; ${FRAME}` });

export function send(res, status, data, headers = {}) {
  if (res.headersSent) return;
  const body = typeof data === 'string' || Buffer.isBuffer(data) ? data : JSON.stringify(data);
  res.writeHead(status, { 'Content-Type': typeof data === 'string' ? 'text/plain; charset=utf-8' : 'application/json', ...headers });
  res.end(body);
}

const MIME = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json',
  '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp', '.gif': 'image/gif', '.svg': 'image/svg+xml',
  '.mp4': 'video/mp4', '.webm': 'video/webm', '.mov': 'video/quicktime', '.mp3': 'audio/mpeg', '.wav': 'audio/wav', '.m4a': 'audio/mp4',
  '.srt': 'text/plain; charset=utf-8', '.vtt': 'text/vtt', '.txt': 'text/plain; charset=utf-8', '.zip': 'application/zip', '.csv': 'text/csv',
  '.ico': 'image/x-icon', '.woff2': 'font/woff2', '.pdf': 'application/pdf',
};
export const mimeOf = (p) => MIME[path.extname(p).toLowerCase()] || 'application/octet-stream';

// Serves a file with Range support (needed for video scrubbing).
export function sendFile(req, res, file, extraHeaders = {}) {
  let stat;
  try { stat = fs.statSync(file); } catch { return send(res, 404, { error: 'Not found' }); }
  if (!stat.isFile()) return send(res, 404, { error: 'Not found' });
  const type = mimeOf(file);
  const range = req.headers.range;
  if (range) {
    const m = range.match(/bytes=(\d*)-(\d*)/);
    let start = m && m[1] ? Number(m[1]) : 0;
    let end = m && m[2] ? Number(m[2]) : stat.size - 1;
    if (start >= stat.size) { res.writeHead(416, { 'Content-Range': `bytes */${stat.size}` }); return res.end(); }
    end = Math.min(end, stat.size - 1);
    res.writeHead(206, { 'Content-Type': type, 'Content-Range': `bytes ${start}-${end}/${stat.size}`, 'Accept-Ranges': 'bytes', 'Content-Length': end - start + 1, ...extraHeaders });
    fs.createReadStream(file, { start, end }).pipe(res);
    return;
  }
  res.writeHead(200, { 'Content-Type': type, 'Content-Length': stat.size, 'Accept-Ranges': 'bytes', ...extraHeaders });
  fs.createReadStream(file).pipe(res);
}

// Server-sent events. Returns a writer; call close() when done.
export function sse(req, res) {
  res.writeHead(200, { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-cache, no-transform', Connection: 'keep-alive', 'X-Accel-Buffering': 'no' });
  res.write(': connected\n\n');
  const ping = setInterval(() => { try { res.write(': ping\n\n'); } catch { /* closed */ } }, 15000);
  let closed = false;
  req.on('close', () => { closed = true; clearInterval(ping); });
  return {
    get closed() { return closed; },
    send(event, data, idv) {
      if (closed) return;
      if (idv !== undefined) res.write(`id: ${idv}\n`);
      res.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`);
    },
    close() { clearInterval(ping); if (!closed) res.end(); closed = true; },
  };
}
