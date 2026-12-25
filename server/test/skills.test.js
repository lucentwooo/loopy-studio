// Skills: catalog for a brand linked to a workspace folder, path safety, the use_skill tool, the system prompt,
// and the /api/skills routes. Builds a throwaway brand workspace and skills library as fixtures.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const FIX = fs.mkdtempSync(path.join(os.tmpdir(), 'lb-skills-fixture-'));
const BRAND_DIR = path.join(FIX, 'acme');
const LIB_DIR = path.join(FIX, 'copy-skills');
const BRAND_SKILLS = ['creator-video', 'skeleton-explainer', 'yarn-look'];
const LIB_SKILLS = ['static-ad-brief-generator', 'static-ad-headline-generator'];
const write = (f, t) => { fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, t); };
const skillMd = (name, desc) => `---\nname: ${name}\ndescription: ${desc}\n---\n\n# ${name}\n\nSteps for ${desc.toLowerCase()}\n`;
write(path.join(BRAND_DIR, 'CLAUDE.md'), '# Acme Oats hard rules\n\nNever invent products.\n');
write(path.join(BRAND_DIR, 'context/brand.md'), '# Brand\n\nAcme Oats is an instant porridge.\n');
write(path.join(BRAND_DIR, '.claude/skills/yarn-look/SKILL.md'), skillMd('Yarn look', 'Knitted yarn visuals for ads'));
write(path.join(BRAND_DIR, '.claude/skills/skeleton-explainer/SKILL.md'), skillMd('Skeleton explainer', 'Skeleton character video ads'));
write(path.join(BRAND_DIR, '.claude/skills/skeleton-explainer/references/looks.md'), '# Looks\n');
write(path.join(BRAND_DIR, '.claude/skills/creator-video/SKILL.md'), skillMd('Creator video', 'Phone style creator videos'));
write(path.join(LIB_DIR, 'static-ad-brief-generator/SKILL.md'), skillMd('Static ad brief generator', 'Briefs for static ads'));
write(path.join(LIB_DIR, 'static-ad-headline-generator/SKILL.md'), skillMd('Static ad headline generator', 'Headlines for static ads'));
const skip = false;

process.env.LB_DATA_DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'lb-skills-test-'));
const { db, migrate, insert, now } = await import('../lib/db.js');
migrate();
const skills = await import('../lib/skills.js');
await import('../agent/tools/skills.js');
const { getTool, pickerTools } = await import('../agent/registry.js');
const { buildSystemPrompt } = await import('../agent/context.js');
const { toolSelectionNote } = await import('../agent/runner.js');
const { createRouter } = await import('../lib/http.js');
const routes = (await import('../routes/skills.js')).default;

const BRAND = 'b_skilltest';
insert('brands', { id: BRAND, name: 'Acme Oats', skills_dir: BRAND_DIR, colors: [], rules: [], created_at: now() });
db.prepare("INSERT INTO settings (key, value) VALUES ('skill_dirs', ?)").run(JSON.stringify([LIB_DIR]));

const router = createRouter();
routes(router);
async function call(method, url, body) {
  const u = new URL(url, 'http://x');
  const m = router.match(method, u.pathname);
  assert.ok(m, `no route ${method} ${u.pathname}`);
  try {
    return { status: 200, body: await m.handler({ params: m.params, query: Object.fromEntries(u.searchParams), brandId: BRAND, json: async () => body }) };
  } catch (e) { return { status: e.status || 500, body: { error: e.message } }; }
}

test('listSkills returns the 3 brand skills and the 2 library skills', { skip }, () => {
  const list = skills.listSkills(BRAND);
  const bySource = (src) => list.filter((s) => s.source === src).map((s) => s.id).sort();
  assert.deepEqual(bySource('brand'), BRAND_SKILLS);
  assert.deepEqual(bySource('library'), LIB_SKILLS);
  for (const s of list) {
    assert.ok(s.name && s.description, `${s.id} has a name and description`);
    assert.ok(!s.files.some((f) => /^skill\.md$/i.test(f)), `${s.id} files exclude SKILL.md`);
  }
});

test('paths outside a skill or the brand folder are refused', { skip }, () => {
  assert.throws(() => skills.readSkillFile(BRAND, 'skeleton-explainer', '../../../CLAUDE.md'), /outside/);
  assert.throws(() => skills.readSkillFile(BRAND, 'skeleton-explainer', '/etc/passwd'), /outside/);
  assert.throws(() => skills.readBrandDoc(BRAND, '../../../.ssh/config'), /outside/);
  assert.throws(() => skills.readBrandDoc(BRAND, '/etc/hosts'), /outside/);
  // Inside is fine.
  assert.match(skills.readBrandDoc(BRAND, 'CLAUDE.md'), /\S/);
});

test('use_skill returns the full SKILL.md text and the file list', { skip }, async () => {
  const t = getTool('use_skill');
  assert.ok(t?.picker, 'use_skill is a picker tool');
  const s = skills.getSkill(BRAND, 'skeleton-explainer');
  const raw = fs.readFileSync(s.file, 'utf8');
  const out = await t.run({ name: 'skeleton-explainer' }, { brandId: BRAND });
  assert.equal(out.summary, s.name);
  assert.ok(out.content.includes(raw.slice(0, 2000)), 'content contains SKILL.md text');
  assert.match(out.content, /Files in this skill/);
  // Front-matter names work as well as folder names.
  const yarn = skills.getSkill(BRAND, 'yarn-look');
  assert.equal(skills.getSkill(BRAND, yarn.name)?.id, 'yarn-look');
  await assert.rejects(() => t.run({ name: 'no-such-skill' }, { brandId: BRAND }), /No skill named/);
  assert.ok(pickerTools().some((p) => p.name === 'use_skill' && p.group === 'Skills'));
});

test('system prompt includes the brand rules, the skill catalog and the brand docs', { skip }, () => {
  const sys = buildSystemPrompt({ brandId: BRAND });
  assert.match(sys, /## Skills/);
  for (const n of [...BRAND_SKILLS, ...LIB_SKILLS]) assert.ok(sys.includes(`**${skills.getSkill(BRAND, n).name}**`), `catalog lists ${n}`);
  assert.match(sys, /## Brand workspace rules \(CLAUDE\.md/);
  assert.match(sys, /## Brand docs/);
  assert.match(sys, /context\//);
  // Incognito chats get no brand context at all.
  assert.doesNotMatch(buildSystemPrompt({ brandId: BRAND, incognito: true }), /## Skills/);
});

test('a skill picked in the composer names the exact use_skill call', () => {
  const note = toolSelectionNote({ name: 'use_skill', label: 'Skill' }, { name: 'skeleton-explainer' });
  assert.match(note, /call use_skill with \{"name":"skeleton-explainer"\}/);
  assert.match(toolSelectionNote({ name: 'web_search', label: 'Web Search' }, null), /Call web_search/);
});

test('skills API: catalog, SKILL.md, files, docs, traversal and folder settings', { skip }, async () => {
  const cat = await call('GET', '/api/skills');
  assert.equal(cat.status, 200);
  assert.equal(cat.body.skills.length, BRAND_SKILLS.length + LIB_SKILLS.length);
  assert.equal(cat.body.counts.brand, BRAND_SKILLS.length);
  assert.ok(cat.body.docs.some((d) => d.path === 'CLAUDE.md'));

  const one = await call('GET', '/api/skills/skeleton-explainer');
  assert.equal(one.status, 200);
  assert.match(one.body.text, /\S/);
  const withFile = cat.body.skills.find((s) => s.files.length);
  if (withFile) {
    const f = await call('GET', `/api/skills/${withFile.id}/file?path=${encodeURIComponent(withFile.files[0])}`);
    assert.equal(f.status, 200);
  }
  assert.equal((await call('GET', '/api/skills/skeleton-explainer/file?path=..%2F..%2F..%2FCLAUDE.md')).status, 400);
  assert.equal((await call('GET', '/api/skills/nope')).status, 404);
  assert.equal((await call('GET', '/api/brand-docs/file?path=CLAUDE.md')).status, 200);
  assert.equal((await call('GET', '/api/brand-docs/file?path=..%2F..%2Fx.md')).status, 400);

  // Folder settings: a missing folder is refused, a real one saved, the config route is not read as a skill name.
  assert.equal((await call('PUT', '/api/skills/config', { skill_dirs: ['/definitely/not/here'] })).status, 400);
  assert.equal((await call('PUT', '/api/skills/config', { skills_dir: 'relative/path' })).status, 400);
  const saved = await call('PUT', '/api/skills/config', { skill_dirs: [] });
  assert.equal(saved.status, 200);
  assert.equal(saved.body.counts.library, 0);
  const back = await call('PUT', '/api/skills/config', { skill_dirs: [LIB_DIR] });
  assert.equal(back.body.counts.library, 2);
  assert.equal(back.body.skill_dirs[0].ok, true);
});
