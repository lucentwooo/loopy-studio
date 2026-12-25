// Every server module must load. Catches syntax errors in files no other test imports.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

process.env.LB_DATA_DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'lb-imports-'));
const SERVER = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const { migrate } = await import('../lib/db.js');
migrate();

for (const dir of ['lib', 'routes', 'agent', 'agent/tools']) {
  for (const f of fs.readdirSync(path.join(SERVER, dir)).filter((f) => f.endsWith('.js')).sort()) {
    test(`loads ${dir}/${f}`, async () => {
      await assert.doesNotReject(() => import(pathToFileURL(path.join(SERVER, dir, f)).href));
    });
  }
}
