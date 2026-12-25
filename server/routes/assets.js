// Assets (uploads, generated media), jobs, ZIP export.
import fs from 'node:fs';
import path from 'node:path';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { db, rows, update } from '../lib/db.js';
import { HttpError, readBody } from '../lib/http.js';
import { saveAsset, getAsset, updateAsset, absPath, withUrl, downloadAsset } from '../lib/storage.js';
import { submitJob, getJob, listJobs, cancelJob, retryJob, catalog, providerFor } from '../lib/jobs.js';
import { bus } from '../lib/bus.js';
import { config } from '../lib/env.js';

const pexec = promisify(execFile);

export function listAssets({ brandId, kind, role, saved, product_id, project_id, parent_id, q, limit = 200, before }) {
  const where = [];
  const args = [];
  if (brandId) { where.push('brand_id=?'); args.push(brandId); }
  if (kind) { where.push('kind=?'); args.push(kind); }
  if (role) { const roles = role.split(','); where.push(`role IN (${roles.map(() => '?').join(',')})`); args.push(...roles); }
  if (saved) where.push('saved=1');
  if (product_id) { where.push('product_id=?'); args.push(product_id); }
  if (project_id) { where.push('project_id=?'); args.push(project_id); }
  if (parent_id) { where.push('parent_id=?'); args.push(parent_id); }
  if (before) { where.push('created_at<?'); args.push(before); }
  if (q) { where.push('(title LIKE ? OR prompt LIKE ?)'); args.push(`%${q}%`, `%${q}%`); }
  where.push("COALESCE(json_extract(meta,'$.archived'),0)=0");
  return rows(db.prepare(`SELECT * FROM assets WHERE ${where.join(' AND ') || '1=1'} ORDER BY created_at DESC LIMIT ${Math.min(Number(limit) || 200, 1000)}`).all(...args), ['meta']).map(withUrl);
}

export default (r) => {
  r.get('/api/assets', ({ query, brandId }) => listAssets({ brandId, ...query }));
  r.get('/api/assets/:id', ({ params }) => getAsset(params.id) || (() => { throw new HttpError(404, 'Asset not found'); })());

  // Upload: raw body, filename in ?filename= or x-filename. Optional role/product_id/project_id in query.
  r.post('/api/assets', async ({ req, query, brandId }) => {
    const buf = await readBody(req);
    if (!buf.length) throw new HttpError(400, 'Empty upload');
    const filename = query.filename || req.headers['x-filename'] || 'upload.bin';
    return saveAsset(buf, { filename, mime: req.headers['content-type']?.split(';')[0] !== 'application/octet-stream' ? req.headers['content-type']?.split(';')[0] : undefined, brand_id: brandId, role: query.role || 'upload', product_id: query.product_id || null, project_id: query.project_id || null, title: query.title || filename });
  });
  r.post('/api/assets/from-url', async ({ json, brandId }) => {
    const b = await json();
    return downloadAsset(b.url, { brand_id: brandId, role: b.role || 'upload', title: b.title || null, product_id: b.product_id || null });
  });
  r.patch('/api/assets/:id', async ({ params, json }) => {
    const b = await json();
    const a = getAsset(params.id);
    if (!a) throw new HttpError(404, 'Asset not found');
    const fields = {};
    for (const k of ['title', 'saved', 'project_id', 'product_id', 'role']) if (k in b) fields[k] = b[k];
    if (b.meta) fields.meta = { ...(a.meta || {}), ...b.meta };
    return updateAsset(params.id, fields);
  });
  r.delete('/api/assets/:id', ({ params }) => {
    const a = getAsset(params.id);
    if (a) { db.prepare('DELETE FROM assets WHERE id=?').run(params.id); try { fs.unlinkSync(absPath(a.path)); } catch { /* gone */ } bus.emit('asset', { id: params.id, deleted: true }); }
    return { ok: true };
  });

  // Download a set of assets as a ZIP (uses the system zip binary).
  r.post('/api/assets/zip', async ({ json, res }) => {
    const b = await json();
    const ids = b.ids || [];
    if (!ids.length) throw new HttpError(400, 'No assets selected');
    const found = (Array.isArray(ids) ? ids : []).map((aid) => getAsset(String(aid))).filter((a) => a && fs.existsSync(absPath(a.path)));
    if (!found.length) throw new HttpError(404, 'None of the selected files were found');
    const tmp = fs.mkdtempSync(path.join(config.dataDir, 'zip-'));
    let data;
    try {
      const used = new Set();
      for (const a of found) {
        const root = (a.title || a.id).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 60) || a.id;
        let base = root;
        for (let n = 2; used.has(base); n++) base = `${root}-${n}`;
        used.add(base);
        const name = `${base}${path.extname(a.path)}`;
        fs.copyFileSync(absPath(a.path), path.join(tmp, name));
        if (b.include_copy && a.meta?.copy) fs.writeFileSync(path.join(tmp, `${base}-copy.txt`), Object.entries(a.meta.copy).map(([k, v]) => `${k}:\n${v}\n`).join('\n'));
      }
      const zip = path.join(tmp, 'export.zip');
      await pexec('zip', ['-j', '-q', zip, ...fs.readdirSync(tmp).filter((f) => f !== 'export.zip').map((f) => path.join(tmp, f))]);
      data = fs.readFileSync(zip);
    } finally { fs.rmSync(tmp, { recursive: true, force: true }); }
    const fname = String(b.name || 'loopy-studio-export').replace(/[^\w .-]+/g, '-').slice(0, 80) || 'loopy-studio-export';
    res.writeHead(200, { 'Content-Type': 'application/zip', 'Content-Disposition': `attachment; filename="${fname}.zip"`, 'Content-Length': data.length });
    res.end(data);
  });

  r.get('/api/jobs', ({ query, brandId }) => {
    const where = ['1=1']; const args = [];
    if (brandId) { where.push('brand_id=?'); args.push(brandId); }
    if (query.kind) { where.push('kind=?'); args.push(query.kind); }
    if (query.status) { where.push('status=?'); args.push(query.status); }
    if (query.batch_id) { where.push('batch_id=?'); args.push(query.batch_id); }
    return listJobs(where.join(' AND '), ...args);
  });
  r.get('/api/jobs/:id', ({ params }) => getJob(params.id) || (() => { throw new HttpError(404, 'Job not found'); })());
  r.post('/api/jobs', async ({ json, brandId }) => { const b = await json(); return submitJob({ ...b, brand_id: brandId }); });
  r.post('/api/jobs/:id/cancel', ({ params }) => cancelJob(params.id));
  r.post('/api/jobs/:id/retry', ({ params }) => retryJob(params.id));
  r.post('/api/jobs/estimate', async ({ json }) => {
    const b = await json();
    const p = providerFor(b.kind, b.model);
    return { usd: Number(p.estimate?.(b.input || {}, b.model) || 0) * (b.count || 1) };
  });
  r.get('/api/models', ({ query }) => catalog(query.kind));
};
