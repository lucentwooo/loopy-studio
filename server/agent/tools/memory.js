// Memory tools: save and recall brand-level rules and facts (shown in Settings → Memory, applied to every chat).
import { registerTool } from '../registry.js';
import { db, id, now, insert } from '../../lib/db.js';
import { bus } from '../../lib/bus.js';

registerTool({
  name: 'remember',
  label: 'Saved a memory',
  description: 'Save a rule, preference or fact to memory so it applies to every future chat for this brand. Use when the user says "remember…", "always…", "never…", or states a lasting preference. Write it as one short, self-contained sentence.',
  parameters: {
    type: 'object',
    properties: {
      text: { type: 'string', description: 'The memory, e.g. "Always call it a face oil, never a serum."' },
      all_brands: { type: 'boolean', description: 'True only if the user says it applies to every brand.' },
    },
    required: ['text'],
  },
  // Always asks: a memory steers every later chat, and pasted text or a web page must not be able to write one.
  ask({ text, all_brands }, ctx) {
    if (ctx.unattended) throw new Error('Scheduled runs cannot save memories');
    return `Remember this for ${all_brands ? 'every brand' : 'every chat with this brand'}? "${String(text || '').trim()}"`;
  },
  async run({ text, all_brands = false }, ctx) {
    const t = String(text || '').trim();
    if (!t) throw new Error('text is required');
    if (!ctx.brandId && !all_brands) throw new Error('This is an incognito chat, so nothing can be saved to brand memory.');
    const dup = db.prepare('SELECT id FROM memories WHERE text=? AND (brand_id IS ? OR brand_id=?)').get(t, all_brands ? null : ctx.brandId, all_brands ? null : ctx.brandId);
    if (dup) return { summary: t.slice(0, 120), content: 'Already in memory.' };
    insert('memories', { id: id('mem_'), brand_id: all_brands ? null : ctx.brandId, text: t, created_at: now() });
    bus.emit('notify', { type: 'memory', message: 'Memory updated' });
    return { summary: t.slice(0, 120), content: `Saved to memory: ${t}` };
  },
});

registerTool({
  name: 'recall_memories',
  label: 'Checked memory',
  description: 'List the saved memories (rules, preferences and facts) for this brand, optionally filtered by a keyword.',
  parameters: { type: 'object', properties: { query: { type: 'string' } } },
  async run({ query }, ctx) {
    const rs = db.prepare('SELECT text, brand_id, created_at FROM memories WHERE (brand_id IS NULL OR brand_id=?) ORDER BY created_at').all(ctx.brandId || '');
    const q = (query || '').toLowerCase();
    const hits = q ? rs.filter((r) => r.text.toLowerCase().includes(q)) : rs;
    return { summary: `${hits.length} memor${hits.length === 1 ? 'y' : 'ies'}`, content: hits.length ? hits.map((r) => `- ${r.text}${r.brand_id ? '' : ' (all brands)'}`).join('\n') : 'No saved memories match.' };
  },
});
