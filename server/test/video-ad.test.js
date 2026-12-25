// Ad cut: beat lengths, plan clean-up, the quote, and a full render with stub providers (local ffmpeg media,
// no network, no model calls).
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';

const TMP = fs.mkdtempSync(path.join(os.tmpdir(), 'lb-video-ad-'));
process.env.LB_DATA_DIR = path.join(TMP, 'data');
process.env.LB_ENV_FILE = path.join(TMP, 'none.env');
process.env.REVANA_API_KEY = 'test-only-not-a-key';
process.env.LB_MEDIA_PROVIDER = 'revana';

const { db, migrate, insert, now } = await import('../lib/db.js');
migrate();
await import('../providers/image.js');
await import('../providers/video.js');
await import('../providers/tts.js');
await import('../providers/music.js');
const { registerProvider, waitForJob, listJobs } = await import('../lib/jobs.js');
const { saveAssetFromFile, getAsset } = await import('../lib/storage.js');
const A = await import('../lib/video-ad.js');
const { listImages } = await import('../lib/images-ads.js');
const { probeVideo } = await import('../lib/video-ffmpeg.js');

test('reads the target length and splits it into 4 to 6 second beats', () => {
  assert.equal(A.targetSeconds('One 15-second vertical ad'), 15);
  assert.equal(A.targetSeconds('make a fun song ad'), 20);
  assert.equal(A.targetSeconds('a 6s teaser'), 8);
  for (const t of [10, 15, 20, 30]) {
    const b = A.beatSeconds(t);
    assert.equal(b.reduce((x, y) => x + y, 0), Math.round(t - A.END_SECONDS));
    assert.ok(b.every((s) => s >= 3 && s <= 8), `${t}: ${b}`);
  }
  assert.ok(A.wantsSong('make a fun song ad for the brand'));
  assert.ok(!A.wantsSong('Dry VO: "Keys. Wallet."'));
});

test('plan clean-up: exact beat lengths, a known voice, no dashes, a word cap', () => {
  const p = A.tidyPlan({
    title: 'Socks, stir, go', voice_id: 'not-a-voice', vo: 'word '.repeat(80) + 'end',
    beats: [{ seconds: 9, frame: 'Keys land — beside a bowl', motion: 'drop', says: 'Keys.' }, { frame: 'b', motion: 'm' }],
    end_line: 'Breakfast, sorted in seconds today ok',
  }, { seconds: [4, 4, 4], song: false });
  assert.deepEqual(p.beats.map((b) => b.seconds), [4, 4, 4]);
  assert.equal(p.beats.length, 3);
  assert.ok(!p.beats[0].frame.includes('—'));
  assert.ok(p.voice_id && p.voice_id !== 'not-a-voice');
  assert.ok(p.vo.split(/\s+/).length <= Math.round(12 * 2.6));
  assert.equal(p.end_line, 'Breakfast, sorted in seconds today ok');
  assert.equal(A.endLine('Fold it up with The Umbrella Co'), 'Fold it up with The Umbrella Co');
  const s = A.tidyPlan({ beats: [{ frame: 'a', motion: 'b', says: 'la la' }], song: { style: 'pop', lyrics: '[Verse]\nla la' } }, { seconds: [5, 5], song: true });
  assert.equal(s.kind, 'song');
  assert.equal(s.song.lyrics, '[Verse]\nla la');
});

test('quote adds frames, clip seconds, audio and a product photo when there is none', () => {
  const plan = { kind: 'voiceover', vo: 'Short line.', beats: [{ seconds: 4 }, { seconds: 4 }, { seconds: 5 }] };
  const e = A.estimateAd(plan);
  assert.equal(e.frames, 0.06);
  assert.equal(e.clips, 0.39);
  assert.equal(e.audio, 0.21);
  assert.equal(e.usd, 0.66);
  assert.equal(A.estimateAd(plan, { needsProductPhoto: true }).usd, 0.68);
  assert.equal(A.estimateAd({ ...plan, kind: 'song' }).audio, 0.058);
});

// ---------- Full render with stub providers ----------

const ff = (args) => execFileSync('ffmpeg', ['-hide_banner', '-loglevel', 'error', '-y', ...args]);
const media = path.join(TMP, 'media-src');
fs.mkdirSync(media, { recursive: true });
const calls = { image: [], video: [], tts: [] };

function stubImage(job) {
  calls.image.push(job.input);
  const f = path.join(media, `${job.id}.png`);
  ff(['-f', 'lavfi', '-i', 'color=c=0x334455:s=576x1024', '-frames:v', '1', f]);
  return saveAssetFromFile(f, { brand_id: job.brand_id, role: 'generated', job_id: job.id, prompt: job.input.prompt, meta: { ...(job.input.meta || {}) } });
}
function stubVideo(job) {
  calls.video.push(job.input);
  const f = path.join(media, `${job.id}.mp4`);
  ff(['-f', 'lavfi', '-i', `testsrc=s=480x854:r=24:d=${job.input.duration}`, '-f', 'lavfi', '-i', `sine=f=300:d=${job.input.duration}`, '-shortest', '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-c:a', 'aac', f]);
  return saveAssetFromFile(f, { brand_id: job.brand_id, role: 'generated', job_id: job.id, meta: { ...(job.input.meta || {}) } });
}
function stubTts(job) {
  calls.tts.push(job.input);
  const f = path.join(media, `${job.id}.mp3`);
  ff(['-f', 'lavfi', '-i', 'sine=f=600:d=9', f]);
  return saveAssetFromFile(f, { brand_id: job.brand_id, role: 'voice', job_id: job.id, meta: { ...(job.input.meta || {}) } });
}
const est = { image: () => 0.02, video: (i) => 0.03 * i.duration, tts: () => 0.21 };
registerProvider('kie-image', { name: 'kie-image', kind: 'image', models: [{ id: 'gpt-image-2.6' }], estimate: est.image, start: async (j) => ({ assets: [await stubImage(j)] }), poll: async () => null });
registerProvider('kie-video', { name: 'kie-video', kind: 'video', models: [{ id: 'grok-imagine-1.5', min: 1, max: 15 }], estimate: est.video, start: async (j) => ({ assets: [await stubVideo(j)] }), poll: async () => null });
registerProvider('kie-tts', { name: 'kie-tts', kind: 'tts', models: [{ id: 'elevenlabs-multilingual-v2' }], estimate: est.tts, start: async (j) => ({ assets: [await stubTts(j)] }), poll: async () => null });

test('renders a planned ad: frames from the product photo, clips from frames, voiceover, end card', async () => {
  const bid = 'b_test';
  insert('brands', { id: bid, name: 'Test Brand', created_at: now() });
  const packFile = path.join(media, 'pack.png');
  ff(['-f', 'lavfi', '-i', 'color=c=0xaa3300:s=400x600', '-frames:v', '1', packFile]);
  const hero = await saveAssetFromFile(packFile, { brand_id: bid, role: 'product' });
  insert('products', { id: 'p_test', brand_id: bid, name: 'Test Oats', hero_asset_id: hero.id, status: 'ready', created_at: now() });

  const plan = A.tidyPlan({
    title: 'Socks and porridge', voice_id: 'eR40ATw9ArzDf9h3v7t7', vo: 'Socks. Shoes. Porridge. Sorted.',
    beats: [
      { frame: 'Keys land beside an empty bowl', motion: 'keys drop', product_in_frame: false, says: 'Keys.' },
      { frame: 'Hands shake the product pack from the reference photo', motion: 'shake', product_in_frame: true, says: 'Shoes.' },
      { frame: 'Pack held up', motion: 'push in', product_in_frame: true, says: 'Breakfast.' },
    ],
    end_line: 'Breakfast, sorted',
  }, { seconds: [4, 4, 4], song: false });

  const job = await A.submitAd({ plan, prompt: 'A 15-second ad', product_id: 'p_test', aspect_ratio: '9:16', brandId: bid, n: 1 });
  assert.equal(job.model, 'ad-cut');
  assert.equal(job.est_cost_usd, 0.63);
  const doneJob = await waitForJob(job.id, 120000);
  assert.equal(doneJob.status, 'succeeded', doneJob.error);

  // Frames: the product photo only where the product is in shot. Clips start from their frame.
  assert.equal(calls.image.length, 3);
  // Frame 1 alone; later frames get the product photo (when in shot) and frame 1 for continuity.
  assert.deepEqual(calls.image.map((i) => i.reference_ids.length), [0, 2, 2]);
  assert.equal(calls.image[1].reference_ids[0], hero.id);
  const firstFrame = listJobs("json_extract(input,'$.title') LIKE '%frame 1'")[0];
  assert.equal(calls.image[1].reference_ids[1], firstFrame.output.asset_ids[0]);
  assert.match(calls.image[2].prompt, /same people/);
  assert.equal(calls.video.length, 3);
  assert.ok(calls.video.every((i) => i.reference_ids.length === 1 && i.duration === 4));
  assert.equal(calls.tts[0].voice, 'eR40ATw9ArzDf9h3v7t7');

  const final = getAsset(doneJob.output.asset_ids[0]);
  assert.equal(final.meta.model, 'ad-cut');
  assert.equal(final.meta.ad_cut.frames.length, 3);
  const info = await probeVideo(path.join(process.env.LB_DATA_DIR, 'media', final.path));
  assert.ok(info.hasAudio);
  assert.ok(Math.abs(info.duration - (12 + A.END_SECONDS)) < 0.6, `duration ${info.duration}`);
  assert.equal(info.width, 720);
  assert.equal(info.height, 1280);

  // Steps stay out of the galleries; the parent costs nothing on its own.
  const children = listJobs("json_extract(input,'$.meta.part_of')=?", job.id);
  assert.equal(children.length, 7);
  assert.equal(listImages({ brandId: bid }).length, 0);
  const own = db.prepare('SELECT cost_usd FROM usage WHERE job_id=?').get(job.id);
  assert.equal(own?.cost_usd ?? 0, 0);
});

test('a song with written words never sends a prompt (it would be sung)', async () => {
  const { songInput } = await import('../providers/music.js');
  const s = songInput({ prompt: 'Title. pop', style: 'pop', lyrics: 'la la', title: 'T', duration: 26 });
  assert.equal(s.prompt, undefined);
  assert.deepEqual([s.style, s.lyrics, s.title, s.duration], ['pop', 'la la', 'T', 26]);
  const auto = songInput({ prompt: 'a happy song', title: 'T', duration: 20 });
  assert.deepEqual(auto, { prompt: 'a happy song' });
  assert.equal(songInput({ style: 'calm', instrumental: true }).instrumental, true);
});

test('a retried ad cut points its steps at the first try', async () => {
  const { retryJob, getJob } = await import('../lib/jobs.js');
  const first = listJobs("model='ad-cut'")[0];
  const again = await retryJob(first.id);
  assert.equal(again.input.retry_of, first.id);
  const doneAgain = await waitForJob(again.id, 120000);
  assert.equal(doneAgain.status, 'succeeded', doneAgain.error);
  assert.equal(calls.image.length, 3, 'frames were reused, not made again');
  assert.equal(calls.video.length, 3, 'clips were reused, not made again');
  assert.ok(getJob(again.id));
});

test('without Pillow an ad stops before any paid step', async () => {
  const bin = path.join(TMP, 'no-pillow');
  fs.mkdirSync(bin);
  fs.writeFileSync(path.join(bin, 'python3'), '#!/bin/sh\nexit 1\n', { mode: 0o755 });
  const plan = A.tidyPlan({ title: 'No Pillow', vo: 'One. Two.', beats: [{ frame: 'a', motion: 'b' }, { frame: 'c', motion: 'd' }] }, { seconds: [4, 4], song: false });
  const before = [calls.image.length, calls.video.length, calls.tts.length];
  const PATH = process.env.PATH;
  process.env.PATH = `${bin}:${PATH}`;
  try {
    const job = await A.submitAd({ plan, prompt: 'An ad on a bare machine', brandId: 'b_test', n: 1 });
    const r = await waitForJob(job.id, 20000);
    assert.equal(r.status, 'failed');
    assert.match(r.error, /python3 with Pillow/);
    assert.equal(listJobs("json_extract(input,'$.meta.part_of')=?", job.id).length, 0);
    assert.deepEqual([calls.image.length, calls.video.length, calls.tts.length], before);
  } finally { process.env.PATH = PATH; }
});

test('a Director video is still finished when captions cannot be made', async () => {
  const D = await import('../lib/video-director.js');
  const clip = listJobs("model='grok-imagine-1.5'")[0].output.asset_ids[0];
  insert('director_projects', { id: 'd_test', brand_id: 'b_test', title: 'No captions here', input: { aspect_ratio: '9:16' }, plan: {}, status: 'rendering', created_at: now() });
  // The test data folder has no Whisper model, so captions fail on every machine.
  const final = await D.assembleProject('d_test', { clipIds: [clip], captions: true });
  assert.ok(final.id);
  const p = D.getProject('d_test');
  assert.equal(p.status, 'done');
  assert.equal(p.final_asset_id, final.id);
});

test('lyric captions only when recognition matches the lyrics', () => {
  const lyr = 'Three o clock and my energy is flat, shake it up mate';
  assert.ok(A.lyricMatch('three o clock and my energy is flat'.split(' ').map((text) => ({ text })), lyr) >= 0.9);
  assert.ok(A.lyricMatch('steal the bush wake up late now'.split(' ').map((text) => ({ text })), lyr) < 0.7);
});

test('sung captions are timed by line and skip music markers', () => {
  const w = A.segmentWords([{ start: 0, end: 2.5, text: '(upbeat music)' }, { start: 4.7, end: 8.5, text: '♫ Three o clock and my energy' }]);
  assert.equal(w[0].text, 'Three');
  assert.equal(w[0].start, 4.7);
  assert.equal(w.at(-1).end, 8.5);
});

test('song starts just before the first sung line, never cutting the song short', () => {
  assert.equal(A.vocalStart([{ start: 0, end: 5.2, text: '♪ ♪' }, { start: 5.4, end: 8, text: 'Fold it up, fold it' }]), 5.4);
  assert.equal(A.vocalStart([{ start: 0, end: 3, text: '[Music]' }]), 0);
  assert.equal(A.songOffset(5.4, 60, 20), 5);
  assert.equal(A.songOffset(5.4, 24, 20), 4);
  assert.equal(A.songOffset(0.2, 60, 20), 0);
  assert.equal(A.songOffset(30, 120, 20), 10);
});

test('frames say what the product contents look like', () => {
  const p = A.framePrompt({ frame: 'Hands tip a scoop into a shaker.', product_in_frame: false }, { hasProduct: true, contents: 'chocolate-brown powder' });
  assert.match(p, /chocolate-brown powder/);
  assert.match(p, /No other brands, tubs/);
  assert.doesNotMatch(A.framePrompt({ frame: 'x', product_in_frame: false }, { hasProduct: true }), /poured from/);
});

test('remaking a shot prices only its frame and clip', () => {
  const plan = { kind: 'voiceover', vo: 'x', beats: [{ n: 1, seconds: 5 }, { n: 2, seconds: 4 }, { n: 3, seconds: 4 }] };
  const one = A.remakeEstimate(plan, [2], { resolution: '480p' });
  const two = A.remakeEstimate(plan, [2, 3], { resolution: '480p' });
  assert.ok(one > 0 && Math.abs(two - 2 * one) < 1e-9);
  assert.ok(one < A.estimateAd(plan, { resolution: '480p' }).usd);
});

test('reframing a shot crops inside the frame at the asked zoom and anchor', () => {
  assert.deepEqual(A.reframeWindow({ zoom: 1.5, x: 1, y: 0.5 }, 720, 1280), { w: 480, h: 854, x: 240, y: 213 });
  assert.deepEqual(A.reframeWindow({ zoom: 9 }, 720, 1280), { w: 360, h: 640, x: 180, y: 320 });
  assert.equal(A.reframeWindow({ zoom: 0.5, x: 0 }, 720, 1280).w, 720);
});

test('each spoken line is placed on its own shot without overlapping', () => {
  const beats = [{ seconds: 5, says: 'one two' }, { seconds: 4, says: 'three four' }, { seconds: 4, says: 'five' }];
  const w = (text, start, end) => ({ text, start, end });
  const words = [w('one', 0.1, 1), w('two', 1, 2), w('three', 2.3, 4), w('four', 4, 5), w('five', 5.4, 6.4)];
  assert.deepEqual(A.placeLines(beats, words, 13).map((l) => l.at), [0.1, 5.1, 9.1]);
  // A line too long for its shot starts early so the next one still lands on time.
  const long = [w('one', 0, 1), w('two', 1, 2), w('three', 2.2, 5), w('four', 5, 7.7), w('five', 8, 9)];
  const l = A.placeLines(beats, long, 13);
  assert.ok(l[1].at < 5 && l[1].at + 5.5 <= l[2].at && l[2].at === 9.1);
  assert.equal(A.placeLines(beats, words.slice(0, 4), 13), null);
});

test('a read is cut at its quietest moment', () => {
  const pcm = Int16Array.from({ length: 16000 }, (_, i) => (i > 8000 && i < 9600 ? 0 : 4000));
  const at = A.quietest(pcm, 0.2, 0.9);
  assert.ok(at > 0.5 && at < 0.6);
});

test('the phone finish applies only when the request asks for phone footage', () => {
  assert.equal(A.wantsPhoneLook('Overhead phone footage of an umbrella'), true);
  assert.equal(A.wantsPhoneLook('a fun animated song'), false);
});
