// Agent video tools: create_video, transcript, video_analyzer, create_video_cuts.
import { registerTool } from '../registry.js';
import { waitForJob } from '../../lib/jobs.js';
import { getAsset, assetFile, saveAssetFromFile, updateAsset } from '../../lib/storage.js';
import { generateVideos, videoCost } from '../../routes/videos.js';
import { planCuts } from '../../lib/video-ai.js';
import { transcribeFile } from '../../lib/video-whisper.js';
import { ingestReference, analyzeReference, createPlans, getProject, renderProject, estimatePlan } from '../../lib/video-director.js';
import { VIDEO_STYLES, VIDEO_FORMATS, VIDEO_ASPECTS, DIRECTOR_FORMATS, DIRECTOR_STYLES, ERAS, LANGUAGES, DIRECTOR_VERSIONS } from '../../lib/video-options.js';
import { catalog } from '../../lib/jobs.js';
import { tmpDir, trim, withSlot } from '../../lib/video-ffmpeg.js';
import { burnCaptions } from '../../lib/video-captions.js';

const fmt = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;

async function sourceVideo(args, ctx) {
  if (!args.asset_id && !args.url) throw new Error('Give asset_id (an uploaded or generated video) or a video URL.');
  ctx.progress?.(args.url ? 'Fetching the video' : 'Loading the video');
  return ingestReference({ url: args.url, asset_id: args.asset_id, brandId: ctx.brandId });
}

registerTool({
  name: 'create_video',
  label: 'Make a video',
  group: 'Video',
  picker: false,
  description: 'Generates short AI videos (Seedance 2 by default) from a prompt, optionally with a product (its hero photo is used as the reference so the product looks right) and a spoken script in quotes. Costs money (about $0.12 per second on Seedance 2 at 720p): make one unless asked for more. The prompt is rewritten into a model-ready shot prompt. Waits for the render (several minutes); results also appear on the Videos page.',
  parameters: {
    type: 'object',
    properties: {
      prompt: { type: 'string', description: 'What the video shows. Put any spoken lines in double quotes; they are kept word for word.' },
      product_id: { type: 'string', description: 'Product id to feature (uses its hero photo as reference).' },
      reference_ids: { type: 'array', items: { type: 'string' }, description: 'Extra reference image asset ids (from attachments).' },
      aspect_ratio: { type: 'string', enum: [...VIDEO_ASPECTS, '4:5'] },
      duration: { type: 'integer', description: 'Seconds (model limits apply, Seedance 4-15). Omit to size it to the script.' },
      style: { type: 'string', enum: VIDEO_STYLES.map((x) => x.label), description: VIDEO_STYLES.filter((x) => x.desc).map((x) => `${x.label}: ${x.desc}`).join(' ') },
      format: { type: 'string', enum: VIDEO_FORMATS.map((x) => x.label), description: VIDEO_FORMATS.filter((x) => x.desc).map((x) => `${x.label}: ${x.desc}`).join(' ') },
      language: { type: 'string', description: 'Spoken language (default English).' },
      model: { type: 'string', enum: ['seedance-2', 'seedance-2-fast', 'seedance-2-mini', 'kling-3.0', 'grok-imagine', 'veo-3.1-lite'] },
      resolution: { type: 'string', enum: ['480p', '720p', '1080p'] },
      count: { type: 'integer', minimum: 1, maximum: 4 },
      project_id: { type: 'string' },
    },
    required: ['prompt'],
  },
  ask(args, ctx) {
    if (ctx.unattended) return null;
    const { usd, duration, count } = videoCost({ ...args, auto: !args.duration });
    return `Make ${count} video${count === 1 ? '' : 's'}, ${duration} seconds${count === 1 ? '' : ' each'}? About ${fmtUsd(usd)}.`;
  },
  async run(args, ctx) {
    ctx.progress?.('Writing the shot prompt');
    const productId = args.product_id || null;
    const { jobs, duration } = await generateVideos({ ...args, product_id: productId, auto: !args.duration, source: 'agent', request_id: `run:${ctx.runId}:${Date.now()}` }, ctx.brandId);
    ctx.progress?.(`Rendering ${jobs.length} video${jobs.length > 1 ? 's' : ''} (${duration}s). This takes a few minutes`);
    const assets = [];
    const failed = [];
    await Promise.all(jobs.map(async (j) => {
      const f = await waitForJob(j.id, 14 * 60 * 1000);
      if (f.status === 'succeeded') assets.push(...f.output.asset_ids.map(getAsset).filter(Boolean));
      else if (f.status === 'failed' || f.status === 'cancelled') failed.push(f.error || f.status);
    }));
    const stillRunning = jobs.length - assets.length - failed.length;
    const parts = [];
    if (assets.length) parts.push(`Made ${assets.length} video${assets.length > 1 ? 's' : ''} (${duration}s each): ${assets.map((a) => `${a.title} [${a.id}]`).join(', ')}.`);
    if (stillRunning) parts.push(`${stillRunning} still rendering; it will appear on the Videos page when done.`);
    if (failed.length) parts.push(`Failed: ${failed.join('; ')}`);
    parts.push(`Shot prompt used: ${jobs[0].input.prompt}`);
    return { summary: parts[0], content: parts.join('\n'), assets };
  },
});

registerTool({
  name: 'transcript',
  label: 'Transcript',
  group: 'Video',
  picker: true,
  pickerDescription: 'Transcribe a video file or link',
  description: 'Transcript. Transcribes an uploaded/generated video (asset_id) or a video URL (direct file links; TikTok, Instagram, YouTube and Facebook links are fetched when possible) with timestamps, locally with Whisper. Free.',
  parameters: {
    type: 'object',
    properties: { asset_id: { type: 'string', description: 'Video asset id from the attachments.' }, url: { type: 'string', description: 'Video URL.' }, timestamps: { type: 'boolean', description: 'Include sentence timestamps (default true).' } },
  },
  async run(args, ctx) {
    const a = await sourceVideo(args, ctx);
    ctx.progress?.('Transcribing with Whisper');
    const tr = await transcribeFile(assetFile(a.id));
    updateAsset(a.id, { meta: { ...(getAsset(a.id).meta || {}), transcript: { text: tr.text, sentences: tr.sentences, segments: tr.segments, words: tr.words } } });
    if (!tr.text) return { summary: 'No speech found', content: 'The video has no speech that Whisper could hear.' };
    const body = args.timestamps === false ? tr.text : tr.sentences.map((s) => `[${fmt(s.start)}] ${s.text}`).join('\n');
    return { summary: `Transcribed ${fmt(tr.duration || 0)} (${tr.words.length} words)`, content: `Transcript of ${a.title || a.id} (${fmt(tr.duration || 0)}):\n\n${body}` };
  },
});

registerTool({
  name: 'video_analyzer',
  label: 'Break Down a Video',
  group: 'Video',
  picker: true,
  pickerDescription: 'Break down a video ad: hook, structure, shots, why it works',
  description: 'Break Down a Video. Breaks down a video ad from keyframes, transcript and vision: the hook, beat structure, shot list with timings, why it works and how to remix it for the brand. Input: a video asset_id or URL. Free (local Whisper + one vision call).',
  parameters: {
    type: 'object',
    properties: { asset_id: { type: 'string' }, url: { type: 'string' }, goal: { type: 'string', description: 'What the user wants from the breakdown (optional).' } },
  },
  async run(args, ctx) {
    const a = await sourceVideo(args, ctx);
    ctx.progress?.('Pulling keyframes and the transcript');
    const meta = await analyzeReference(a, { brand: ctx.brand, force: !!args.goal });
    const an = meta.analysis || {};
    const md = [
      `## Breakdown: ${a.title || 'video'} (${fmt(meta.duration || 0)})`,
      `**Hook.** ${an.hook || ''}`,
      `**Structure**\n${(an.structure || []).map((s) => `- ${s}`).join('\n')}`,
      `**Shot list**\n| Time | Shot | On-screen text | Purpose |\n|---|---|---|---|\n${(an.shot_list || []).map((s) => `| ${fmt(s.t || 0)}–${fmt(s.end || 0)} | ${String(s.description || '').replace(/\|/g, '/')} | ${s.on_screen_text || ''} | ${s.purpose || ''} |`).join('\n')}`,
      `**Style / format.** ${an.style || ''} · ${an.format || ''}. Voice: ${an.voice || ''}. Pacing: ${an.pacing || ''}`,
      `**Why it works**\n${(an.why_it_works || []).map((s) => `- ${s}`).join('\n')}`,
      `**How to remix**\n${(an.how_to_remix || []).map((s) => `- ${s}`).join('\n')}`,
      meta.transcript?.text ? `**Transcript**\n> ${meta.transcript.text}` : '',
    ].filter(Boolean).join('\n\n');
    return { summary: `Hook: ${String(an.hook || '').slice(0, 120)}`, content: md };
  },
});

registerTool({
  name: 'create_video_cuts',
  label: 'Cut Into Clips',
  group: 'Video',
  picker: true,
  pickerDescription: 'Cut a long video into short ads',
  description: 'Cut Into Clips. Takes a long video (podcast, testimonial, founder talk; asset_id or URL), transcribes it, picks the strongest self-contained short cuts (default 3, each 8-30s, each opening on a hook line) and renders them as new videos with ffmpeg, optionally with burned-in captions. Free (local).',
  parameters: {
    type: 'object',
    properties: {
      asset_id: { type: 'string' }, url: { type: 'string' },
      count: { type: 'integer', minimum: 1, maximum: 6, description: 'Number of cuts (default 3).' },
      max_seconds: { type: 'integer', description: 'Longest cut in seconds (default 30).' },
      captions: { type: 'boolean', description: 'Burn in captions (default true).' },
      goal: { type: 'string', description: 'What the cuts should focus on (optional).' },
    },
  },
  async run(args, ctx) {
    const a = await sourceVideo(args, ctx);
    ctx.progress?.('Transcribing');
    const tr = await transcribeFile(assetFile(a.id));
    ctx.progress?.('Picking the strongest moments');
    const cuts = await planCuts(tr, tr.duration || a.duration || 0, { n: args.count || 3, maxLen: args.max_seconds || 30, goal: args.goal ? `Focus: ${args.goal}` : '' });
    if (!cuts.length) return 'No usable cuts found in that video.';
    const assets = [];
    for (const [i, c] of cuts.entries()) {
      ctx.progress?.(`Rendering cut ${i + 1} of ${cuts.length}`);
      const t = tmpDir('cut');
      try {
        await withSlot(async () => {
          const out = t.file('cut.mp4');
          await trim(assetFile(a.id), out, c.start, c.end);
          let final = out;
          if (args.captions !== false) {
            const words = tr.words.filter((w) => w.start >= c.start - 0.05 && w.end <= c.end + 0.1).map((w) => ({ ...w, start: +(w.start - c.start).toFixed(2), end: +(w.end - c.start).toFixed(2) }));
            if (words.length) { final = t.file('cap.mp4'); await burnCaptions(out, words, final, { style: 'bold' }); }
          }
          assets.push(await saveAssetFromFile(final, {
            brand_id: ctx.brandId || a.brand_id, product_id: a.product_id, role: 'generated', title: c.title || `Cut ${i + 1}`,
            prompt: c.hook || null, meta: { cut_of: a.id, cut: i + 1, start: c.start, end: c.end, hook: c.hook, why: c.why, source: 'agent', captions: args.captions !== false },
          }));
        });
      } finally { t.cleanup(); }
    }
    const lines = cuts.map((c, i) => `${i + 1}. **${c.title}** (${fmt(c.start)}–${fmt(c.end)}, ${Math.round(c.end - c.start)}s). Hook: "${c.hook}". ${c.why || ''}`);
    return { summary: `Made ${assets.length} cuts`, content: `Cuts from ${a.title || a.id}:\n${lines.join('\n')}`, assets };
  },
});

const fmtUsd = (n) => `$${Number(n || 0).toFixed(2)}`;
const said = (h) => (h.lines || []).map((l) => `${l.speaker ? `${l.speaker}: ` : ''}"${l.line}"`).join(' ');

/** Markdown of a Director plan for the chat: skills used, angle, proof, stories, hooks, script, review, shots, cost. */
export function planMarkdown(p) {
  const pl = p.plan || {};
  const st = pl.strategy || {};
  const out = [`## ${pl.title || p.title}`, `${pl.summary || ''}`.trim(), `Format: ${pl.options?.format || p.input?.format} · Style: ${(pl.options?.styles || []).join(', ')} · Director ${pl.version || ''} · ${pl.mode === 'skills' ? `Skills: ${(pl.skills || []).map((s) => s.name).join(', ')}` : 'Simple planner (no matching skills)'}`];
  if (st.angle) out.push(`**Angle.** Who: ${st.angle.who}. Promise: ${st.angle.promise}. Reason: ${st.angle.reason}. Not said: ${st.angle.not_said}.`);
  if (st.proof?.length) out.push(`**Proof**\n${st.proof.map((q) => `- "${q.quote}" (${[q.source, q.id].filter(Boolean).join(', ')})${q.verified ? '' : ' ⚠ not found word for word in the proof files'}`).join('\n')}`);
  if (st.stories?.length) out.push(`**Stories**\n${st.stories.map((s) => `- ${s.chosen ? '**Chosen:** ' : ''}${s.title}: ${s.logline}`).join('\n')}${st.chosen_why ? `\nWhy: ${st.chosen_why}` : ''}`);
  if (pl.hooks?.length) out.push(`**Hooks**\n${pl.hooks.map((h) => `${h.n}. ${h.opener ? `(${h.opener}) ` : ''}${said(h)}${h.on_screen_text ? ` [text: ${h.on_screen_text}]` : ''}`).join('\n')}`);
  if (pl.script?.length) out.push(`**Script**\n${pl.script.map((l) => `- ${l.line}`).join('\n')}`);
  const rv = st.review;
  if (rv?.fixes?.length) out.push(`**Review fixes (applied)**\n${rv.fixes.map((f) => `- ${f.fix}: "${f.before}" → "${f.after}"`).join('\n')}`);
  if (pl.flags?.length) out.push(`**Checks**\n${pl.flags.map((f) => `- ${f.where}: ${f.issue}`).join('\n')}`);
  out.push(`**Shots** (${(pl.shots || []).length})\n${(pl.shots || []).map((s) => `${s.n}. ${s.duration}s · ${s.description}`).join('\n')}`);
  const e = pl.estimate || estimatePlan(pl, p.input);
  out.push(`**Estimated cost to render:** about ${fmtUsd(e.usd)} (${e.clips} clips, ${e.seconds}s${e.images ? `, ${e.images} character sheets and location plates` : ''}${e.voice_usd ? ', voiceover' : ''}). Nothing has been rendered.`);
  return out.filter(Boolean).join('\n\n');
}

registerTool({
  name: 'video_director',
  label: 'Director',
  group: 'Video',
  picker: true,
  pickerDescription: 'Plan a multi-shot video ad with the brand\'s skills',
  description: 'Director: plans a multi-shot video ad (drama, story, song, creator-style, skeleton and more) and saves it on the Director page as a plan card for approval. When the brand has skills whose front matter lists the format or style, it runs them from start to finish: the angle, proof in buyers\' exact words, three stories, the script body then hooks (no product or claim in hooks), a review pass and the revised script, a realism check, then character sheets, location plates, voices and clip prompts. Planning uses only LLM calls (a few cents) and renders NOTHING. Use this whenever the user asks for a drama ad, story ad, song ad, skeleton ad or a multi-shot video. Show the returned plan and its estimated cost, then render only after the user says yes (render_director_video).',
  parameters: {
    type: 'object',
    properties: {
      prompt: { type: 'string', description: 'The brief: what the video is about, who it is for, any must-say lines (in double quotes), length.' },
      format: { type: 'string', enum: DIRECTOR_FORMATS.filter((f) => f.key !== 'new').map((f) => f.label), description: DIRECTOR_FORMATS.filter((f) => f.key !== 'new').map((f) => `${f.label}: ${f.desc}`).join(' ') },
      styles: { type: 'array', items: { type: 'string', enum: DIRECTOR_STYLES.filter((f) => f.key !== 'new').map((f) => f.label) }, description: 'One or more looks (default Auto).' },
      era: { type: 'string', enum: ERAS.map((e) => e.label) },
      language: { type: 'string', enum: ['Auto', ...LANGUAGES.on_camera, ...LANGUAGES.narrated] },
      hooks: { type: 'integer', minimum: 1, maximum: 10, description: 'Number of hook variants; each becomes its own ad when rendered. Omit for the default 3 hooks written, 1 rendered.' },
      hook_notes: { type: 'string', description: 'What the hooks should try.' },
      product_id: { type: 'string' },
      reference_ids: { type: 'array', items: { type: 'string' }, description: 'Image asset ids to attach to every shot.' },
      trace_url: { type: 'string', description: 'A video link to film again shot by shot (Remake).' },
      clone_url: { type: 'string', description: 'A video link whose footage and timing to keep (Clone).' },
      aspect_ratio: { type: 'string', enum: ['Adaptive', '9:16', '16:9', '1:1', '4:3', '3:4', '21:9'] },
      resolution: { type: 'string', enum: ['480p', '720p', '1080p'] },
      model: { type: 'string', enum: catalog('video').map((m) => m.id) },
      version: { type: 'string', enum: DIRECTOR_VERSIONS.map((v) => v.id), description: '2.3 (default): skills plus a separate review pass. 2.2: one pass. 2.1: simple planner, no skills.' },
    },
    required: ['prompt'],
  },
  async run(args, ctx) {
    ctx.progress?.('Planning with the brand\'s skills');
    const [p] = await createPlans({
      prompt: args.prompt, format: args.format || 'Auto', styles: args.styles?.length ? args.styles : ['Auto'], era: args.era || 'Auto', version: args.version,
      modifiers: { hooks: { on: !!args.hooks, count: args.hooks || 3, notes: args.hook_notes || '' }, meta_winners: false, language: args.language || 'Auto' },
      product_id: args.product_id || null, references: args.reference_ids || [], trace_url: args.trace_url, clone_url: args.clone_url,
      aspect_ratio: args.aspect_ratio || 'Adaptive', resolution: args.resolution || '720p', model: args.model || 'seedance-2', quantity: 1,
    }, ctx.brandId, { wait: true });
    const full = getProject(p.id);
    if (full.status === 'failed') return { summary: 'Planning failed', content: `The Director could not plan this video: ${full.error}` };
    return { summary: `Planned "${full.plan.title}" (${full.plan.shots.length} shots, about ${fmtUsd(full.plan.estimate?.usd)} to render)`, content: `${planMarkdown(full)}\n\nProject id: ${full.id}. The plan card is on the Director page (/director), where it can be edited and rendered.` };
  },
});

registerTool({
  name: 'render_director_video',
  label: 'Render Director video',
  group: 'Video',
  picker: false,
  description: 'Renders an approved Director plan (paid: video clips, character sheets, voiceover; the cost is in the plan). Only call after the user has seen the plan and its cost and said yes in this conversation. Returns at once; the video appears on the Director page when done.',
  parameters: { type: 'object', properties: { project_id: { type: 'string' } }, required: ['project_id'] },
  ask(args, ctx) {
    const p = getProject(args.project_id);
    if (ctx.unattended || !p?.plan?.shots?.length) return null;
    const e = estimatePlan(p.plan, p.input);
    return `Render "${p.plan.title}", ${e.clips} clips? About ${fmtUsd(e.usd)}.`;
  },
  async run(args) {
    const p = getProject(args.project_id);
    if (!p) return 'No Director project with that id.';
    if (!p.plan?.shots?.length) return 'That project has no plan yet.';
    if (['rendering', 'assembling'].includes(p.status)) return 'It is already rendering.';
    renderProject(p.id);
    const e = estimatePlan(p.plan, p.input);
    return { summary: 'Rendering started', content: `Rendering "${p.plan.title}": ${e.clips} clips, about ${fmtUsd(e.usd)}. It will appear on the Director page when done.` };
  },
});
