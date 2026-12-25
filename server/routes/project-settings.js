// Project settings: icon (emoji) and instructions. Instructions are added to the system prompt of every chat in the project.
import { db, update } from '../lib/db.js';
import { HttpError } from '../lib/http.js';

export default (r) => {
  r.patch('/api/projects/:id/settings', async ({ params, json }) => {
    const p = db.prepare('SELECT id FROM projects WHERE id=?').get(params.id);
    if (!p) throw new HttpError(404, 'Project not found');
    const b = await json();
    const f = {};
    if ('icon' in b) f.icon = b.icon ? String(b.icon).slice(0, 16) : null;
    if ('instructions' in b) f.instructions = b.instructions ? String(b.instructions).slice(0, 20000) : null;
    if (Object.keys(f).length) update('projects', params.id, f);
    return db.prepare('SELECT * FROM projects WHERE id=?').get(params.id);
  });
};
