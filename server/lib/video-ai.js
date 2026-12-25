// LLM steps for video: prompt rewriting (Seedance-style shot prompts), video analysis, cut picking,
// and the Director shot plan.
import fs from 'node:fs';
import { completeJson as completeJsonOnce } from './llm.js';

// One retry: long JSON replies are occasionally cut off.
const completeJson = async (prompt, opts) => { try { return await completeJsonOnce(prompt, opts); } catch { return completeJsonOnce(prompt, opts); } };
import { config } from './env.js';
import { SCRIPT_CRAFT } from './copywriting.js';
import { keyframes, tmpDir, probeVideo } from './video-ffmpeg.js';
import { transcribeFile } from './video-whisper.js';
import { catalog } from './jobs.js';

import { DIRECTOR_FORMATS, DIRECTOR_STYLES, ERAS, styleDesc, formatDesc, videoStyle, videoFormat } from './video-options.js';

export function videoModel(id) {
  const list = catalog('video');
  return list.find((m) => m.id === id) || list.find((m) => m.default) || list[0];
}
export function clampDuration(model, d) {
  const m = videoModel(model);
  return Math.max(m?.min || 4, Math.min(m?.max || 15, Math.round(Number(d) || 8)));
}

/** Pulls quoted lines / "VO:" lines out of a prompt so a script survives rewriting. */
export function spokenScript(prompt) {
  const quoted = [...String(prompt).matchAll(/["“]([^"”]{6,})["”]/g)].map((m) => m[1]);
  const vo = [...String(prompt).matchAll(/(?:^|\n)\s*(?:VO|Voiceover|Script|Says?)\s*[:\-]\s*(.+)/gi)].map((m) => m[1]);
  return [...quoted, ...vo].join(' ').trim();
}

/** Seconds a script takes when read at a natural pace (about 2.6 words a second) plus a beat at each end. */
export function autoDuration(prompt, model) {
  const script = spokenScript(prompt);
  const words = script ? script.split(/\s+/).length : 0;
  const secs = words ? words / 2.6 + 1.5 : 8;
  return clampDuration(model, secs);
}

export const SHOT_RULES = `How to write a model-ready video prompt (Seedance 2 style):
- One continuous shot or a tight sequence; real-time pace; one action arc per prompt.
- Open with format and look: aspect ratio, duration, shot type, capture device (e.g. "iPhone handheld" for UGC, or a stable tripod for studio).
- Subject: who they are (age, look, wardrobe), expression, what each hand is doing.
- Action beat by beat with rough timings, e.g. [0:00-0:03] ... [0:03-0:08] ...
- Camera: position, framing and movement in plain words.
- Light: the actual source and direction (window light from the left, overhead kitchen light...).
- Setting: what is in the background and what is NOT there.
- Product fidelity: if a product reference image is attached, say "the product from the reference image" and describe its real packaging, label, colours and size; it must match exactly, label readable, no invented text.
- Audio: voice character (age, gender, tone), room tone matching the place, and the exact spoken lines in quotes. Keep any script the user wrote word for word.
- Never add on-screen text, captions, logos or watermarks unless asked.
- 120-220 words. Plain prose, no markdown.`;

/**
 * Rewrites a user's idea into `count` distinct model-ready shot prompts. Falls back to the raw prompt on failure.
 * style/format are Videos-page labels (video-options.js); language, betterPacing and sound come from Settings.
 */
export async function rewritePrompt({ prompt, style = 'None', format = 'None', duration, aspect_ratio = '9:16', product = null, hasReference = false, count = 1, sound = true, language = 'English', betterPacing = false }) {
  const script = spokenScript(prompt);
  const st = videoStyle(style), fm = videoFormat(format);
  const lines = [
    `User request: ${prompt}`,
    `Aspect ratio ${aspect_ratio}. Duration ${duration} seconds. Native audio ${sound ? 'on (the model generates voices, lipsync and room tone)' : 'off (no dialogue, no voices)'}.`,
    st.desc ? `Style: ${st.label}. ${st.desc}` : '',
    fm.desc ? `Format: ${fm.label}. ${fm.desc}` : '',
    sound && language && language !== 'Auto' ? `Spoken language: ${language}. Write every spoken line in ${language}.` : '',
    betterPacing ? 'Pacing: the hook lands in the first second; something new happens every 1 to 3 seconds (a cut, an angle change or a completed action); no dead air at the start or end.' : '',
    product ? `Product: ${product.name}. ${product.description || ''} ${product.benefits?.length ? 'Benefits: ' + product.benefits.slice(0, 5).join('; ') : ''}` : '',
    hasReference ? 'A reference image is attached (product hero or user reference). The video must show the exact product from it.' : '',
    script ? `Spoken script to keep word for word: "${script}"` : '',
  ].filter(Boolean).join('\n');
  try {
    const j = await completeJson(`${SHOT_RULES}

${lines}

Write ${count} distinct prompt${count > 1 ? 's (different people, places or angles; same script)' : ''} that fit ${duration} seconds when read at a natural pace. Also write a short title (max 6 words) for each.
Return {"videos":[{"title": string, "prompt": string}]}`, { system: 'You are a senior video director who writes prompts for AI video models (Seedance, Kling, Veo).', maxTokens: 3000 });
    const vids = (j.videos || []).filter((v) => v?.prompt);
    if (vids.length) return Array.from({ length: count }, (_, i) => vids[i % vids.length]);
  } catch (e) {
    console.warn('[videos] prompt rewrite failed, using raw prompt:', e.message);
  }
  return Array.from({ length: count }, () => ({ title: prompt.slice(0, 40), prompt: rawPrompt({ prompt, style, format, hasReference }) }));
}

/** Prompt Boost off (or the rewrite failed): the user's words plus the style and format descriptions. */
export function rawPrompt({ prompt, style, format, hasReference }) {
  return [prompt, videoStyle(style).desc, videoFormat(format).desc, hasReference ? 'Show the exact product from the reference image.' : ''].filter(Boolean).join(' ');
}

const toDataUrl = (file) => `data:image/jpeg;base64,${fs.readFileSync(file).toString('base64')}`;

/**
 * Keyframes + transcript + vision → structured breakdown.
 * Returns { duration, transcript, frames:[{t}], analysis:{hook, structure, shot_list:[{t, description, on_screen_text, purpose}], why_it_works, how_to_remix, style, format} }.
 */
export async function analyzeVideo(file, { brand = null, goal = '', transcript = null, frames = 8, keepFramesDir = null } = {}) {
  const info = await probeVideo(file);
  const t = tmpDir('an');
  try {
    const kfs = await keyframes(file, keepFramesDir || t.dir, { max: frames, width: 448 });
    const tr = transcript || await transcribeFile(file).catch(() => ({ text: '', sentences: [] }));
    const timed = (tr.sentences || []).map((s) => `[${s.start.toFixed(1)}-${s.end.toFixed(1)}] ${s.text}`).join('\n');
    const analysis = await completeJson(`You are a direct-response creative strategist. Break down this ${info.duration.toFixed(1)}s video ad (${info.width}x${info.height}).
The ${kfs.length} images are keyframes at these times (seconds): ${kfs.map((k) => k.t).join(', ')}.
Transcript with timings:
${timed || '(no speech)'}
${brand ? `The viewer's brand is ${brand.name}${brand.description ? ` (${brand.description})` : ''}; suggest remixes for it.` : ''}
${goal ? `Goal: ${goal}` : ''}

Return JSON:
{"hook": string (what happens in the first 3 seconds and why it stops the scroll),
 "structure": string[] (beats in order, e.g. "Hook 0-3s: ..."),
 "shot_list": [{"t": number (start seconds), "end": number, "description": string (subject, action, camera, setting, light), "on_screen_text": string|null, "purpose": string}],
 "style": string (one of: ${DIRECTOR_STYLES.slice(2).map((x) => x.label).join(', ')}), "format": string (one of: ${DIRECTOR_FORMATS.slice(2).map((x) => x.label).join(', ')}),
 "people": string, "locations": string, "voice": string (who speaks, tone), "pacing": string,
 "why_it_works": string[], "how_to_remix": string[] (3-5 concrete remix ideas)}`, { images: kfs.map((k) => toDataUrl(k.file)), model: config.visionModel(), maxTokens: 4000 });
    return { duration: info.duration, width: info.width, height: info.height, transcript: tr, frames: kfs.map((k) => ({ t: k.t, file: k.file })), analysis };
  } finally { if (!keepFramesDir) t.cleanup(); }
}

/** Picks `n` self-contained short cuts from a transcript. Returns [{title, start, end, hook, why}]. */
export async function planCuts(transcript, duration, { n = 3, minLen = 8, maxLen = 30, goal = '' } = {}) {
  const timed = (transcript.sentences || []).map((s) => `[${s.start.toFixed(2)}-${s.end.toFixed(2)}] ${s.text}`).join('\n');
  if (!timed) throw new Error('The video has no speech to cut from.');
  const ask = () => completeJson(`Pick ${n} short, self-contained cuts from this ${duration.toFixed(0)}s video for paid social. Each cut must start on a strong hook line, make sense alone, and be ${minLen}-${maxLen} seconds. Use sentence boundaries from the timings. Cuts may overlap only if needed. ${goal}
Transcript:
${timed}

Return {"cuts":[{"title": string (max 6 words), "start": number, "end": number, "hook": string (the opening line), "why": string (one sentence)}]}`, { maxTokens: 6000 });
  const j = await ask();
  return (j.cuts || []).slice(0, n).map((c) => ({ ...c, start: Math.max(0, Number(c.start) || 0), end: Math.min(duration, Number(c.end) || duration) })).filter((c) => c.end - c.start >= 2);
}

/**
 * Simple Director plan (no skills). Returns {title, summary, script:[{shot, line}], voice:{voice_id, direction},
 * shots:[{n, duration, description, prompt, kit_refs, shows_product, on_screen_text}], captions, hooks}.
 * format/styles/era are option labels; their descriptions go into the prompt.
 */
export async function directorPlan({ prompt, product = null, kit = [], reference = null, format = 'Auto', formatDesc: fDesc = null, styles = ['Auto'], styleCustom = '', era = 'Auto', modifiers = {}, aspect_ratio = '9:16', model = 'seedance-2', voices = [], mode = null }) {
  const m = videoModel(model);
  const kitLines = kit.map((a) => `- ${a.id} [${a.meta?.kit_kind || a.role}] ${a.title || ''}${a.meta?.description ? `: ${a.meta.description}` : ''}`).join('\n');
  const ref = reference ? `\nReference video to ${mode === 'clone' ? 'clone (keep its footage idea and timing; swap in a new person and our product)' : 'trace (keep the order and length of every shot, but cast someone else, use another location and show our product)'}:
Duration ${reference.duration?.toFixed?.(1)}s. Transcript: ${reference.transcript?.text || '(none)'}
Hook: ${reference.analysis?.hook || ''}
Shots:
${(reference.analysis?.shot_list || []).map((s) => `- ${s.t}s-${s.end}s: ${s.description}${s.on_screen_text ? ` [text: ${s.on_screen_text}]` : ''}`).join('\n')}` : '';
  const styleList = (Array.isArray(styles) ? styles : [styles]).filter(Boolean);
  const styleText = styleList.includes('Auto') || !styleList.length ? 'Auto (pick the look that fits the idea)' : styleList.map((s) => (s === 'New' ? `custom: ${styleCustom || 'not described'}` : `${s} (${styleDesc(s)})`)).join(' + ');
  const eraText = era && era !== 'Auto' ? `${era}: ${ERAS.find((e) => e.label === era)?.desc || ''}` : 'Auto';
  const legacy = Array.isArray(modifiers) ? modifiers : modifiers.legacy || [];
  const lang = modifiers.language && modifiers.language !== 'Auto' ? modifiers.language : null;
  const hooks = modifiers.hooks?.on ? modifiers.hooks : null;
  const j = await completeJson(`Plan a short-form video ad as a shot list for an AI video model (${m.label}, ${m.min}-${m.max}s per shot, references allowed: ${m.refs}).

Brief: ${prompt || '(none: build from the reference and product)'}
${product ? `Product: ${product.name}. ${product.description || ''}\nFacts you may claim: ${(product.facts || []).map((f) => `${f.label}: ${f.value}`).join('; ') || 'none listed'}\nBenefits: ${(product.benefits || []).join('; ')}\nProduct hero image asset: ${product.hero_asset_id || 'none'}` : 'No product selected.'}
Format: ${format}${fDesc || formatDesc(format) ? `. ${fDesc || formatDesc(format)}` : ''}
Style: ${styleText}. Era: ${eraText}. Aspect ratio: ${aspect_ratio}.${legacy.length ? ` Modifiers: ${legacy.join(', ')}.` : ''}
${lang ? `Language: ${lang}. Every spoken line is in ${lang}.` : ''}
Kit assets you can reference by id (people, locations, props, products):
${kitLines || '(none)'}
Voices available: ${voices.map((v) => `${v.id} (${v.name}, ${v.desc})`).join('; ')}
${ref}

${SHOT_RULES}

Rules:
- 3 to 6 shots; total 15-30 seconds unless the reference is longer. Each shot ${m.min}-${m.max}s.
- The voiceover script is read over the whole cut; write it as lines that match the shots. No hype words, no em or en dashes; claims only from the facts. Follow the script guide at the end.
- Each shot prompt must stand alone (the model sees one shot at a time): repeat the person's look, wardrobe and setting in every shot so they stay consistent. No dialogue in shot prompts (the voiceover is added later) unless a modifier asks for native dialogue.
- kit_refs: asset ids from the kit to attach to that shot (person, location, prop). The product hero is attached automatically to shots that show the product (set shows_product true).
${hooks ? `- Hooks: shot 1 is hook 1. Also write ${hooks.count - 1} alternative opening shots in "hooks" (same shot shape plus "line", the hook's spoken or on-screen words). Each opens a different way and cuts into shot 2. No product, brand or claim in a hook.${hooks.notes ? ` Notes for the hooks: ${hooks.notes}` : ''}` : ''}

${SCRIPT_CRAFT}

Return {"title": string, "summary": string, "script": [{"shot": number, "line": string}], "voice": {"voice_id": string, "direction": string}, "shots": [{"n": number, "duration": number, "description": string, "prompt": string, "kit_refs": string[], "shows_product": boolean, "on_screen_text": string|null}], "captions": boolean${hooks ? ', "hooks": [{"line": string, "opener": string, "shot": {same shot shape}}]' : ''}}`, { model: config.chatModel(), system: 'You are a senior direct-response video director.', maxTokens: 6000 });
  const shot = (s, i) => ({
    n: i + 1, duration: clampDuration(model, s.duration), description: s.description || '', prompt: s.prompt || s.description || '',
    kit_refs: (s.kit_refs || []).filter((x) => kit.some((k) => k.id === x)), shows_product: s.shows_product !== false, on_screen_text: s.on_screen_text || null,
    status: 'planned',
  });
  const shots = (j.shots || []).map(shot);
  return {
    title: j.title || (prompt || 'Director video').slice(0, 50), summary: j.summary || '',
    script: (j.script || []).map((l) => ({ shot: Number(l.shot) || null, line: String(l.line || '') })).filter((l) => l.line),
    voice: { voice_id: voices.some((v) => v.id === j.voice?.voice_id) ? j.voice.voice_id : voices[0]?.id, direction: j.voice?.direction || '' },
    native_dialogue: legacy.includes('Native dialogue'),
    shots, captions: j.captions !== false,
    hooks: hooks ? [
      { n: 1, opener: 'Main opening', lines: (j.script || []).filter((l) => Number(l.shot) === 1).map((l) => ({ speaker: '', line: String(l.line || '') })), on_screen_text: shots[0]?.on_screen_text || null, shots: null },
      ...(j.hooks || []).slice(0, hooks.count - 1).map((h, i) => ({ n: i + 2, opener: h.opener || '', lines: h.line ? [{ speaker: '', line: h.line }] : [], on_screen_text: h.shot?.on_screen_text || null, shots: h.shot ? [shot(h.shot, 0)] : [] })),
    ] : [],
  };
}
