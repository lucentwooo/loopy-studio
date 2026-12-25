// Chat titles: chats started from the app and from the local API get the same placeholder title
// (no links, cut at a word), and both ask for a short generated title.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const TMP = fs.mkdtempSync(path.join(os.tmpdir(), 'lb-chat-titles-'));
process.env.LB_DATA_DIR = path.join(TMP, 'data');
process.env.LB_ENV_FILE = path.join(TMP, 'none.env');
delete process.env.OPENROUTER_API_KEY;

const { migrate, insert, now, db } = await import('../lib/db.js');
migrate();
const { fallbackTitle, titleChat, createChat } = await import('../routes/chat.js');

test('fallbackTitle drops links and never cuts a word', () => {
  const prompt = 'Brand: Acme (https://example.com/some/very/long/path?with=query). Product: Daily protein shake, 30g per scoop. Make five hooks.';
  const t = fallbackTitle(prompt);
  assert.ok(!t.includes('http'), t);
  assert.ok(!t.includes('('), t);
  assert.ok(t.length <= 60, t);
  assert.ok(t.endsWith('…'), t);
  const words = prompt.replace(/https?:\/\/[^\s)]+/g, '').split(/\s+/).map((w) => w.replace(/[^\w]/g, '')).filter(Boolean);
  for (const w of t.replace('…', '').split(/\s+/)) assert.ok(words.includes(w.replace(/[^\w]/g, '')), `"${w}" is a cut word in "${t}"`);
  assert.equal(fallbackTitle('Five hooks for the bestseller'), 'Five hooks for the bestseller');
  assert.equal(fallbackTitle('   '), 'New chat');
});

test('titleChat sets the placeholder right away (the API path uses it too)', () => {
  insert('brands', { id: 'b1', name: 'Acme', colors: [], rules: [], created_at: now() });
  const c = createChat({ brandId: 'b1' });
  titleChat(c.id, 'Brand: Acme (https://example.com). Product: shake. Write three angles for a summer launch with a 15 second video.');
  const title = db.prepare('SELECT title FROM chats WHERE id=?').get(c.id).title;
  assert.ok(title && !title.includes('http') && title.length <= 60, title);
});

test('the v1 API starts chats through titleChat, not a raw prompt slice', () => {
  const src = fs.readFileSync(new URL('../routes/v1.js', import.meta.url), 'utf8');
  assert.match(src, /titleChat\(chatId, String\(prompt\)\)/);
  assert.doesNotMatch(src, /title: String\(prompt\)/);
});
