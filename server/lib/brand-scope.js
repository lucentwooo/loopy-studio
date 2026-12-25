// "All Brands" mode. The web sends x-brand-id: all (ALL_BRANDS). List endpoints read ctx.allBrands and show every
// brand; ctx.brandId is null so nothing can be created under the sentinel. A write on an existing item (reply in a
// chat, edit an image, …) runs under that item's own brand; any other write whose handler uses brandId is refused.
import { db } from './db.js';
import { HttpError } from './http.js';

export const ALL_BRANDS = 'all';
export const PICK_BRAND = 'Pick a brand first. You are viewing All Brands; choose one brand in the sidebar to create or generate.';

/** For routes that create something: stops early, in plain words, when no brand is picked or it was deleted. */
export function needBrand(brandId) {
  if (!brandId) throw new HttpError(400, 'Pick a brand first');
  if (!db.prepare('SELECT 1 FROM brands WHERE id=?').get(brandId)) throw new HttpError(404, 'That brand was deleted. Pick another one in the sidebar.');
  return brandId;
}

// First path segment after /api/ → table whose row carries brand_id (director uses /api/director/projects/:id).
const ITEM_TABLES = { chats: 'chats', images: 'assets', videos: 'assets', assets: 'assets', pages: 'pages', products: 'products', projects: 'projects', schedules: 'schedules', snippets: 'snippets', launches: 'launches', director: 'director_projects' };

function brandOfItem(pathname, params) {
  const table = ITEM_TABLES[pathname.split('/')[2]];
  const itemId = params.id || params.assetId || params.chatId || params.pid;
  if (!table || !itemId) return null;
  try { return db.prepare(`SELECT brand_id FROM ${table} WHERE id=?`).get(itemId)?.brand_id || null; } catch { return null; }
}

/** Rewrites ctx for the All Brands sentinel. `match` is the router match ({ handler, params }). */
export function applyBrandScope(ctx, method, pathname, match) {
  ctx.allBrands = false;
  if (ctx.brandId !== ALL_BRANDS) return ctx;
  ctx.brandId = null;
  ctx.allBrands = true;
  if (method !== 'GET') {
    const own = brandOfItem(pathname, match.params);
    if (own) ctx.brandId = own;
    else if (/\bbrandId\b/.test(match.handler.toString())) throw new HttpError(400, PICK_BRAND);
  }
  return ctx;
}
