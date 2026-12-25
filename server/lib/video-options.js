// Option lists for the Director and the Videos page. Each option has a stable `key` (stored in saved
// projects and used in SKILL.md front matter `formats:` / `styles:`) and a display `label` that can change.
// Old saved values (labels or keys from earlier versions) still resolve through the lookups below.

export const slugOf = (label) => String(label || '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

const AUTO_FORMAT = 'Let the Director choose a format for your idea.';
const AUTO_STYLE = 'Let the Director choose a look for your idea.';

// ---------- Styles: [key, label, description] ----------

const STYLES = [
  ['phone-selfie', 'Phone Selfie', 'Handheld selfie video from a phone. Real skin, daylight and framing that is a little off.'],
  ['realism', 'Everyday Snapshot', 'Plain phone footage of ordinary life. Indoor light, real-looking people, no movie polish.'],
  ['realism-flash', 'Phone Flash', 'Phone footage with the flash on. Bright, a bit blown-out skin and mixed indoor light.'],
  ['documentary', 'Documentary', 'A calm, observational film look. Light from windows, muted natural colors and fine film grain.'],
  ['black-white', 'Black and White', 'No color at all. Rich blacks, soft grays, fine grain and a gentle dark edge around the frame.'],
  ['feature-film', 'Widescreen Movie', 'A big-screen movie look. Wide frames, soft oval background blur and a warm and cool color grade.'],
  ['90s-camcorder', 'Camcorder', 'Home video from an old camcorder. Soft focus, smeary colors and rooms from another decade.'],
  ['retro-vhs', 'VHS Tape', 'An old tape recording. A warm, soft picture with wobble, lines and noise.'],
  ['claymation', 'Clay Animation', 'Clay models moved one frame at a time. You can see thumbprints, and the motion is a bit choppy.'],
  ['toy-bricks', 'Toy Bricks', 'A world of plastic building bricks. Figures move in quick, jumpy stop-motion.'],
  ['paper', 'Paper Cut-out', 'Flat paper shapes stacked in layers, with clean edges and soft shadows. They move in small, careful steps.'],
  ['crochet', 'Knitted Yarn', 'A tiny world made of knitted and crocheted yarn, moved in stop-motion.'],
  ['puppet-stop-motion', 'Puppet Stop Motion', 'Handmade puppets on small model sets. Tactile, with a slightly spooky feel.'],
  ['fabric-stop-motion', 'Felt Puppets', 'Puppets sewn from felt and cloth, with visible stitches. Soft and fuzzy, with a light stop-motion shake.'],
  ['comic-book', 'Comic Book', 'Hand-inked comic panels with thick lines and dot shading. Every frame is a drawing, never a photo.'],
  ['3d-animated', '3D Animated', 'Looks like a big animated feature. Soft, rounded figures with large eyes, in warm and rich color.'],
  ['saturday-cartoon', 'Kids Cartoon', 'A bright TV cartoon with thick lines and bouncy, stretchy movement.'],
  ['2d-cartoon', 'Flat Cartoon', 'A simple 2D cartoon with bold lines and flat color. Minimal, dry animation for a grown-up audience.'],
  ['rubber-hose-cartoon', '1930s Cartoon', 'An early ink cartoon with bendy arms and legs. Everything bounces along to the beat.'],
  ['flat-vector', 'Vector Motion', 'Clean vector shapes in two colors, no outlines, with smooth sliding motion.'],
  ['web-cartoon', 'Sketchy Cartoon', 'A hand-drawn online cartoon with thin, shaky lines and soft pastel colors. The lines jiggle a little each frame.'],
];

// ---------- Formats: [key, label, description] ----------

const FORMATS = [
  ['selfie-talk', 'Selfie Talk', 'One person talks straight into a phone camera with lots of energy, as if filming in the car. It feels unplanned, and the story grabs attention before the product shows up.'],
  ['podcast', 'Podcast Clip', 'Two people chat at microphones in a studio and the product comes up on its own. It looks like a cut from a real episode.'],
  ['testimonial', 'Customer Story', 'A customer tells the camera what the product did for them. A simple interview setup in soft daylight.'],
  ['street-interview', 'Street Questions', 'A host with a microphone asks people in the street about the product and films how they react.'],
  ['paper-explainer', 'Paper Explainer', 'A voice explains the idea over moving paper collage. Cut-out shapes slide in and pop up as each point is made.'],
  ['narrated-video', 'Voiceover', 'An off-screen narrator talks over product close-ups and simple scenes. No one speaks on camera.'],
  ['forum-story', 'Forum Story', 'Finds Reddit threads about the problem you solve and tells a new story in that voice. The threads it used are listed.'],
  ['gossip-scoop', 'Gossip Scoop', 'Your product gets the tabloid treatment: loud headlines, a rumour and a reveal, all tongue in cheek.'],
  ['cinematic-story', 'Short Film', 'A small story shot like a movie, with slow camera moves and framed shots. The product sits inside the moment instead of being sold.'],
  ['drama-ad', 'Mini Drama', 'Characters face a real conflict that builds to an emotional turn. Natural acting, and the product is what settles the moment.'],
  ['story-product', 'Story First', 'Starts with an everyday moment people know, then brings in the product as the turn in the story.'],
  ['song-ad', 'Jingle', 'Someone performs a catchy tune about your product to camera, music video style.'],
  ['relatable-song-ad', 'Story Song', 'A song that tells a story. A familiar moment, a problem that gets out of hand, then the product fixes it and we end where we started, now solved.'],
  ['problem-solution', 'Problem and Fix', 'Show the problem clearly, then show the product solving it on screen.'],
  ['before-after', 'Before and After', 'The same person shown twice: once without the product and once with it. The contrast does the selling.'],
  ['unboxing-demo', 'Unboxing', 'A pair of hands opens the parcel, takes a close look at what is inside and tries it.'],
  ['skeleton', 'Skeleton', 'A narrated "what happens if you..." video. A 3D cartoon skeleton goes through stages that get bigger each time while a voice explains each one.'],
];
// Videos page only.
const VIDEO_ONLY_FORMATS = [
  ['songs', 'Song', 'An original track with lyrics about your product, over scenes that follow each line.'],
  ['music-video', 'Music Video', 'A performer sings and moves to a track in styled music-video shots, with the product placed in the scenes.'],
  ['whiteboard', 'Whiteboard', 'A hand draws the explanation on a whiteboard in quick marker strokes while a voice explains.'],
  ['inside-look-3d', 'Inside Look 3D', 'A lifelike 3D short that shows "what happens if" from inside the body or an object, with close-ups and a calm narrator.'],
];

const STYLE_BY_KEY = Object.fromEntries(STYLES.map(([k, l, d]) => [k, { label: l, desc: d }]));
const FORMAT_BY_KEY = Object.fromEntries([...FORMATS, ...VIDEO_ONLY_FORMATS].map(([k, l, d]) => [k, { label: l, desc: d }]));
const STYLE_DESC = Object.fromEntries(STYLES.map(([, l, d]) => [l, d]));
const FORMAT_DESC = Object.fromEntries([...FORMATS, ...VIDEO_ONLY_FORMATS].map(([, l, d]) => [l, d]));

const opt = (label, desc, extra = {}) => ({ label, key: slugOf(label), desc, ...extra });
const keyed = (key, map, extra = {}) => ({ label: map[key].label, key, desc: map[key].desc, ...extra });

// ---------- Director ----------

export const DIRECTOR_FORMATS = [
  opt('Auto', AUTO_FORMAT),
  opt('New', 'Describe a format of your own. The Director follows your description.', { custom: true }),
  ...FORMATS.map(([k]) => keyed(k, FORMAT_BY_KEY)),
];

export const DIRECTOR_STYLES = [
  opt('Auto', AUTO_STYLE),
  opt('New', 'Describe a look of your own. The Director follows your description.', { custom: true }),
  ...STYLES.map(([k]) => keyed(k, STYLE_BY_KEY)),
];

export const ERAS = [
  opt('Auto', 'The Director sets the period from your idea (usually today).'),
  opt('2020s', 'Today: current phones, cars, clothes and interiors.'),
  opt('2010s', 'The 2010s: early smartphones, skinny jeans, Instagram-filter colour, 2010s cars and shopfronts.'),
  opt('2000s', 'The 2000s: flip phones, digital point-and-shoot look, low-rise denim, CRT and early flat-screen TVs.'),
  opt('1990s', 'The 1990s: baggy clothes, landlines and pagers, boxy cars, wood-panel and pastel interiors.'),
  opt('1980s', 'The 1980s: big hair, bold colour, cassette players, wood-grain TVs and square cars.'),
  opt('1970s', 'The 1970s: flares, earth tones, shag carpet, rotary phones and warm faded film colour.'),
  opt('1960s', 'The 1960s: tailored suits and dresses, chrome diners, rounded cars and soft Kodachrome colour.'),
];

export const LANGUAGES = {
  auto: 'Auto',
  on_camera: ['Arabic', 'Chinese', 'English', 'Indonesian', 'Japanese', 'Korean', 'Malay', 'Portuguese', 'Spanish', 'Thai', 'Vietnamese'],
  narrated: ['Dutch', 'French', 'German', 'Italian'],
};
const ALL_LANGUAGES = ['Auto', ...LANGUAGES.on_camera, ...LANGUAGES.narrated];

/** Relative render cost per minute of finished video, with 720p as 1. */
export const RESOLUTIONS = [
  { id: '480p', label: '480p', minutes_per_minute: 0.42, hint: 'Costs less than 720p' },
  { id: '720p', label: '720p', minutes_per_minute: 1 },
  { id: '1080p', label: '1080p', minutes_per_minute: 2, hint: 'Costs about twice as much as 720p' },
];
export const minutesRate = (res) => RESOLUTIONS.find((r) => r.id === res)?.minutes_per_minute ?? 1;

export const DIRECTOR_VERSIONS = [
  { id: '2.3', label: 'Plan and Review', desc: 'Uses the brand\'s skills from start to finish. It writes the angle, proof, three story ideas, the script and hooks. Then a separate review pass checks the script and fixes it before the storyboard.', default: true },
  { id: '2.2', label: 'One Pass', desc: 'Uses the same skills, but writes the review notes together with the script in one step.' },
  { id: '2.1', label: 'Simple Planner', desc: 'Plans shots from the format and style alone. No skills.' },
];
export const DEFAULT_VERSION = '2.3';

export const ASPECT_RATIOS = ['Adaptive', '9:16', '16:9', '1:1', '4:3', '3:4', '21:9'];

export const DEFAULT_MODIFIERS = () => ({ hooks: { on: false, count: 3, notes: '', attachments: [] }, meta_winners: false, language: 'Auto' });

// ---------- Videos page ----------

export const VIDEO_ASPECTS = ASPECT_RATIOS;
export const VIDEO_STYLES = [
  opt('None', ''),
  ...STYLES.map(([k]) => keyed(k, STYLE_BY_KEY)),
];
export const VIDEO_FORMATS = [
  opt('None', ''),
  ...['songs', 'music-video', 'podcast', 'street-interview', 'testimonial', 'problem-solution', 'story-product', 'before-after', 'unboxing-demo', 'whiteboard', 'inside-look-3d']
    .map((k) => keyed(k, FORMAT_BY_KEY)),
];
export const VIDEO_SETTINGS = [
  { key: 'promptmax', label: 'Prompt Boost', default: true, desc: 'Turns your idea into a detailed prompt the video model can follow.' },
  { key: 'voices', label: 'Speech and Sound', default: true, desc: 'The video model adds spoken lines, lip sync and room sound.' },
  { key: 'better_pacing', label: 'Faster Pacing', default: false, desc: 'Quicker cuts. The hook hits in the first second and something new happens every one to three seconds.' },
];
export const VIDEO_LANGUAGES = [...LANGUAGES.on_camera, ...LANGUAGES.narrated];

// ---------- Lookups and old-value tolerance ----------

const byLabelOrKey = (list, v) => {
  const s = String(v ?? '').trim();
  if (!s) return null;
  return list.find((o) => o.label === s) || list.find((o) => o.key === slugOf(s)) || null;
};

// Values saved by earlier versions of the app.
// Old labels resolve through their slug (it is the key). These cover values that were renamed or merged.
const OLD_FORMATS = { 'hook + demo': 'auto', 'problem/solution': 'problem-solution', 'before/after': 'before-after', 'listicle': 'auto', 'founder story': 'testimonial', 'comparison': 'auto', 'drama': 'drama-ad', 'songs': 'song-ad', 'music video': 'song-ad', 'whiteboard': 'narrated-video' };
const OLD_STYLES = { 'ugc selfie': 'phone-selfie', 'cinematic': 'feature-film', 'street interview': null, 'podcast': null, 'studio product': null, 'unboxing': null, 'testimonial': null, 'skit': 'realism' };
const OLD_ERAS = { 'today': '2020s', '2010s phone footage': '2010s', '2000s camcorder': '2000s', '1990s vhs': '1990s', '1980s tv ad': '1980s', '1970s film': '1970s' };
const OLD_VIDEO_FORMATS = { 'hook + demo': 'none', 'problem/solution': 'problem-solution', 'before/after': 'before-after', 'listicle': 'none', 'founder story': 'testimonial', 'comparison': 'none' };

export function directorFormat(v) {
  const hit = byLabelOrKey(DIRECTOR_FORMATS, v);
  if (hit) return hit;
  const old = OLD_FORMATS[String(v ?? '').trim().toLowerCase()];
  return byLabelOrKey(DIRECTOR_FORMATS, old) || DIRECTOR_FORMATS[0];
}

/** Styles are multi-select. Accepts a string (old projects) or an array; returns labels, ['Auto'] when empty. */
export function directorStyles(v) {
  const arr = Array.isArray(v) ? v : v ? [v] : [];
  const out = [];
  for (const x of arr) {
    let hit = byLabelOrKey(DIRECTOR_STYLES, x);
    if (!hit) { const old = OLD_STYLES[String(x).trim().toLowerCase()]; hit = old ? byLabelOrKey(DIRECTOR_STYLES, old) : null; }
    if (hit && !out.includes(hit.label)) out.push(hit.label);
  }
  const real = out.filter((l) => l !== 'Auto');
  return real.length ? real : ['Auto'];
}

export function directorEra(v) {
  const hit = byLabelOrKey(ERAS, v) || byLabelOrKey(ERAS, OLD_ERAS[String(v ?? '').trim().toLowerCase()]);
  return hit ? hit.label : 'Auto';
}

export function language(v) {
  const s = String(v ?? '').trim().toLowerCase();
  return ALL_LANGUAGES.find((l) => l.toLowerCase() === s) || 'Auto';
}

/**
 * Modifiers object {hooks:{on,count,notes,attachments}, meta_winners, language}. Old projects stored an
 * array of strings ("Native dialogue", "No people", ...); those are kept as `legacy` so their prompts still work.
 */
export function normalizeModifiers(v, lang) {
  const d = DEFAULT_MODIFIERS();
  if (Array.isArray(v)) return { ...d, language: language(lang), legacy: v.filter((x) => typeof x === 'string' && x !== 'Off') };
  const m = v && typeof v === 'object' ? v : {};
  const h = m.hooks && typeof m.hooks === 'object' ? m.hooks : {};
  return {
    hooks: { on: !!h.on, count: Math.max(1, Math.min(10, Math.round(Number(h.count) || 3))), notes: String(h.notes || '').slice(0, 2000), attachments: Array.isArray(h.attachments) ? h.attachments.filter((x) => typeof x === 'string').slice(0, 6) : [] },
    meta_winners: !!m.meta_winners,
    language: language(m.language ?? lang),
    ...(Array.isArray(m.legacy) && m.legacy.length ? { legacy: m.legacy } : {}),
  };
}

export function directorVersion(v) {
  const s = String(v ?? '').trim();
  const num = /(\d+\.\d+)/.exec(s)?.[1];
  return DIRECTOR_VERSIONS.find((x) => x.id === s || x.id === num || x.label.toLowerCase() === s.toLowerCase())?.id || DEFAULT_VERSION;
}

export function videoStyle(v) {
  const hit = byLabelOrKey(VIDEO_STYLES, v);
  if (hit) return hit;
  const old = OLD_STYLES[String(v ?? '').trim().toLowerCase()];
  return byLabelOrKey(VIDEO_STYLES, old) || VIDEO_STYLES[0];
}
export function videoFormat(v) {
  return byLabelOrKey(VIDEO_FORMATS, v) || byLabelOrKey(VIDEO_FORMATS, OLD_VIDEO_FORMATS[String(v ?? '').trim().toLowerCase()]) || VIDEO_FORMATS[0];
}

export const styleDesc = (label) => STYLE_DESC[label] || '';
export const formatDesc = (label) => FORMAT_DESC[label] || '';
/** Stable key of a Director style label (or old label); null when unknown. */
export const styleKey = (label) => byLabelOrKey(DIRECTOR_STYLES, label)?.key || null;

/** Full option payload for GET /api/director/options. */
export function directorOptionLists() {
  return { formats: DIRECTOR_FORMATS, styles: DIRECTOR_STYLES, eras: ERAS, languages: LANGUAGES, resolutions: RESOLUTIONS, versions: DIRECTOR_VERSIONS, aspect_ratios: ASPECT_RATIOS, default_modifiers: DEFAULT_MODIFIERS() };
}
export function videoOptionLists() {
  return { aspect_ratios: VIDEO_ASPECTS, styles: VIDEO_STYLES, formats: VIDEO_FORMATS, settings: VIDEO_SETTINGS, languages: VIDEO_LANGUAGES, resolutions: RESOLUTIONS };
}
