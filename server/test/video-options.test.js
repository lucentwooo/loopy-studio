// Option lists: stable keys, old-value tolerance and skills picked by front matter.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
// Isolated database so the skills test can create a brand with a skills folder.
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'lb-vo-'));
process.env.LB_DATA_DIR = tmp;
process.env.DATA_DIR = tmp;

const O = await import('../lib/video-options.js');


test('keys stay stable while labels change; old labels resolve to their key', () => {
  assert.equal(O.slugOf('Story → Product'), 'story-product');
  assert.equal(O.slugOf('Black & White'), 'black-white');
  const keys = O.DIRECTOR_FORMATS.map((f) => f.key);
  for (const k of ['auto', 'new', 'story-product', 'problem-solution', 'before-after', 'drama-ad', 'selfie-talk', 'skeleton']) assert.ok(keys.includes(k), `format key ${k}`);
  assert.ok(O.DIRECTOR_STYLES.some((s) => s.key === 'crochet'));
  assert.equal(new Set(keys).size, keys.length, 'format keys are unique');
});

test('old saved inputs still load', () => {
  assert.equal(O.directorFormat('Drama').key, 'drama-ad');
  assert.equal(O.directorFormat('Problem/Solution').key, 'problem-solution');
  assert.equal(O.directorFormat('drama-ad').label, O.directorFormat('Drama Ad').label);
  assert.equal(O.directorFormat(O.directorFormat('drama-ad').label).key, 'drama-ad');
  assert.equal(O.directorFormat('Nonsense').label, 'Auto');
  assert.deepEqual(O.directorStyles('UGC Selfie').map(O.styleKey), ['phone-selfie']);
  assert.deepEqual(O.directorStyles(['Auto', 'Pixar', '3d-animated']).map(O.styleKey), ['3d-animated']);
  assert.deepEqual(O.directorStyles(undefined), ['Auto']);
  assert.equal(O.directorEra('1990s VHS'), '1990s');
  assert.equal(O.directorEra('Today'), '2020s');
  const m = O.normalizeModifiers(['Native dialogue', 'No people']);
  assert.deepEqual(m.legacy, ['Native dialogue', 'No people']);
  assert.equal(m.hooks.on, false);
  assert.equal(O.normalizeModifiers({ hooks: { on: true, count: 50 }, language: 'french' }).hooks.count, 10);
  assert.equal(O.normalizeModifiers({ language: 'french' }).language, 'French');
  assert.equal(O.directorVersion('Director 2.2'), '2.2');
  assert.equal(O.directorVersion(O.DIRECTOR_VERSIONS[1].label), '2.2');
  assert.equal(O.directorVersion(undefined), '2.3');
  assert.equal(O.videoStyle('UGC Selfie').key, 'phone-selfie');
  assert.equal(O.videoFormat('Before/After').key, 'before-after');
  assert.equal(O.videoFormat('Hook + Demo').label, 'None');
});

test('skillsForVideo picks skills by their SKILL.md formats: and styles: front matter', async () => {
  const { migrate, db } = await import('../lib/db.js');
  migrate();
  const S = await import('../lib/skills.js');
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'lb-brand-'));
  const skill = (id, front) => {
    fs.mkdirSync(path.join(root, '.claude/skills', id, 'references'), { recursive: true });
    fs.writeFileSync(path.join(root, '.claude/skills', id, 'SKILL.md'), `---\nname: ${id}\ndescription: test ${id}\n${front}---\nBody`);
  };
  skill('drama-script', 'formats: [drama-ad, story-product, "cinematic-story"]\nrole: script\n');
  skill('drama-storyboard', 'formats:\n  - drama-ad\n  - story-product\n');
  skill('song-script', 'formats: [song-ad, relatable-song-ad]\n');
  skill('creator-video', 'formats: selfie-talk, podcast\n');
  skill('skeleton-explainer', 'formats: [skeleton]\n');
  skill('yarn-look', 'styles: [crochet]\n');
  skill('no-front-matter-lists', '');
  db.prepare('INSERT INTO brands (id, name, skills_dir, created_at) VALUES (?,?,?,?)').run('b_test_vo', 'Test', root, new Date().toISOString());

  const ids = (format, styles) => S.skillsForVideo('b_test_vo', { format, styles }).map((s) => s.id);
  assert.deepEqual(ids('drama-ad'), ['drama-script', 'drama-storyboard']);
  assert.deepEqual(ids('cinematic-story'), ['drama-script']);
  assert.deepEqual(ids('relatable-song-ad'), ['song-script']);
  assert.deepEqual(ids('skeleton'), ['skeleton-explainer']);
  assert.deepEqual(ids('selfie-talk'), ['creator-video']);
  assert.deepEqual(ids('drama-ad', ['crochet']), ['drama-script', 'drama-storyboard', 'yarn-look']);
  assert.deepEqual(ids('paper-explainer'), []);
  assert.equal(S.getSkill('b_test_vo', 'drama-script').role, 'script');

  const map = S.videoSkillMap('b_test_vo');
  assert.deepEqual(map.formats['drama-ad'], ['drama-script', 'drama-storyboard']);
  assert.deepEqual(map.styles.crochet, ['yarn-look']);
  // Every format and style key a skill can declare is a real option key.
  const P = await import('../lib/video-plan.js');
  assert.equal(P.skillRole(S.getSkill('b_test_vo', 'drama-storyboard')), 'visual');
  assert.equal(P.skillRole(S.getSkill('b_test_vo', 'drama-script')), 'script');
  for (const k of Object.keys(map.formats)) assert.ok(O.DIRECTOR_FORMATS.some((f) => f.key === k), `${k} is a format key`);
  for (const k of Object.keys(map.styles)) assert.ok(O.DIRECTOR_STYLES.some((s) => s.key === k), `${k} is a style key`);
});

test('plan checks: dashes, hooks naming the product, claims, quote verification', async () => {
  const P = await import('../lib/video-plan.js');
  assert.equal(P.stripDashes('Lunch — done'), 'Lunch, done');
  assert.equal(P.stripDashes('3–5 takes'), '3 to 5 takes');
  const flags = P.lintCopy({
    hooks: [{ lines: [{ line: 'Acme Oats fixed my mornings' }] }, { lines: [{ line: 'Mate, you ate my lunch again?' }] }],
    lines: [{ where: 'Shot 2', line: 'I lost 10 kilos in 3 weeks' }, { where: 'Shot 3', line: 'My doctor was shocked' }],
    productNames: ['Acme Oats'],
  });
  assert.ok(flags.some((f) => f.where === 'Hook 1' && /product or brand/.test(f.issue)));
  assert.ok(!flags.some((f) => f.where === 'Hook 2'));
  assert.ok(flags.some((f) => f.where === 'Shot 2'));
  assert.ok(flags.some((f) => f.where === 'Shot 3' && /compliance/.test(f.issue)));
  const corpus = [{ source: 'proof/buyers/reviews.json', text: 'great breakfast keeps me going until lunch review 55' }];
  assert.equal(P.verifyQuote('Great breakfast, keeps me going until lunch', corpus), 'proof/buyers/reviews.json');
  assert.equal(P.verifyQuote('Great breakfast... until lunch', corpus), 'proof/buyers/reviews.json');
  assert.equal(P.verifyQuote('Best shake I ever had', corpus), null);
});
