// Every download from an address the app did not choose itself (a pasted link, a scraped page, a model's tool call)
// goes through here: public http(s) addresses only, every redirect checked again, and a size limit.
import dns from 'node:dns';
import http from 'node:http';
import https from 'node:https';
import net from 'node:net';
import { Readable } from 'node:stream';
import zlib from 'node:zlib';

const MAX_REDIRECTS = 5;
const MB = 1024 * 1024;
export const MAX_HTML = 3 * MB;
export const MAX_MEDIA = 300 * MB;

const blocked = new net.BlockList();
for (const [a, n] of [['0.0.0.0', 8], ['10.0.0.0', 8], ['100.64.0.0', 10], ['127.0.0.0', 8], ['169.254.0.0', 16], ['172.16.0.0', 12], ['192.168.0.0', 16], ['224.0.0.0', 4], ['240.0.0.0', 4]]) blocked.addSubnet(a, n, 'ipv4');
for (const [a, n] of [['::', 128], ['::1', 128], ['fc00::', 7], ['fe80::', 10], ['ff00::', 8]]) blocked.addSubnet(a, n, 'ipv6');

/** True for loopback, private, link-local and multicast addresses. */
export function isPrivateAddress(ip) {
  const v = net.isIP(ip);
  if (v === 4) return blocked.check(ip, 'ipv4');
  if (v !== 6) return true;
  // IPv4 carried inside IPv6 (::ffff:127.0.0.1, 64:ff9b::7f00:1): judge the IPv4 part.
  const groups = new URL(`http://[${ip}]`).hostname.slice(1, -1);
  const mapped = groups.match(/^(?:::ffff:|64:ff9b::)([0-9a-f]{1,4}):([0-9a-f]{1,4})$/);
  if (mapped) {
    const [hi, lo] = [parseInt(mapped[1], 16), parseInt(mapped[2], 16)];
    return blocked.check(`${hi >> 8}.${hi & 255}.${lo >> 8}.${lo & 255}`, 'ipv4');
  }
  return blocked.check(ip, 'ipv6');
}

const refuse = (message) => Object.assign(new Error(message), { status: 400 });

/** Checks a link is http(s) and points at the public internet. Returns the URL, or throws a plain 400. */
export async function assertPublicUrl(link) {
  let u;
  try { u = new URL(String(link)); } catch { throw refuse('That link does not look right. Paste the full address, starting with https://'); }
  if (u.protocol !== 'http:' && u.protocol !== 'https:') throw refuse('Only http and https links work here');
  if (u.username || u.password) throw refuse('Links with a user name or password in them do not work here');
  const host = u.hostname.replace(/^\[|\]$/g, '');
  let addresses;
  if (net.isIP(host)) addresses = [host];
  else {
    try { addresses = (await dns.promises.lookup(host, { all: true })).map((a) => a.address); } catch { throw refuse(`Could not find ${host}. Check the link.`); }
  }
  if (!addresses.length || addresses.some(isPrivateAddress)) throw refuse('That link points at this computer or a private network, so it was not opened');
  return u;
}

/** The connection looks the name up itself, so the address is checked there too: a name can change between two lookups. */
function publicLookup(host, options, done) {
  dns.lookup(host, { ...options, all: true }, (err, list) => {
    if (err) return done(err);
    if (!list.length || list.some((a) => isPrivateAddress(a.address))) return done(refuse('That link points at this computer or a private network, so it was not opened'));
    return options.all ? done(null, list) : done(null, list[0].address, list[0].family);
  });
}
const UNPACK = { gzip: () => zlib.createGunzip(), 'x-gzip': () => zlib.createGunzip(), deflate: () => zlib.createInflate(), br: () => zlib.createBrotliDecompress() };

/** One request, no redirects. Resolves to a standard Response. */
function request(url, { method, headers, signal }) {
  return new Promise((resolve, reject) => {
    const req = (url.protocol === 'https:' ? https : http).request(url, { method, signal, lookup: publicLookup, headers: { accept: '*/*', 'user-agent': 'node', 'accept-encoding': 'gzip, deflate, br', ...Object.fromEntries(Object.entries(headers).map(([k, v]) => [k.toLowerCase(), v])) } }, (res) => {
      const h = new Headers();
      for (let i = 0; i < res.rawHeaders.length; i += 2) { try { h.append(res.rawHeaders[i], res.rawHeaders[i + 1]); } catch { /* a malformed header is dropped */ } }
      const status = res.statusCode;
      if (method === 'HEAD' || status === 204 || status === 205 || status === 304 || status < 200) { res.resume(); return resolve(new Response(null, { status: status < 200 ? 502 : status, headers: h })); }
      const unpack = UNPACK[String(res.headers['content-encoding'] || '').trim().toLowerCase()]?.();
      let body = res;
      if (unpack) { res.on('error', (e) => unpack.destroy(e)); unpack.on('close', () => res.destroy()); body = res.pipe(unpack); h.delete('content-length'); h.delete('content-encoding'); }
      return resolve(new Response(Readable.toWeb(body), { status: Math.min(status, 599), headers: h }));
    });
    req.on('error', (e) => reject(signal.aborted ? signal.reason : e));
    req.end();
  });
}

/** fetch() for outside links. Follows redirects itself so each hop is checked. */
export async function safeFetch(link, { method = 'GET', headers = {}, signal, timeoutMs = 60000 } = {}) {
  const limit = AbortSignal.timeout(timeoutMs);
  const sig = signal ? AbortSignal.any([signal, limit]) : limit;
  let url = await assertPublicUrl(link);
  for (let hop = 0; hop <= MAX_REDIRECTS; hop++) {
    const r = await request(url, { method, headers, signal: sig });
    const next = [301, 302, 303, 307, 308].includes(r.status) && r.headers.get('location');
    if (!next) return Object.defineProperty(r, 'url', { value: url.href });
    await r.body?.cancel().catch(() => {});
    const to = await assertPublicUrl(new URL(next, url).href);
    // Tokens belong to the site they were meant for: a redirect to another one gets only the harmless headers.
    if (to.origin !== url.origin) headers = Object.fromEntries(Object.entries(headers).filter(([k]) => /^(accept|accept-language|user-agent)$/i.test(k)));
    url = to;
  }
  throw refuse('That link redirects too many times');
}

/**
 * A small proxy for headless Chrome: every connection a captured page makes (pictures, frames, workers, sockets) goes
 * through it, so none of them can reach a private address. Listens on this computer while the capture runs.
 */
export async function publicProxy({ lookup = publicLookup } = {}) {
  const target = (host, port) => {
    const h = host.replace(/^\[|\]$/g, '');
    if (net.isIP(h) && isPrivateAddress(h)) throw refuse('Private address');
    return { host: h, port: Number(port), lookup };
  };
  const open = new Set();
  const server = http.createServer((req, res) => {
    const stop = () => { if (!res.headersSent) res.writeHead(502); res.end(); };
    res.on('error', () => {});
    try {
      const u = new URL(req.url);
      if (u.protocol !== 'http:') return stop();
      const { 'proxy-connection': _drop, ...headers } = req.headers;
      const out = http.request({ ...target(u.hostname, u.port || 80), method: req.method, path: u.pathname + u.search, headers }, (r) => {
        r.on('error', stop);
        // A server can answer with a status or header Node refuses to pass on.
        try { res.writeHead(r.statusCode, r.rawHeaders); r.pipe(res); } catch { r.destroy(); stop(); }
      });
      out.on('error', stop);
      res.on('close', () => out.destroy());
      req.pipe(out);
    } catch { stop(); }
  });
  server.on('connection', (s) => { open.add(s); s.on('error', () => {}); s.on('close', () => open.delete(s)); });
  server.on('connect', (req, socket, head) => {
    try {
      const { hostname, port } = new URL(`http://${req.url}`);
      const out = net.connect(target(hostname, port || 80), () => { socket.write('HTTP/1.1 200 Connection Established\r\n\r\n'); out.write(head); out.pipe(socket); socket.pipe(out); });
      out.on('error', () => socket.destroy());
      socket.on('close', () => out.destroy());
    } catch { socket.end('HTTP/1.1 403 Forbidden\r\n\r\n'); }
  });
  await new Promise((resolve, reject) => { server.once('error', reject); server.listen(0, '127.0.0.1', resolve); });
  return { port: server.address().port, close: () => { server.close(); for (const s of open) s.destroy(); } };
}

/** Reads JSON, up to `max` bytes. */
export const readJsonBody = async (r, max = 30 * MB) => JSON.parse(await readText(r, max));

/** Reads a response body, stopping at `max` bytes. */
export async function readBytes(r, max) {
  const tooBig = () => refuse(`That file is larger than ${Math.round(max / MB)} MB`);
  if (Number(r.headers.get('content-length')) > max) { await r.body?.cancel().catch(() => {}); throw tooBig(); }
  const chunks = [];
  let size = 0;
  for await (const c of r.body || []) {
    size += c.length;
    if (size > max) throw tooBig(); // leaving the loop cancels the stream
    chunks.push(c);
  }
  return Buffer.concat(chunks);
}

/** Reads a page as text. The charset the server names is used when Node knows it. */
export async function readText(r, max = MAX_HTML) {
  const buf = await readBytes(r, max);
  const charset = r.headers.get('content-type')?.match(/charset=["']?([\w-]+)/i)?.[1] || 'utf-8';
  try { return new TextDecoder(charset).decode(buf); } catch { return buf.toString('utf8'); }
}
