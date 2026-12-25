// Schedules: CRUD, run now, run history, per-product suggestions, prefill from a chat message.
import { db, rows, row } from '../lib/db.js';
import { needBrand } from '../lib/brand-scope.js';
import { HttpError } from '../lib/http.js';
import { createSchedule, updateSchedule, getSchedule, present, runSchedule, listRuns } from '../lib/scheduler.js';
import { getSetting, setSetting } from './core.js';

const dismissKey = (brandId) => `schedule_suggestions_dismissed:${brandId || 'none'}`;

/** Suggested schedules per product (two per product), minus dismissed ones and ones already created. */
export function suggestions(brandId) {
  if (!brandId) return [];
  const dismissed = new Set(getSetting(dismissKey(brandId), []));
  const titles = new Set(db.prepare('SELECT title FROM schedules WHERE brand_id=?').all(brandId).map((s) => s.title.toLowerCase()));
  const out = [];
  const brand = db.prepare('SELECT name FROM brands WHERE id=?').get(brandId);
  const metaOn = db.prepare("SELECT 1 FROM connectors WHERE id='meta' AND status='connected'").get();
  const first = db.prepare("SELECT name, handle FROM products WHERE brand_id=? AND status!='failed' ORDER BY created_at LIMIT 1").get(brandId);
  const who = first ? `@${first.handle || first.name}` : brand?.name || 'my brand';
  // Brand-wide suggestions.
  out.push({
    key: 'brand:creative-audit', name: 'Weekly Ad Check-in',
    task: metaOn
      ? `Every Tuesday at 9am, look at the five ${who} ads that are spending the most right now. Note which ones are getting cheaper or pricier per result, and which look tired (click rate down or cost per thousand views up). Then tell me which to scale and which to replace.`
      : `Every Tuesday at 9am, review the ads I saved and made for ${who} this week, grade each hook and visual, and tell me which three to test next and why. (Connect Meta to audit live results instead.)`,
    frequency: { freq: 'weekly', hour: 9, minute: 0, weekday: 2 },
  });
  out.push({
    key: 'brand:market-trends', name: 'Competitor Watch',
    task: `Each Friday at 10am, check what has changed in ${who}'s market this week: new products, claims that keep coming up, and new angles in competitor ads. Point out anything that affects how we position ourselves, and list the three best openings for us.`,
    frequency: { freq: 'weekly', hour: 10, minute: 0, weekday: 5 },
  });
  // Per-project suggestions.
  for (const pr of db.prepare('SELECT id, name FROM projects WHERE brand_id=? ORDER BY created_at DESC LIMIT 3').all(brandId)) {
    out.push({
      key: `${pr.id}:retention`, project_id: pr.id, name: `${pr.name} Repeat Buyer Offers`,
      task: `At 1pm on the 1st of each month, write three offers that bring ${pr.name} customers back (a subscription, a bundle or a loyalty reward). Include the offer wording, the terms and how you expect it to change repeat orders, and share them in a chat for me to approve.`,
      frequency: { freq: 'monthly', hour: 13, minute: 0, monthday: 1 },
    });
  }
  for (const p of db.prepare("SELECT id, name, handle FROM products WHERE brand_id=? AND status!='failed' ORDER BY created_at").all(brandId)) {
    const tag = `@${p.handle || p.name}`;
    out.push({
      key: `${p.id}:angles`, product_id: p.id, name: `${p.name} Angles`,
      task: `Every Wednesday at 9am, review ${tag}'s recent winning ads and draft five fresh ad angles with hooks and first lines, then drop them in a chat for me to review.`,
      frequency: { freq: 'weekly', hour: 9, minute: 0, weekday: 3 },
    });
    out.push({
      key: `${p.id}:reviews`, product_id: p.id, name: `${p.name} Review Mining`,
      task: `Every Monday at 9am, read ${tag}'s newest customer reviews and pull out ten phrases customers use about the problem and the result, then suggest three hooks built from their exact words.`,
      frequency: { freq: 'weekly', hour: 9, minute: 0, weekday: 1 },
    });
  }
  return out.filter((s) => !dismissed.has(s.key) && !titles.has(s.name.toLowerCase()));
}

export default (r) => {
  r.get('/api/schedules', ({ brandId, allBrands, query }) => {
    const q = `%${(query.q || '').trim()}%`;
    const sort = { next_run: 'enabled DESC, next_run_at IS NULL, next_run_at', last_run: 'last_run_at IS NULL, last_run_at DESC', name: 'title COLLATE NOCASE', created: 'created_at DESC' }[query.sort || 'next_run'] || 'next_run_at';
    const list = rows(db.prepare(`SELECT s.*, (SELECT COUNT(*) FROM schedule_runs WHERE schedule_id=s.id) run_count FROM schedules s WHERE ${allBrands ? '1=1' : 'brand_id=?'} AND (title LIKE ? OR prompt LIKE ?) ORDER BY ${sort}`).all(...(allBrands ? [] : [brandId]), q, q), ['tools', 'files', 'frequency']);
    return list.map(present);
  });
  r.post('/api/schedules', async ({ json, brandId }) => createSchedule(needBrand(brandId), await json()));

  // Static paths before /:id.
  r.get('/api/schedules/runs', ({ brandId, query }) => listRuns({ brandId, scheduleId: query.schedule_id, limit: query.limit }));
  r.get('/api/schedules/suggestions', ({ brandId }) => suggestions(brandId));
  r.post('/api/schedules/suggestions/:key/dismiss', ({ params, brandId }) => {
    const k = dismissKey(brandId);
    setSetting(k, [...new Set([...getSetting(k, []), params.key])]);
    return { ok: true };
  });
  // Prefill the New Schedule dialog from a chat message (?chat=&message=). Uses the user turn behind an assistant reply.
  r.get('/api/schedules/prefill', ({ query }) => {
    if (!query.chat) throw new HttpError(400, 'chat is required');
    const chat = db.prepare('SELECT * FROM chats WHERE id=?').get(query.chat);
    if (!chat) throw new HttpError(404, 'Chat not found');
    let m = query.message ? row(db.prepare('SELECT * FROM messages WHERE id=? AND chat_id=?').get(query.message, chat.id), ['parts']) : null;
    if (!m || m.role !== 'user') {
      const before = m ? m.created_at : '9999';
      m = row(db.prepare("SELECT * FROM messages WHERE chat_id=? AND role='user' AND created_at<=? ORDER BY created_at DESC, rowid DESC LIMIT 1").get(chat.id, before), ['parts']);
    }
    if (!m) throw new HttpError(404, 'No message to schedule');
    const files = (m.parts?.attachments || []).map((a) => a.asset_id).filter(Boolean);
    return { name: chat.title || 'New Schedule', task: m.content || '', files, project_id: chat.project_id || null, chat_id: chat.id };
  });

  r.get('/api/schedules/:id', ({ params }) => present(getSchedule(params.id)) || (() => { throw new HttpError(404, 'Schedule not found'); })());
  r.patch('/api/schedules/:id', async ({ params, json }) => updateSchedule(params.id, await json()));
  r.delete('/api/schedules/:id', ({ params }) => { db.prepare('DELETE FROM schedules WHERE id=?').run(params.id); return { ok: true }; });
  r.post('/api/schedules/:id/run', ({ params }) => runSchedule(params.id, { trigger: 'manual' }));
};
