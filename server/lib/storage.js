// Media files live under data/media/<yyyy-mm>/<id>.<ext>; every file gets an `assets` row.
import fs from 'node:fs';
import path from 'node:path';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { config } from './env.js';
import { db, id, now, insert, row, update } from './db.js';
import { mimeOf } from './http.js';
import { bus } from './bus.js';
import { safeFetch, readBytes, MAX_MEDIA } from './net.js';

const pexec = promisify(execFile);
export const MEDIA_DIR = path.join(config.dataDir, 'media');
fs.mkdirSync(MEDIA_DIR, { recursive: true });

export const absPath = (rel) => path.join(MEDIA_DIR, rel);
export const mediaUrl = (rel) => `/media/${rel}`;

const EXT = { 'image/png': '.png', 'image/jpeg': '.jpg', 'image/webp': '.webp', 'image/gif': '.gif', 'video/mp4': '.mp4', 'video/quicktime': '.mov', 'video/webm': '.webm', 'audio/mpeg': '.mp3', 'audio/wav': '.wav', 'audio/mp4': '.m4a' };

function newRel(ext) {
  const d = new Date();
  const dir = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
  fs.mkdirSync(path.join(MEDIA_DIR, dir), { recursive: true });
  return `${dir}/${id()}${ext}`;
}

export function kindOf(mime) {
  if (!mime) return 'file';
  if (mime.startsWith('image/')) return 'image';
  if (mime.startsWith('video/')) return 'video';
  if (mime.startsWith('audio/')) return 'audio';
  return 'file';
}

export async function probe(file) {
  try {
    const { stdout } = await pexec('ffprobe', ['-v', 'error', '-show_entries', 'stream=width,height,codec_type:format=duration', '-of', 'json', file]);
    const j = JSON.parse(stdout);
    const v = (j.streams || []).find((s) => s.width);
    return { width: v?.width || null, height: v?.height || null, duration: j.format?.duration ? Number(j.format.duration) : null };
  } catch { return {}; }
}

/** Saves bytes as a new asset row. `fields` may include brand_id, product_id, role, title, prompt, meta, job_id, parent_id. */
export async function saveAsset(buf, { mime, filename, ...fields } = {}) {
  const m = mime || (filename ? mimeOf(filename) : 'application/octet-stream');
  const ext = EXT[m] || (filename ? path.extname(filename) : '') || '.bin';
  const rel = newRel(ext);
  fs.writeFileSync(absPath(rel), buf);
  const kind = kindOf(m);
  const dims = kind === 'image' || kind === 'video' || kind === 'audio' ? await probe(absPath(rel)) : {};
  const a = {
    id: id('a_'), kind, path: rel, mime: m, created_at: now(), saved: 0,
    width: dims.width ?? null, height: dims.height ?? null, duration: dims.duration ?? null,
    ...fields,
  };
  if (a.meta && typeof a.meta === 'object') a.meta = JSON.stringify(a.meta);
  insert('assets', a);
  const out = getAsset(a.id);
  bus.emit('asset', out);
  return out;
}

export async function saveAssetFromFile(file, fields = {}) {
  return saveAsset(fs.readFileSync(file), { mime: mimeOf(file), filename: path.basename(file), ...fields });
}

export async function downloadAsset(url, fields = {}) {
  const r = await safeFetch(url, { timeoutMs: 10 * 60 * 1000 });
  if (!r.ok) throw new Error(`download failed ${r.status}`);
  const mime = (r.headers.get('content-type') || '').split(';')[0] || mimeOf(new URL(url).pathname);
  const buf = await readBytes(r, MAX_MEDIA);
  return saveAsset(buf, { mime, filename: path.basename(new URL(url).pathname), ...fields });
}

export function getAsset(aid) {
  const a = row(db.prepare('SELECT * FROM assets WHERE id=?').get(aid), ['meta']);
  return a ? withUrl(a) : null;
}
export function withUrl(a) { return { ...a, url: mediaUrl(a.path) }; }
export function updateAsset(aid, fields) { update('assets', aid, fields); const a = getAsset(aid); bus.emit('asset', a); return a; }
export function assetFile(aid) { const a = getAsset(aid); return a ? absPath(a.path) : null; }
export function assetDataUrl(aid) {
  const a = getAsset(aid);
  if (!a) throw new Error(`asset ${aid} not found`);
  return `data:${a.mime};base64,${fs.readFileSync(absPath(a.path)).toString('base64')}`;
}
