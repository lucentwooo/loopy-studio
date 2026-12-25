import test from 'node:test';
import assert from 'node:assert/strict';
import { alignToScript, scriptFromPrompt } from '../lib/video-whisper.js';

const heard = 'Socks, shoes, porrige, two spoons, water, stir, 20 grams of protein, break is sorted.'.split(' ')
  .map((text, i) => ({ text, start: i, end: i + 0.5 }));

test('captions use script words with recognised timings', () => {
  const script = scriptFromPrompt('He says {"Socks. Shoes. Porridge?"} then {voice-over: "Two spoons. Water. Stir."} and {"Twenty grams of protein. Breakfast sorted."}');
  assert.equal(script, 'Socks. Shoes. Porridge? Two spoons. Water. Stir. Twenty grams of protein. Breakfast sorted.');
  const out = alignToScript(heard, script);
  assert.equal(out.map((w) => w.text).join(' '), script);
  assert.equal(out[4].text, 'spoons.');
  assert.equal(out[4].start, 4);
  const breakfast = out[11];
  assert.equal(breakfast.text, 'Breakfast');
  assert.ok(breakfast.start >= 11 && breakfast.end <= 13.5);
  for (let k = 1; k < out.length; k++) assert.ok(out[k].start >= out[k - 1].start);
});

test('falls back to recognised words when the script does not match the audio', () => {
  assert.deepEqual(alignToScript(heard, 'Something completely different was planned here today'), heard);
});

test('a word stamped long before the rest of its sentence is pulled up to it', () => {
  const w = [['Two', 4.5, 4.7], ['scoops.', 6.2, 6.5], ['Water.', 6.8, 7.1]].map(([text, start, end]) => ({ text, start, end }));
  const out = alignToScript(w, 'Two scoops. Water.');
  assert.equal(out[0].end, 6.2);
  assert.ok(out[0].start >= 5.85 && out[0].start < 6.2);
  assert.equal(out[2].start, 6.8); // sentence ends are never moved
});
