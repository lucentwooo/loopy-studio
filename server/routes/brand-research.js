// Brand research: read the stored doc, or run it again (it also runs on its own when a brand is added with a website).
import { db } from '../lib/db.js';
import { HttpError } from '../lib/http.js';
import { requireAi } from '../lib/llm.js';
import { getResearch, startResearch } from '../lib/brand-research.js';

const mustBrand = (bid) => db.prepare('SELECT id FROM brands WHERE id=?').get(bid) || (() => { throw new HttpError(404, 'Brand not found'); })();

export default (r) => {
  r.get('/api/brands/:id/research', ({ params }) => {
    mustBrand(params.id);
    return getResearch(params.id) || { brand_id: params.id, status: 'none', doc: null, progress: null, error: null };
  });
  r.post('/api/brands/:id/research', async ({ params }) => {
    mustBrand(params.id);
    await requireAi();
    return startResearch(params.id);
  });
};
