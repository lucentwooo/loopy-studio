// Skills: folders of SKILL.md playbooks (plus references/examples) the agent follows.
//
// Sources, in priority order:
//   1. The brand's workspace folder (brands.skills_dir). If it is a project root we read
//      <root>/.claude/skills/* and <root>/skills/*, and treat CLAUDE.md and the markdown files in
//      context/ and proof/ as "brand docs" (rules that beat any skill).
//   2. Extra folders from settings.skill_dirs (JSON array), e.g. a copywriting skills library.
// A skill folder is any directory holding SKILL.md (or Skill.md). Name and description come
// from its YAML front matter, falling back to the folder name and first paragraph.
// Optional front matter for the Director:
//   formats: [drama-ad, story-product]   Director format keys this skill plans
//   styles: [crochet]                    Director style keys this skill adds a look for
//   role: script | visual | both         what the skill writes (default: guessed from the folder name)
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { db } from './db.js';

const BUILTIN = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../skills');
const TEXT_EXT = new Set(['.md', '.txt', '.yaml', '.yml', '.json', '.py', '.mjs', '.js', '.csv']);
const MAX_READ = 60_000;

const expand = (p) => (p && p.startsWith('~') ? path.join(process.env.HOME || '', p.slice(1)) : p);
const isDir = (p) => { try { return fs.statSync(p).isDirectory(); } catch { return false; } };
const isFile = (p) => { try { return fs.statSync(p).isFile(); } catch { return false; } };

function settingList(key) {
  try {
    const v = db.prepare('SELECT value FROM settings WHERE key=?').get(key)?.value;
    const a = v ? JSON.parse(v) : [];
    return Array.isArray(a) ? a : [];
  } catch { return []; }
}

function brandRow(brandId) {
  return brandId ? db.prepare('SELECT id, name, skills_dir FROM brands WHERE id=?').get(brandId) : null;
}

/** The brand's workspace root (expanded), or null. */
export function brandRoot(brandId) {
  const b = brandRow(brandId);
  const p = expand(b?.skills_dir || '');
  return p && isDir(p) ? path.resolve(p) : null;
}

const unquote = (x) => String(x).trim().replace(/^["']|["']$/g, '').trim();
/** A front-matter value as a list of lowercase keys ("a, b" strings work too). */
const keyList = (v) => (Array.isArray(v) ? v : v ? String(v).split(',') : []).map((x) => unquote(x).toLowerCase()).filter(Boolean);

export function parseFrontMatter(text) {
  const m = /^---\s*\n([\s\S]*?)\n---\s*\n?/.exec(text);
  if (!m) return { meta: {}, body: text };
  const meta = {};
  const lines = m[1].split('\n');
  for (let i = 0; i < lines.length; i++) {
    const kv = /^([A-Za-z_][\w-]*):\s*(.*)$/.exec(lines[i]);
    if (!kv) continue;
    let v = kv[2].trim();
    // Lists: inline "[a, b]" or a block of "- a" lines.
    if (/^\[.*\]$/.test(v)) { meta[kv[1]] = v.slice(1, -1).split(',').map(unquote).filter(Boolean); continue; }
    if (v === '' && i + 1 < lines.length && /^\s*-\s+\S/.test(lines[i + 1])) {
      const items = [];
      while (i + 1 < lines.length && /^\s*-\s+\S/.test(lines[i + 1])) items.push(unquote(lines[++i].replace(/^\s*-\s+/, '')));
      meta[kv[1]] = items.filter(Boolean);
      continue;
    }
    // YAML block scalars (">" folded, "|" literal): gather the indented lines that follow.
    if (/^[>|][+-]?$/.test(v)) {
      const block = [];
      while (i + 1 < lines.length && (/^\s+\S/.test(lines[i + 1]) || lines[i + 1].trim() === '')) block.push(lines[++i].trim());
      v = v.startsWith('>') ? block.join(' ').replace(/\s+/g, ' ').trim() : block.join('\n').trim();
    }
    meta[kv[1]] = v.replace(/^["']|["']$/g, '').trim();
  }
  return { meta, body: text.slice(m[0].length) };
}

function skillFile(dir) {
  for (const f of ['SKILL.md', 'Skill.md', 'skill.md']) if (isFile(path.join(dir, f))) return path.join(dir, f);
  return null;
}

function walkFiles(dir, base = dir, out = [], depth = 0) {
  if (depth > 3) return out;
  let ents = [];
  try { ents = fs.readdirSync(dir, { withFileTypes: true }); } catch { return out; }
  for (const e of ents) {
    if (e.name.startsWith('.') || e.name === 'node_modules' || e.name === '__pycache__') continue;
    const p = path.join(dir, e.name);
    if (e.isDirectory()) walkFiles(p, base, out, depth + 1);
    else if (TEXT_EXT.has(path.extname(e.name).toLowerCase())) out.push(path.relative(base, p));
  }
  return out;
}

function readSkillDir(dir, source) {
  const f = skillFile(dir);
  if (!f) return null;
  const text = fs.readFileSync(f, 'utf8');
  const { meta, body } = parseFrontMatter(text);
  const firstPara = body.split(/\n\s*\n/).map((s) => s.replace(/^#.*$/gm, '').trim()).find(Boolean) || '';
  const files = walkFiles(dir).filter((r) => r !== path.basename(f) && !/^skill\.md$/i.test(r));
  return {
    id: path.basename(dir),
    name: meta.name || path.basename(dir),
    description: (meta.description || firstPara).slice(0, 1200),
    formats: keyList(meta.formats),
    styles: keyList(meta.styles),
    role: ['script', 'visual', 'both'].includes(String(meta.role || '').toLowerCase()) ? String(meta.role).toLowerCase() : null,
    source,
    dir,
    file: f,
    files,
  };
}

function rootsFor(brandId) {
  const roots = [];
  const br = brandRoot(brandId);
  if (br) {
    for (const sub of ['.claude/skills', 'skills', '.agents/skills']) {
      const p = path.join(br, sub);
      if (isDir(p)) roots.push({ dir: p, source: 'brand' });
    }
  }
  for (const d of settingList('skill_dirs')) {
    const p = expand(String(d));
    if (isDir(p)) roots.push({ dir: path.resolve(p), source: 'library' });
  }
  if (isDir(BUILTIN)) roots.push({ dir: BUILTIN, source: 'built-in' });
  return roots;
}

/** All skills visible to a brand. Brand skills shadow library and built-in skills of the same name. */
export function listSkills(brandId) {
  const seen = new Map();
  for (const r of rootsFor(brandId)) {
    // The root itself may be a single skill.
    const self = readSkillDir(r.dir, r.source);
    const dirs = self ? [r.dir] : fs.readdirSync(r.dir, { withFileTypes: true }).filter((e) => e.isDirectory() && !e.name.startsWith('.')).map((e) => path.join(r.dir, e.name));
    for (const d of dirs) {
      const s = d === r.dir ? self : readSkillDir(d, r.source);
      if (s && !seen.has(s.id)) seen.set(s.id, s);
    }
  }
  return [...seen.values()];
}

export function getSkill(brandId, name) {
  const n = String(name || '').trim().toLowerCase();
  // Match the folder name first, then the front-matter name (they can differ, e.g. "Paper Look" in paper-look/).
  const all = listSkills(brandId);
  return all.find((s) => s.id.toLowerCase() === n || path.basename(s.dir).toLowerCase() === n) || all.find((s) => s.name.toLowerCase() === n) || null;
}

function safeJoin(root, rel) {
  // Resolve symlinks on both sides so a link inside the folder cannot point outside it.
  const real = (p) => { try { return fs.realpathSync(p); } catch { return null; } };
  const base = real(root) || path.resolve(root);
  const p = path.resolve(base, String(rel || ''));
  const target = real(p) || p;
  if (target !== base && !target.startsWith(base + path.sep)) throw new Error('path is outside the folder');
  return target;
}

function readCapped(p) {
  const t = fs.readFileSync(p, 'utf8');
  return t.length > MAX_READ ? t.slice(0, MAX_READ) + `\n\n[truncated: ${t.length - MAX_READ} more characters]` : t;
}

/** Full SKILL.md text plus the list of reference files the agent can open next. */
export function loadSkill(brandId, name) {
  const s = getSkill(brandId, name);
  if (!s) return null;
  return { ...s, text: readCapped(s.file) };
}

export function readSkillFile(brandId, name, rel) {
  const s = getSkill(brandId, name);
  if (!s) throw new Error(`No skill named "${name}"`);
  const p = safeJoin(s.dir, rel);
  if (!isFile(p)) throw new Error(`No file "${rel}" in skill ${s.name}. Files: ${s.files.join(', ')}`);
  return readCapped(p);
}

// ---------- Brand docs (rules and context that sit above skills) ----------

const DOC_GLOBS = [
  { dir: '.', match: /^(CLAUDE|AGENTS|README|RULES)\.md$/i },
  { dir: 'context', match: /\.md$/i },
  { dir: 'proof', match: /\.md$/i },
  { dir: 'research', match: /^(INDEX|TAXONOMY)\.md$/i },
];

/** Brand docs: CLAUDE.md, context/*.md, proof/*.md, research index. Paths are relative to the brand root. */
export function listBrandDocs(brandId) {
  const root = brandRoot(brandId);
  if (!root) return [];
  const out = [];
  for (const g of DOC_GLOBS) {
    const d = path.join(root, g.dir);
    if (!isDir(d)) continue;
    for (const f of fs.readdirSync(d)) {
      const p = path.join(d, f);
      if (g.match.test(f) && isFile(p)) out.push({ path: path.relative(root, p), bytes: fs.statSync(p).size });
    }
  }
  return out;
}

/** Read any text file inside the brand root (docs, past ads, proof). */
export function readBrandDoc(brandId, rel) {
  const root = brandRoot(brandId);
  if (!root) throw new Error('This brand has no workspace folder linked (Settings → Skills).');
  const p = safeJoin(root, rel);
  if (isDir(p)) return 'Folder contents:\n' + walkFiles(p, root).slice(0, 300).join('\n');
  if (!isFile(p)) throw new Error(`No file "${rel}" in the brand folder.`);
  if (!TEXT_EXT.has(path.extname(p).toLowerCase())) throw new Error('Only text files can be read.');
  return readCapped(p);
}

/** The brand's hard rules file (CLAUDE.md), capped, for the system prompt. */
export function brandHardRules(brandId, cap = 9000) {
  const root = brandRoot(brandId);
  if (!root) return '';
  for (const f of ['CLAUDE.md', 'AGENTS.md', 'RULES.md']) {
    const p = path.join(root, f);
    if (isFile(p)) { const t = fs.readFileSync(p, 'utf8'); return t.length > cap ? t.slice(0, cap) + '\n[truncated; read_brand_doc for the rest]' : t; }
  }
  return '';
}

/** Short catalog for the system prompt. */
export function skillCatalog(brandId) {
  const skills = listSkills(brandId);
  if (!skills.length) return '';
  return skills.map((s) => `- **${s.name}** (${s.source}): ${s.description.replace(/\s+/g, ' ').slice(0, 320)}`).join('\n');
}

// ---------- Director: skills declare the formats and styles they cover ----------

/**
 * The skills the Director uses for a format key and style keys: every skill whose front matter lists the
 * format under `formats:`, then every other skill that lists one of the styles under `styles:`.
 */
export function skillsForVideo(brandId, { format, styles = [] } = {}) {
  const all = listSkills(brandId);
  const f = String(format || '').toLowerCase();
  const st = styles.map((x) => String(x).toLowerCase());
  const byFormat = f ? all.filter((s) => s.formats.includes(f)) : [];
  const byStyle = all.filter((s) => !byFormat.includes(s) && s.styles.some((x) => st.includes(x)));
  return [...byFormat, ...byStyle];
}

/** {formats: {format_key: [skill names]}, styles: {style_key: [skill names]}} for the brand's skills. */
export function videoSkillMap(brandId) {
  const formats = {}, styles = {};
  for (const s of listSkills(brandId)) {
    for (const k of s.formats) (formats[k] ||= []).push(s.name);
    for (const k of s.styles) (styles[k] ||= []).push(s.name);
  }
  return { formats, styles };
}
