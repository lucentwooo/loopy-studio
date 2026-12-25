// SQLite (node:sqlite) with ordered SQL migrations from server/migrations.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { DatabaseSync } from 'node:sqlite';
import { config, ROOT } from './env.js';

// The database holds connector tokens and client work: only this user may read it. SQLite gives its -wal and -shm
// files the same permissions as the database file.
fs.mkdirSync(config.dataDir, { recursive: true, mode: 0o700 });
const DB_FILE = path.join(config.dataDir, 'loopy-studio.sqlite');
fs.closeSync(fs.openSync(DB_FILE, 'a', 0o600));
for (const f of [DB_FILE, `${DB_FILE}-wal`, `${DB_FILE}-shm`]) try { fs.chmodSync(f, 0o600); } catch { /* not there yet */ }
export const db = new DatabaseSync(DB_FILE);
db.exec('PRAGMA journal_mode=WAL; PRAGMA foreign_keys=ON;');

export function migrate() {
  db.exec('CREATE TABLE IF NOT EXISTS _migrations (name TEXT PRIMARY KEY, applied_at TEXT)');
  const dir = path.join(ROOT, 'server/migrations');
  const done = new Set(db.prepare('SELECT name FROM _migrations').all().map((r) => r.name));
  for (const f of fs.readdirSync(dir).filter((f) => f.endsWith('.sql')).sort()) {
    if (done.has(f)) continue;
    db.exec('BEGIN');
    try {
      db.exec(fs.readFileSync(path.join(dir, f), 'utf8'));
      db.prepare('INSERT INTO _migrations VALUES (?, ?)').run(f, new Date().toISOString());
      db.exec('COMMIT');
    } catch (e) {
      db.exec('ROLLBACK');
      throw new Error(`migration ${f} failed: ${e.message}`);
    }
  }
}

export const id = (prefix = '') => prefix + crypto.randomUUID().replace(/-/g, '').slice(0, 16);
export const now = () => new Date().toISOString();

// JSON columns are stored as text; these helpers parse/serialise them.
export function row(r, jsonCols = []) {
  if (!r) return r;
  const o = { ...r };
  for (const c of jsonCols) if (typeof o[c] === 'string') { try { o[c] = JSON.parse(o[c]); } catch { /* keep text */ } }
  return o;
}
export const rows = (rs, jsonCols = []) => rs.map((r) => row(r, jsonCols));
export const j = (v) => (v === undefined ? null : JSON.stringify(v));

// Small generic CRUD for simple tables.
export function insert(table, obj) {
  const keys = Object.keys(obj);
  db.prepare(`INSERT INTO ${table} (${keys.join(',')}) VALUES (${keys.map(() => '?').join(',')})`).run(...keys.map((k) => norm(obj[k])));
  return obj;
}
export function update(table, idv, obj) {
  const keys = Object.keys(obj);
  if (!keys.length) return;
  db.prepare(`UPDATE ${table} SET ${keys.map((k) => `${k}=?`).join(',')} WHERE id=?`).run(...keys.map((k) => norm(obj[k])), idv);
}
function norm(v) {
  if (v === undefined) return null;
  if (v !== null && typeof v === 'object') return JSON.stringify(v);
  if (typeof v === 'boolean') return v ? 1 : 0;
  return v;
}
