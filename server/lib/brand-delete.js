// Deleting a brand removes everything that belongs to it, including its media files. The spend ledger (usage) stays,
// so today's budget still counts what was spent.
import fs from 'node:fs';
import { db } from './db.js';
import { HttpError } from './http.js';
import { absPath } from './storage.js';
import { cancelJob, listJobs } from './jobs.js';
import { cancelRun, activeRunForChat } from '../agent/runner.js';

const KEEP = new Set(['brands', 'usage']);

/** Every table with a brand_id column, so a table added later is covered without a change here. */
const brandTables = () => db.prepare("SELECT name FROM sqlite_master WHERE type='table'").all().map((t) => t.name)
  .filter((t) => !KEEP.has(t) && db.prepare(`PRAGMA table_info(${t})`).all().some((c) => c.name === 'brand_id'));

export function deleteBrand(brandId) {
  if (!db.prepare('SELECT 1 FROM brands WHERE id=?').get(brandId)) throw new HttpError(404, 'Brand not found');
  for (const j of listJobs("brand_id=? AND status IN ('queued','running')", brandId)) cancelJob(j.id);
  for (const c of db.prepare('SELECT id FROM chats WHERE brand_id=?').all(brandId)) { const r = activeRunForChat(c.id); if (r) cancelRun(r); }
  const files = db.prepare('SELECT path FROM assets WHERE brand_id=?').all(brandId).map((a) => a.path);
  db.exec('BEGIN');
  try {
    const runs = 'SELECT id FROM runs WHERE chat_id IN (SELECT id FROM chats WHERE brand_id=?)';
    db.prepare(`DELETE FROM run_events WHERE run_id IN (${runs})`).run(brandId);
    db.prepare(`DELETE FROM runs WHERE id IN (${runs})`).run(brandId);
    for (const t of brandTables()) db.prepare(`DELETE FROM ${t} WHERE brand_id=?`).run(brandId);
    db.prepare('DELETE FROM settings WHERE substr(key, -length(?1)) = ?1').run(`:${brandId}`);
    db.prepare('DELETE FROM brands WHERE id=?').run(brandId);
    db.exec('COMMIT');
  } catch (e) { db.exec('ROLLBACK'); throw e; }
  // Files go last: if the database refused, nothing is lost. A path still used by another asset row stays.
  const used = db.prepare('SELECT 1 FROM assets WHERE path=?');
  for (const f of files) if (f && !used.get(f)) fs.rmSync(absPath(f), { force: true });
}
