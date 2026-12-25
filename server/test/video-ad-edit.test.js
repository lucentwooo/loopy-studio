import test from 'node:test';
import assert from 'node:assert/strict';
import { recolourCube, shotTiming, packCutIn, captionSpot, takeRanges } from '../lib/video-ad.js';
import { splitAtCuts } from '../lib/video-captions.js';

test('recolouring moves one colour family and leaves the rest alone', () => {
  const rows = recolourCube({ from: '#ff40a0', to: '#7a3c16', range: 30 }, 5).trim().split('\n').slice(1).map((r) => r.split(' ').map(Number));
  assert.equal(rows.length, 125);
  const at = (r, g, b) => rows[r + 5 * g + 25 * b];
  const pink = at(4, 1, 2);
  assert.ok(pink[0] > pink[1] && pink[1] > pink[2], `pink becomes brown: ${pink}`);
  for (const [r, g, b] of [[0, 0, 0], [2, 2, 2], [4, 4, 4], [0, 1, 4], [0, 4, 0], [4, 2, 0]]) at(r, g, b).forEach((v, i) => assert.ok(Math.abs(v - [r, g, b][i] / 4) < 0.001));
  assert.equal(recolourCube({ from: 'pink', to: '#000000' }), null);
});

test('a trimmed or held shot reports its new length', () => {
  assert.equal(shotTiming(undefined, 5), null);
  assert.equal(shotTiming({ from: 0.3, to: 2.7 }, 5).seconds, 2.4);
  assert.equal(shotTiming({ hold: 1 }, 4).seconds, 5);
  assert.equal(shotTiming({ from: 9 }, 4).seconds, 0.8);
});

test('a late pack gets an early cut where its name is said', () => {
  const beat = (seconds, says, product_in_frame = false) => ({ seconds, says, product_in_frame });
  const beats = [beat(4, 'Mornings are a rush.'), beat(5, 'Oat Pot takes a minute.'), beat(4, 'Off you go.', true)];
  assert.deepEqual(packCutIn({ kind: 'voiceover', beats }, ['Oat Pot']), { before: 1, seconds: 1.4 });
  assert.equal(packCutIn({ kind: 'song', beats }, ['Oat Pot']), null);
  assert.equal(packCutIn({ kind: 'voiceover', beats }, ['Other']), null);
  assert.equal(packCutIn({ kind: 'voiceover', beats: [beat(3, 'Hi.'), beat(5, 'Oat Pot.', true), beat(4, 'Bye.', true)] }, ['Oat Pot']), null);
});

test('captions stay off the pack label and change place only at a cut', () => {
  const shots = [{ shot: [4, 8], box: [0.3, 0.92] }];
  assert.equal(captionSpot({ start: 1, end: 2 }, shots), 0.84);
  assert.equal(captionSpot({ start: 5, end: 6 }, shots), 0.09);
  assert.equal(captionSpot({ start: 5, end: 6 }, [{ shot: [4, 8], box: [0.2, 0.6] }]), 0.84);
  assert.deepEqual(splitAtCuts([{ start: 3, end: 5, text: 'a' }, { start: 6, end: 7, text: 'b' }], [4]).map((g) => [g.start, g.end]), [[3, 4], [4, 5], [6, 7]]);
});

test('a pack that fills the frame sends the caption under it', () => {
  assert.equal(captionSpot({ start: 5, end: 6 }, [{ shot: [4, 8], box: [0.05, 0.9] }]), 0.95);
  assert.equal(captionSpot({ start: 5, end: 6 }, [{ shot: [4, 8], box: [0.05, 0.99] }]), 0.84);
});

test('the parts of an existing clip stay inside it', () => {
  assert.deepEqual(takeRanges([[0, 2.4], [3, 99], [5, 5.1]], 10), { ranges: [[0, 2.4], [3, 10]], seconds: 9.4 });
  assert.deepEqual(takeRanges(undefined, 6), { ranges: [[0, 6]], seconds: 6 });
  assert.deepEqual(takeRanges([[1, 2, 0.5], [2, 3, 0.1], [3, 4, 2]], 10), { ranges: [[1, 2, 0.5], [2, 3], [3, 4]], seconds: 4 });
});

test('a line can be taken out of a script by its words, wherever it stands', async () => {
  const { withoutLine } = await import('../lib/video-ad.js');
  assert.deepEqual(withoutLine('Grab the keys, grab the bottle and go.', 'grab the bottle'), { at: 3, n: 3, script: 'Grab the keys, and go.' });
  assert.equal(withoutLine('Grab the keys.', 'grab the bowl'), null);
  assert.equal(withoutLine('Grab the keys.', 'Grab the keys'), null, 'never the whole script');
});

test('cutting music keeps the beat', async () => {
  const { beatLength } = await import('../lib/video-ad.js');
  const env = new Float32Array(1000);
  for (let i = 0; i < 1000; i += 50) env[i] = i % 200 === 0 ? 3 : 1; // a hit every 0.5 s, a strong one every 2 s
  assert.equal(beatLength(env, 4, 2.2), 2);
});

test('low captions share one height; captions over the pack keep their own', async () => {
  const { levelSpots } = await import('../lib/video-ad.js');
  assert.deepEqual(levelSpots([0.84, 0.95, 0.09]), [0.95, 0.95, 0.09]);
  assert.deepEqual(levelSpots([0.84, 0.84]), [0.84, 0.84]);
});

test('shot repairs are checked before they run', async () => {
  const { touchFixes, cropBox } = await import('../lib/video-ad.js');
  assert.deepEqual(touchFixes([{ kind: 'fold', to: 0.01 }, { kind: 'neutral' }, { kind: 'lettering', at: 2, box: [0.1, 0.2, 0.3, 0.4], to: 3 }]),
    [{ kind: 'fold', to: 0.15 }, { kind: 'neutral', strength: 0.8 }, { kind: 'lettering', at: 2, box: [0.1, 0.2, 0.3, 0.4], to: 3 }]);
  assert.equal(touchFixes([{ kind: 'lettering', box: [0.5, 0, 0.2, 1] }, { kind: 'explode' }]), null);
  assert.deepEqual(cropBox([0, 0.4, 1, 0.8]), [0, 0.4, 1, 0.8]);
  assert.deepEqual(cropBox(['x']), [0, 0, 1, 1]);
});

test('a caption never leaves the last word of a phrase alone', async () => {
  const { captionGroups } = await import('../lib/video-whisper.js');
  const w = 'Cheap black socks never last, and it shows.'.split(' ').map((text, i) => ({ text, start: i * 0.3, end: i * 0.3 + 0.28 }));
  assert.deepEqual(captionGroups(w).map((g) => g.text), ['Cheap black socks never last,', 'and it shows.']);
});
