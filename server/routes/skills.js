// Skills UI: the brand's skill catalog, SKILL.md text and reference files, brand docs, and where skills come from
// (brands.skills_dir and settings.skill_dirs). Path safety lives in lib/skills.js (safeJoin blocks traversal).
import fs from 'node:fs';
import path from 'node:path';
import { db } from '../lib/db.js';
import { HttpError } from '../lib/http.js';
import { listSkills, loadSkill, readSkillFile, listBrandDocs, readBrandDoc, brandRoot } from '../lib/skills.js';
import { getSetting, setSetting } from './core.js';

const expand = (p) => (p && p.startsWith('~') ? path.join(process.env.HOME || '', p.slice(1)) : p);
const isDir = (p) => { try { return fs.statSync(p).isDirectory(); } catch { return false; } };

const pub = (s) => ({ id: s.id, name: s.name, description: s.description, source: s.source, dir: s.dir, files: s.files });

function needBrand(brandId) {
  if (!brandId) throw new HttpError(400, 'Pick a brand first');
  if (!db.prepare('SELECT 1 FROM brands WHERE id=?').get(brandId)) throw new HttpError(404, 'Brand not found');
}

function skillDirs() {
  const v = getSetting('skill_dirs', []);
  return Array.isArray(v) ? v.map(String) : [];
}

function sourceConfig(brandId) {
  const b = brandId ? db.prepare('SELECT skills_dir FROM brands WHERE id=?').get(brandId) : null;
  const all = listSkills(brandId);
  return {
    skills_dir: b?.skills_dir || '',
    skills_dir_ok: !!brandRoot(brandId),
    skill_dirs: skillDirs().map((d) => ({ path: d, ok: isDir(expand(d)) })),
    counts: { brand: all.filter((s) => s.source === 'brand').length, library: all.filter((s) => s.source === 'library').length, 'built-in': all.filter((s) => s.source === 'built-in').length },
  };
}

function cleanDir(p) {
  const s = String(p ?? '').trim().replace(/\/+$/, '');
  if (!s) return '';
  if (!s.startsWith('/') && !s.startsWith('~')) throw new HttpError(400, `Use a full folder path (starting with / or ~): ${s}`);
  if (!isDir(expand(s))) throw new HttpError(400, `Folder not found: ${s}`);
  return s;
}

export default (r) => {
  // Registered before /api/skills/:name so "config" is not read as a skill name.
  r.get('/api/skills/config', ({ brandId }) => sourceConfig(brandId));
  r.put('/api/skills/config', async ({ json, brandId }) => {
    const b = await json();
    if ('skills_dir' in b) {
      needBrand(brandId);
      db.prepare('UPDATE brands SET skills_dir=? WHERE id=?').run(cleanDir(b.skills_dir) || null, brandId);
    }
    if ('skill_dirs' in b) {
      if (!Array.isArray(b.skill_dirs)) throw new HttpError(400, 'skill_dirs must be a list of folders');
      const dirs = [...new Set(b.skill_dirs.map(cleanDir).filter(Boolean))];
      setSetting('skill_dirs', dirs);
    }
    return sourceConfig(brandId);
  });

  r.get('/api/skills', ({ brandId }) => {
    const skills = listSkills(brandId).map(pub);
    return { skills, docs: listBrandDocs(brandId), brand_root: brandRoot(brandId), ...sourceConfig(brandId) };
  });
  r.get('/api/skills/:name', ({ params, brandId }) => {
    const s = loadSkill(brandId, params.name);
    if (!s) throw new HttpError(404, `No skill named "${params.name}"`);
    return { ...pub(s), text: s.text };
  });
  r.get('/api/skills/:name/file', ({ params, query, brandId }) => {
    if (!query.path) throw new HttpError(400, 'path is required');
    try { return { path: query.path, text: readSkillFile(brandId, params.name, query.path) }; } catch (e) {
      throw new HttpError(/outside/.test(e.message) ? 400 : 404, e.message);
    }
  });

  r.get('/api/brand-docs', ({ brandId }) => ({ root: brandRoot(brandId), docs: listBrandDocs(brandId) }));
  r.get('/api/brand-docs/file', ({ query, brandId }) => {
    if (!query.path) throw new HttpError(400, 'path is required');
    try { return { path: query.path, text: readBrandDoc(brandId, query.path) }; } catch (e) {
      throw new HttpError(/outside|Only text/.test(e.message) ? 400 : 404, e.message);
    }
  });
};
