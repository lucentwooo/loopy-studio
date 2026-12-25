// Product page (PDP) templates. Each one is a distinct layout, not a reskin: buy-box-first, founder letter,
// gift unlocks, candy gummies, long-form chapters, membership home, offer cards, story-then-packs,
// pro-vs-home device, proof wall, tasting box with add-on, and study results. See kit.js for helpers.
// Sample copy uses made-up products and is replaced on every real build.

import { SANS, SERIF, pouch, initials, doc } from './kit.js';

const ROUND = `ui-rounded,"SF Pro Rounded","Arial Rounded MT Bold",${SANS}`;
const S5 = '★★★★★';

// ---------------------------------------------------------------- Shared illustrations (inline SVG)
const PATHS = {
  check: '<path d="M5 12.5l4.5 4.5L19 7"/>',
  truck: '<path d="M2 6h12v10H2zM14 10h4.5l3.5 3.5V16h-8"/><circle cx="6" cy="17.5" r="2"/><circle cx="18" cy="17.5" r="2"/>',
  shield: '<path d="M12 3l8 3v6c0 4.5-3.4 8-8 9-4.6-1-8-4.5-8-9V6z"/><path d="M8.5 12l2.5 2.5 4.5-5"/>',
  leaf: '<path d="M5 19c0-9 6-14 15-14 0 9-5 15-14 15"/><path d="M5 19l8-8"/>',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  drop: '<path d="M12 3s6 6.5 6 11a6 6 0 01-12 0c0-4.5 6-11 6-11z"/>',
  gift: '<path d="M4 11h16v9H4zM3 7h18v4H3zM12 7v13"/><path d="M12 7C10 3 6 3 6 5.5S12 7 12 7zm0 0c2-4 6-4 6-1.5S12 7 12 7z"/>',
  lock: '<rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V8a4 4 0 018 0v3"/>',
  refresh: '<path d="M20 11a8 8 0 10-2.3 5.7"/><path d="M20 4v7h-7"/>',
  spark: '<path d="M12 3v5M12 16v5M3 12h5M16 12h5M6 6l3 3M15 15l3 3M6 18l3-3M15 9l3-3"/>',
  cart: '<path d="M3 4h2.5l2.2 11h10.8L21 8H7"/><circle cx="9" cy="20" r="1.4"/><circle cx="18" cy="20" r="1.4"/>',
  user: '<circle cx="12" cy="8" r="4"/><path d="M4 21c1-4.5 4.5-6.5 8-6.5s7 2 8 6.5"/>',
  heart: '<path d="M12 20s-7.5-4.6-7.5-10A4.3 4.3 0 0112 7.3 4.3 4.3 0 0119.5 10c0 5.4-7.5 10-7.5 10z"/>',
  pause: '<rect x="6" y="5" width="4" height="14" rx="1"/><rect x="14" y="5" width="4" height="14" rx="1"/>',
};
const icon = (n, s = 22) => `<svg width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${PATHS[n]}</svg>`;

/** Round tub with lid (study results). */
const tub = (c1, c2, label = 'ARBOR', sub = 'DAILY GREENS', serv = '60 SERVINGS') => `<svg viewBox="0 0 220 250" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Product"><defs><linearGradient id="t${c1.slice(1)}" x1="0" x2="1"><stop offset="0" stop-color="${c1}"/><stop offset=".55" stop-color="${c2}"/><stop offset="1" stop-color="${c1}"/></linearGradient></defs><ellipse cx="110" cy="238" rx="84" ry="9" fill="#0000001a"/><path d="M40 62h140l-8 160q-1 12-14 12H62q-13 0-14-12z" fill="url(#t${c1.slice(1)})"/><rect x="32" y="34" width="156" height="34" rx="8" fill="${c2}"/><rect x="32" y="34" width="156" height="8" rx="4" fill="#ffffff35"/><rect x="58" y="102" width="104" height="88" rx="8" fill="#fff"/><text x="110" y="138" text-anchor="middle" font-family="Arial,sans-serif" font-weight="800" font-size="21" fill="${c2}">${label}</text><text x="110" y="157" text-anchor="middle" font-family="Arial,sans-serif" font-weight="600" font-size="9.5" letter-spacing="2" fill="${c2}">${sub}</text><text x="110" y="176" text-anchor="middle" font-family="Arial,sans-serif" font-size="8" fill="#777">${serv}</text></svg>`;

/** Glass of greens (how-it-works steps). */
const glass = (fill = '#9cc77a', spoon = false) => `<svg viewBox="0 0 120 150" xmlns="http://www.w3.org/2000/svg" aria-hidden="true"><ellipse cx="60" cy="146" rx="40" ry="4" fill="#0000001a"/>${spoon ? '<path d="M78 6l-22 96" stroke="#b7bcc2" stroke-width="5" stroke-linecap="round"/>' : ''}<path d="M22 22h76l-8 114q-1 8-9 8H39q-8 0-9-8z" fill="#ffffffd9" stroke="#cfd6da" stroke-width="3"/><path d="M27.5 58h65l-6 76q-.5 5-6 5H39.5q-5.5 0-6-5z" fill="${fill}"/><circle cx="48" cy="90" r="3" fill="#fff" opacity=".6"/><circle cx="70" cy="112" r="2.5" fill="#fff" opacity=".6"/><circle cx="62" cy="76" r="2" fill="#fff" opacity=".6"/><path d="M33 30l-3 100" stroke="#fff" stroke-width="4" opacity=".7" stroke-linecap="round"/></svg>`;

/** Product facts label panel (gallery shot). */
const facts = (ink = '#1c1714') => `<svg viewBox="0 0 200 250" xmlns="http://www.w3.org/2000/svg" aria-hidden="true"><rect x="10" y="10" width="180" height="230" rx="8" fill="#fff" stroke="${ink}" stroke-width="2"/><text x="24" y="40" font-family="Arial,sans-serif" font-weight="900" font-size="17" fill="${ink}">Product facts</text><rect x="24" y="50" width="152" height="5" fill="${ink}"/>${[0, 1, 2, 3, 4, 5, 6, 7].map((i) => `<rect x="24" y="${70 + i * 20}" width="${70 + ((i * 37) % 50)}" height="6" rx="3" fill="#c9c2b8"/><rect x="${150 - ((i * 13) % 20)}" y="${70 + i * 20}" width="${26 + ((i * 13) % 20)}" height="6" rx="3" fill="#c9c2b8"/><rect x="24" y="${82 + i * 20}" width="152" height="1" fill="#e4ded5"/>`).join('')}</svg>`;

/** Gummy bear (x,y centre). */
const bear = (x, y, c, r = 0, s = 1) => `<g transform="translate(${x} ${y}) rotate(${r}) scale(${s})"><g fill="${c}"><circle cy="-14" r="9"/><circle cx="-7" cy="-21" r="4"/><circle cx="7" cy="-21" r="4"/><ellipse cy="4" rx="11.5" ry="13"/><circle cx="-11" cy="-3" r="4.5"/><circle cx="11" cy="-3" r="4.5"/><circle cx="-8" cy="15" r="5"/><circle cx="8" cy="15" r="5"/></g><ellipse cx="-3.5" cy="-1" rx="3" ry="6" fill="#fff" opacity=".4"/><circle cx="-3" cy="-16" r="2" fill="#fff" opacity=".45"/></g>`;
const BEARS = ['#ff4d8d', '#ffc531', '#59d6a8', '#ff8a3d', '#a36bff'];
/** Gummy jar. */
const jar = (lid = '#ff4d8d', label = 'BOPPLE', id = 'a') => `<svg viewBox="0 0 220 270" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Gummies jar"><ellipse cx="110" cy="258" rx="86" ry="9" fill="#00000020"/><path d="M38 84q0-16 16-16h112q16 0 16 16v146q0 24-24 24H62q-24 0-24-24z" fill="#fff1f6"/>${[[70, 100, 0, -20], [112, 96, 1, 15], [150, 104, 2, -8], [64, 226, 3, 12], [108, 230, 4, -14], [152, 224, 0, 22], [72, 160, 2, 0], [150, 166, 1, 0]].map(([x, y, c, r]) => bear(x, y, BEARS[(c + id.length) % 5], r, 1.15)).join('')}<path d="M38 84q0-16 16-16h112q16 0 16 16v146q0 24-24 24H62q-24 0-24-24z" fill="#ffffff40" stroke="#fff" stroke-width="3"/><path d="M52 92v120" stroke="#fff" stroke-width="6" stroke-linecap="round" opacity=".7"/><rect x="44" y="22" width="132" height="50" rx="14" fill="${lid}"/>${[60, 76, 92, 108, 124, 140, 156].map((x) => `<rect x="${x}" y="28" width="5" height="38" rx="2.5" fill="#00000014"/>`).join('')}<rect x="50" y="124" width="120" height="84" rx="14" fill="#2b1747"/><text x="110" y="158" text-anchor="middle" font-family="Arial Rounded MT Bold,Arial,sans-serif" font-weight="900" font-size="21" fill="#fff">${label}</text><text x="110" y="177" text-anchor="middle" font-family="Arial,sans-serif" font-weight="700" font-size="8" letter-spacing="1.2" fill="#ffc531">GREENS GUMMIES</text><text x="110" y="194" text-anchor="middle" font-family="Arial,sans-serif" font-size="7.5" letter-spacing=".6" fill="#d9cdf0">60 GUMMIES</text></svg>`;

/** Handheld LED device. */
const wand = (id = 'w') => {
  const leds = [[0, 0], ...[0, 1, 2, 3, 4, 5].map((i) => [15 * Math.cos(i * 1.047), 15 * Math.sin(i * 1.047)]), ...[0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11].map((i) => [30 * Math.cos(i * 0.5236 + 0.26), 30 * Math.sin(i * 0.5236 + 0.26)])]
    .map(([x, y]) => `<circle cx="${(110 + x).toFixed(1)}" cy="${(92 + y).toFixed(1)}" r="4.2" fill="#ff7b63"/><circle cx="${(110 + x).toFixed(1)}" cy="${(92 + y).toFixed(1)}" r="1.6" fill="#ffd9cf"/>`).join('');
  return `<svg viewBox="0 0 220 320" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="LED device"><defs><radialGradient id="${id}g"><stop offset="0" stop-color="#ff8a73" stop-opacity=".7"/><stop offset=".55" stop-color="#ff8a73" stop-opacity=".14"/><stop offset="1" stop-color="#ff8a73" stop-opacity="0"/></radialGradient><linearGradient id="${id}b" x1="0" x2="1"><stop offset="0" stop-color="#f7e9e1"/><stop offset=".5" stop-color="#e8cdbf"/><stop offset="1" stop-color="#c9a493"/></linearGradient></defs><circle cx="110" cy="92" r="104" fill="url(#${id}g)"/><ellipse cx="110" cy="308" rx="40" ry="6" fill="#00000040"/><rect x="86" y="128" width="48" height="176" rx="24" fill="url(#${id}b)"/><circle cx="110" cy="92" r="60" fill="url(#${id}b)"/><circle cx="110" cy="92" r="46" fill="#24191c"/>${leds}<circle cx="110" cy="196" r="10" fill="none" stroke="#a9826f" stroke-width="2.2"/><path d="M110 190v6" stroke="#a9826f" stroke-width="2.2" stroke-linecap="round"/><rect x="102" y="236" width="16" height="3" rx="1.5" fill="#a9826f"/><text x="110" y="276" text-anchor="middle" font-family="Arial,sans-serif" font-size="8" letter-spacing="2.5" fill="#9b7766">LUMEN</text></svg>`;
};

/** Coffee bag. */
const bag = (c, name, sub = '60 G · SINGLE ORIGIN') => `<svg viewBox="0 0 120 170" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="${name}"><ellipse cx="60" cy="164" rx="46" ry="5" fill="#00000020"/><path d="M16 32h88l4 126q-48 7-96 0z" fill="${c}"/><path d="M16 32l8-22h72l8 22z" fill="${c}"/><path d="M16 32l8-22h72l8 22z" fill="#ffffff26"/><rect x="16" y="30" width="88" height="5" fill="#00000026"/><circle cx="60" cy="48" r="5" fill="#00000030"/><rect x="26" y="66" width="68" height="62" rx="4" fill="#fffaf2"/><text x="60" y="92" text-anchor="middle" font-family="Georgia,serif" font-weight="700" font-size="13" fill="#2a1d14">${name}</text><rect x="44" y="99" width="32" height="1.2" fill="#2a1d14"/><text x="60" y="114" text-anchor="middle" font-family="Arial,sans-serif" font-size="5.2" letter-spacing=".3" fill="#6e5a4a">${sub}</text></svg>`;
const ORIGINS = [['#c0532b', 'Huila'], ['#2f5d50', 'Sidama'], ['#d9a441', 'Cerrado'], ['#5b3a6e', 'Nyeri']];
/** Open tasting box with four bags. */
const tastingBox = () => `<svg viewBox="0 0 320 280" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Tasting box"><ellipse cx="160" cy="266" rx="140" ry="10" fill="#00000022"/><path d="M30 110l40-36h180l40 36z" fill="#b98a5e"/>${ORIGINS.map(([c, n], i) => `<svg x="${46 + i * 58}" y="${30 + (i % 2) * 14}" width="76" height="108" viewBox="0 0 120 170">${bag(c, n).replace(/^<svg[^>]*>|<\/svg>$/g, '')}</svg>`).join('')}<path d="M30 110h260v136q0 14-14 14H44q-14 0-14-14z" fill="#d4a373"/><path d="M30 110h260v14H30z" fill="#00000018"/><rect x="84" y="160" width="152" height="62" rx="6" fill="#fffaf2"/><text x="160" y="188" text-anchor="middle" font-family="Georgia,serif" font-weight="700" font-size="17" fill="#2a1d14">Ridgeline</text><text x="160" y="206" text-anchor="middle" font-family="Arial,sans-serif" font-size="7.5" letter-spacing="1.4" fill="#9c4a1a">TASTING BOX · 4 ORIGINS</text></svg>`;
/** Ceramic pour-over dripper (add-on). */
const dripper = `<svg viewBox="0 0 120 120" xmlns="http://www.w3.org/2000/svg" aria-hidden="true"><ellipse cx="60" cy="110" rx="38" ry="5" fill="#00000020"/><rect x="30" y="88" width="60" height="12" rx="4" fill="#e9e1d6"/><path d="M18 22h84l-22 64H40z" fill="#f4efe8" stroke="#d7cbbd" stroke-width="2"/><path d="M28 30h64M33 44h54M38 58h44" stroke="#e2d6c8" stroke-width="2"/><path d="M102 34q14 4 8 20t-16 12" fill="none" stroke="#d7cbbd" stroke-width="5" stroke-linecap="round"/></svg>`;

/** Faceless editorial founder portrait. */
const portrait = `<svg viewBox="0 0 300 360" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Founder illustration"><rect width="300" height="360" fill="#e6d6bf"/><circle cx="232" cy="84" r="50" fill="#f0b98d" opacity=".75"/><path d="M0 300q60-30 120-10t180-20v90H0z" fill="#d5c0a2"/><path d="M44 360q8-108 106-116 98 8 106 116z" fill="#8b3a2f"/><path d="M122 250l28 34 28-34" fill="none" stroke="#f3ede4" stroke-width="4" stroke-linejoin="round"/><rect x="134" y="196" width="32" height="54" rx="12" fill="#d39f7c"/><ellipse cx="150" cy="156" rx="50" ry="60" fill="#e5b38f"/><path d="M98 168q-14-98 58-100 66 6 48 104-6-42-30-60-34 30-76 56z" fill="#3a2a22"/><path d="M196 150q22 40 4 92" fill="none" stroke="#3a2a22" stroke-width="16" stroke-linecap="round"/><g fill="#55703f"><path d="M18 360q-4-70 30-110 6 50-30 110z"/><path d="M30 360q20-60 62-78-14 48-62 78z"/></g></svg>`;
const signature = (c = '#2b2420') => `<svg viewBox="0 0 230 70" xmlns="http://www.w3.org/2000/svg" aria-label="Signature"><path d="M8 50C18 14 38 8 34 40s-12 26 8 4c10-12 16 8 22 2s8-22 18-8 6 22 16 4 10-20 18 0 6 12 16-2 12-10 20 2 4 10 14 2c12-10 28-18 46-24" fill="none" stroke="${c}" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/><path d="M60 58c40-4 90-6 140-12" fill="none" stroke="${c}" stroke-width="1.6" stroke-linecap="round"/></svg>`;

/** Small gift items for bundle unlocks. */
const giftArt = {
  shaker: (c) => `<svg viewBox="0 0 80 80" aria-hidden="true"><rect x="27" y="8" width="26" height="10" rx="3" fill="${c}"/><path d="M24 18h32l-3 52q-.5 5-5 5H32q-4.5 0-5-5z" fill="#fff" stroke="${c}" stroke-width="2.5"/><path d="M27 44h26l-1.6 24q-.4 4-4.4 4H33q-4 0-4.4-4z" fill="${c}" opacity=".35"/></svg>`,
  sticks: (c) => `<svg viewBox="0 0 80 80" aria-hidden="true">${[0, 1, 2, 3].map((i) => `<rect x="${14 + i * 14}" y="${12 + (i % 2) * 6}" width="10" height="56" rx="3" fill="${i % 2 ? '#fff' : c}" stroke="${c}" stroke-width="2"/>`).join('')}</svg>`,
  cards: (c) => `<svg viewBox="0 0 80 80" aria-hidden="true"><rect x="14" y="18" width="40" height="52" rx="5" fill="#fff" stroke="${c}" stroke-width="2" transform="rotate(-10 34 44)"/><rect x="26" y="12" width="40" height="52" rx="5" fill="${c}"/><path d="M34 28h24M34 36h18M34 44h22" stroke="#fff" stroke-width="2.5" stroke-linecap="round"/></svg>`,
  ship: (c) => `<svg viewBox="0 0 80 80" aria-hidden="true"><rect x="12" y="24" width="38" height="28" rx="3" fill="${c}"/><path d="M50 32h10l8 9v11H50z" fill="${c}" opacity=".6"/><circle cx="24" cy="56" r="6" fill="#fff" stroke="${c}" stroke-width="3"/><circle cx="58" cy="56" r="6" fill="#fff" stroke="${c}" stroke-width="3"/></svg>`,
};

// ---------------------------------------------------------------- 1. Buy box
const g1 = { a: '#5b7f3a', b: '#33501f' };
const buyBox = doc('Arbor Daily Greens', '--accent:#b45309;--ink:#1c1714;--bg:#fbf8f3', `
.bar{background:var(--ink);color:#f1e4d1;font-size:13px;text-align:center;padding:9px 12px}.bar b{color:#f6b56b}
.nav{background:#fff;border-bottom:1px solid #eee4d6}.nav .wrap{height:64px;display:flex;align-items:center;gap:30px}.nav .logo{font-size:22px;font-weight:800;letter-spacing:-.045em;color:var(--ink)}
.nav .links{display:none;gap:24px;font-size:14.5px;color:#5c534a}.nav .cart{margin-left:auto;display:flex;align-items:center;gap:6px;font-size:14px;font-weight:600}@media(min-width:900px){.nav .links{display:flex}}
.crumb{font-size:13px;color:#8c8176;padding-top:18px}
.pdp{display:grid;gap:28px;padding-top:14px;padding-bottom:64px}@media(min-width:900px){.pdp{grid-template-columns:1.12fr 1fr;gap:56px;align-items:start}.buy{position:sticky;top:20px}}
.main{border-radius:22px;aspect-ratio:1/1;display:flex;align-items:center;justify-content:center;overflow:hidden;background:linear-gradient(150deg,#f5e8d4,#e9d1b0)}.main>*{width:56%}
.thumbs{display:grid;grid-template-columns:repeat(4,1fr);gap:10px;margin-top:12px}.thumbs button{aspect-ratio:1;border-radius:14px;border:2px solid transparent;cursor:pointer;display:flex;align-items:center;justify-content:center;padding:0;overflow:hidden}.thumbs button.on{border-color:var(--ink)}.thumbs button>*{width:56%;pointer-events:none}
.rate{display:flex;align-items:center;gap:8px;font-size:14px;color:#6d645a}
.buy h1{font-size:clamp(30px,4.2vw,44px);line-height:1.04;letter-spacing:-.035em;margin:10px 0 10px}
.promise{font-size:17px;color:#4e463e;margin-bottom:16px}
.ticks{list-style:none;display:grid;gap:7px;margin-bottom:22px}.ticks li{display:flex;gap:10px;align-items:center;font-size:15.5px}.ticks li span{color:var(--accent);flex-shrink:0}
.lbl{font-size:13px;font-weight:700;text-transform:uppercase;letter-spacing:.08em;color:#8c8176;margin:0 0 8px}.lbl b{color:var(--ink);text-transform:none;letter-spacing:0;font-size:14.5px}
.sw{display:flex;gap:8px;margin-bottom:20px}.sw span{display:flex;align-items:center;gap:8px;border:1.5px solid #ddd3c5;border-radius:999px;padding:8px 14px 8px 8px;font-size:14px;cursor:pointer;background:#fff}.sw span::before{content:"";width:20px;height:20px;border-radius:50%;background:var(--c)}.sw .on{border-color:var(--ink);font-weight:700}
.opts{display:grid;gap:10px;margin-bottom:16px}
.opt{display:flex;align-items:center;gap:12px;background:#fff;border:2px solid #e8dfd2;border-radius:16px;padding:15px 16px;cursor:pointer}.opt.on{border-color:var(--accent);background:#fffaf3}
.opt .dot{width:20px;height:20px;border-radius:50%;border:2px solid #c9bfb2;flex-shrink:0}.opt.on .dot{border:6px solid var(--accent)}
.opt b{display:block;font-size:16px}.opt small{color:#7a7066;font-size:13.5px}.opt .p{margin-left:auto;font-weight:800;font-size:18px;text-align:right}.opt .p s{display:block;font-size:12.5px;color:#a69b8f;font-weight:500}
.tag{display:inline-block;background:#fde7c8;color:#8a4207;font-size:11px;font-weight:800;padding:3px 8px;border-radius:999px;margin-left:6px;vertical-align:2px}
.row{display:flex;gap:10px}.row .btn{flex:1}
.qty{display:flex;align-items:center;border:2px solid #e2d8ca;border-radius:12px;background:#fff}.qty button{width:40px;height:100%;border:0;background:none;font-size:20px;cursor:pointer;color:var(--ink)}.qty span{min-width:22px;text-align:center;font-weight:700}
.ship{display:flex;gap:8px;align-items:center;justify-content:center;font-size:13.5px;color:#6d645a;margin-top:12px}.ship span{color:#15803d}
.acc{margin-top:22px;border-top:1px solid #e8dfd2}.acc details{border-bottom:1px solid #e8dfd2;padding:15px 0}.acc summary{font-weight:700;cursor:pointer;list-style:none;display:flex;justify-content:space-between}.acc summary::after{content:"+";font-size:20px;line-height:1}.acc details[open] summary::after{content:"−"}.acc p{color:#5e554c;margin-top:8px;font-size:15px}
.sec{padding:72px 0}.sec h2{font-size:clamp(28px,4vw,42px);line-height:1.08;letter-spacing:-.035em;max-width:640px}.sec .intro{color:#5e554c;font-size:18px;max-width:560px;margin-top:12px}
.day{background:#fff;border-top:1px solid #eee4d6;border-bottom:1px solid #eee4d6}
.tl{display:grid;gap:14px;margin-top:40px;position:relative}@media(min-width:900px){.tl{grid-template-columns:repeat(4,1fr);gap:22px}.tl::before{content:"";position:absolute;left:4%;right:4%;top:27px;height:2px;background:repeating-linear-gradient(90deg,#e2cfb5 0 8px,transparent 8px 14px)}}
.st{position:relative;background:var(--bg);border-radius:18px;padding:20px}.st .t{display:inline-flex;align-items:center;gap:6px;background:var(--ink);color:#fff;font-size:12.5px;font-weight:700;padding:6px 12px;border-radius:999px;position:relative}.st h3{font-size:19px;letter-spacing:-.015em;margin:14px 0 4px}.st p{font-size:15px;color:#5e554c}
.ing{display:grid;gap:16px;margin-top:36px}@media(min-width:900px){.ing{grid-template-columns:repeat(3,1fr)}}
.ing>div{background:#fff;border:1px solid #eee4d6;border-radius:20px;padding:22px}.ing h3{font-size:17px;display:flex;gap:10px;align-items:center;margin-bottom:12px}.ing h3 span{width:36px;height:36px;border-radius:10px;background:#fbe9d2;color:var(--accent);display:flex;align-items:center;justify-content:center}
.chips{display:flex;flex-wrap:wrap;gap:6px}.chips i{font-style:normal;font-size:13.5px;background:var(--bg);border:1px solid #eadfcf;border-radius:999px;padding:5px 11px}
.rvw{display:grid;gap:22px;margin-top:34px}@media(min-width:900px){.rvw{grid-template-columns:300px 1fr;gap:40px}}
.score{background:var(--ink);color:#fff;border-radius:22px;padding:26px;align-self:start}.score b{font-size:56px;letter-spacing:-.04em;line-height:1}.score small{display:block;color:#bfb3a5;font-size:13px;margin:6px 0 16px}
.hist div{display:flex;align-items:center;gap:10px;font-size:12.5px;color:#d7ccbf;margin:6px 0}.hist i{flex:1;height:6px;border-radius:9px;background:#ffffff22;position:relative;overflow:hidden}.hist i::after{content:"";position:absolute;inset:0 auto 0 0;width:var(--w);background:#f6b56b}
.rl{display:grid;gap:12px}@media(min-width:700px){.rl{grid-template-columns:1fr 1fr}}.rv{background:#fff;border:1px solid #eee4d6;border-radius:18px;padding:20px}.rv b{display:block;font-size:16.5px;margin:6px 0 4px}.rv p{font-size:15px;color:#4e463e}.rv span{display:block;font-size:12.5px;color:#9a8f83;margin-top:10px}.rv .stars{color:#f5a623;margin:0}
.close{background:linear-gradient(150deg,#f5e8d4,#e9d1b0);border-radius:28px;padding:30px 24px;display:grid;gap:20px;align-items:center}@media(min-width:900px){.close{grid-template-columns:200px 1fr 300px;padding:30px 44px}}
.close h2{font-size:clamp(26px,3.4vw,36px)}.close p{color:#5e554c;margin-top:6px}.close .art{width:150px;margin:0 auto}
`, `<div class="bar">Free shipping over $40 · <b>30-day money-back guarantee</b></div>
<header class="nav"><div class="wrap"><span class="logo">arbor</span><nav class="links"><span>Shop</span><span>Routine</span><span>Ingredients</span><span>Reviews</span></nav><span class="cart">${icon('cart', 20)} Cart (0)</span></div></header>
<div class="wrap crumb">Shop / Greens / Arbor Daily Greens</div>
<section class="pdp wrap">
  <div class="gal">
    <div class="main" id="main"><div>${pouch(g1.a, g1.b)}</div></div>
    <div class="thumbs">
      <button class="on" style="background:linear-gradient(150deg,#f5e8d4,#e9d1b0)"><div>${pouch(g1.a, g1.b)}</div></button>
      <button style="background:linear-gradient(150deg,#e8f0df,#cfe0c0)"><div>${glass('#9cc77a', true)}</div></button>
      <button style="background:#efe7dc"><div>${facts()}</div></button>
      <button style="background:linear-gradient(150deg,#2d2620,#1c1714)"><div>${pouch('#e9a23b', '#9a5d12', 'ARBOR', 'GINGER CITRUS')}</div></button>
    </div>
  </div>
  <div class="buy">
    <div class="rate"><span class="stars">${S5}</span> 4.8 · Verified-buyer reviews</div>
    <h1>Arbor Daily Greens</h1>
    <p class="promise">One scoop in cold water, ten seconds, done. The greens routine you finish, not the tub you forget.</p>
    <ul class="ticks"><li><span>${icon('check', 18)}</span>Dissolves in cold water, no blender</li><li><span>${icon('check', 18)}</span>Light green apple and mint flavour</li><li><span>${icon('check', 18)}</span>30 servings, one level scoop each</li></ul>
    <div class="lbl">Flavour: <b id="fl">Apple Mint</b></div>
    <div class="sw"><span class="on" style="--c:#8dbb6e">Apple Mint</span><span style="--c:#e9a23b">Ginger Citrus</span></div>
    <div class="lbl">How often</div>
    <div class="opts">
      <label class="opt on" data-p="49"><span class="dot"></span><span><b>Subscribe &amp; save <span class="tag">SAVE 17%</span></b><small>Every 30 days · skip or cancel anytime</small></span><span class="p">$49<s>$59</s></span></label>
      <label class="opt" data-p="59"><span class="dot"></span><span><b>One-time purchase</b><small>30 servings</small></span><span class="p">$59</span></label>
    </div>
    <div class="row"><div class="qty"><button data-q="-1" aria-label="Less">−</button><span id="q">1</span><button data-q="1" aria-label="More">+</button></div><a class="btn" href="#" id="add">Add to cart · $49</a></div>
    <p class="ship"><span>${icon('truck', 18)}</span>Order in the next 3 hours, ships today</p>
    <div class="acc">
      <details open><summary>What is in it</summary><p>List the real ingredients and amounts from the product facts panel.</p></details>
      <details><summary>How to use it</summary><p>One level scoop in 300 ml of cold water. Stir or shake for ten seconds.</p></details>
      <details><summary>Shipping and returns</summary><p>Free shipping over $40. Not for you? Your money back within 30 days.</p></details>
    </div>
  </div>
</section>
<section class="sec day"><div class="wrap">
  <span class="eyebrow">Your daily routine</span><h2>What a day with Arbor actually looks like</h2><p class="intro">No new habits to build. It slots into the minute you already spend waiting for the kettle.</p>
  <div class="tl">
    <div class="st"><span class="t">${icon('clock', 14)} 7:00</span><h3>Scoop</h3><p>One level scoop into a glass. No measuring, no pill organiser.</p></div>
    <div class="st"><span class="t">${icon('clock', 14)} 7:01</span><h3>Stir into cold water</h3><p>It dissolves in ten seconds. Nothing to blend or wash.</p></div>
    <div class="st"><span class="t">${icon('clock', 14)} 7:02</span><h3>Drink with breakfast</h3><p>Green apple and mint, light enough to drink straight.</p></div>
    <div class="st"><span class="t">${icon('refresh', 14)} Day 30</span><h3>A fresh pouch arrives</h3><p>Subscribers never run out. Skip a month in one click.</p></div>
  </div>
</div></section>
<section class="sec"><div class="wrap">
  <span class="eyebrow">Inside one scoop</span><h2>Short list, nothing hidden</h2>
  <div class="ing">
    <div><h3><span>${icon('leaf', 20)}</span>Leafy greens</h3><div class="chips"><i>Spinach</i><i>Kale</i><i>Spirulina</i><i>Wheatgrass</i><i>Chlorella</i></div></div>
    <div><h3><span>${icon('drop', 20)}</span>Fruit &amp; herbs</h3><div class="chips"><i>Green apple</i><i>Mint</i><i>Lemon</i><i>Ginger</i></div></div>
    <div><h3><span>${icon('spark', 20)}</span>Fibre &amp; extras</h3><div class="chips"><i>Inulin</i><i>Acacia fibre</i><i>Monk fruit</i></div></div>
  </div>
</div></section>
<section class="sec" style="padding-top:0"><div class="wrap">
  <span class="eyebrow">Reviews</span><h2>From verified buyers</h2>
  <div class="rvw">
    <div class="score"><b>4.8</b> <span class="stars">${S5}</span><small>Average from verified-buyer reviews</small><div class="hist"><div>5★<i style="--w:84%"></i></div><div>4★<i style="--w:11%"></i></div><div>3★<i style="--w:3%"></i></div><div>2★<i style="--w:1%"></i></div><div>1★<i style="--w:1%"></i></div></div></div>
    <div class="rl">
      <div class="rv"><span class="stars">${S5}</span><b>Finally finished a tub</b><p>"Mixes in seconds and doesn't taste like grass. I take it while the coffee brews."</p><span>Verified buyer</span></div>
      <div class="rv"><span class="stars">${S5}</span><b>Easiest part of my morning</b><p>"No blender to wash is the whole reason I stuck with it."</p><span>Verified buyer</span></div>
      <div class="rv"><span class="stars">${S5}</span><b>Ginger Citrus is great</b><p>"Switched flavours on my second month. Both are easy to drink."</p><span>Verified buyer</span></div>
      <div class="rv"><span class="stars">★★★★☆</span><b>Skipping is easy too</b><p>"I travel a lot and pausing the subscription took ten seconds."</p><span>Verified buyer</span></div>
    </div>
  </div>
</div></section>
<section class="wrap" style="padding-bottom:72px"><div class="close"><div class="art">${pouch(g1.a, g1.b)}</div><div><h2>Start tomorrow morning</h2><p>Free shipping over $40 and a 30-day money-back guarantee.</p></div><a class="btn" href="#">Add to cart · from $49</a></div></section>
<div class="sticky"><a class="btn" href="#" id="sadd">Add to cart · $49</a></div>
<footer class="foot">© Arbor<br><br><a href="#">Privacy</a><a href="#">Terms</a><a href="#">Contact</a></footer>
<script>(function(){var main=document.getElementById('main'),th=document.querySelectorAll('.thumbs button');th.forEach(function(b){b.onclick=function(){th.forEach(function(x){x.classList.toggle('on',x===b)});main.innerHTML=b.innerHTML;main.style.background=b.style.background}});
var price=49,q=1;function upd(){var t='Add to cart · $'+price*q;document.getElementById('add').textContent=t;document.getElementById('sadd').textContent=t;document.getElementById('q').textContent=q}
var op=document.querySelectorAll('.opt');op.forEach(function(o){o.onclick=function(){op.forEach(function(x){x.classList.toggle('on',x===o)});price=+o.dataset.p;upd()}});
document.querySelectorAll('[data-q]').forEach(function(b){b.onclick=function(){q=Math.max(1,Math.min(9,q+Number(b.dataset.q)));upd()}});
var sw=document.querySelectorAll('.sw span');sw.forEach(function(s){s.onclick=function(){sw.forEach(function(x){x.classList.toggle('on',x===s)});document.getElementById('fl').textContent=s.textContent}})})()</script>`);

// ---------------------------------------------------------------- 2. Founder story
const founder = doc('A letter from our founder', '--accent:#8b3a2f;--ink:#221c18;--bg:#f3ede4', `
.nav{padding:22px 0;text-align:center;border-bottom:1px solid #e2d6c5}.nav b{font-family:${SERIF};font-size:26px;letter-spacing:-.01em}.nav small{display:block;font-size:11px;letter-spacing:.22em;text-transform:uppercase;color:#8c7f70;margin-top:2px}
.hero{display:grid;gap:30px;padding:40px 20px 50px;align-items:center}@media(min-width:900px){.hero{grid-template-columns:420px 1fr;gap:64px;padding:70px 20px}}
.pf{position:relative;border-radius:6px;overflow:hidden;box-shadow:0 30px 60px -30px #4a2a1a66}.pf figcaption{position:absolute;left:14px;bottom:14px;background:#f3ede4;font-size:12.5px;padding:6px 12px;border-radius:999px;color:#5d5146}
.hero h1{font-family:${SERIF};font-size:clamp(36px,5.6vw,64px);line-height:1.02;letter-spacing:-.025em;font-weight:600;margin:14px 0 18px}.hero h1 em{color:var(--accent)}
.hero .dek{font-size:19px;color:#5d5146;max-width:520px}
.hero .meta{display:flex;align-items:center;gap:12px;margin-top:22px;font-size:14px;color:#7a6d60}
.letter{background:#fffdf8;border:1px solid #e7dccb;border-radius:4px;box-shadow:0 1px 0 #e7dccb,0 2px 0 #fffdf8,0 3px 0 #e7dccb;padding:34px 24px;max-width:760px;margin:0 auto}@media(min-width:700px){.letter{padding:56px 64px}}
.letter .d{font-size:13px;letter-spacing:.14em;text-transform:uppercase;color:#9c8f80;margin-bottom:22px}
.letter p{font-family:${SERIF};font-size:20px;line-height:1.75;color:#2f2823;margin-bottom:20px}
.letter p.first::first-letter{float:left;font-size:72px;line-height:.85;padding:6px 10px 0 0;color:var(--accent);font-weight:600}
.letter blockquote{font-family:${SERIF};font-size:clamp(24px,3.4vw,30px);line-height:1.3;font-style:italic;color:var(--accent);border-top:1px solid #e7dccb;border-bottom:1px solid #e7dccb;padding:22px 0;margin:30px 0}
.sig{display:flex;align-items:flex-end;gap:16px;margin-top:10px}.sig svg{width:200px}.sig span{font-size:14px;color:#7a6d60;padding-bottom:10px}
.proof-h{text-align:center;padding:84px 20px 34px}.proof-h h2{font-family:${SERIF};font-size:clamp(30px,4.4vw,48px);font-weight:600;letter-spacing:-.02em;line-height:1.08;margin-top:10px}
.nums{display:grid;grid-template-columns:repeat(2,1fr);border-top:1px solid #dccfbd;border-bottom:1px solid #dccfbd}@media(min-width:900px){.nums{grid-template-columns:repeat(4,1fr)}}
.nums div{padding:26px 18px;text-align:center;border-right:1px solid #dccfbd}.nums div:nth-child(2n){border-right:0}@media(min-width:900px){.nums div:nth-child(2n){border-right:1px solid #dccfbd}.nums div:last-child{border-right:0}}
.nums b{display:block;font-family:${SERIF};font-size:44px;font-weight:600;color:var(--accent);line-height:1.1}.nums span{font-size:14px;color:#6d6155}
.batches{display:grid;gap:12px;margin:56px auto 0}@media(min-width:900px){.batches{grid-template-columns:repeat(4,1fr)}}
.bt{background:#fffdf8;border:1px solid #e7dccb;border-radius:14px;padding:18px}.bt i{font-style:normal;font-size:12px;font-weight:700;letter-spacing:.12em;color:#9c8f80}.bt b{display:block;font-family:${SERIF};font-size:20px;font-weight:600;margin:6px 0 4px}.bt p{font-size:14.5px;color:#6d6155}.bt.win{background:var(--accent);border-color:var(--accent);color:#fff}.bt.win i,.bt.win p{color:#f3d9cf}
.notes{display:grid;gap:18px;padding:70px 0}@media(min-width:900px){.notes{grid-template-columns:repeat(3,1fr);gap:26px}}
.note{background:#fffdf8;padding:28px 22px 20px;border-radius:2px;box-shadow:0 14px 30px -20px #4a2a1a55;position:relative;transform:rotate(-1deg)}.note:nth-child(2){transform:rotate(1.2deg)}
.note::before{content:"";position:absolute;top:-10px;left:50%;width:80px;height:20px;margin-left:-40px;background:#e8cfb3cc;transform:rotate(-3deg)}
.note p{font-family:${SERIF};font-size:18.5px;line-height:1.5;font-style:italic;margin:8px 0 12px}.note span{font-size:12.5px;color:#8c7f70}.note .stars{color:#c2410c}
.buy{background:#fffdf8;border:1px solid #e7dccb;border-radius:24px;padding:28px 22px;display:grid;gap:24px;align-items:center;margin-bottom:70px}@media(min-width:900px){.buy{grid-template-columns:280px 1fr;padding:44px 56px;gap:56px}}
.buy .art{width:100%;max-width:240px;margin:0 auto;background:radial-gradient(circle at 50% 60%,#efe3d2,transparent 70%)}
.buy h2{font-family:${SERIF};font-size:clamp(28px,3.6vw,40px);font-weight:600;letter-spacing:-.02em;line-height:1.1}
.buy .pr{font-size:28px;font-weight:800;margin:12px 0}.buy .pr s{font-size:17px;color:#a39686;font-weight:500;margin-left:8px}.buy .pr small{font-size:14px;font-weight:500;color:#6d6155;margin-left:8px}
.promise{display:flex;gap:14px;align-items:center;margin-top:18px;padding-top:18px;border-top:1px dashed #dccfbd;font-size:14.5px;color:#5d5146}.promise svg{width:120px;flex-shrink:0}
`, `<header class="nav"><b>Arbor</b><small>Est. in a small kitchen</small></header>
<section class="hero wrap">
  <figure class="pf">${portrait}<figcaption>Jo, founder of Arbor</figcaption></figure>
  <div><span class="eyebrow">A letter from our founder</span><h1>I made the greens I kept <em>quitting.</em></h1><p class="dek">Three abandoned tubs, fourteen test batches and one very patient kitchen later, here is why Arbor exists.</p><div class="meta">${initials('JO', '#8b3a2f')}<span>Written by Jo · 4 min read</span></div></div>
</section>
<article class="wrap"><div class="letter">
  <div class="d">Dear reader,</div>
  <p class="first">For years my mornings were coffee and good intentions. I bought greens powder three times. The first clumped, the second tasted like a pond, the third needed a blender I never washed.</p>
  <p>So I started mixing my own on the kitchen counter. Most of it went down the sink. Batch nine was drinkable. Batch fourteen was the first one I wanted to drink again the next day.</p>
  <blockquote>"I was not short on willpower. I was short on a routine that took less than a minute."</blockquote>
  <p>That is the whole idea behind Arbor: one scoop, cold water, ten seconds, and a taste you do not have to hide. If it does not earn a spot in your morning within 30 days, I will refund you myself.</p>
  <div class="sig">${signature()}<span>Jo, founder</span></div>
</div></article>
<div class="proof-h"><span class="eyebrow">Then the proof</span><h2>Do not take my word for it</h2></div>
<section class="wrap">
  <div class="nums"><div><b>14</b><span>recipe rounds before launch</span></div><div><b>10s</b><span>to dissolve in cold water</span></div><div><b>30</b><span>servings in every pouch</span></div><div><b>30</b><span>day money-back promise</span></div></div>
  <div class="batches">
    <div class="bt"><i>BATCH 01</i><b>"Pond water"</b><p>Earthy, gritty, went straight down the sink.</p></div>
    <div class="bt"><i>BATCH 06</i><b>"Too sweet"</b><p>Hid the greens, but tasted like candy.</p></div>
    <div class="bt"><i>BATCH 09</i><b>"Drinkable"</b><p>Better, but still needed a shaker ball.</p></div>
    <div class="bt win"><i>BATCH 14</i><b>The one we ship</b><p>Green apple, mint, dissolves cold.</p></div>
  </div>
  <div class="notes">
    <div class="note"><span class="stars">${S5}</span><p>"I read the founder's note and laughed, because I also had three tubs behind the oats. This one I finish."</p><span>Verified buyer</span></div>
    <div class="note"><span class="stars">${S5}</span><p>"Tastes like apple and mint, not grass. That is honestly all I needed."</p><span>Verified buyer</span></div>
    <div class="note"><span class="stars">${S5}</span><p>"Ten seconds in cold water. It is the only morning habit I kept this year."</p><span>Verified buyer</span></div>
  </div>
  <div class="buy" id="buy"><div class="art">${pouch('#8b3a2f', '#5c2219')}</div><div>
    <span class="eyebrow">Batch 14, in a pouch</span><h2>Arbor Daily Greens</h2>
    <div class="pr">$49 <s>$59</s><small>with subscribe &amp; save</small></div>
    <a class="btn" href="#">Try it for 30 days →</a>
    <div class="promise">${signature('#8b3a2f')}<span>"If it is not part of your mornings in 30 days, email me and I will refund every cent." — Jo</span></div>
  </div></div>
</section>
<div class="sticky"><a class="btn" href="#buy">Try it for 30 days →</a></div>
<footer class="foot">© Arbor · Made in small batches<br><br><a href="#">Privacy</a><a href="#">Terms</a><a href="#">Contact</a></footer>`);

// ---------------------------------------------------------------- 3. Gift bundle
const giftBundle = doc('Arbor gift bundle', '--accent:#be185d;--ink:#1f1320;--bg:#fff', `
.bar{background:linear-gradient(90deg,#be185d,#db2777);color:#fff;font-size:13px;text-align:center;padding:9px;font-weight:600}
.nav{border-bottom:1px solid #f3e3ea}.nav .wrap{height:62px;display:flex;align-items:center;justify-content:space-between}.nav .logo{font-size:21px;font-weight:800;letter-spacing:-.04em;color:var(--ink)}.nav span{font-size:14px;color:#7b6470;display:flex;gap:6px;align-items:center}
.pdp{display:grid;gap:28px;padding:26px 20px 60px}@media(min-width:900px){.pdp{grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:56px;padding-top:44px}}
.hero{position:relative;border-radius:24px;background:radial-gradient(circle at 50% 40%,#ffe4ef,#fbcfe0);aspect-ratio:1/1;display:flex;align-items:center;justify-content:center}.hero>div{width:52%}
.hero .rib{position:absolute;top:18px;left:18px;background:#fff;color:var(--accent);font-size:12.5px;font-weight:800;padding:7px 12px;border-radius:999px;display:flex;gap:6px;align-items:center}
.buy h1{font-size:clamp(28px,4vw,42px);letter-spacing:-.035em;line-height:1.06;margin:10px 0 8px}.buy .sub{color:#6b5563;margin-bottom:22px}
.step{font-size:13px;font-weight:800;letter-spacing:.1em;text-transform:uppercase;color:#9a8290;margin:0 0 10px;display:flex;align-items:center;gap:8px}.step i{font-style:normal;width:22px;height:22px;border-radius:50%;background:var(--ink);color:#fff;display:flex;align-items:center;justify-content:center;font-size:12px;letter-spacing:0}
.bundles{display:grid;grid-template-columns:1fr 1fr;gap:10px;margin-bottom:24px}
.bd{position:relative;border:2px solid #f0dfe7;border-radius:18px;padding:16px;cursor:pointer;background:#fff;text-align:left;font:inherit;color:inherit}.bd.on{border-color:var(--accent);background:#fff5f9;box-shadow:0 12px 28px -18px var(--accent)}
.bd .fl{position:absolute;top:-11px;right:12px;background:var(--accent);color:#fff;font-size:10.5px;font-weight:800;padding:4px 9px;border-radius:999px}
.bd b{display:block;font-size:17px}.bd small{display:block;color:#7b6470;font-size:13px}.bd .p{font-size:22px;font-weight:800;margin-top:8px}.bd .p s{font-size:14px;color:#b29fa9;font-weight:500;margin-left:6px}
.prog{display:flex;justify-content:space-between;align-items:center;font-size:14px;margin-bottom:8px}.prog b{color:var(--accent)}
.track{height:8px;border-radius:9px;background:#f6e6ee;overflow:hidden;margin-bottom:14px}.track i{display:block;height:100%;background:linear-gradient(90deg,#f472b6,#be185d);transition:width .4s}
.gifts{display:grid;grid-template-columns:repeat(4,1fr);gap:8px;margin-bottom:22px}
.gf{position:relative;border:2px dashed #e7d3dd;border-radius:16px;padding:10px 6px 10px;text-align:center;background:#faf6f8;transition:all .3s}.gf svg{width:46px;margin:0 auto;filter:grayscale(1);opacity:.4;transition:all .3s}
.gf b{display:block;font-size:12px;line-height:1.2;margin-top:4px;color:#9a8290}.gf .lk{position:absolute;top:6px;right:6px;color:#b9a6b0}
.gf.open{border:2px solid var(--accent);background:#fff;animation:pop .4s}.gf.open svg{filter:none;opacity:1}.gf.open b{color:var(--ink)}.gf.open .lk{display:none}
.gf .fr{display:none;position:absolute;top:-9px;left:50%;transform:translateX(-50%);background:#16a34a;color:#fff;font-size:9.5px;font-weight:800;padding:2px 7px;border-radius:999px}.gf.open .fr{display:block}
@keyframes pop{50%{transform:scale(1.06)}}
.total{display:flex;justify-content:space-between;align-items:baseline;margin-bottom:12px;font-size:15px;color:#6b5563}.total b{font-size:24px;color:var(--ink)}
.note{text-align:center;font-size:13px;color:#7b6470;margin-top:10px}
.sec{padding:70px 0}.sec h2{font-size:clamp(28px,4vw,40px);letter-spacing:-.035em;line-height:1.1;text-align:center;margin:8px auto 10px;max-width:640px}.sec .c{text-align:center}
.feats{display:grid;gap:14px;margin-top:34px}@media(min-width:900px){.feats{grid-template-columns:repeat(3,1fr)}}.ft{border-radius:20px;padding:24px;background:#fff5f9}.ft span{color:var(--accent)}.ft h3{font-size:18px;margin:12px 0 4px}.ft p{font-size:15px;color:#6b5563}
.flat{background:#1f1320;color:#fff}.flat h2{color:#fff}.flat .c p{color:#c9b5c0}
.lay{display:grid;grid-template-columns:repeat(2,1fr);gap:14px;margin-top:34px}@media(min-width:900px){.lay{grid-template-columns:1.4fr 1fr 1fr 1fr}}
.lay>div{background:#2b1c2c;border-radius:20px;padding:20px;display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center;gap:10px;font-size:14px;color:#e8d8e0}.lay>div:first-child{grid-column:span 2}@media(min-width:900px){.lay>div:first-child{grid-column:auto;grid-row:span 2}}
.lay svg{width:70px}.lay>div:first-child>div{width:150px}.lay>div:first-child svg{width:100%}.lay b{color:#fff;display:block}
.rg{display:grid;gap:14px;margin-top:30px}@media(min-width:900px){.rg{grid-template-columns:repeat(3,1fr)}}.rv{border:1px solid #f0dfe7;border-radius:18px;padding:22px}.rv p{margin:8px 0;font-size:16px}.rv span{font-size:13px;color:#9a8290}.rv .stars{color:#f5a623}
.faq{max-width:720px;margin:28px auto 0}.faq details{border-bottom:1px solid #f0dfe7;padding:17px 0}.faq summary{font-weight:700;cursor:pointer;font-size:17px}.faq p{color:#6b5563;margin-top:8px}
`, `<div class="bar">The gifting edit: pick two pouches and every gift opens</div>
<header class="nav"><div class="wrap"><span class="logo">arbor</span><span>${icon('gift', 18)} Gift guide</span></div></header>
<section class="pdp wrap">
  <div class="hero"><span class="rib">${icon('gift', 16)} Up to 4 free gifts</span><div>${pouch('#be185d', '#831843', 'ARBOR', 'BERRY GREENS')}</div></div>
  <div class="buy">
    <span class="stars">${S5}</span> <span style="font-size:14px;color:#7b6470">Verified-buyer favourite</span>
    <h1>Arbor Daily Greens, gift bundle</h1>
    <p class="sub">Berry greens that dissolve in cold water. Choose one pouch or two, and watch the gifts open.</p>
    <div class="step"><i>1</i> Pick your bundle</div>
    <div class="bundles">
      <button class="bd" data-n="1" data-p="59"><b>1 pouch</b><small>30 servings</small><div class="p">$59</div></button>
      <button class="bd on" data-n="2" data-p="98"><span class="fl">MOST GIFTED</span><b>2 pouches</b><small>60 servings</small><div class="p">$98<s>$118</s></div></button>
    </div>
    <div class="step"><i>2</i> Your free gifts</div>
    <div class="prog"><span id="gtxt">All 4 gifts unlocked</span><b id="gval">$46 of gifts</b></div>
    <div class="track"><i id="gbar" style="width:100%"></i></div>
    <div class="gifts">
      <div class="gf open" data-need="1"><span class="fr">FREE</span><span class="lk">${icon('lock', 14)}</span>${giftArt.ship('#be185d')}<b>Free shipping</b></div>
      <div class="gf open" data-need="2"><span class="fr">FREE</span><span class="lk">${icon('lock', 14)}</span>${giftArt.shaker('#be185d')}<b>Glass shaker</b></div>
      <div class="gf open" data-need="2"><span class="fr">FREE</span><span class="lk">${icon('lock', 14)}</span>${giftArt.sticks('#be185d')}<b>7 travel sticks</b></div>
      <div class="gf open" data-need="2"><span class="fr">FREE</span><span class="lk">${icon('lock', 14)}</span>${giftArt.cards('#be185d')}<b>Recipe cards</b></div>
    </div>
    <div class="total"><span>Total today</span><b id="tot">$98</b></div>
    <a class="btn" href="#" id="cta">Add bundle + 4 gifts</a>
    <p class="note">Gift wrap and a handwritten note are free at checkout · 30-day guarantee</p>
  </div>
</section>
<section class="sec" style="padding-top:20px"><div class="wrap">
  <div class="c"><span class="eyebrow">Then the whole case</span></div><h2>A gift they will actually use every morning</h2>
  <div class="feats">
    <div class="ft"><span>${icon('drop', 26)}</span><h3>Dissolves in cold water</h3><p>No blender, no clumps. Stir for ten seconds.</p></div>
    <div class="ft"><span>${icon('heart', 26)}</span><h3>Tastes like berries</h3><p>Mixed berry with a little lemon. Nothing grassy.</p></div>
    <div class="ft"><span>${icon('shield', 26)}</span><h3>30-day guarantee</h3><p>Not for them? Money back, no forms.</p></div>
  </div>
</div></section>
<section class="sec flat"><div class="wrap">
  <div class="c"><span class="eyebrow" style="color:#f9a8d4">What is in the box</span></div><h2>Everything, laid out</h2><div class="c"><p>The two-pouch bundle ships in one gift-ready box.</p></div>
  <div class="lay">
    <div><div>${pouch('#be185d', '#831843', 'ARBOR', 'BERRY GREENS')}</div><span><b>2 × Daily Greens</b>60 servings</span></div>
    <div>${giftArt.shaker('#f9a8d4')}<span><b>Glass shaker</b>Worth $22</span></div>
    <div>${giftArt.sticks('#f9a8d4')}<span><b>Travel sticks</b>Worth $14</span></div>
    <div>${giftArt.cards('#f9a8d4')}<span><b>Recipe cards</b>Worth $10</span></div>
    <div>${giftArt.ship('#f9a8d4')}<span><b>Free shipping</b>Included</span></div>
    <div>${icon('gift', 54)}<span><b>Gift note</b>Handwritten</span></div>
  </div>
</div></section>
<section class="sec"><div class="wrap">
  <div class="c"><span class="stars">${S5}</span></div><h2>Gifted, then re-ordered</h2>
  <div class="rg">
    <div class="rv"><span class="stars">${S5}</span><p>"Bought it for my sister, then ordered my own a week later."</p><span>Verified buyer</span></div>
    <div class="rv"><span class="stars">${S5}</span><p>"The shaker alone is lovely. The berry flavour is the real win."</p><span>Verified buyer</span></div>
    <div class="rv"><span class="stars">${S5}</span><p>"Arrived beautifully boxed with my note inside. Easy gift."</p><span>Verified buyer</span></div>
  </div>
  <div class="faq">
    <details open><summary>Can I ship it straight to them?</summary><p>Yes. Add their address at checkout and we leave out the receipt.</p></details>
    <details><summary>What if they do not like it?</summary><p>The 30-day guarantee covers gifts too.</p></details>
    <details><summary>Are the gifts really free?</summary><p>Yes. They are added to your order automatically once unlocked.</p></details>
  </div>
</div></section>
<div class="sticky"><a class="btn" href="#" id="scta">Add bundle + 4 gifts · $98</a></div>
<footer class="foot">© Arbor<br><br><a href="#">Privacy</a><a href="#">Terms</a><a href="#">Contact</a></footer>
<script>(function(){var bd=document.querySelectorAll('.bd'),gf=document.querySelectorAll('.gf');function set(b){bd.forEach(function(x){x.classList.toggle('on',x===b)});var n=+b.dataset.n,open=0;gf.forEach(function(g){var o=n>=+g.dataset.need;g.classList.toggle('open',o);if(o)open++});
document.getElementById('gbar').style.width=(open/gf.length*100)+'%';document.getElementById('gtxt').textContent=open===gf.length?'All 4 gifts unlocked':open+' of 4 gifts unlocked · add 1 pouch to open all';document.getElementById('gval').textContent=open===gf.length?'$46 of gifts':'Free shipping';
document.getElementById('tot').textContent='$'+b.dataset.p;var t='Add bundle + '+open+(open>1?' gifts':' gift');document.getElementById('cta').textContent=t;document.getElementById('scta').textContent=t+' · $'+b.dataset.p}
bd.forEach(function(b){b.onclick=function(){set(b)}})})()</script>`);

// ---------------------------------------------------------------- 4. Gummies
const gm = { pink: '#ff4d8d', grape: '#2b1747', sun: '#ffc531', mint: '#59d6a8' };
const bearsScene = `<svg viewBox="0 0 220 220" aria-hidden="true">${[[50, 60, 0, -20], [110, 46, 1, 10], [170, 64, 2, 25], [70, 130, 3, 15], [140, 126, 4, -12], [40, 190, 1, 30], [104, 186, 2, -6], [172, 182, 0, 8]].map(([x, y, c, r]) => bear(x, y, BEARS[c], r, 1.7)).join('')}</svg>`;
const gummies = doc('Bopple Daily Greens Gummies', `--accent:${gm.pink};--ink:${gm.grape};--bg:#fff7ee`, `
body{font-family:${ROUND}}
.bar{background:var(--ink);color:#fff;font-size:13px;font-weight:700;padding:9px 0;overflow:hidden;white-space:nowrap}.bar div{display:inline-block;animation:mq 22s linear infinite}.bar span{margin:0 18px}.bar i{font-style:normal;color:${gm.sun}}
@keyframes mq{to{transform:translateX(-50%)}}
.nav .wrap{height:66px;display:flex;align-items:center;justify-content:space-between}.nav .logo{font-size:26px;font-weight:900;letter-spacing:-.03em;color:var(--accent)}.logo span{color:var(--ink)}.nav .cart{background:#fff;border-radius:999px;padding:8px 14px;font-weight:800;font-size:14px;display:flex;gap:6px;align-items:center;box-shadow:0 4px 0 #2b17471a}
.pdp{display:grid;gap:28px;padding:10px 20px 60px}@media(min-width:900px){.pdp{grid-template-columns:1.05fr 1fr;gap:52px;padding-top:24px}}
.main{border-radius:32px;aspect-ratio:1/1;display:flex;align-items:center;justify-content:center;overflow:hidden;background:radial-gradient(circle at 50% 45%,#ffe0ec,#ffc9dc);position:relative}.main>div{width:60%}
.main .stk{position:absolute;top:20px;right:20px;width:86px;height:86px;border-radius:50%;background:${gm.sun};color:var(--ink);font-weight:900;font-size:13px;line-height:1.1;display:flex;align-items:center;justify-content:center;text-align:center;transform:rotate(12deg);box-shadow:0 5px 0 #2b174722}
.thumbs{display:grid;grid-template-columns:repeat(4,1fr);gap:10px;margin-top:12px}.thumbs button{aspect-ratio:1;border-radius:18px;border:3px solid transparent;cursor:pointer;padding:0;display:flex;align-items:center;justify-content:center;overflow:hidden}.thumbs button.on{border-color:var(--ink)}.thumbs button>div{width:64%;pointer-events:none}
.pills{display:flex;flex-wrap:wrap;gap:6px;margin-bottom:12px}.pills span{font-size:12.5px;font-weight:800;padding:5px 11px;border-radius:999px;background:#fff;box-shadow:inset 0 0 0 2px #2b174714}
.buy h1{font-size:clamp(32px,4.6vw,50px);line-height:1;letter-spacing:-.04em;font-weight:900;margin:6px 0 10px}.buy h1 em{font-style:normal;color:var(--accent)}
.buy .sub{font-size:17px;color:#5b4a72;margin-bottom:20px}
.lbl{font-weight:900;font-size:15px;margin-bottom:10px}
.packs{display:grid;grid-template-columns:repeat(3,1fr);gap:10px;margin-bottom:18px}
.pk{position:relative;background:#fff;border:3px solid #f1e4f0;border-radius:22px;padding:16px 8px 14px;text-align:center;cursor:pointer;font:inherit;color:inherit;transition:transform .15s}.pk:hover{transform:translateY(-2px)}.pk.on{border-color:var(--ink);box-shadow:0 6px 0 var(--ink)}
.pk .fl{position:absolute;top:-12px;left:50%;transform:translateX(-50%);background:var(--accent);color:#fff;font-size:10.5px;font-weight:900;padding:4px 9px;border-radius:999px;white-space:nowrap}
.pk .jr{display:flex;justify-content:center;height:48px;margin-bottom:8px}.pk .jr svg{width:34px;margin:0 -6px}
.pk b{display:block;font-size:16px;font-weight:900}.pk small{display:block;font-size:12px;color:#7a6a90}.pk .p{font-size:20px;font-weight:900;margin-top:6px}
.btn{border-radius:999px;box-shadow:0 6px 0 #a8164f;font-weight:900}
.mini{display:grid;grid-template-columns:repeat(3,1fr);gap:8px;margin-top:20px}.mini div{background:#fff;border-radius:16px;padding:12px 6px;text-align:center;font-size:12.5px;font-weight:800;color:#5b4a72}.mini span{display:flex;justify-content:center;color:var(--accent);margin-bottom:4px}
.sec{padding:72px 0}.sec h2{font-size:clamp(30px,4.6vw,48px);line-height:1.02;letter-spacing:-.04em;font-weight:900;text-align:center;margin-bottom:12px}.sec .lead{text-align:center;color:#5b4a72;font-size:18px;max-width:560px;margin:0 auto}
.anat{display:grid;gap:18px;margin-top:40px;align-items:center}@media(min-width:900px){.anat{grid-template-columns:1fr 300px 1fr;gap:30px}}
.anat .big{width:220px;margin:0 auto;background:radial-gradient(circle,#fff 0,#fff0 70%)}
.co{display:grid;gap:14px}.co div{background:#fff;border-radius:22px;padding:18px 20px;box-shadow:0 5px 0 #2b17470f}.co b{display:block;font-size:17px;font-weight:900}.co p{font-size:14.5px;color:#5b4a72}
.co .d{display:inline-block;width:12px;height:12px;border-radius:50%;margin-right:8px;vertical-align:0}
.proof{background:var(--ink);color:#fff;border-radius:40px 40px 0 0}.proof h2{color:#fff}.proof .lead{color:#cbbde0}
.pg{display:grid;gap:16px;margin-top:38px}@media(min-width:900px){.pg{grid-template-columns:repeat(3,1fr)}}
.pc{background:#3a2560;border-radius:26px;padding:24px}.pc h3{font-size:19px;font-weight:900;margin-bottom:14px;display:flex;align-items:center;gap:10px}.pc h3 span{width:34px;height:34px;border-radius:12px;display:flex;align-items:center;justify-content:center;color:var(--ink)}
.ft div{display:flex;justify-content:space-between;padding:8px 0;border-bottom:1px solid #ffffff1a;font-size:14.5px}.ft div:last-child{border:0}.ft b{color:${gm.sun}}
.tb div{margin-bottom:12px;font-size:14px}.tb i{display:block;height:10px;border-radius:9px;background:#ffffff1a;margin-top:6px;overflow:hidden}.tb i::after{content:"";display:block;height:100%;width:var(--w);background:var(--c);border-radius:9px}
.cal{display:grid;grid-template-columns:repeat(7,1fr);gap:5px}.cal i{aspect-ratio:1;border-radius:6px;background:#ffffff14}.cal i.y{background:${gm.mint}}
.pc small{display:block;color:#a998c4;font-size:12px;margin-top:12px}
.revs{display:grid;gap:14px;margin-top:22px}@media(min-width:900px){.revs{grid-template-columns:repeat(3,1fr)}}.rv{background:#fff;color:var(--ink);border-radius:24px;padding:22px}.rv p{margin:8px 0;font-size:16px;font-weight:600}.rv span{font-size:12.5px;color:#7a6a90}.rv .stars{color:#f5a623}.rv em{font-style:normal;font-size:11.5px;font-weight:900;background:#ffe0ec;color:#a8164f;padding:3px 9px;border-radius:999px;margin-left:6px}
.faq{max-width:720px;margin:34px auto 0}.faq details{background:#3a2560;border-radius:18px;padding:16px 20px;margin-bottom:10px}.faq summary{font-weight:900;cursor:pointer}.faq p{color:#cbbde0;margin-top:8px;font-size:15.5px}
.foot{background:var(--ink);border:0;color:#a998c4}.foot a{color:#a998c4}
`, `<div class="bar"><div>${Array(8).fill('<span>Apple <i>●</i></span><span>Berry <i>●</i></span><span>2 bears a day <i>●</i></span><span>Free shipping on 2+ jars <i>●</i></span>').join('')}</div></div>
<header class="nav"><div class="wrap"><span class="logo">bopple<span>.</span></span><span class="cart">${icon('cart', 18)} 0</span></div></header>
<section class="pdp wrap">
  <div class="gal">
    <div class="main" id="main"><div>${jar(gm.pink, 'BOPPLE')}</div></div>
    <div class="thumbs">
      <button class="on" style="background:radial-gradient(circle at 50% 45%,#ffe0ec,#ffc9dc)"><div>${jar(gm.pink, 'BOPPLE')}</div></button>
      <button style="background:radial-gradient(circle,#fff5cf,#ffe48a)"><div>${bearsScene}</div></button>
      <button style="background:#e6fbf3"><div>${facts(gm.grape)}</div></button>
      <button style="background:radial-gradient(circle,#efe6ff,#d8c6ff)"><div>${jar('#a36bff', 'BOPPLE', 'bb')}</div></button>
    </div>
  </div>
  <div class="buy">
    <div class="pills"><span>🍏 Apple + Berry</span><span>Vegan</span><span>2 a day</span></div>
    <span class="stars">${S5}</span> <b style="font-size:14px">4.9</b> <span style="font-size:14px;color:#7a6a90">· verified buyers</span>
    <h1>Greens you <em>chew,</em> not chug.</h1>
    <p class="sub">Two chewy apple-berry bears a day. No powder, no shaker, no pond taste.</p>
    <div class="lbl">Choose your pack</div>
    <div class="packs">
      <button class="pk" data-p="32" data-l="1 jar"><div class="jr">${jar(gm.pink)}</div><b>1 jar</b><small>30 days</small><div class="p">$32</div></button>
      <button class="pk on" data-p="58" data-l="2 jars"><span class="fl">MOST LOVED</span><div class="jr">${jar(gm.pink)}${jar(gm.pink)}</div><b>2 jars</b><small>$29 / jar</small><div class="p">$58</div></button>
      <button class="pk" data-p="78" data-l="3 jars"><span class="fl" style="background:${gm.mint};color:${gm.grape}">BEST VALUE</span><div class="jr">${jar(gm.pink)}${jar(gm.pink)}${jar(gm.pink)}</div><b>3 jars</b><small>$26 / jar</small><div class="p">$78</div></button>
    </div>
    <a class="btn" href="#" id="cta">Add 2 jars · $58</a>
    <div class="mini"><div><span>${icon('truck', 20)}</span>Free shipping 2+</div><div><span>${icon('leaf', 20)}</span>Plant based</div><div><span>${icon('shield', 20)}</span>30-day promise</div></div>
  </div>
</section>
<section class="sec" style="padding-top:20px"><div class="wrap">
  <h2>What is in every bear</h2><p class="lead">A chewy little routine. Here is what you are getting, bear by bear.</p>
  <div class="anat">
    <div class="co"><div><b><span class="d" style="background:${gm.pink}"></span>Real fruit flavour</b><p>Apple and berry juice concentrate, nothing grassy.</p></div><div><b><span class="d" style="background:${gm.sun}"></span>Greens blend</b><p>List the real greens and amounts from the label here.</p></div></div>
    <div class="big"><svg viewBox="-40 -50 80 90">${bear(0, 0, gm.pink, 0, 1.5)}</svg></div>
    <div class="co"><div><b><span class="d" style="background:${gm.mint}"></span>Plant-based chew</b><p>Made with pectin, so it is vegan friendly.</p></div><div><b><span class="d" style="background:#a36bff"></span>Two a day</b><p>Keep the jar by the coffee and you will not forget.</p></div></div>
  </div>
</div></section>
<section class="sec proof"><div class="wrap">
  <h2>The detailed proof</h2><p class="lead">The label, the taste test and the habit, in one place.</p>
  <div class="pg">
    <div class="pc ft"><h3><span style="background:${gm.sun}">${icon('leaf', 18)}</span>The label</h3><div><span>Serving</span><b>2 bears</b></div><div><span>Sugar</span><b>Xg</b></div><div><span>Greens blend</span><b>X mg</b></div><div><span>Gelatin</span><b>None</b></div><div><span>Servings</span><b>30</b></div><small>Replace with the real facts panel.</small></div>
    <div class="pc tb"><h3><span style="background:${gm.pink}">${icon('heart', 18)}</span>The taste test</h3><div>"Tastes like candy"<i style="--w:92%;--c:${gm.pink}"></i></div><div>"Easy to take daily"<i style="--w:88%;--c:${gm.sun}"></i></div><div>"Better than powder"<i style="--w:84%;--c:${gm.mint}"></i></div><small>Illustrative sample data. Replace with your survey.</small></div>
    <div class="pc"><h3><span style="background:${gm.mint}">${icon('clock', 18)}</span>The habit</h3><div class="cal">${Array.from({ length: 28 }, (_, i) => `<i class="${[5, 13].includes(i) ? '' : 'y'}"></i>`).join('')}</div><small>A sample 28-day streak. Two bears, every morning.</small></div>
  </div>
  <div class="revs">
    <div class="rv"><span class="stars">${S5}</span><em>Apple</em><p>"The only greens I have not forgotten about. My kids ask for them too."</p><span>Verified buyer</span></div>
    <div class="rv"><span class="stars">${S5}</span><em>Berry</em><p>"Chewy, not too sweet, and the jar looks cute on the counter."</p><span>Verified buyer</span></div>
    <div class="rv"><span class="stars">${S5}</span><em>Both</em><p>"Swapped my powder for these. No more shaker in the dishwasher."</p><span>Verified buyer</span></div>
  </div>
  <div class="faq">
    <details open><summary>How many do I take?</summary><p>Two bears a day, any time. Most people keep the jar by the coffee.</p></details>
    <details><summary>Are they vegan?</summary><p>Yes, they are made with pectin instead of gelatin.</p></details>
    <details><summary>What if I do not like them?</summary><p>Tell us within 30 days for a full refund.</p></details>
  </div>
</div></section>
<div class="sticky"><a class="btn" href="#" id="scta">Add 2 jars · $58</a></div>
<footer class="foot">© Bopple · Made-up brand for this template<br><br><a href="#">Privacy</a><a href="#">Terms</a><a href="#">Contact</a></footer>
<script>(function(){var main=document.getElementById('main'),th=document.querySelectorAll('.thumbs button');th.forEach(function(b){b.onclick=function(){th.forEach(function(x){x.classList.toggle('on',x===b)});main.innerHTML=b.innerHTML;main.style.background=b.style.background}});
var pk=document.querySelectorAll('.pk');pk.forEach(function(p){p.onclick=function(){pk.forEach(function(x){x.classList.toggle('on',x===p)});var t='Add '+p.dataset.l+' · $'+p.dataset.p;document.getElementById('cta').textContent=t;document.getElementById('scta').textContent=t}})})()</script>`);

// ---------------------------------------------------------------- 5. Long-form
const lf = { a: '#1d4e5f', b: '#0b2239' };
const longForm = doc('Arbor Daily Greens · The whole case', '--accent:#e76f51;--ink:#0b2239;--bg:#fff', `
.bar{background:var(--ink);color:#fff;font-size:13px;text-align:center;padding:9px}
.nav{border-bottom:1px solid #e9edf1}.nav .wrap{height:62px;display:flex;align-items:center;justify-content:space-between}.nav span{font-size:14px;color:#5b6675}.nav .logo{font-size:21px;font-weight:800;letter-spacing:-.04em;color:var(--ink)}
.pdp{display:grid;gap:26px;padding:28px 20px 44px}@media(min-width:900px){.pdp{grid-template-columns:1fr 1fr;gap:56px;padding-top:44px;align-items:center}}
.ph{background:linear-gradient(160deg,#fdeee8,#f7d5c8);border-radius:24px;aspect-ratio:5/4;display:flex;align-items:center;justify-content:center}.ph>div{width:42%}
.buy h1{font-size:clamp(30px,4.4vw,46px);line-height:1.04;letter-spacing:-.035em;margin:10px 0}.buy .sub{color:#4a5565;margin-bottom:18px;font-size:17px}
.radio{display:grid;gap:8px;margin-bottom:16px}.radio label{display:flex;align-items:center;gap:12px;border:2px solid #e4e8ee;border-radius:14px;padding:13px 15px;cursor:pointer;font-size:15.5px}.radio label.on{border-color:var(--ink)}
.radio .dot{width:18px;height:18px;border-radius:50%;border:2px solid #b9c2cd;flex-shrink:0}.radio label.on .dot{border:6px solid var(--ink)}.radio b{margin-left:auto}.radio small{color:#e76f51;font-weight:700;margin-left:6px}
.facts{display:flex;gap:16px;flex-wrap:wrap;margin-top:14px;font-size:13.5px;color:#4a5565}.facts span{display:flex;gap:6px;align-items:center}
.toc{position:sticky;top:0;z-index:10;background:#ffffffee;backdrop-filter:blur(8px);border-top:1px solid #e9edf1;border-bottom:1px solid #e9edf1}.toc .wrap{display:flex;gap:6px;overflow-x:auto;padding-top:10px;padding-bottom:10px;scrollbar-width:none}
.toc a{flex-shrink:0;text-decoration:none;font-size:13.5px;font-weight:600;padding:7px 13px;border-radius:999px;background:#f1f4f7;color:#3a4656}.toc a b{color:var(--accent);margin-right:5px}
.ch{padding:80px 0;scroll-margin-top:56px}.ch.alt{background:#f6f3ee}
.num{font-size:13px;font-weight:800;letter-spacing:.14em;color:var(--accent)}.ch h2{font-size:clamp(30px,4.6vw,50px);line-height:1.04;letter-spacing:-.04em;margin:10px 0 16px;max-width:760px}.ch .lead{font-size:19px;color:#4a5565;max-width:660px}
.two{display:grid;gap:30px;margin-top:36px;align-items:center}@media(min-width:900px){.two{grid-template-columns:1fr 1fr;gap:56px}}
.old{background:#fff;border:1px solid #e4e8ee;border-radius:20px;padding:10px 22px}.old li{list-style:none;display:flex;gap:12px;align-items:center;padding:13px 0;border-bottom:1px dashed #e4e8ee;font-size:16.5px;color:#5b6675}.old li:last-child{border:0}.old s{text-decoration-color:var(--accent);text-decoration-thickness:2px}.old i{font-style:normal;font-size:12px;font-weight:800;color:#9aa5b1;margin-left:auto;flex-shrink:0}
.big{font-size:clamp(22px,3vw,28px);line-height:1.35;letter-spacing:-.02em;font-weight:600}.big em{font-style:normal;color:var(--accent)}
.steps{display:grid;gap:16px;margin-top:40px}@media(min-width:900px){.steps{grid-template-columns:repeat(3,1fr);gap:22px}}
.sp{background:#fff;border-radius:22px;padding:24px;text-align:center}.sp .a{height:150px;display:flex;align-items:center;justify-content:center;margin-bottom:14px}.sp .a>div{width:110px}
.sp i{font-style:normal;display:inline-block;font-size:12px;font-weight:800;color:#fff;background:var(--ink);border-radius:999px;padding:3px 10px}.sp h3{font-size:20px;margin:10px 0 4px}.sp p{color:#5b6675;font-size:15px}
.ings{display:grid;gap:1px;background:#e4e8ee;border:1px solid #e4e8ee;border-radius:20px;overflow:hidden;margin-top:36px}@media(min-width:900px){.ings{grid-template-columns:1fr 1fr}}
.ings>div{background:#fff;padding:22px 24px;display:grid;grid-template-columns:44px 1fr;gap:14px;align-items:start}.ings span{width:44px;height:44px;border-radius:12px;background:#fdeee8;color:var(--accent);display:flex;align-items:center;justify-content:center}.ings b{display:block;font-size:17px}.ings p{font-size:14.5px;color:#5b6675}
.cmp{margin-top:36px;border-radius:20px;overflow:hidden;border:1px solid #e4e8ee;background:#fff}
.cmp .r{display:grid;grid-template-columns:1.4fr 1fr 1fr 1fr;font-size:14.5px;border-bottom:1px solid #eef1f4}.cmp .r:last-child{border:0}.cmp .r>div{padding:14px 10px;display:flex;align-items:center;justify-content:center;text-align:center}.cmp .r>div:first-child{justify-content:flex-start;text-align:left;font-weight:600;padding-left:18px}
.cmp .r>div:nth-child(2){background:#fff5f1;color:var(--accent);font-weight:800}.cmp .h{background:var(--ink);color:#fff;font-weight:700}.cmp .h>div:nth-child(2){background:var(--accent);color:#fff}.cmp .no{color:#a3adb8}
.sum{display:flex;align-items:center;gap:18px;flex-wrap:wrap;margin-top:24px}.sum b{font-size:52px;letter-spacing:-.04em;line-height:1}
.rg{display:grid;gap:14px;margin-top:24px}@media(min-width:900px){.rg{grid-template-columns:1fr 1fr}}.rv{background:#fff;border:1px solid #e4e8ee;border-radius:18px;padding:22px}.rv b{display:block;margin:6px 0 2px;font-size:17px}.rv p{color:#4a5565;font-size:15.5px}.rv span{display:block;margin-top:10px;font-size:12.5px;color:#8b96a3}.rv .stars{color:#f5a623;margin:0}
.faq{max-width:760px;margin-top:28px}.faq details{border-bottom:1px solid #e4e8ee;padding:18px 0}.faq summary{font-weight:700;font-size:17.5px;cursor:pointer;list-style:none;display:flex;justify-content:space-between;gap:12px}.faq summary::after{content:"+";color:var(--accent);font-size:22px;line-height:1}.faq details[open] summary::after{content:"−"}.faq p{color:#4a5565;margin-top:8px}
.end{background:var(--ink);color:#fff;text-align:center;padding:76px 20px}.end h2{font-size:clamp(30px,4.6vw,48px);letter-spacing:-.04em;line-height:1.05;margin:10px auto 12px;max-width:700px}.end p{color:#aab6c5;margin-bottom:24px}.end .btn{max-width:420px;margin:0 auto}
`, `<div class="bar">Free shipping · 30-day money-back guarantee</div>
<header class="nav"><div class="wrap"><span class="logo">arbor</span><span>Read the whole case ↓</span></div></header>
<section class="pdp wrap">
  <div class="ph"><div>${pouch(lf.a, lf.b)}</div></div>
  <div class="buy">
    <span class="stars">${S5}</span> <span style="font-size:14px;color:#5b6675">4.8 from verified buyers</span>
    <h1>Arbor Daily Greens</h1>
    <p class="sub">One scoop of greens that dissolves in cold water. Below is everything we would want to know before buying.</p>
    <div class="radio">
      <label class="on" data-p="49"><span class="dot"></span>Subscribe, every 30 days<small>SAVE 17%</small><b>$49</b></label>
      <label data-p="59"><span class="dot"></span>One-time purchase<b>$59</b></label>
    </div>
    <a class="btn" href="#" id="cta">Add to cart · $49</a>
    <div class="facts"><span>${icon('truck', 16)} Free shipping</span><span>${icon('shield', 16)} 30-day guarantee</span><span>${icon('pause', 16)} Skip anytime</span></div>
  </div>
</section>
<nav class="toc"><div class="wrap"><a href="#c1"><b>01</b>Problem</a><a href="#c2"><b>02</b>How it works</a><a href="#c3"><b>03</b>Ingredients</a><a href="#c4"><b>04</b>Compare</a><a href="#c5"><b>05</b>Reviews</a><a href="#c6"><b>06</b>FAQ</a></div></nav>
<section class="ch alt" id="c1"><div class="wrap">
  <span class="num">01 · THE PROBLEM</span><h2>Most greens routines die in the first week</h2><p class="lead">Not from lack of willpower. From too many steps at the worst time of day.</p>
  <div class="two">
    <ul class="old"><li><s>Get the blender out</s><i>2 MIN</i></li><li><s>Mask the taste with juice</s><i>1 MIN</i></li><li><s>Fight the clumps</s><i>1 MIN</i></li><li><s>Wash everything</s><i>3 MIN</i></li></ul>
    <p class="big">Seven minutes of friction, every morning. <em>Three skipped days later</em>, the tub moves behind the oats for good.</p>
  </div>
</div></section>
<section class="ch" id="c2"><div class="wrap">
  <span class="num">02 · HOW IT WORKS</span><h2>Ten seconds, one glass, nothing to wash</h2><p class="lead">We made the routine smaller than the excuse.</p>
  <div class="steps" style="background:none">
    <div class="sp" style="background:#f6f3ee"><div class="a"><div>${pouch(lf.a, lf.b)}</div></div><i>STEP 1</i><h3>Scoop</h3><p>One level scoop. No measuring.</p></div>
    <div class="sp" style="background:#f6f3ee"><div class="a"><div>${glass('#9cc77a', true)}</div></div><i>STEP 2</i><h3>Stir into cold water</h3><p>Dissolves in about ten seconds.</p></div>
    <div class="sp" style="background:#f6f3ee"><div class="a"><div>${glass('#86b86a')}</div></div><i>STEP 3</i><h3>Drink</h3><p>Green apple and mint. Done.</p></div>
  </div>
</div></section>
<section class="ch alt" id="c3"><div class="wrap">
  <span class="num">03 · INGREDIENTS</span><h2>What is inside, and why it is there</h2><p class="lead">Replace these with the real ingredient list and the honest reason for each.</p>
  <div class="ings">
    <div><span>${icon('leaf', 22)}</span><div><b>Leafy greens blend</b><p>Spinach, kale and wheatgrass, finely milled so it dissolves.</p></div></div>
    <div><span>${icon('drop', 22)}</span><div><b>Spirulina &amp; chlorella</b><p>Algae greens, balanced by the fruit so it does not taste of the sea.</p></div></div>
    <div><span>${icon('heart', 22)}</span><div><b>Green apple &amp; mint</b><p>Real flavour, so you can drink it straight.</p></div></div>
    <div><span>${icon('spark', 22)}</span><div><b>Fibre blend</b><p>Inulin and acacia, for a smooth texture.</p></div></div>
  </div>
</div></section>
<section class="ch" id="c4"><div class="wrap">
  <span class="num">04 · COMPARE</span><h2>How it stacks up</h2><p class="lead">Against the two things most people try first.</p>
  <div class="cmp">
    <div class="r h"><div></div><div>Arbor</div><div>Typical powder</div><div>Pills</div></div>
    <div class="r"><div>Mixes in cold water</div><div>✓</div><div class="no">Blender</div><div class="no">—</div></div>
    <div class="r"><div>Taste</div><div>Apple mint</div><div class="no">Grassy</div><div class="no">None</div></div>
    <div class="r"><div>Steps per day</div><div>1</div><div class="no">4+</div><div class="no">2–6 pills</div></div>
    <div class="r"><div>30-day guarantee</div><div>✓</div><div class="no">Varies</div><div class="no">Varies</div></div>
  </div>
</div></section>
<section class="ch alt" id="c5"><div class="wrap">
  <span class="num">05 · REVIEWS</span><h2>What verified buyers say</h2>
  <div class="sum"><b>4.8</b><div><span class="stars">${S5}</span><br><span style="font-size:14px;color:#5b6675">Average from verified-buyer reviews</span></div></div>
  <div class="rg">
    <div class="rv"><span class="stars">${S5}</span><b>No more blender</b><p>"I kept quitting because of the cleanup. This is a glass and a spoon."</p><span>Verified buyer</span></div>
    <div class="rv"><span class="stars">${S5}</span><b>Actually tastes nice</b><p>"Apple and mint. I drink it straight from the fridge water."</p><span>Verified buyer</span></div>
    <div class="rv"><span class="stars">${S5}</span><b>Third month in</b><p>"Longest I have kept any morning habit."</p><span>Verified buyer</span></div>
    <div class="rv"><span class="stars">★★★★☆</span><b>Good value on subscribe</b><p>"Cheaper than my old powder and I finish every pouch."</p><span>Verified buyer</span></div>
  </div>
</div></section>
<section class="ch" id="c6"><div class="wrap">
  <span class="num">06 · FAQ</span><h2>Questions, answered</h2>
  <div class="faq">
    <details open><summary>How do I take it?</summary><p>One scoop in 300 ml of cold water, once a day.</p></details>
    <details><summary>Can I cancel the subscription?</summary><p>Yes, skip or cancel anytime from your account in one click.</p></details>
    <details><summary>What if it is not for me?</summary><p>Email us within 30 days for a full refund.</p></details>
    <details><summary>How long does shipping take?</summary><p>Most orders arrive in 3 to 5 business days.</p></details>
  </div>
</div></section>
<section class="end"><span class="eyebrow">That is the whole case</span><h2>Try it for 30 days. Keep it, or get your money back.</h2><p>Free shipping, skip or cancel anytime.</p><a class="btn" href="#">Add to cart · $49</a></section>
<div class="sticky"><a class="btn" href="#" id="scta">Add to cart · $49</a></div>
<footer class="foot">© Arbor<br><br><a href="#">Privacy</a><a href="#">Terms</a><a href="#">Contact</a></footer>
<script>(function(){var l=document.querySelectorAll('.radio label');l.forEach(function(x){x.onclick=function(){l.forEach(function(y){y.classList.toggle('on',y===x)});var t='Add to cart · $'+x.dataset.p;document.getElementById('cta').textContent=t;document.getElementById('scta').textContent=t}})})()</script>`);

// ---------------------------------------------------------------- 6. Membership home
const mb = { a: '#4f46e5', b: '#312e81' };
const membership = doc('Arbor · Greens on autopilot', '--accent:#4f46e5;--ink:#14132b;--bg:#f6f5f1', `
.nav{position:absolute;left:0;right:0;top:0;z-index:5}.nav .wrap{height:70px;display:flex;align-items:center;gap:32px;color:#fff}.nav .logo{font-size:23px;font-weight:800;letter-spacing:-.045em;color:#fff}
.nav .links{display:none;gap:26px;font-size:14.5px;color:#c7c5ea}@media(min-width:900px){.nav .links{display:flex}}.nav .r{margin-left:auto;display:flex;gap:16px;align-items:center}.nav .pill{background:#fff;color:var(--ink);font-size:13.5px;font-weight:700;padding:8px 14px;border-radius:999px;text-decoration:none}
.hero{background:radial-gradient(900px 500px at 75% 30%,#3b3591,#14132b 70%);color:#fff;padding:110px 0 70px;overflow:hidden}
.hero .wrap{display:grid;gap:36px;align-items:center}@media(min-width:900px){.hero .wrap{grid-template-columns:1.1fr 1fr}.hero{padding:140px 0 100px}}
.hero h1{font-size:clamp(40px,6.4vw,76px);line-height:.98;letter-spacing:-.05em;font-weight:800;margin:14px 0 18px}.hero h1 span{color:#a5b4fc}
.hero p{font-size:19px;color:#c7c5ea;max-width:480px;margin-bottom:28px}
.cta{display:flex;gap:10px;flex-wrap:wrap}.cta .btn{width:auto}.cta .ghost{background:transparent;box-shadow:inset 0 0 0 2px #ffffff44}
.hero .art{position:relative;max-width:420px;margin:0 auto;width:100%}.hero .art .disc{position:absolute;inset:8%;border-radius:50%;background:radial-gradient(circle,#e0e7ff 0,#c7d2fe 52%,#a5b4fc33 53%,#6366f100 70%)}.hero .art>div:last-of-type{position:relative;width:62%;margin:0 auto}
.chip{position:absolute;background:#fff;color:var(--ink);border-radius:14px;padding:10px 14px;font-size:13px;font-weight:600;box-shadow:0 18px 40px -16px #000a;display:flex;gap:8px;align-items:center;z-index:2}.chip.a{left:0;top:16%}.chip.b{right:0;bottom:18%}
.stats{display:flex;gap:28px;flex-wrap:wrap;margin-top:34px;color:#c7c5ea;font-size:13.5px}.stats b{display:block;color:#fff;font-size:22px}
.quotes{background:#fff;border-bottom:1px solid #e9e7e0}.quotes .wrap{display:grid;gap:10px;padding-top:24px;padding-bottom:24px}@media(min-width:900px){.quotes .wrap{grid-template-columns:repeat(3,1fr);gap:30px}}
.quotes div{display:flex;gap:10px;align-items:center;font-size:15px;color:#3f3d56}.quotes .stars{flex-shrink:0;font-size:12px}
.sec{padding:84px 0}.sec .h{text-align:center;max-width:640px;margin:0 auto 40px}.sec h2{font-size:clamp(30px,4.6vw,48px);line-height:1.04;letter-spacing:-.04em;margin:10px 0}.sec .h p{color:#5c5a70;font-size:18px}
.how{display:grid;gap:16px}@media(min-width:900px){.how{grid-template-columns:repeat(3,1fr);gap:22px}}
.hw{background:#fff;border-radius:24px;padding:28px}.hw .n{width:48px;height:48px;border-radius:14px;background:#eef0ff;color:var(--accent);display:flex;align-items:center;justify-content:center;margin-bottom:18px}.hw h3{font-size:20px;letter-spacing:-.02em;margin-bottom:6px}.hw p{color:#5c5a70;font-size:15.5px}
.range{display:grid;grid-template-columns:repeat(3,1fr);gap:12px}.rg{border-radius:22px;padding:18px 10px;text-align:center}.rg>div{width:64%;margin:0 auto 10px}.rg b{display:block;font-size:15px}.rg span{font-size:13px;color:#5c5a70}
.plans{display:grid;gap:18px;max-width:900px;margin:0 auto}@media(min-width:900px){.plans{grid-template-columns:1.1fr 1fr;align-items:stretch}}
.pl{border-radius:28px;padding:32px 28px;background:#fff;border:1px solid #e6e3da;display:flex;flex-direction:column}.pl.m{background:var(--ink);color:#fff;border:0;position:relative;box-shadow:0 30px 60px -30px #4f46e5aa}
.pl .t{font-size:13px;font-weight:800;letter-spacing:.12em;text-transform:uppercase;color:#8f8da3}.pl.m .t{color:#a5b4fc}
.pl .fl{position:absolute;top:24px;right:24px;background:#a5b4fc;color:var(--ink);font-size:11.5px;font-weight:800;padding:5px 10px;border-radius:999px}
.pl .pr{font-size:52px;font-weight:800;letter-spacing:-.04em;margin:10px 0 2px}.pl .pr small{font-size:16px;font-weight:500;color:#8f8da3;letter-spacing:0}.pl .pp{font-size:14px;color:#8f8da3;margin-bottom:20px}
.pl ul{list-style:none;margin-bottom:24px;flex:1}.pl li{display:flex;gap:10px;padding:8px 0;font-size:15.5px;border-bottom:1px solid #ffffff14}.pl:not(.m) li{border-color:#eeebe3}.pl li span{color:#818cf8;flex-shrink:0}.pl li.x{color:#a9a7b8}.pl li.x span{color:#cfcde0}
.pl:not(.m) .btn{background:var(--ink);box-shadow:none}
.perks{display:grid;grid-template-columns:repeat(2,1fr);gap:12px;margin-top:40px}@media(min-width:900px){.perks{grid-template-columns:repeat(4,1fr)}}.perks div{background:#eef0ff;border-radius:18px;padding:18px;font-size:14.5px;color:#3f3d56}.perks span{color:var(--accent);display:block;margin-bottom:8px}.perks b{display:block;color:var(--ink)}
.faq{display:grid;gap:12px;max-width:900px;margin:0 auto}@media(min-width:900px){.faq{grid-template-columns:1fr 1fr}}.faq details{background:#fff;border-radius:18px;padding:18px 20px}.faq summary{font-weight:700;cursor:pointer}.faq p{color:#5c5a70;font-size:15px;margin-top:8px}
.ft{background:var(--ink);color:#b6b4cf;padding:56px 0 120px;font-size:14px}@media(min-width:900px){.ft{padding-bottom:40px}}.ft .g{display:grid;gap:28px}@media(min-width:900px){.ft .g{grid-template-columns:1.4fr 1fr 1fr 1fr}}
.ft b{color:#fff;display:block;margin-bottom:10px}.ft a{display:block;text-decoration:none;padding:3px 0}.ft .logo{font-size:23px;font-weight:800;letter-spacing:-.045em;color:#fff;margin-bottom:10px;display:block}
.ft form{display:flex;gap:8px;margin-top:14px}.ft input{flex:1;min-width:0;border-radius:10px;border:1px solid #ffffff2a;background:#ffffff10;color:#fff;padding:11px 12px;font:inherit}.ft button{border:0;border-radius:10px;background:var(--accent);color:#fff;font-weight:700;padding:0 16px;font:inherit;font-weight:700}
.ft .cp{border-top:1px solid #ffffff1a;margin-top:36px;padding-top:20px;font-size:12.5px}
`, `<header class="nav"><div class="wrap"><span class="logo">arbor</span><nav class="links"><span>Shop</span><span>Membership</span><span>How it works</span><span>Reviews</span></nav><div class="r">${icon('user', 20)}${icon('cart', 20)}<a class="pill" href="#plans">Join</a></div></div></header>
<section class="hero"><div class="wrap">
  <div><span class="eyebrow" style="color:#a5b4fc">Arbor membership</span><h1>Greens, on <span>autopilot.</span></h1><p>One scoop of cold-water greens, delivered every month. Members save 20% and never run out.</p>
    <div class="cta"><a class="btn" href="#plans">Become a member</a><a class="btn ghost" href="#plans">Buy once</a></div>
    <div class="stats"><div><b>4.8 ★</b>verified-buyer average</div><div><b>10 sec</b>to mix in cold water</div><div><b>1 click</b>to skip or cancel</div></div></div>
  <div class="art"><div class="disc"></div><span class="chip a"><span class="stars">★★★★★</span> "Never run out now"</span><span class="chip b">${icon('refresh', 16)} Next box: in 12 days</span><div>${pouch(mb.a, mb.b)}</div></div>
</div></section>
<section class="quotes"><div class="wrap"><div><span class="stars">${S5}</span>"I forget everything. The box doesn't."</div><div><span class="stars">${S5}</span>"Skipping a month took one click."</div><div><span class="stars">${S5}</span>"Tastes like apple, not lawn."</div></div></section>
<section class="sec"><div class="wrap">
  <div class="h"><span class="eyebrow">Prove it</span><h2>Three flavours, one scoop</h2><p>Every pouch dissolves in cold water in about ten seconds.</p></div>
  <div class="range"><div class="rg" style="background:#e8ecff"><div>${pouch(mb.a, mb.b, 'ARBOR', 'APPLE MINT')}</div><b>Apple Mint</b><span>Bright, fresh</span></div><div class="rg" style="background:#fdeedd"><div>${pouch('#e08a2e', '#8a4b0f', 'ARBOR', 'GINGER CITRUS')}</div><b>Ginger Citrus</b><span>Warm, zesty</span></div><div class="rg" style="background:#fbe3ee"><div>${pouch('#c0346e', '#7a1c44', 'ARBOR', 'BERRY')}</div><b>Berry</b><span>Soft, sweet</span></div></div>
</div></section>
<section class="sec" style="padding-top:0"><div class="wrap">
  <div class="h"><span class="eyebrow">Explain it</span><h2>How membership works</h2><p>No contracts and no hoops. You stay because it is easier, not because it is hard to leave.</p></div>
  <div class="how">
    <div class="hw"><div class="n">${icon('heart', 24)}</div><h3>1. Pick your flavour</h3><p>Start with one, switch any month.</p></div>
    <div class="hw"><div class="n">${icon('truck', 24)}</div><h3>2. We ship every 30 days</h3><p>Free shipping, at the member price, before you run out.</p></div>
    <div class="hw"><div class="n">${icon('pause', 24)}</div><h3>3. Skip or cancel in one click</h3><p>Travelling? Pause. Done? Cancel. No calls.</p></div>
  </div>
</div></section>
<section class="sec" id="plans" style="background:#fff"><div class="wrap">
  <div class="h"><span class="eyebrow">Then choose</span><h2>Membership or one-time</h2><p>Same pouch, same guarantee. Members simply pay less and never run out.</p></div>
  <div class="plans">
    <div class="pl m"><span class="fl">SAVE 20%</span><span class="t">Membership</span><div class="pr">$47<small> / month</small></div><div class="pp">$1.57 per serving · billed monthly</div><ul><li><span>${icon('check', 18)}</span>30 servings every 30 days</li><li><span>${icon('check', 18)}</span>Free shipping, always</li><li><span>${icon('check', 18)}</span>Free glass shaker in your first box</li><li><span>${icon('check', 18)}</span>Switch flavours, skip or cancel anytime</li></ul><a class="btn" href="#">Become a member</a></div>
    <div class="pl"><span class="t">One-time</span><div class="pr">$59<small> once</small></div><div class="pp">$1.97 per serving</div><ul><li><span>${icon('check', 18)}</span>30 servings</li><li><span>${icon('check', 18)}</span>Free shipping over $40</li><li class="x"><span>${icon('check', 18)}</span>No free shaker</li><li class="x"><span>${icon('check', 18)}</span>Reorder manually</li></ul><a class="btn" href="#">Buy once</a></div>
  </div>
  <div class="perks"><div><span>${icon('gift', 22)}</span><b>Member gifts</b>A surprise every 3rd box</div><div><span>${icon('spark', 22)}</span><b>Early flavours</b>Try new ones first</div><div><span>${icon('shield', 22)}</span><b>30-day guarantee</b>On your first box</div><div><span>${icon('refresh', 22)}</span><b>Flexible</b>Change dates anytime</div></div>
</div></section>
<section class="sec"><div class="wrap"><div class="h"><h2>Questions</h2></div><div class="faq">
  <details open><summary>Can I cancel anytime?</summary><p>Yes, from your account in one click. No calls or emails.</p></details>
  <details><summary>Can I change flavour?</summary><p>Any month, before your next box ships.</p></details>
  <details><summary>What if I do not like it?</summary><p>Your first box is covered by our 30-day guarantee.</p></details>
  <details><summary>When will I be charged?</summary><p>Today, then every 30 days. We email you 3 days before.</p></details>
</div></div></section>
<div class="sticky"><a class="btn" href="#plans">Become a member · $47/mo</a></div>
<footer class="ft"><div class="wrap"><div class="g">
  <div><span class="logo">arbor</span>Cold-water greens, on autopilot.<form onsubmit="return false"><input placeholder="Email for member news" aria-label="Email"><button>Join</button></form></div>
  <div><b>Shop</b><a href="#">Daily Greens</a><a href="#">Membership</a><a href="#">Gift cards</a></div>
  <div><b>Help</b><a href="#">FAQ</a><a href="#">Shipping</a><a href="#">Contact</a></div>
  <div><b>Company</b><a href="#">Our story</a><a href="#">Reviews</a><a href="#">Privacy</a></div>
</div><div class="cp">© Arbor · Terms · Privacy</div></div></footer>`);

// ---------------------------------------------------------------- 7. Offer cards
const oc = { a: '#2f6b4f', b: '#1f4a37' };
const freePack = `<span class="fp">${pouch('#f97316', '#9a3412', 'FREE', 'TRAVEL PACK')}</span>`;
const stack = (n, free) => `<div class="stack">${Array(n).fill(`<span class="pp">${pouch(oc.a, oc.b)}</span>`).join('')}${Array(free).fill(freePack).join('')}</div>`;
const offerCards = doc('Arbor Daily Greens · Offers', '--accent:#ea580c;--ink:#111111;--bg:#fff', `
.bar{background:var(--accent);color:#fff;font-size:13.5px;font-weight:700;text-align:center;padding:9px}.bar b{font-variant-numeric:tabular-nums;background:#00000026;padding:2px 8px;border-radius:6px;margin-left:6px}
.nav{border-bottom:1px solid #eee}.nav .wrap{height:60px;display:flex;align-items:center;justify-content:space-between}.nav .logo{font-size:21px;font-weight:900;letter-spacing:-.05em;color:var(--ink)}.nav small{display:flex;gap:6px;align-items:center;font-size:13px;color:#666}
.head{text-align:center;padding:40px 20px 30px}.head h1{font-size:clamp(32px,5.4vw,58px);line-height:1;letter-spacing:-.045em;font-weight:900;margin:12px auto;max-width:820px}.head h1 em{font-style:normal;color:var(--accent)}.head p{font-size:18px;color:#555;max-width:560px;margin:0 auto}
.rate{display:inline-flex;align-items:center;gap:8px;background:#fff7ed;border-radius:999px;padding:6px 14px;font-size:13.5px;font-weight:600}
.offers{display:grid;gap:16px;padding-bottom:60px}@media(min-width:900px){.offers{grid-template-columns:repeat(3,1fr);gap:20px;align-items:stretch}}
.of{border:2px solid #ececec;border-radius:26px;overflow:hidden;background:#fff;cursor:pointer;transition:box-shadow .2s,border-color .2s}.of.on{border-color:var(--ink);box-shadow:0 24px 50px -28px #0008}
.of .lb{font-size:12px;font-weight:800;letter-spacing:.14em;text-transform:uppercase;padding:10px;text-align:center;background:#f4f4f4;color:#666}
.of.best .lb{background:var(--ink);color:#fff}.of.best{border-color:var(--ink)}@media(min-width:900px){.of.best{padding-bottom:16px}}
.of .in{padding:22px 22px 24px}.of h3{font-size:24px;letter-spacing:-.03em;font-weight:900}.of .q{color:#666;font-size:14.5px}
.stack{display:flex;justify-content:center;align-items:flex-end;height:120px;margin:18px 0 14px}.stack .pp{width:64px;margin:0 -12px}.stack .fp{width:40px;margin:0 -8px 0 -4px;transform:rotate(8deg)}
.frees{display:flex;justify-content:center;flex-wrap:wrap;gap:6px;min-height:28px}.frees span{background:#fff1e6;color:#c2410c;font-size:12.5px;font-weight:800;padding:5px 10px;border-radius:999px}.frees .no{background:#f4f4f4;color:#999}
.ps{text-align:center;margin:16px 0 4px}.ps b{font-size:44px;font-weight:900;letter-spacing:-.04em}.ps small{font-size:15px;color:#666}
.tot{text-align:center;font-size:14.5px;color:#555;margin-bottom:16px}.tot s{color:#aaa;margin-left:6px}.tot strong{color:#15803d;margin-left:6px}
.of ul{list-style:none;margin:0 0 18px;font-size:14.5px}.of li{display:flex;gap:8px;padding:5px 0}.of li span{color:var(--accent);flex-shrink:0}
.of:not(.best) .btn{background:#fff;color:var(--ink);box-shadow:inset 0 0 0 2px var(--ink)}
.of .sh{text-align:center;font-size:12.5px;color:#888;margin-top:10px}@media(max-width:899px){.of.best{order:-1}}
.whatfree{background:#fff7ed;border-radius:26px;padding:24px;display:grid;gap:18px;align-items:center;margin-bottom:70px}@media(min-width:900px){.whatfree{grid-template-columns:110px 1fr auto;padding:26px 36px}}
.whatfree .art{width:80px;margin:0 auto;transform:rotate(-6deg)}.whatfree h3{font-size:20px;letter-spacing:-.02em}.whatfree p{color:#555;font-size:15.5px}.whatfree .f{display:flex;gap:16px;flex-wrap:wrap;font-size:13.5px;font-weight:700}.whatfree .f span{display:flex;gap:6px;align-items:center}
.proof{background:#111;color:#fff;padding:80px 0}.proof h2{font-size:clamp(30px,4.6vw,50px);letter-spacing:-.045em;line-height:1.02;font-weight:900;text-align:center;margin:10px 0 40px}
.wk{display:grid;gap:14px}@media(min-width:900px){.wk{grid-template-columns:repeat(3,1fr)}}.wk div{border:1px solid #ffffff1f;border-radius:22px;padding:24px}.wk i{font-style:normal;font-size:12px;font-weight:800;letter-spacing:.14em;color:var(--accent)}.wk b{display:block;font-size:20px;margin:8px 0 6px;letter-spacing:-.02em}.wk p{color:#b8b8b8;font-size:15px}
.rg{display:grid;gap:14px;margin-top:14px}@media(min-width:900px){.rg{grid-template-columns:1fr 1fr 1fr}}.rv{background:#1c1c1c;border-radius:22px;padding:24px}.rv p{font-size:17px;margin:10px 0}.rv span{font-size:12.5px;color:#888}.rv .stars{color:#f5a623}
.seal{display:flex;gap:20px;align-items:center;justify-content:center;flex-wrap:wrap;margin-top:44px;text-align:left}.seal .s{width:96px;height:96px;border-radius:50%;border:3px dashed var(--accent);display:flex;align-items:center;justify-content:center;text-align:center;font-weight:900;font-size:13px;line-height:1.1;color:var(--accent)}.seal p{max-width:420px;color:#ccc}
.again{text-align:center;padding:60px 20px}.again h2{font-size:clamp(26px,3.6vw,36px);letter-spacing:-.035em;font-weight:900;margin-bottom:16px}.again .btn{max-width:360px;margin:0 auto}
`, `<div class="bar">Free packs end tonight <b id="cd">03:59:59</b></div>
<header class="nav"><div class="wrap"><span class="logo">arbor</span><small>${icon('lock', 15)} Secure checkout</small></div></header>
<section class="head"><span class="rate"><span class="stars">${S5}</span> 4.8 · verified buyers</span><h1>Pick your offer. More pouches, <em>more free packs.</em></h1><p>Every offer ships free and is covered by the 30-day money-back guarantee.</p></section>
<section class="wrap offers" id="offers">
  <div class="of"><div class="lb">Try it</div><div class="in"><h3>1 pouch</h3><div class="q">30 servings</div>${stack(1, 0)}<div class="frees"><span class="no">No free packs</span></div><div class="ps"><b>$1.97</b><small> / serving</small></div><div class="tot">$59 today</div><ul><li><span>${icon('check', 18)}</span>Free shipping</li><li><span>${icon('check', 18)}</span>30-day guarantee</li></ul><a class="btn" href="#">Choose 1 pouch</a><div class="sh">Ships in 1–2 days</div></div></div>
  <div class="of best on"><div class="lb">★ Most popular</div><div class="in"><h3>2 pouches</h3><div class="q">60 servings + 2 free packs</div>${stack(2, 2)}<div class="frees"><span>+2 FREE travel packs</span></div><div class="ps"><b>$1.63</b><small> / serving</small></div><div class="tot">$98 today<s>$118</s><strong>Save $20</strong></div><ul><li><span>${icon('check', 18)}</span>Free shipping</li><li><span>${icon('check', 18)}</span>2 free travel packs ($12 value)</li><li><span>${icon('check', 18)}</span>30-day guarantee</li></ul><a class="btn" href="#">Choose 2 pouches</a><div class="sh">Ships in 1–2 days</div></div></div>
  <div class="of"><div class="lb">Best value</div><div class="in"><h3>3 pouches</h3><div class="q">90 servings + 4 free packs</div>${stack(3, 4)}<div class="frees"><span>+4 FREE travel packs</span><span>Free shaker</span></div><div class="ps"><b>$1.47</b><small> / serving</small></div><div class="tot">$132 today<s>$177</s><strong>Save $45</strong></div><ul><li><span>${icon('check', 18)}</span>Free shipping</li><li><span>${icon('check', 18)}</span>4 free travel packs + shaker</li><li><span>${icon('check', 18)}</span>30-day guarantee</li></ul><a class="btn" href="#">Choose 3 pouches</a><div class="sh">Ships in 1–2 days</div></div></div>
</section>
<section class="wrap"><div class="whatfree"><div class="art">${pouch('#f97316', '#9a3412', 'FREE', 'TRAVEL PACK')}</div><div><h3>What is a free pack?</h3><p>A 7-serving travel pouch for the gym bag, the office drawer or a weekend away. Same recipe, smaller pouch.</p></div><div class="f"><span>${icon('clock', 16)} 7 servings</span><span>${icon('truck', 16)} Ships with your order</span></div></div></section>
<section class="proof"><div class="wrap">
  <div style="text-align:center"><span class="eyebrow">Then the proof</span></div><h2>What the first month looks like</h2>
  <div class="wk">
    <div><i>WEEK 1</i><b>"It is just easy"</b><p>Most people say the cold-water mix is what surprised them first.</p></div>
    <div><i>WEEK 2</i><b>"It became automatic"</b><p>The pouch moves next to the kettle and stops being a decision.</p></div>
    <div><i>WEEK 4</i><b>"I finished a pouch"</b><p>For many buyers, the first greens they have ever finished.</p></div>
  </div>
  <div class="rg">
    <div class="rv"><span class="stars">${S5}</span><p>"The free travel packs live in my gym bag. Never miss a day now."</p><span>Verified buyer</span></div>
    <div class="rv"><span class="stars">${S5}</span><p>"Went with three pouches. Cheapest per scoop and I use it daily."</p><span>Verified buyer</span></div>
    <div class="rv"><span class="stars">${S5}</span><p>"Tastes like apple and mint, mixes in seconds. Simple as that."</p><span>Verified buyer</span></div>
  </div>
  <div class="seal"><div class="s">30-DAY<br>MONEY<br>BACK</div><p>Use the whole pouch. If it has not earned a place in your mornings, email us within 30 days for a full refund. Keep the free packs.</p></div>
</div></section>
<section class="again"><h2>Ready to pick your offer?</h2><a class="btn" href="#offers">Back to the offers ↑</a></section>
<div class="sticky"><a class="btn" href="#offers">Choose my offer</a></div>
<footer class="foot">© Arbor<br><br><a href="#">Privacy</a><a href="#">Terms</a><a href="#">Contact</a></footer>
<script>(function(){var of=document.querySelectorAll('.of');of.forEach(function(o){o.onclick=function(){of.forEach(function(x){x.classList.toggle('on',x===o)})}});
var end=Date.now()+4*3600e3-1e3,el=document.getElementById('cd');function p(n){return(n<10?'0':'')+n}function tick(){var s=Math.max(0,Math.floor((end-Date.now())/1e3));el.textContent=p(Math.floor(s/3600))+':'+p(Math.floor(s%3600/60))+':'+p(s%60)}tick();setInterval(tick,1000)})()</script>`);

// ---------------------------------------------------------------- 8. Package choice
const pc = { a: '#6b7d33', b: '#3d4a17' };
const landscape = `<svg viewBox="0 0 1200 520" preserveAspectRatio="xMidYMax slice" xmlns="http://www.w3.org/2000/svg" aria-hidden="true"><rect width="1200" height="520" fill="#e9e2cf"/><circle cx="900" cy="250" r="96" fill="#f2c879"/><path d="M0 400Q200 350 420 385T820 370T1200 350V520H0z" fill="#b9c08d"/><path d="M0 440Q260 400 520 430T1000 410T1200 420V520H0z" fill="#8d9a55"/><path d="M0 480Q300 450 640 475T1200 465V520H0z" fill="#5f6d2c"/></svg>`;
const packArt = (n) => `<div class="pa">${Array(n).fill(`<span>${pouch(pc.a, pc.b)}</span>`).join('')}</div>`;
const packageChoice = doc('The Arbor story', `--accent:${pc.b};--ink:#23261c;--bg:#f2efe6`, `
.nav{position:absolute;top:0;left:0;right:0;z-index:3}.nav .wrap{height:68px;display:flex;align-items:center;justify-content:space-between}.nav b{font-family:${SERIF};font-size:24px}.nav span{font-size:14px;color:#4a4d3c}
.hero{position:relative;min-height:720px;overflow:hidden;display:flex;align-items:flex-start}.hero>svg{position:absolute;inset:0;width:100%;height:100%}
.hero .wrap{position:relative;display:grid;gap:20px;align-items:center;width:100%;padding-top:100px;padding-bottom:40px}@media(min-width:900px){.hero .wrap{grid-template-columns:1.3fr 1fr}}
.hero h1{font-family:${SERIF};font-size:clamp(40px,6.4vw,78px);line-height:.98;letter-spacing:-.03em;font-weight:600;max-width:640px}.hero p{font-size:19px;color:#3d4030;max-width:470px;margin:18px 0 0}
.hero .art{width:200px;margin:0 auto}@media(min-width:900px){.hero .art{width:250px;margin-top:160px}}
.scroll{display:inline-flex;gap:8px;align-items:center;margin-top:26px;font-size:13px;font-weight:700;letter-spacing:.12em;text-transform:uppercase;color:var(--accent)}
.chap{padding:90px 0}.chap .row{display:grid;gap:34px;align-items:center}@media(min-width:900px){.chap .row{grid-template-columns:1fr 1fr;gap:80px}.chap.flip .pic{order:2}}
.pic{border-radius:6px;aspect-ratio:4/3.4;display:flex;align-items:center;justify-content:center;gap:4%;overflow:hidden}.pic>div{width:30%}
.rn{font-family:${SERIF};font-size:80px;line-height:1;color:#c9c2a8;font-style:italic}.chap h2{font-family:${SERIF};font-size:clamp(30px,4.2vw,46px);font-weight:600;letter-spacing:-.02em;line-height:1.08;margin:6px 0 16px}.chap p{font-size:18.5px;color:#4a4d3c;margin-bottom:14px}
.band{background:var(--accent);color:#f2efe6;padding:90px 20px;text-align:center}.band q{display:block;font-family:${SERIF};font-size:clamp(28px,4.4vw,48px);line-height:1.18;font-style:italic;max-width:900px;margin:0 auto 18px}.band span{font-size:14px;color:#c8cfa8}
.notice{padding:90px 0}.notice h2{font-family:${SERIF};font-size:clamp(30px,4vw,44px);font-weight:600;letter-spacing:-.02em;text-align:center;margin-bottom:34px}
.cl{display:grid;gap:12px;max-width:860px;margin:0 auto}@media(min-width:800px){.cl{grid-template-columns:1fr 1fr}}.cl div{display:flex;gap:14px;align-items:flex-start;background:#fbf9f3;border-radius:16px;padding:18px 20px;font-size:16px}.cl span{color:var(--accent);flex-shrink:0;margin-top:2px}
.qs{display:grid;gap:14px;margin-top:40px}@media(min-width:900px){.qs{grid-template-columns:repeat(3,1fr)}}.qs div{border-top:2px solid var(--ink);padding-top:16px}.qs p{font-family:${SERIF};font-size:19px;line-height:1.45;margin:8px 0}.qs span{font-size:13px;color:#7a7c6a}.qs .stars{color:#c08a1e}
.choose{background:#e7e2d2;padding:90px 0}.choose h2{font-family:${SERIF};font-size:clamp(32px,4.6vw,52px);font-weight:600;letter-spacing:-.02em;text-align:center;line-height:1.05}.choose .lead{text-align:center;color:#4a4d3c;margin:10px 0 36px}
.packs{display:grid;gap:14px}@media(min-width:900px){.packs{grid-template-columns:repeat(3,1fr);gap:20px}}
.pk{position:relative;background:#fbf9f3;border:2px solid transparent;border-radius:24px;padding:24px;cursor:pointer;display:grid;grid-template-columns:110px 1fr;gap:16px;align-items:center}@media(min-width:900px){.pk{grid-template-columns:1fr;text-align:center;padding:30px 24px}}
.pk.on{border-color:var(--accent);box-shadow:0 24px 50px -30px #3d4a17}.pk .fl{position:absolute;top:-12px;left:50%;transform:translateX(-50%);background:var(--accent);color:#fff;font-size:11px;font-weight:800;letter-spacing:.1em;padding:5px 12px;border-radius:999px;white-space:nowrap}
.pa{display:flex;justify-content:center;align-items:flex-end;height:96px}@media(min-width:900px){.pa{height:140px}}.pa span{width:44px;margin:0 -9px}@media(min-width:900px){.pa span{width:64px;margin:0 -12px}}.pk:first-child .pa span{width:64px}@media(min-width:900px){.pk:first-child .pa span{width:90px}}
@media(max-width:899px){.pk:last-child .pa span{width:30px;margin:0 -6px}}
.pk h3{font-family:${SERIF};font-size:24px;font-weight:600}.pk .s{font-size:14px;color:#6a6c5a}.pk .p{font-size:26px;font-weight:800;margin-top:6px}.pk .p s{font-size:15px;color:#9a9b88;font-weight:500;margin-left:6px}
.pk .r{width:22px;height:22px;border-radius:50%;border:2px solid #b8b49f;position:absolute;top:18px;right:18px}.pk.on .r{border:7px solid var(--accent)}
.sum{max-width:520px;margin:30px auto 0;text-align:center}.sum p{font-size:15px;color:#4a4d3c;margin-top:12px}
`, `<header class="nav"><div class="wrap"><b>Arbor</b><span>The story · Packages</span></div></header>
<section class="hero">${landscape}<div class="wrap"><div><span class="eyebrow">A short story about greens</span><h1>The routine that grew on the kitchen counter.</h1><p>Read how one scoop of cold-water greens became the easiest part of the morning. Your package choice is waiting at the end.</p><div class="scroll">Begin the story ↓</div></div><div class="art">${pouch(pc.a, pc.b)}</div></div></section>
<section class="chap"><div class="wrap row"><div class="pic" style="background:linear-gradient(160deg,#e4e8d2,#cdd5ad)"><div>${pouch(pc.a, pc.b)}</div><div>${glass('#a6c27a')}</div></div><div><div class="rn">i.</div><h2>The tub behind the oats</h2><p>Everyone has one. A greens powder bought with good intentions, now hidden in the cupboard because it needed a blender and tasted like a pond.</p><p>We kept asking the same question: what if it took ten seconds instead?</p></div></div></section>
<section class="chap flip" style="padding-top:0"><div class="wrap row"><div class="pic" style="background:linear-gradient(160deg,#f3e6c9,#e7cf98)"><div style="width:44%">${glass('#8fb86a', true)}</div></div><div><div class="rn">ii.</div><h2>Fourteen batches later</h2><p>We milled the greens finer so they dissolve in cold water, and balanced them with green apple and mint so you can drink it straight.</p><p>No shaker ball. No sludge at the bottom. Nothing to wash but the glass.</p></div></div></section>
<section class="chap" style="padding-top:0"><div class="wrap row"><div class="pic" style="background:linear-gradient(160deg,#dfe5e0,#bccbc0)"><div>${pouch(pc.a, pc.b)}</div><div>${pouch(pc.a, pc.b)}</div><div>${pouch(pc.a, pc.b)}</div></div><div><div class="rn">iii.</div><h2>The ritual that stays</h2><p>Scoop, stir, drink while the kettle boils. It is small enough that it survives busy weeks, travel and Monday mornings.</p><p>That is the whole trick: a routine too easy to skip.</p></div></div></section>
<section class="band"><q>I have bought greens three times. This is the first pouch I have actually finished, and the second one is already open.</q><span class="stars">${S5}</span><br><span>Verified buyer</span></section>
<section class="notice"><div class="wrap"><h2>What you will notice first</h2>
  <div class="cl"><div><span>${icon('check', 20)}</span>It dissolves in cold water in about ten seconds.</div><div><span>${icon('check', 20)}</span>It tastes like green apple and mint, not grass.</div><div><span>${icon('check', 20)}</span>The morning routine shrinks to one scoop.</div><div><span>${icon('check', 20)}</span>You stop needing to remember. It is just what you do.</div></div>
  <div class="qs"><div><span class="stars">${S5}</span><p>"Easiest habit I have ever kept."</p><span>Verified buyer</span></div><div><span class="stars">${S5}</span><p>"No blender is the whole reason I stuck with it."</p><span>Verified buyer</span></div><div><span class="stars">${S5}</span><p>"Ordered the six pack on my second month."</p><span>Verified buyer</span></div></div>
</div></section>
<section class="choose" id="choose"><div class="wrap"><h2>The end of the story.<br>Choose your package.</h2><p class="lead">Every package ships free with a 30-day money-back guarantee.</p>
  <div class="packs">
    <div class="pk" data-l="1 pouch" data-p="59"><span class="r"></span>${packArt(1)}<div><h3>The taste</h3><div class="s">1 pouch · 30 servings</div><div class="p">$59</div></div></div>
    <div class="pk on" data-l="3 pouches" data-p="147"><span class="fl">MOST CHOSEN</span><span class="r"></span>${packArt(3)}<div><h3>The habit</h3><div class="s">3 pouches · $49 each</div><div class="p">$147<s>$177</s></div></div></div>
    <div class="pk" data-l="6 pouches" data-p="264"><span class="r"></span>${packArt(6)}<div><h3>The routine</h3><div class="s">6 pouches · $44 each</div><div class="p">$264<s>$354</s></div></div></div>
  </div>
  <div class="sum"><a class="btn" href="#" id="cta">Continue with 3 pouches · $147</a><p>${icon('shield', 15).replace('<svg', '<svg style="display:inline;vertical-align:-2px"')} 30-day guarantee · Free shipping · Ships in 1–2 days</p></div>
</div></section>
<div class="sticky"><a class="btn" href="#choose" id="scta">Choose your package</a></div>
<footer class="foot">© Arbor<br><br><a href="#">Privacy</a><a href="#">Terms</a><a href="#">Contact</a></footer>
<script>(function(){var pk=document.querySelectorAll('.pk');pk.forEach(function(p){p.onclick=function(){pk.forEach(function(x){x.classList.toggle('on',x===p)});document.getElementById('cta').textContent='Continue with '+p.dataset.l+' · $'+p.dataset.p}})})()</script>`);

// ---------------------------------------------------------------- 9. Pro results at home
const proAtHome = doc('Lumen Glow Wand', '--accent:#e8a48c;--ink:#f5ede8;--bg:#0f0d10', `
.btn{color:#1a1214;box-shadow:0 12px 30px -12px #e8a48c99}
.sticky{background:rgba(15,13,16,.94);border-top:1px solid #ffffff14}
.bar{border-bottom:1px solid #ffffff14;font-size:12.5px;text-align:center;padding:9px;color:#cdbfb8;letter-spacing:.04em}
.nav .wrap{height:66px;display:flex;align-items:center;justify-content:space-between}.nav .logo{font-size:17px;font-weight:700;letter-spacing:.42em;color:var(--ink)}.nav span{font-size:13.5px;color:#a8988f}
.pdp{display:grid;gap:30px;padding:20px 20px 70px}@media(min-width:900px){.pdp{grid-template-columns:minmax(0,1.1fr) minmax(0,1fr);gap:64px;padding-top:36px;align-items:center}}
.main{border-radius:28px;aspect-ratio:1/1;background:radial-gradient(circle at 50% 40%,#3a2826,#17121a 70%);display:flex;align-items:center;justify-content:center;position:relative;overflow:hidden}.main>div{width:46%}
.main .tag{position:absolute;left:18px;bottom:18px;font-size:12px;color:#cdbfb8;border:1px solid #ffffff26;border-radius:999px;padding:6px 12px}
.specs{display:grid;grid-template-columns:repeat(3,1fr);gap:10px;margin-top:12px}.specs div{border:1px solid #ffffff1a;border-radius:16px;padding:14px;text-align:center;font-size:12.5px;color:#a8988f}.specs b{display:block;font-size:20px;color:var(--ink);font-weight:600}
.buy .k{font-size:12px;letter-spacing:.2em;color:var(--accent);text-transform:uppercase;font-weight:700}
.buy h1{font-family:${SERIF};font-size:clamp(36px,5vw,56px);font-weight:500;line-height:1.02;letter-spacing:-.02em;margin:10px 0 12px}
.buy .sub{color:#cdbfb8;font-size:17px;margin-bottom:20px}.rate{font-size:14px;color:#a8988f;margin-bottom:20px}
.op{display:grid;gap:10px;margin-bottom:16px}.op label{display:flex;align-items:center;gap:12px;border:1px solid #ffffff22;border-radius:16px;padding:15px 16px;cursor:pointer}.op label.on{border-color:var(--accent);background:#e8a48c12}
.op .d{width:18px;height:18px;border-radius:50%;border:2px solid #6d5f58;flex-shrink:0}.op .on .d{border:6px solid var(--accent)}.op b{display:block}.op small{color:#a8988f;font-size:13px}.op .p{margin-left:auto;font-weight:700;font-size:18px}
.pay{text-align:center;font-size:13px;color:#a8988f;margin-top:10px}
.tr{display:flex;gap:18px;flex-wrap:wrap;margin-top:20px;padding-top:20px;border-top:1px solid #ffffff14;font-size:13px;color:#cdbfb8}.tr span{display:flex;gap:6px;align-items:center}.tr svg{color:var(--accent)}
.sec{padding:90px 0;border-top:1px solid #ffffff10}.sec h2{font-family:${SERIF};font-size:clamp(34px,5vw,58px);font-weight:500;letter-spacing:-.02em;line-height:1.02;text-align:center;margin:10px auto 12px;max-width:760px}.sec .lead{text-align:center;color:#a8988f;max-width:560px;margin:0 auto;font-size:18px}
.calc{max-width:880px;margin:44px auto 0;background:#1a1519;border:1px solid #ffffff14;border-radius:28px;padding:28px 22px}@media(min-width:900px){.calc{padding:40px 48px}}
.calc label{display:flex;justify-content:space-between;font-size:15px;color:#cdbfb8;margin-bottom:12px}.calc label b{color:var(--ink);font-size:18px}
.calc input{width:100%;accent-color:var(--accent);margin-bottom:28px}
.bars{display:grid;gap:18px}.bars .l{display:flex;justify-content:space-between;font-size:14.5px;margin-bottom:8px;color:#cdbfb8}.bars .l b{color:var(--ink);font-size:18px}
.bars i{display:block;height:16px;border-radius:9px;background:#2c2328;overflow:hidden}.bars i::after{content:"";display:block;height:100%;width:var(--w);border-radius:9px;background:var(--c);transition:width .3s}
.keep{display:flex;justify-content:space-between;align-items:center;gap:16px;flex-wrap:wrap;margin-top:28px;padding-top:24px;border-top:1px dashed #ffffff22}.keep b{font-family:${SERIF};font-size:44px;font-weight:500;color:var(--accent);line-height:1}.keep span{color:#a8988f;font-size:14px}.keep .btn{width:auto}
.note{font-size:12px;color:#7d6f68;text-align:center;margin-top:16px}
.vs{max-width:880px;margin:44px auto 0;border:1px solid #ffffff14;border-radius:24px;overflow:hidden}.vs .r{display:grid;grid-template-columns:1.2fr 1fr 1fr;border-bottom:1px solid #ffffff10;font-size:15px}.vs .r:last-child{border:0}.vs .r>div{padding:16px 14px}.vs .r>div:nth-child(3){background:#e8a48c10;color:var(--accent);font-weight:600}.vs .h{font-size:12px;letter-spacing:.14em;text-transform:uppercase;color:#a8988f}.vs .h>div:nth-child(3){color:var(--accent)}.vs .r>div:nth-child(2){color:#a8988f}
.how{display:grid;gap:14px;margin-top:44px}@media(min-width:900px){.how{grid-template-columns:repeat(3,1fr);gap:20px}}.hw{border:1px solid #ffffff14;border-radius:24px;padding:26px}.hw i{font-style:normal;font-family:${SERIF};font-size:44px;color:var(--accent);line-height:1}.hw h3{font-size:19px;margin:12px 0 6px;font-weight:600}.hw p{color:#a8988f;font-size:15px}
.rg{display:grid;gap:14px;margin-top:44px}@media(min-width:900px){.rg{grid-template-columns:repeat(3,1fr)}}.rv{background:#1a1519;border-radius:24px;padding:26px}.rv p{font-family:${SERIF};font-size:20px;line-height:1.45;margin:12px 0}.rv span{font-size:12.5px;color:#7d6f68}.rv .stars{color:var(--accent)}
.faq{max-width:760px;margin:40px auto 0}.faq details{border-bottom:1px solid #ffffff14;padding:18px 0}.faq summary{cursor:pointer;font-weight:600;font-size:17px}.faq p{color:#a8988f;margin-top:8px}
.foot{border-color:#ffffff14;color:#7d6f68}.foot a{color:#7d6f68}
`, `<div class="bar">Cosmetic LED device · Free 2-day shipping · 60-night trial</div>
<header class="nav"><div class="wrap"><span class="logo">LUMEN</span><span>Device · Sessions · Reviews</span></div></header>
<section class="pdp wrap">
  <div><div class="main"><div>${wand('w1')}</div><span class="tag">Shown: Lumen Glow Wand, rose</span></div><div class="specs"><div><b>10 min</b>per session</div><div><b>3</b>light modes</div><div><b>USB-C</b>charging</div></div></div>
  <div class="buy">
    <span class="k">The pro session, at home</span><h1>Lumen Glow Wand</h1>
    <div class="rate"><span class="stars">${S5}</span> 4.8 · verified buyers</div>
    <p class="sub">A salon-style LED facial routine in ten minutes on your sofa. Pay once, use it whenever you like.</p>
    <div class="op">
      <label class="on" data-p="289"><span class="d"></span><span><b>Wand</b><small>Device, stand and USB-C cable</small></span><span class="p">$289</span></label>
      <label data-p="329"><span class="d"></span><span><b>Wand + glow kit</b><small>Adds serum and travel case</small></span><span class="p">$329</span></label>
    </div>
    <a class="btn" href="#" id="cta">Add to bag · $289</a>
    <p class="pay" id="pay">or 4 payments of $72.25</p>
    <div class="tr"><span>${icon('truck', 16)} Free 2-day shipping</span><span>${icon('refresh', 16)} 60-night trial</span><span>${icon('shield', 16)} 2-year warranty</span></div>
  </div>
</section>
<section class="sec"><div class="wrap">
  <div style="text-align:center"><span class="eyebrow">Why pay a pro?</span></div><h2>Do the maths on your salon habit</h2><p class="lead">Move the slider to match how often you book. Then compare it to a one-time wand.</p>
  <div class="calc">
    <label for="ses">Salon LED sessions per month <b id="sv">2</b></label><input type="range" id="ses" min="1" max="8" value="2">
    <div class="bars"><div><div class="l"><span>Salon, per year</span><b id="sal">$2,040</b></div><i id="sb" style="--w:100%;--c:#6d5f58"></i></div><div><div class="l"><span>Lumen, one time</span><b>$289</b></div><i id="lb" style="--w:14%;--c:var(--accent)"></i></div></div>
    <div class="keep"><div><span>You keep in year one</span><br><b id="kp">$1,751</b></div><a class="btn" href="#">Bring it home · $289</a></div>
    <p class="note">Example salon price of $85 per session. Prices vary by location. Device results vary by person.</p>
  </div>
  <div class="vs">
    <div class="r h"><div></div><div>Salon visit</div><div>Lumen at home</div></div>
    <div class="r"><div>Cost per session</div><div>$60–$120</div><div>Less than $1 after year one</div></div>
    <div class="r"><div>Travel and waiting</div><div>45+ minutes</div><div>None</div></div>
    <div class="r"><div>Booking</div><div>Weeks ahead</div><div>Whenever you like</div></div>
    <div class="r"><div>Session length</div><div>20–30 min</div><div>10 min</div></div>
  </div>
</div></section>
<section class="sec"><div class="wrap">
  <div style="text-align:center"><span class="eyebrow">Then the whole case</span></div><h2>A session, start to finish</h2>
  <div class="how"><div class="hw"><i>01</i><h3>Cleanse</h3><p>Start with clean, dry skin. Add the glow serum if you have the kit.</p></div><div class="hw"><i>02</i><h3>Glide for ten minutes</h3><p>Pick a light mode and move slowly across each zone. It pauses itself between zones.</p></div><div class="hw"><i>03</i><h3>Finish your routine</h3><p>Moisturise as usual. Charge once a week.</p></div></div>
  <div class="rg">
    <div class="rv"><span class="stars">${S5}</span><p>"I used to book monthly sessions. Now it is my Sunday night ritual on the sofa."</p><span>Verified buyer</span></div>
    <div class="rv"><span class="stars">${S5}</span><p>"Feels premium, charges fast, and ten minutes is easy to fit in."</p><span>Verified buyer</span></div>
    <div class="rv"><span class="stars">${S5}</span><p>"Paid for itself after a few skipped appointments."</p><span>Verified buyer</span></div>
  </div>
  <div class="faq">
    <details open><summary>How often should I use it?</summary><p>Follow the guide in the box. Most people use it a few evenings a week.</p></details>
    <details><summary>What if it is not for me?</summary><p>Try it for 60 nights. Send it back for a full refund.</p></details>
    <details><summary>Is it a medical device?</summary><p>No. Lumen is a cosmetic device and is not intended to diagnose or treat any condition.</p></details>
  </div>
</div></section>
<div class="sticky"><a class="btn" href="#" id="scta">Add to bag · $289</a></div>
<footer class="foot">© Lumen · Made-up brand for this template · Cosmetic device, results vary<br><br><a href="#">Privacy</a><a href="#">Terms</a><a href="#">Contact</a></footer>
<script>(function(){function f(n){return '$'+n.toLocaleString('en-US')}var r=document.getElementById('ses');function calc(){var n=+r.value,s=n*85*12;document.getElementById('sv').textContent=n;document.getElementById('sal').textContent=f(s);document.getElementById('kp').textContent=f(Math.max(0,s-289));var m=Math.max(s,289);document.getElementById('sb').style.setProperty('--w',(s/m*100)+'%');document.getElementById('lb').style.setProperty('--w',(289/m*100)+'%')}r.oninput=calc;calc();
var l=document.querySelectorAll('.op label');l.forEach(function(x){x.onclick=function(){l.forEach(function(y){y.classList.toggle('on',y===x)});var p=+x.dataset.p,t='Add to bag · $'+p;document.getElementById('cta').textContent=t;document.getElementById('scta').textContent=t;document.getElementById('pay').textContent='or 4 payments of $'+(p/4).toFixed(2)}})})()</script>`);

// ---------------------------------------------------------------- 10. Proof wall
const pw = { a: '#0e7490', b: '#164e63' };
const streak = (miss = []) => `<div class="cal">${Array.from({ length: 30 }, (_, i) => `<i class="${miss.includes(i) ? '' : 'y'}"></i>`).join('')}</div>`;
const proofWall = doc('Arbor · The proof wall', `--accent:${pw.a};--ink:#0c1f24;--bg:#f2f6f6`, `
.bar{background:var(--ink);color:#d3e6ea;font-size:13px;text-align:center;padding:9px}
.nav .wrap{height:62px;display:flex;align-items:center;justify-content:space-between}.nav .logo{font-size:21px;font-weight:800;letter-spacing:-.04em;color:var(--ink)}.nav span{font-size:14px;color:#56707a}
.top{display:grid;gap:28px;padding:20px 20px 60px}@media(min-width:900px){.top{grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:56px;align-items:center;padding-top:30px}}
.top h1{font-size:clamp(32px,4.8vw,52px);line-height:1.02;letter-spacing:-.04em;margin:12px 0 10px}.top .sub{color:#4b636b;font-size:17px;margin-bottom:22px}
.bs{display:grid;grid-template-columns:repeat(3,1fr);gap:10px;margin-bottom:16px}
.b{position:relative;background:#fff;border:2px solid #dbe6e8;border-radius:18px;padding:14px 8px;text-align:center;cursor:pointer;font:inherit;color:inherit}.b.on{border-color:var(--accent);box-shadow:0 14px 30px -20px var(--accent)}
.b .fl{position:absolute;top:-10px;left:50%;transform:translateX(-50%);background:var(--accent);color:#fff;font-size:10px;font-weight:800;padding:3px 8px;border-radius:999px;white-space:nowrap}
.b b{display:block;font-size:16px}.b small{display:block;font-size:12px;color:#6b8189}.b .p{font-size:20px;font-weight:800;margin-top:4px}
.gifts{display:flex;flex-wrap:wrap;gap:8px;margin-bottom:18px}.gifts span{display:flex;gap:6px;align-items:center;font-size:13px;font-weight:700;padding:7px 12px;border-radius:999px;background:#e3ecee;color:#8aa0a7;transition:all .3s}.gifts span.on{background:#d1f0ea;color:#0f766e}
.ph{position:relative;border-radius:28px;aspect-ratio:1/1;background:linear-gradient(160deg,#d4ecef,#a8d5dc);display:flex;align-items:center;justify-content:center}.ph>div{width:48%}
.chipr{position:absolute;background:#fff;border-radius:16px;padding:12px 14px;font-size:13px;box-shadow:0 18px 40px -20px #0c1f2477;max-width:210px}.chipr b{display:block;font-size:13.5px}.chipr.a{top:8%;left:-4%}.chipr.b2{bottom:10%;right:-4%}@media(max-width:899px){.chipr.a{left:4%}.chipr.b2{right:4%}}
.wallh{text-align:center;padding:20px 20px 24px}.wallh h2{font-size:clamp(34px,5.4vw,64px);line-height:.98;letter-spacing:-.05em;margin:10px 0}.wallh p{color:#4b636b}
.flt{display:flex;justify-content:center;flex-wrap:wrap;gap:8px;margin-top:20px}.flt button{font:inherit;font-size:14px;font-weight:700;border:0;border-radius:999px;padding:9px 16px;background:#fff;color:#38525a;cursor:pointer}.flt button.on{background:var(--ink);color:#fff}
.wall{columns:1;column-gap:14px;padding-bottom:70px}@media(min-width:620px){.wall{columns:2}}@media(min-width:900px){.wall{columns:3;column-gap:18px}}
.t{break-inside:avoid;margin-bottom:14px;border-radius:22px;padding:22px;background:#fff}@media(min-width:900px){.t{margin-bottom:18px}}.t.hide{display:none}
.t p{font-size:16px;margin:8px 0}.t .w{font-size:12.5px;color:#6b8189;display:flex;align-items:center;gap:8px}.t .w i{font-style:normal;font-size:11px;font-weight:800;background:#e3ecee;color:#38525a;padding:2px 8px;border-radius:999px}
.t.dark{background:var(--ink);color:#fff}.t.dark p{font-size:24px;line-height:1.25;letter-spacing:-.02em;font-weight:600}.t.dark .w{color:#8fb0b8}
.t.stat{background:var(--accent);color:#fff;text-align:center;padding:30px 22px}.t.stat b{display:block;font-size:64px;letter-spacing:-.05em;line-height:1}.t.stat span{font-size:14px;color:#cdeef4}
.t.tint{background:#d1f0ea}
.t.photo{padding:0;overflow:hidden}.t.photo .im{height:220px;display:flex;align-items:center;justify-content:center;gap:10px}.t.photo .im>div{width:30%}.t.photo .cap{padding:16px 22px 20px}
.cal{display:grid;grid-template-columns:repeat(10,1fr);gap:4px;margin:12px 0}.cal i{aspect-ratio:1;border-radius:4px;background:#e3ecee}.cal i.y{background:var(--accent)}
.t h4{font-size:15px;display:flex;justify-content:space-between}.t h4 span{color:var(--accent)}
.end{background:var(--ink);color:#fff;border-radius:30px;padding:40px 24px;text-align:center;margin-bottom:70px}.end h2{font-size:clamp(28px,4vw,42px);letter-spacing:-.04em;margin-bottom:10px}.end p{color:#a9c3c9;margin-bottom:22px}.end .btn{max-width:380px;margin:0 auto}
`, `<div class="bar">Free gifts with every 3 and 6 pouch bundle</div>
<header class="nav"><div class="wrap"><span class="logo">arbor</span><span>The wall · Bundles</span></div></header>
<section class="top wrap">
  <div>
    <span class="stars">${S5}</span> <span style="font-size:14px;color:#4b636b">4.8 from verified buyers</span>
    <h1>Do not take our word. Read the wall.</h1>
    <p class="sub">Arbor Daily Greens: one scoop, cold water, ten seconds. Pick a bundle and the free gifts come with it.</p>
    <div class="bs">
      <button class="b" data-g="1" data-p="59"><b>1 pouch</b><small>30 servings</small><div class="p">$59</div></button>
      <button class="b on" data-g="2" data-p="147"><span class="fl">MOST PICKED</span><b>3 pouches</b><small>$49 each</small><div class="p">$147</div></button>
      <button class="b" data-g="3" data-p="264"><b>6 pouches</b><small>$44 each</small><div class="p">$264</div></button>
    </div>
    <div class="gifts"><span class="on" data-n="1">${icon('truck', 15)} Free shipping</span><span class="on" data-n="2">${icon('gift', 15)} Free shaker</span><span data-n="3">${icon('gift', 15)} 14 travel sticks</span></div>
    <a class="btn" href="#" id="cta">Add 3 pouches + 2 gifts · $147</a>
  </div>
  <div class="ph"><div>${pouch(pw.a, pw.b)}</div><div class="chipr a"><span class="stars">${S5}</span><b>"Day 47 and counting"</b></div><div class="chipr b2"><b>${icon('check', 14).replace('<svg', '<svg style="display:inline;vertical-align:-2px;color:#0e7490"')} Verified buyer</b>"Mixes in seconds."</div></div>
</section>
<section class="wallh"><span class="eyebrow">The proof wall</span><h2>Every note is from<br>a verified buyer</h2><p>Filter by what matters to you.</p>
  <div class="flt"><button class="on" data-f="all">All</button><button data-f="taste">Taste</button><button data-f="routine">Routine</button><button data-f="streak">Streaks</button></div></section>
<section class="wrap wall" id="wall">
  <div class="t stat" data-t="all"><b>4.8</b><span class="stars" style="color:#fde68a">${S5}</span><br><span>Average from verified-buyer reviews</span></div>
  <div class="t" data-t="taste"><span class="stars">${S5}</span><p>"Tastes like green apple and mint. I actually look forward to it."</p><div class="w">Verified buyer <i>Taste</i></div></div>
  <div class="t" data-t="streak"><h4>30-day streak <span>29 / 30</span></h4>${streak([17])}<p>"Missed one day on a flight. Otherwise every morning."</p><div class="w">Verified buyer <i>Streak</i></div></div>
  <div class="t dark" data-t="routine"><p>"It takes less time than my kettle. That is why it stuck."</p><div class="w">Verified buyer · Routine</div></div>
  <div class="t photo" data-t="routine"><div class="im" style="background:linear-gradient(160deg,#fde9d9,#f8c9a8)"><div>${pouch(pw.a, pw.b)}</div><div>${glass('#9cc77a')}</div></div><div class="cap"><p>"My counter setup. Pouch, glass, done."</p><div class="w">Verified buyer <i>Routine</i></div></div></div>
  <div class="t tint" data-t="taste"><span class="stars">${S5}</span><p>"My kids steal it. That never happened with the grassy one."</p><div class="w">Verified buyer <i>Taste</i></div></div>
  <div class="t" data-t="routine"><span class="stars">${S5}</span><p>"No blender to wash is the whole reason I stuck with it."</p><div class="w">Verified buyer <i>Routine</i></div></div>
  <div class="t" data-t="streak"><h4>First month <span>26 / 30</span></h4>${streak([3, 9, 10, 21])}<p>"Weekends were hard at first. Not anymore."</p><div class="w">Verified buyer <i>Streak</i></div></div>
  <div class="t dark" data-t="taste"><p>"First greens I have finished a whole pouch of. Now on my fourth."</p><div class="w">Verified buyer · Taste</div></div>
  <div class="t photo" data-t="streak"><div class="im" style="background:linear-gradient(160deg,#d4ecef,#a8d5dc)"><div>${pouch(pw.a, pw.b)}</div><div>${pouch(pw.a, pw.b)}</div><div>${pouch(pw.a, pw.b)}</div></div><div class="cap"><p>"Three empty pouches. Ordering the six."</p><div class="w">Verified buyer <i>Streak</i></div></div></div>
  <div class="t tint" data-t="routine"><span class="stars">${S5}</span><p>"Travel sticks live in my work bag. Zero excuses."</p><div class="w">Verified buyer <i>Routine</i></div></div>
  <div class="t" data-t="taste"><span class="stars">★★★★☆</span><p>"Ginger Citrus is my favourite. Apple Mint a close second."</p><div class="w">Verified buyer <i>Taste</i></div></div>
</section>
<section class="wrap"><div class="end"><h2>Add your own note to the wall</h2><p>Free gifts with 3 and 6 pouch bundles. 30-day money-back guarantee.</p><a class="btn" href="#">Pick my bundle →</a></div></section>
<div class="sticky"><a class="btn" href="#" id="scta">Add 3 pouches + 2 gifts · $147</a></div>
<footer class="foot">© Arbor<br><br><a href="#">Privacy</a><a href="#">Terms</a><a href="#">Contact</a></footer>
<script>(function(){var b=document.querySelectorAll('.b'),g=document.querySelectorAll('.gifts span');b.forEach(function(x){x.onclick=function(){b.forEach(function(y){y.classList.toggle('on',y===x)});var n=+x.dataset.g;g.forEach(function(s){s.classList.toggle('on',+s.dataset.n<=n)});var t='Add '+x.querySelector('b').textContent+(n>1?' + '+n+' gifts':'')+' · $'+x.dataset.p;document.getElementById('cta').textContent=t;document.getElementById('scta').textContent=t}});
var f=document.querySelectorAll('.flt button'),t=document.querySelectorAll('.wall .t');f.forEach(function(x){x.onclick=function(){f.forEach(function(y){y.classList.toggle('on',y===x)});var k=x.dataset.f;t.forEach(function(e){e.classList.toggle('hide',k!=='all'&&e.dataset.t!==k&&e.dataset.t!=='all')})}})})()</script>`);

// ---------------------------------------------------------------- 11. Starter pack (tasting box)
const prof = (body, acid, sweet) => `<div class="prof">${[['Body', body], ['Acidity', acid], ['Sweetness', sweet]].map(([l, v]) => `<div><span>${l}</span><i>${[1, 2, 3, 4, 5].map((k) => `<em class="${k <= v ? 'y' : ''}"></em>`).join('')}</i></div>`).join('')}</div>`;
const starterPack = doc('Ridgeline Tasting Box', '--accent:#9c4a1a;--ink:#2a1d14;--bg:#f6efe6', `
.bar{background:var(--ink);color:#f1e2cf;font-size:13px;text-align:center;padding:9px}
.nav{border-bottom:1px solid #e6d9c8}.nav .wrap{height:64px;display:flex;align-items:center;justify-content:space-between}.nav .logo{font-family:${SERIF};font-size:24px;font-weight:700;color:var(--ink)}.nav span{font-size:14px;color:#7a6654}
.pdp{display:grid;gap:30px;padding:30px 20px 70px}@media(min-width:900px){.pdp{grid-template-columns:minmax(0,1.05fr) minmax(0,1fr);gap:60px;padding-top:44px}}
.ph{background:radial-gradient(circle at 50% 45%,#fbf3e7,#ead7bd);border-radius:24px;aspect-ratio:1/1;display:flex;align-items:center;justify-content:center;position:relative}.ph>div{width:78%}
.ph .badge{position:absolute;top:18px;left:18px;background:var(--accent);color:#fff;font-size:12px;font-weight:700;padding:7px 12px;border-radius:999px}
.buy h1{font-family:${SERIF};font-size:clamp(32px,4.6vw,50px);line-height:1.04;font-weight:700;letter-spacing:-.02em;margin:8px 0 10px}.buy .sub{color:#5e4c3e;margin-bottom:20px}
.dots{display:flex;gap:6px;margin-bottom:22px}.dots span{display:flex;align-items:center;gap:6px;font-size:13px;background:#fff;border-radius:999px;padding:5px 10px 5px 6px}.dots i{width:14px;height:14px;border-radius:50%}
.lbl{font-size:13px;font-weight:700;letter-spacing:.08em;text-transform:uppercase;color:#8a7461;margin-bottom:8px}
.grind{display:flex;gap:8px;flex-wrap:wrap;margin-bottom:22px}.grind button{font:inherit;font-size:14px;border:1.5px solid #dccab4;background:#fff;border-radius:10px;padding:9px 14px;cursor:pointer;color:var(--ink)}.grind button.on{border-color:var(--ink);background:var(--ink);color:#fff}
.inc{background:#fff;border-radius:18px;padding:16px 18px;margin-bottom:12px}.inc div{display:flex;align-items:center;gap:10px;padding:6px 0;font-size:15px}.inc div span{color:var(--accent);display:flex}.inc b{margin-left:auto;font-size:12px;color:#15803d;background:#dcfce7;padding:3px 8px;border-radius:999px}
.addon{display:flex;align-items:center;gap:14px;border:2px dashed #d3b896;border-radius:18px;padding:14px 16px;cursor:pointer;margin-bottom:18px;background:#fffaf3;transition:all .2s}.addon.on{border-style:solid;border-color:var(--accent);background:#fff}
.addon input{width:22px;height:22px;accent-color:var(--accent);flex-shrink:0}.addon .im{width:58px;flex-shrink:0}.addon b{display:block;font-size:15.5px}.addon small{color:#7a6654;font-size:13px}.addon .p{margin-left:auto;font-weight:800;white-space:nowrap}
.lines{font-size:15px;margin-bottom:14px}.lines div{display:flex;justify-content:space-between;padding:4px 0;color:#5e4c3e}.lines .t{border-top:1px solid #e0d0bc;margin-top:6px;padding-top:10px;color:var(--ink);font-weight:800;font-size:19px}.lines .hide{display:none}
.sec{padding:84px 0}.sec h2{font-family:${SERIF};font-size:clamp(30px,4.4vw,48px);font-weight:700;letter-spacing:-.02em;line-height:1.06;text-align:center}.sec .lead{text-align:center;color:#5e4c3e;margin:10px auto 0;max-width:540px}
.origins{display:grid;gap:14px;margin-top:40px}@media(min-width:620px){.origins{grid-template-columns:1fr 1fr}}@media(min-width:1000px){.origins{grid-template-columns:repeat(4,1fr)}}
.or{background:#fff;border-radius:22px;padding:22px}.or .im{width:96px;margin:0 auto 12px}.or i{font-style:normal;font-size:12px;font-weight:700;letter-spacing:.12em;color:#8a7461}.or h3{font-family:${SERIF};font-size:22px;margin:2px 0 4px}.or p{font-size:14.5px;color:#5e4c3e;margin-bottom:12px}
.prof div{display:flex;justify-content:space-between;align-items:center;font-size:12.5px;color:#7a6654;padding:3px 0}.prof i{display:flex;gap:3px}.prof em{width:16px;height:6px;border-radius:3px;background:#eadccb}.prof em.y{background:var(--accent)}
.taste{background:var(--ink);color:#f6efe6}.taste h2{color:#fff}.taste .lead{color:#c9b6a2}
.steps{display:grid;gap:14px;margin-top:40px;counter-reset:s}@media(min-width:900px){.steps{grid-template-columns:repeat(4,1fr)}}.steps div{border:1px solid #ffffff1f;border-radius:20px;padding:22px}.steps div::before{counter-increment:s;content:"0" counter(s);font-family:${SERIF};font-size:34px;color:#d9a441;display:block}.steps b{display:block;font-size:17px;margin:6px 0 4px}.steps p{font-size:14.5px;color:#c9b6a2}
.rg{display:grid;gap:14px;margin-top:36px}@media(min-width:900px){.rg{grid-template-columns:repeat(3,1fr)}}.rv{background:#fff;border-radius:20px;padding:22px}.rv p{font-family:${SERIF};font-size:18px;line-height:1.5;margin:8px 0}.rv span{font-size:12.5px;color:#8a7461}.rv .stars{color:#f5a623}
.faq{max-width:720px;margin:36px auto 0}.faq details{border-bottom:1px solid #e0d0bc;padding:17px 0}.faq summary{cursor:pointer;font-weight:700}.faq p{color:#5e4c3e;margin-top:8px}
`, `<div class="bar">Free shipping on every tasting box · Roasted to order</div>
<header class="nav"><div class="wrap"><span class="logo">Ridgeline</span><span>Coffee · Tasting box · Subscribe</span></div></header>
<section class="pdp wrap">
  <div class="ph"><span class="badge">Starter pack</span><div>${tastingBox()}</div></div>
  <div class="buy">
    <span class="stars">${S5}</span> <span style="font-size:14px;color:#7a6654">4.9 · verified buyers</span>
    <h1>The Ridgeline Tasting Box</h1>
    <p class="sub">Four single-origin coffees, 60 g each. Taste them side by side and find the one you will reorder.</p>
    <div class="dots">${ORIGINS.map(([c, n]) => `<span><i style="background:${c}"></i>${n}</span>`).join('')}</div>
    <div class="lbl">Grind</div>
    <div class="grind"><button class="on">Whole bean</button><button>Filter</button><button>Espresso</button></div>
    <div class="lbl">Included free</div>
    <div class="inc"><div><span>${icon('gift', 18)}</span>Tasting notebook and flavour wheel<b>FREE</b></div><div><span>${icon('truck', 18)}</span>Shipping, roasted to order<b>FREE</b></div></div>
    <label class="addon" id="addon"><input type="checkbox" id="add"><div class="im">${dripper}</div><div><b>Add a ceramic dripper</b><small>The easiest way to taste the difference</small></div><span class="p">+$18</span></label>
    <div class="lines"><div><span>Tasting box</span><span>$36</span></div><div class="hide" id="ln"><span>Ceramic dripper</span><span>$18</span></div><div><span>Gifts and shipping</span><span>Free</span></div><div class="t"><span>Total</span><span id="tot">$36</span></div></div>
    <a class="btn" href="#" id="cta">Add tasting box · $36</a>
  </div>
</section>
<section class="sec" style="padding-top:10px"><div class="wrap">
  <span class="eyebrow" style="display:block;text-align:center">What is in the box</span><h2>Four origins, one morning each</h2><p class="lead">Roast level, notes and a quick flavour profile for every bag.</p>
  <div class="origins">
    <div class="or"><div class="im">${bag(ORIGINS[0][0], 'Huila')}</div><i>COLOMBIA · MEDIUM</i><h3>Huila</h3><p>Red apple, caramel, cocoa.</p>${prof(3, 3, 4)}</div>
    <div class="or"><div class="im">${bag(ORIGINS[1][0], 'Sidama')}</div><i>ETHIOPIA · LIGHT</i><h3>Sidama</h3><p>Jasmine, peach, black tea.</p>${prof(2, 5, 4)}</div>
    <div class="or"><div class="im">${bag(ORIGINS[2][0], 'Cerrado')}</div><i>BRAZIL · MEDIUM-DARK</i><h3>Cerrado</h3><p>Hazelnut, milk chocolate.</p>${prof(5, 2, 3)}</div>
    <div class="or"><div class="im">${bag(ORIGINS[3][0], 'Nyeri')}</div><i>KENYA · LIGHT</i><h3>Nyeri</h3><p>Blackcurrant, grapefruit.</p>${prof(3, 5, 3)}</div>
  </div>
</div></section>
<section class="sec taste"><div class="wrap"><span class="eyebrow" style="display:block;text-align:center;color:#d9a441">How to taste</span><h2>Four mornings to find your coffee</h2><p class="lead">The notebook walks you through it. Here is the short version.</p>
  <div class="steps"><div><b>Brew the same way</b><p>Same dose, same water, same method for every origin.</p></div><div><b>Taste it twice</b><p>Once hot, once after five minutes. Notes change as it cools.</p></div><div><b>Score it</b><p>Body, acidity, sweetness. One line in the notebook.</p></div><div><b>Reorder the winner</b><p>Your box credit goes toward a full bag of your favourite.</p></div></div>
</div></section>
<section class="sec"><div class="wrap"><h2>From the first box</h2>
  <div class="rg"><div class="rv"><span class="stars">${S5}</span><p>"Did not expect to love the Kenyan. Now it is all I buy."</p><span>Verified buyer</span></div><div class="rv"><span class="stars">${S5}</span><p>"The notebook makes it feel like a proper tasting, not just four bags."</p><span>Verified buyer</span></div><div class="rv"><span class="stars">${S5}</span><p>"Added the dripper. Worth it, it is lovely to use."</p><span>Verified buyer</span></div></div>
  <div class="faq"><details open><summary>How fresh is the coffee?</summary><p>Every box is roasted to order and ships within two days.</p></details><details><summary>Is this a subscription?</summary><p>No. It is a one-time box. You can subscribe to a favourite later.</p></details><details><summary>Can I send it as a gift?</summary><p>Yes, add a note at checkout and we leave out the receipt.</p></details></div>
</div></section>
<div class="sticky"><a class="btn" href="#" id="scta">Add tasting box · $36</a></div>
<footer class="foot">© Ridgeline · Made-up brand for this template<br><br><a href="#">Privacy</a><a href="#">Terms</a><a href="#">Contact</a></footer>
<script>(function(){var a=document.getElementById('add');function upd(){var on=a.checked,t=36+(on?18:0);document.getElementById('addon').classList.toggle('on',on);document.getElementById('ln').classList.toggle('hide',!on);document.getElementById('tot').textContent='$'+t;var c='Add tasting box'+(on?' + dripper':'')+' · $'+t;document.getElementById('cta').textContent=c;document.getElementById('scta').textContent=c}a.onchange=upd;
var g=document.querySelectorAll('.grind button');g.forEach(function(b){b.onclick=function(){g.forEach(function(x){x.classList.toggle('on',x===b)})}})})()</script>`);

// ---------------------------------------------------------------- 12. Study results
const sr = { a: '#3b6fd8', b: '#1e3a8a' };
const groupChart = (rows) => `<div class="gb">${rows.map(([l, a, b]) => `<div class="gr"><span>${l}</span><div class="bb"><i style="width:${a * 0.86}%"></i><em>${a}%</em></div><div class="bb w8"><i style="width:${b * 0.86}%"></i><em>${b}%</em></div></div>`).join('')}<div class="ax"><span>0%</span><span>50%</span><span>100%</span></div></div>`;
const colChart = (vals) => `<svg viewBox="0 0 360 250" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Illustrative sample chart" font-family="-apple-system,Segoe UI,Arial,sans-serif">${[0, 2, 4, 6].map((v) => `<line x1="24" y1="${215 - v * 30}" x2="360" y2="${215 - v * 30}" stroke="#e5eaf2"/><text x="14" y="${219 - v * 30}" font-size="11" fill="#8a94a6" text-anchor="end">${v}</text>`).join('')}${vals.map((v, i) => `<rect x="${34 + i * 41}" y="${215 - v * 30}" width="28" height="${v * 30}" rx="5" fill="${i === vals.length - 1 ? '#1d4ed8' : '#93b0ec'}"/><text x="${48 + i * 41}" y="${208 - v * 30}" font-size="11" fill="#0f172a" text-anchor="middle" font-weight="600">${v}</text><text x="${48 + i * 41}" y="236" font-size="11" fill="#8a94a6" text-anchor="middle">W${i + 1}</text>`).join('')}</svg>`;
const studyResults = doc('Arbor Daily Greens · Study results', '--accent:#1d4ed8;--ink:#0f172a;--bg:#f7f9fc', `
.bar{background:#e8eefc;color:#1e3a8a;font-size:13px;text-align:center;padding:9px;font-weight:600}
.nav{background:#fff;border-bottom:1px solid #e5eaf2}.nav .wrap{height:62px;display:flex;align-items:center;justify-content:space-between}.nav .logo{font-size:21px;font-weight:800;letter-spacing:-.04em;color:var(--ink)}.nav span{font-size:14px;color:#64748b}
.pdp{display:grid;gap:30px;padding:28px 20px 64px}@media(min-width:900px){.pdp{grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:56px;padding-top:44px}}
.ph{background:#fff;border:1px solid #e5eaf2;border-radius:24px;aspect-ratio:1/1;display:flex;align-items:center;justify-content:center;position:relative}.ph>div{width:56%}
.ph .tag{position:absolute;bottom:18px;left:18px;right:18px;display:flex;gap:10px;align-items:center;background:#f1f5ff;border-radius:14px;padding:12px 14px;font-size:13.5px;color:#1e3a8a;text-decoration:none}.ph .tag b{margin-left:auto}
.buy h1{font-size:clamp(30px,4.2vw,44px);letter-spacing:-.035em;line-height:1.06;margin:10px 0 8px}.buy .sub{color:#475569;margin-bottom:22px}
.lbl{font-size:13px;font-weight:700;color:#475569;margin-bottom:8px}
.seg{display:grid;grid-template-columns:repeat(3,1fr);background:#e9eef6;border-radius:14px;padding:4px;margin-bottom:18px}.seg button{font:inherit;border:0;background:none;border-radius:11px;padding:10px 4px;cursor:pointer;color:#475569;font-size:14px}.seg button b{display:block;font-size:16px;color:var(--ink)}.seg button.on{background:#fff;box-shadow:0 2px 8px #0f172a14;color:var(--ink)}
.sub-t{display:flex;align-items:center;gap:14px;background:#fff;border:1px solid #e5eaf2;border-radius:16px;padding:14px 16px;cursor:pointer;margin-bottom:18px}.sw{width:46px;height:28px;border-radius:99px;background:#cbd5e1;position:relative;flex-shrink:0;transition:background .2s}.sw::after{content:"";position:absolute;top:3px;left:3px;width:22px;height:22px;border-radius:50%;background:#fff;transition:transform .2s;box-shadow:0 1px 3px #0003}.sub-t.on .sw{background:var(--accent)}.sub-t.on .sw::after{transform:translateX(18px)}
.sub-t b{display:block;font-size:15.5px}.sub-t small{color:#64748b;font-size:13px}.sub-t .pct{margin-left:auto;background:#dcfce7;color:#166534;font-size:12px;font-weight:800;padding:4px 9px;border-radius:999px;white-space:nowrap}
.price{display:flex;align-items:baseline;gap:10px;margin-bottom:14px}.price b{font-size:34px;letter-spacing:-.03em}.price s{color:#94a3b8;font-size:18px}.price span{color:#64748b;font-size:14px;margin-left:auto}
.tr{display:grid;grid-template-columns:repeat(3,1fr);gap:8px;margin-top:14px;font-size:12.5px;color:#475569;text-align:center}.tr div{background:#fff;border:1px solid #e5eaf2;border-radius:12px;padding:10px 4px}.tr span{display:flex;justify-content:center;color:var(--accent);margin-bottom:4px}
.kpis{background:var(--ink);color:#fff;padding:56px 0}.kpis .g{display:grid;gap:22px}@media(min-width:900px){.kpis .g{grid-template-columns:1.2fr 1fr 1fr 1fr;align-items:end;gap:30px}}
.kpis h2{font-size:clamp(26px,3.4vw,36px);letter-spacing:-.03em;line-height:1.1}.kpis .k b{display:block;font-size:52px;letter-spacing:-.04em;line-height:1;color:#93b0ec}.kpis .k span{font-size:14px;color:#cbd5e1}
.sample{display:inline-block;font-size:11px;font-weight:800;letter-spacing:.08em;text-transform:uppercase;background:#fef3c7;color:#92400e;padding:4px 9px;border-radius:6px}
.study{padding:80px 0}.study h2{font-size:clamp(30px,4.4vw,46px);letter-spacing:-.035em;line-height:1.05;margin:12px 0 10px;max-width:700px}.study .lead{color:#475569;font-size:18px;max-width:640px}
.meth{display:grid;grid-template-columns:repeat(2,1fr);gap:10px;margin:30px 0}@media(min-width:900px){.meth{grid-template-columns:repeat(4,1fr)}}.meth div{background:#fff;border:1px solid #e5eaf2;border-radius:16px;padding:16px}.meth small{display:block;font-size:12px;color:#64748b;text-transform:uppercase;letter-spacing:.08em;font-weight:700}.meth b{font-size:18px}
.charts{display:grid;gap:16px}@media(min-width:900px){.charts{grid-template-columns:1.15fr 1fr}}
.ch{background:#fff;border:1px solid #e5eaf2;border-radius:22px;padding:24px}.ch h3{font-size:18px;letter-spacing:-.01em;margin-bottom:4px}.ch .s{font-size:13.5px;color:#64748b;margin-bottom:18px}.gr{margin-bottom:14px}.gr>span{display:block;font-size:14px;font-weight:600;margin-bottom:6px}.bb{display:flex;align-items:center;gap:8px;margin:4px 0}.bb i{height:14px;border-radius:4px;background:#c7d3ea}.bb em{font-style:normal;font-size:12px;color:#64748b}.w8 i{background:#1d4ed8}.w8 em{color:#1d4ed8;font-weight:700}.ax{display:flex;justify-content:space-between;width:86%;font-size:11px;color:#8a94a6;border-top:1px solid #e5eaf2;padding-top:6px}
.leg{display:flex;gap:16px;font-size:12.5px;color:#475569;margin-bottom:12px}.leg i{display:inline-block;width:12px;height:12px;border-radius:3px;margin-right:6px;vertical-align:-1px}
.disc svg{flex-shrink:0;margin-top:2px}.disc{display:flex;gap:12px;align-items:flex-start;background:#fffbeb;border:1px solid #fde68a;border-radius:16px;padding:16px 18px;margin-top:16px;font-size:14px;color:#78350f}
.hon{display:grid;gap:14px;margin-top:16px}@media(min-width:900px){.hon{grid-template-columns:1fr 1fr}}.hon div{background:#fff;border:1px solid #e5eaf2;border-radius:18px;padding:20px 22px}.hon h4{font-size:15px;margin-bottom:8px}.hon li{margin-left:18px;font-size:14.5px;color:#475569;padding:2px 0}
.revs{padding:0 0 80px}.rg{display:grid;gap:14px;margin-top:24px}@media(min-width:900px){.rg{grid-template-columns:repeat(3,1fr)}}.rv{background:#fff;border:1px solid #e5eaf2;border-radius:18px;padding:22px}.rv p{margin:8px 0;font-size:15.5px}.rv span{font-size:12.5px;color:#64748b}.rv .stars{color:#f5a623}
.revs h2{font-size:clamp(26px,3.6vw,36px);letter-spacing:-.03em}
.faq{max-width:760px;margin-top:30px}.faq details{border-bottom:1px solid #e5eaf2;padding:16px 0}.faq summary{cursor:pointer;font-weight:700}.faq p{color:#475569;margin-top:8px}
`, `<div class="bar">New: our 8-week customer routine study · read the results ↓</div>
<header class="nav"><div class="wrap"><span class="logo">arbor</span><span>Shop · The study · Reviews</span></div></header>
<section class="pdp wrap">
  <div class="ph"><div>${tub(sr.a, sr.b)}</div><a class="tag" href="#study">${icon('spark', 18)} See the 8-week study results<b>↓</b></a></div>
  <div class="buy">
    <span class="stars">${S5}</span> <span style="font-size:14px;color:#64748b">4.8 · verified buyers</span>
    <h1>Arbor Daily Greens</h1>
    <p class="sub">One scoop of greens that dissolves in cold water. We studied whether people actually keep taking it. Results below.</p>
    <div class="lbl">Size</div>
    <div class="seg"><button data-s="30" data-p="59"><b>30</b>servings</button><button class="on" data-s="60" data-p="108"><b>60</b>servings</button><button data-s="90" data-p="147"><b>90</b>servings</button></div>
    <div class="sub-t on" id="subt"><span class="sw"></span><span><b>Subscribe &amp; save</b><small>Delivered on your schedule. Cancel anytime.</small></span><span class="pct">SAVE 20%</span></div>
    <div class="price"><b id="pr">$86.40</b><s id="was">$108</s><span id="per">$1.44 / serving</span></div>
    <a class="btn" href="#" id="cta">Add to cart</a>
    <div class="tr"><div><span>${icon('truck', 18)}</span>Free shipping</div><div><span>${icon('shield', 18)}</span>30-day guarantee</div><div><span>${icon('pause', 18)}</span>Skip anytime</div></div>
  </div>
</section>
<section class="kpis"><div class="wrap g">
  <div><span class="sample">Illustrative sample data</span><h2 style="margin-top:12px">8 weeks of real mornings</h2></div>
  <div class="k"><b>87%</b><span>still taking it at week 8</span></div>
  <div class="k"><b>6.1</b><span>average days per week</span></div>
  <div class="k"><b>91%</b><span>said it was easy to take daily</span></div>
</div></section>
<section class="study" id="study"><div class="wrap">
  <span class="eyebrow">The study</span><h2>Did people keep the habit? We measured it.</h2><p class="lead">A self-reported customer survey about routine and taste. Replace every number here with your real study, methods and sample size.</p>
  <div class="meth"><div><small>Participants</small><b>[n] customers</b></div><div><small>Length</small><b>8 weeks</b></div><div><small>Method</small><b>Weekly survey</b></div><div><small>Run by</small><b>[Who ran it]</b></div></div>
  <div class="charts">
    <div class="ch"><h3>Agreement with each statement</h3><p class="s">Share of participants who agreed, week 1 vs week 8</p><div class="leg"><span><i style="background:#c7d3ea"></i>Week 1</span><span><i style="background:#1d4ed8"></i>Week 8</span></div>${groupChart([['Easy to take daily', 74, 91], ['Enjoy the taste', 68, 86], ['Part of my routine', 41, 83], ['Would recommend', 62, 88]])}</div>
    <div class="ch"><h3>Days taken per week</h3><p class="s">Average across participants, weeks 1 to 8</p>${colChart([4.2, 4.8, 5.1, 5.4, 5.6, 5.8, 6.0, 6.1])}</div>
  </div>
  <div class="disc">${icon('spark', 18)}<span><b>Illustrative sample data.</b> These charts show the layout only. Publish real results with the method, sample size and who ran the study. Do not state health outcomes the study did not measure.</span></div>
  <div class="hon"><div><h4>What we measured</h4><ul><li>How many days a week people took it</li><li>Whether they found it easy and enjoyed the taste</li><li>Whether they would recommend it</li></ul></div><div><h4>What we did not measure</h4><ul><li>Medical or clinical outcomes of any kind</li><li>Results against a placebo or control group</li></ul></div></div>
</div></section>
<section class="revs"><div class="wrap"><h2>What participants and buyers say</h2>
  <div class="rg"><div class="rv"><span class="stars">${S5}</span><p>"Seven days a week by week three. Never managed that with anything else."</p><span>Verified buyer</span></div><div class="rv"><span class="stars">${S5}</span><p>"The 90-serving tub on subscribe is the best value. Easy decision."</p><span>Verified buyer</span></div><div class="rv"><span class="stars">${S5}</span><p>"I like that they show what they did not measure. Refreshing."</p><span>Verified buyer</span></div></div>
  <div class="faq"><details open><summary>Who took part in the study?</summary><p>Describe the real participants, how they were recruited and any incentives.</p></details><details><summary>Can I cancel the subscription?</summary><p>Yes, skip or cancel anytime from your account.</p></details><details><summary>What if it is not for me?</summary><p>Email us within 30 days for a full refund.</p></details></div>
</div></section>
<div class="sticky"><a class="btn" href="#" id="scta">Add to cart · $86.40</a></div>
<footer class="foot">© Arbor · Study figures on this page are illustrative sample data<br><br><a href="#">Privacy</a><a href="#">Terms</a><a href="#">Contact</a></footer>
<script>(function(){var s=document.querySelectorAll('.seg button'),t=document.getElementById('subt'),cur=s[1];function f(n){return '$'+(n%1?n.toFixed(2):n)}
function upd(){var p=+cur.dataset.p,n=+cur.dataset.s,on=t.classList.contains('on'),v=on?Math.round(p*80)/100:p;document.getElementById('pr').textContent=f(v);document.getElementById('was').textContent=on?f(p):'';document.getElementById('per').textContent='$'+(v/n).toFixed(2)+' / serving';document.getElementById('cta').textContent='Add '+n+' servings · '+f(v);document.getElementById('scta').textContent='Add to cart · '+f(v)}
s.forEach(function(b){b.onclick=function(){s.forEach(function(x){x.classList.toggle('on',x===b)});cur=b;upd()}});t.onclick=function(){t.classList.toggle('on');upd()};upd()})()</script>`);

export default [
  { id: 'pdp-buy-box', kind: 'product', category: 'product', name: 'Routine Product Page', description: 'Walks through a daily routine, from first look to checkout.', outline: ['Announcement bar and shop nav with cart', 'Breadcrumb', 'Gallery with clickable thumbnails (pack shot, in-use shot, facts label, alt flavour)', 'Sticky buy box: rating, title, one-line promise, 3 key ticks, flavour swatches, subscribe vs one-time, quantity and add to cart', 'Ships-today line and accordion (ingredients, how to use, shipping)', 'Daily routine timeline (4 timed steps from scoop to refill)', 'Inside one scoop: ingredient groups as chips', 'Reviews: score card with star histogram plus 4 review cards', 'Closing checkout band with product and CTA', 'Sticky mobile add-to-cart', 'Footer'], html: buyBox },
  { id: 'pdp-founder-story', kind: 'product', category: 'product', name: 'Founder Letter Page', description: 'A note from the founder, followed by the proof.', outline: ['Centered serif masthead', 'Hero: founder portrait and headline in the founder\'s voice', 'Founder letter on paper card: drop cap, story, pull quote, signature', '"Then the proof" divider', 'Numbers row (4 concrete facts)', 'Recipe or development timeline cards, final one highlighted', 'Verified-buyer reviews as pinned notes', 'Buy card: product, price, CTA and the founder\'s signed guarantee', 'Sticky mobile CTA', 'Footer'], html: founder },
  { id: 'pdp-gift-bundle', kind: 'product', category: 'product', name: 'Bundle With Gifts', description: 'Choose a bundle and unlock free gifts, then read the details.', outline: ['Gifting announcement bar and nav', 'Hero product image with "free gifts" ribbon', 'Step 1: pick a bundle (one or two)', 'Step 2: free gift tiles that unlock with the bundle, progress bar and gift value', 'Total and add-bundle CTA, gift-wrap note', 'Three benefit cards', 'What is in the box: laid-out contents with values (dark band)', 'Reviews from gift buyers', 'Gifting FAQ', 'Sticky mobile CTA', 'Footer'], html: giftBundle },
  { id: 'pdp-gummies', kind: 'product', category: 'product', name: 'Gallery and Packs Page', description: 'A photo gallery, three pack sizes and in-depth proof.', outline: ['Scrolling flavour marquee bar and playful nav', 'Gallery with sticker badge and thumbnails (jar, gummies close-up, label, flavour)', 'Buy box: tag pills, rating, punchy headline, three pack cards (1/2/3) and CTA', 'Mini trust tiles', 'What is in every gummy: big illustration with callouts', 'Detailed proof (dark): label facts, taste-test bars (sample), habit streak calendar', 'Reviews with flavour tags', 'FAQ', 'Sticky mobile CTA', 'Footer'], html: gummies },
  { id: 'pdp-long-form', kind: 'product', category: 'product', name: 'Detailed Product Page', description: 'Everything about the product, one section at a time.', outline: ['Bar and nav', 'Compact buy box: image, title, subscribe/one-time radio, CTA, trust facts', 'Sticky chapter navigation (01–06)', '01 Problem: struck-through old routine vs big statement', '02 How it works: 3 illustrated steps', '03 Ingredients: grid with why each is there', '04 Comparison table vs 2 alternatives', '05 Reviews with average score', '06 FAQ accordion', 'Dark closing CTA band', 'Sticky mobile add-to-cart', 'Footer'], html: longForm },
  { id: 'pdp-membership-home', kind: 'product', category: 'product', name: 'Membership Page', description: 'Proof and how it works, then join or buy once.', outline: ['Homepage nav over dark hero (links, account, cart, join)', 'Hero: big promise, member CTA plus one-time CTA, stats, product with floating chips', 'Quote strip', 'Prove it: product range cards', 'Explain it: how membership works in 3 steps', 'Membership vs one-time pricing cards (membership highlighted)', 'Member perks grid', 'Two-column FAQ', 'Sticky mobile CTA', 'Multi-column homepage footer with email signup'], html: membership },
  { id: 'pdp-offer-cards', kind: 'product', category: 'product', name: 'Three Offers Page', description: 'Three offers side by side with bonus packs, then the proof.', outline: ['Countdown offer bar and minimal nav with secure-checkout mark', 'Centered header: rating pill, offer headline, guarantee line', 'Three offer cards (try it / most popular / best value): pack stack art, free-pack pills, price per serving, total with savings, ticks, CTA', 'What is a free pack explainer strip', 'Proof (dark): first-month week-by-week cards', 'Reviews grid', 'Guarantee seal', 'Back-to-offers CTA', 'Sticky mobile CTA', 'Footer'], html: offerCards },
  { id: 'pdp-package-choice', kind: 'product', category: 'product', name: 'Story and Packs Page', description: 'A longer product story that finishes with three pack options.', outline: ['Transparent nav over illustrated full-bleed hero', 'Story hero: serif headline, promise that the choice waits at the end', 'Chapter i: the problem (image + text)', 'Chapter ii: how the product was made (flipped layout)', 'Chapter iii: the ritual', 'Full-width customer quote band', 'What you will notice first: checklist', 'Short reviews', 'Three package choices (1/3/6) with radio selection, summary CTA and guarantee', 'Sticky mobile CTA to the packages', 'Footer'], html: packageChoice },
  { id: 'pdp-pro-at-home', kind: 'product', category: 'product', name: 'Salon at Home Page', description: 'Skip the pricey appointment. Buy box first, then the details.', outline: ['Dark premium bar and nav', 'Buy box: device image, spec tiles, title, rating, promise, two bundle options, CTA, pay-in-4 line, trust row', 'Why pay a pro: interactive cost calculator (sessions per month vs one-time price) with bars and savings', 'Salon vs at-home comparison table', 'How a session works (3 steps)', 'Reviews', 'FAQ including a clear cosmetic-device disclaimer', 'Sticky mobile add-to-bag', 'Footer with results-vary note'], html: proAtHome },
  { id: 'pdp-proof-wall', kind: 'product', category: 'product', name: 'Reviews Wall Page', description: 'Three bundles, bonus gifts and a big wall of customer results.', outline: ['Gift bar and nav', 'Top: rating, headline, three bundle tiles, free-gift chips that light up with the bundle, CTA', 'Product shot with floating review chips', 'Wall header with filter chips (all / taste / routine / streaks)', 'Masonry proof wall: review cards, dark quote tiles, streak calendars, customer photo tiles, rating stat tile', 'Closing CTA panel', 'Sticky mobile CTA', 'Footer'], html: proofWall },
  { id: 'pdp-starter-pack', kind: 'product', category: 'product', name: 'Sampler Box Page', description: 'A sampler box with gifts and an extra you can add if you like.', outline: ['Bar and nav', 'Box illustration with starter-pack badge', 'Buy box: rating, title, contents dots, option chips (e.g. grind), included free gifts', 'Optional add-on checkbox card that updates the order lines, total and CTA', 'What is in the box: one card per item with notes and a profile meter', 'How to use the starter pack (4 steps, dark band)', 'Reviews', 'FAQ', 'Sticky mobile CTA', 'Footer'], html: starterPack },
  { id: 'pdp-study-results', kind: 'product', category: 'product', name: 'Research Backed Page', description: 'Pick a size and a subscription, then see the research.', outline: ['Study announcement bar and nav', 'Product image with link to the study', 'Buy box: size segmented picker, subscribe-and-save toggle, live price and per-serving price, CTA, trust tiles', 'Headline numbers band (clearly labelled sample data until real)', 'Study section: method cards (participants, length, method, who ran it)', 'Charts: grouped bars week 1 vs week 8, and days-per-week columns', 'Disclaimer box and what we did / did not measure', 'Reviews', 'FAQ', 'Sticky mobile add-to-cart', 'Footer'], html: studyResults },
];
