// Advertorial and listicle Build templates. Shared helpers live in kit.js (see it for the object shape).
// Sample copy uses made-up products (mostly "Arbor Daily Greens") and is replaced on every real build.
import { SANS, SERIF, pouch, shot, initials, doc } from './kit.js';

// ---------------------------------------------------------------- local illustrations
const ICONS = {
  sun: '<circle cx="24" cy="24" r="8"/><path d="M24 6v5M24 37v5M6 24h5M37 24h5M11.3 11.3l3.5 3.5M33.2 33.2l3.5 3.5M11.3 36.7l3.5-3.5M33.2 14.8l3.5-3.5"/>',
  drop: '<path d="M24 7C24 7 12 21 12 29a12 12 0 0 0 24 0C36 21 24 7 24 7Z"/><path d="M18 30a6 6 0 0 0 6 6"/>',
  leaf: '<path d="M9 39C9 19 22 9 40 9c0 19-11 30-31 30Z"/><path d="M9 39 27 21"/>',
  clock: '<circle cx="24" cy="24" r="15"/><path d="M24 15v9l6 4"/>',
  moon: '<path d="M31 9a15 15 0 1 0 8 22 12 12 0 0 1-8-22Z"/>',
  glass: '<path d="M14 9h20l-3 31H17Z"/><path d="M15.5 19h17"/>',
  heart: '<path d="M24 39S9 30 9 19a7.5 7.5 0 0 1 15-2 7.5 7.5 0 0 1 15 2c0 11-15 20-15 20Z"/>',
  scoop: '<ellipse cx="18" cy="21" rx="10" ry="7"/><path d="M27 25l13 12"/>',
  box: '<path d="M8 17 24 9l16 8v16l-16 8-16-8Z"/><path d="M8 17l16 8 16-8M24 25v16"/>',
  shield: '<path d="M24 7 39 13v10c0 9-6.5 15-15 18-8.5-3-15-9-15-18V13Z"/><path d="m17 24 5 5 9-10"/>',
  truck: '<path d="M5 14h23v18H5ZM28 20h8l6 6v6H28Z"/><circle cx="13" cy="35" r="3.5"/><circle cx="35" cy="35" r="3.5"/>',
  spark: '<path d="M24 7v10M24 31v10M7 24h10M31 24h10M14 14l5 5M29 29l5 5M14 34l5-5M29 19l5-5"/>',
  bolt: '<path d="M27 6 12 27h11l-3 15 16-22H25Z"/>',
  bag: '<path d="M11 16h26l-2 25H13Z"/><path d="M18 16v-3a6 6 0 0 1 12 0v3"/>',
};
const ic = (n, c = 'currentColor', s = 48) => `<svg viewBox="0 0 48 48" width="${s}" height="${s}" fill="none" stroke="${c}" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONS[n]}</svg>`;

/** Illustrated head-and-shoulders avatar (fictional people only). */
const person = ({ bg = '#fde7dc', skin = '#f2c4a2', hair = '#3a2a22', top = '#c2416b', style = 'short', beard = false, size = 64 } = {}) => {
  const back = style === 'long' ? `<path d="M34 56Q32 22 60 22Q88 22 86 56L90 100H30Z" fill="${hair}"/>` : '';
  const front = style === 'bun' ? `<circle cx="60" cy="22" r="11" fill="${hair}"/><path d="M38 54Q37 30 60 30Q83 30 82 54Q76 40 60 40Q44 40 38 54Z" fill="${hair}"/>`
    : style === 'long' ? `<path d="M38 52Q40 30 60 30Q80 30 82 52Q72 40 56 42Q44 44 38 52Z" fill="${hair}"/>`
      : `<path d="M38 54Q36 28 60 28Q84 28 82 54Q80 40 68 38Q56 44 44 41Q40 46 38 54Z" fill="${hair}"/>`;
  const b = beard ? `<path d="M40 60Q42 86 60 86Q78 86 80 60Q76 74 66 73Q60 71 54 73Q44 74 40 60Z" fill="${hair}"/>` : '';
  return `<span style="display:inline-block;width:${size}px;height:${size}px;border-radius:50%;overflow:hidden;flex-shrink:0;background:${bg}"><svg viewBox="0 0 120 120" aria-hidden="true">${back}<path d="M16 124Q20 88 60 86Q100 88 104 124Z" fill="${top}"/><rect x="52" y="70" width="16" height="18" rx="6" fill="${skin}"/><ellipse cx="60" cy="56" rx="21" ry="24" fill="${skin}"/>${front}${b}<circle cx="52" cy="57" r="2.3" fill="#2b2420"/><circle cx="68" cy="57" r="2.3" fill="#2b2420"/><path d="M53 67Q60 72 67 67" stroke="#2b2420" stroke-width="2" fill="none" stroke-linecap="round"/></svg></span>`;
};
const jar = (c1, c2, label, sub) => `<svg viewBox="0 0 220 190" aria-hidden="true"><ellipse cx="110" cy="180" rx="80" ry="7" fill="#0000001a"/><rect x="44" y="26" width="132" height="36" rx="9" fill="${c2}"/><rect x="34" y="56" width="152" height="120" rx="24" fill="${c1}"/><rect x="58" y="88" width="104" height="58" rx="8" fill="#fff" opacity=".92"/><text x="110" y="115" text-anchor="middle" font-family="Georgia,serif" font-size="19" letter-spacing="2" fill="${c2}">${label}</text><text x="110" y="133" text-anchor="middle" font-family="Arial,sans-serif" font-size="8" letter-spacing="2" fill="#777">${sub}</text><rect x="46" y="66" width="9" height="96" rx="4.5" fill="#ffffff40"/></svg>`;
const bottle = (c1, c2, label, dropper = false) => `<svg viewBox="0 0 120 240" aria-hidden="true"><ellipse cx="60" cy="233" rx="42" ry="6" fill="#0000001a"/>${dropper ? `<rect x="47" y="4" width="26" height="42" rx="13" fill="#2b2b2b"/><rect x="40" y="40" width="40" height="22" rx="4" fill="#c9a86a"/>` : `<rect x="42" y="12" width="36" height="44" rx="7" fill="${c2}"/>`}<path d="M26 78Q26 58 46 58H74Q94 58 94 78V220Q94 230 84 230H36Q26 230 26 220Z" fill="${c1}"/><rect x="36" y="120" width="48" height="66" rx="6" fill="#fff" opacity=".9"/><text x="60" y="150" text-anchor="middle" font-family="Georgia,serif" font-size="${label.length > 5 ? 9 : 12.5}" letter-spacing="${label.length > 5 ? 0.8 : 1.5}" fill="${c2}">${label}</text><text x="60" y="168" text-anchor="middle" font-family="Arial,sans-serif" font-size="6.5" letter-spacing="1.5" fill="#777">30 ML</text><rect x="33" y="74" width="7" height="140" rx="3.5" fill="#ffffff45"/></svg>`;
const shaker = (c = '#35574f', fill = '#9dc0a8') => `<svg viewBox="0 0 80 180" aria-hidden="true"><ellipse cx="40" cy="176" rx="34" ry="4" fill="#0000001a"/><rect x="18" y="4" width="44" height="22" rx="6" fill="${c}"/><rect x="10" y="24" width="60" height="150" rx="14" fill="#ffffffd0" stroke="${c}" stroke-opacity=".25"/><path d="M10 92H70V160Q70 174 56 174H24Q10 174 10 160Z" fill="${fill}" opacity=".8"/></svg>`;

// ================================================================ 1. Calm Reasons Listicle
const CALM = [
  ['sun', '#fcebd6', 'Mornings feel less rushed', 'One scoop, one glass, ten seconds. Nothing to measure, blend or rinse, so it fits inside the kettle boil.'],
  ['drop', '#e1ede9', 'It dissolves in cold water', 'No shaker ball and no green film at the bottom of the glass. Stir twice and it is ready.'],
  ['leaf', '#e8ecdc', 'It tastes gentle, not grassy', 'Soft green apple with a hint of mint. Most people drink it straight, without juice to hide it.'],
  ['clock', '#e6e6f2', 'Small enough to repeat', 'Habits stick when they are easy on a bad day too. This is the five-percent version of eating better.'],
  ['glass', '#f6e2e0', 'A quiet pause before the day', 'Many customers make it the first thing they do: a glass of something green before the inbox opens.'],
  ['scoop', '#e3ecf3', 'Everything in one serving', 'One scoop replaces the row of jars on the counter. The full ingredient list is printed on every pouch.'],
  ['moon', '#ece4f0', 'Easy to pick back up', 'Missed a day? Nothing to restart. The pouch is waiting on the counter tomorrow.'],
  ['heart', '#fbe6dc', 'Thirty days to decide', 'Try the starter kit for a month. If it does not feel like yours, ask for your money back.'],
];
const calm = doc('8 gentle reasons to start a greens ritual', '--accent:#4d7470;--ink:#26302f;--bg:#f5f2ec', `
.top{text-align:center;font-size:12.5px;letter-spacing:.06em;color:#6f7b78;padding:10px;border-bottom:1px solid #e6e0d5}
.mast .wrap{height:64px;display:flex;align-items:center;justify-content:space-between}.mast b{font-family:${SERIF};font-size:22px;font-weight:600}.mast span{font-size:13px;color:#7c8784}
.hero{text-align:center;padding:36px 20px 34px}
.hero h1{font-family:${SERIF};font-weight:500;font-size:clamp(32px,5.6vw,54px);line-height:1.1;letter-spacing:-.02em;margin:14px auto 16px;max-width:780px}.hero h1 i{color:var(--accent)}
.hero p{font-size:19px;color:#5d6866;max-width:560px;margin:0 auto}
.meta{display:inline-flex;gap:10px;align-items:center;margin-top:22px;background:#fff;border-radius:999px;padding:8px 16px;font-size:14px;color:#5d6866;box-shadow:0 8px 24px -14px #4d747080}
.grid{display:grid;gap:16px;padding:8px 20px 56px}@media(min-width:760px){.grid{grid-template-columns:1fr 1fr;gap:22px}}@media(min-width:1040px){.grid{grid-template-columns:repeat(4,1fr)}}
.r{background:#fff;border-radius:24px;padding:12px;display:grid;grid-template-columns:104px 1fr;gap:16px;align-items:center;box-shadow:0 1px 0 #e7e1d6}
@media(min-width:760px){.r{grid-template-columns:1fr;align-items:start;align-content:start;padding:12px 12px 22px}.r>div:last-child{padding:4px 8px 0}}
.art{border-radius:18px;aspect-ratio:1;display:flex;align-items:center;justify-content:center;position:relative}@media(min-width:760px){.art{aspect-ratio:4/3}}
.art svg{width:44%;max-width:70px}.art em{position:absolute;top:9px;left:11px;font-style:normal;font-family:${SERIF};font-size:14px;color:#3f5f5bb0}
.r h2{font-family:${SERIF};font-weight:600;font-size:19px;line-height:1.25;margin-bottom:6px}.r p{font-size:15px;color:#5d6866;line-height:1.55}
.q{grid-column:1/-1;text-align:center;padding:26px 10px}.q p{font-family:${SERIF};font-style:italic;font-size:clamp(21px,3vw,28px);line-height:1.4;max-width:720px;margin:0 auto 10px}.q span{font-size:13.5px;color:#7c8784}.q .stars,.rv .stars{color:#f5a623;font-size:15px}
.kit{background:#e4ece7;border-radius:32px;padding:34px 22px;display:grid;gap:28px;align-items:center}@media(min-width:860px){.kit{grid-template-columns:1fr 1fr;padding:54px}}
.kitart{position:relative;background:radial-gradient(circle at 50% 55%,#fff 0 46%,transparent 47%);aspect-ratio:1;max-width:400px;width:100%;margin:0 auto;display:flex;align-items:flex-end;justify-content:center;gap:4%;padding-bottom:16%}
.kitart .p{width:44%}.kitart .s{width:20%}.kitart .c{position:absolute;right:8%;top:14%;background:#fff;border-radius:50%;width:64px;height:64px;display:flex;align-items:center;justify-content:center;font-family:${SERIF};font-size:12px;text-align:center;line-height:1.1;color:var(--accent);box-shadow:0 8px 20px -10px #0003}
.kit h2{font-family:${SERIF};font-weight:500;font-size:clamp(28px,4vw,40px);line-height:1.12;margin:8px 0 12px}.kit>div>p{color:#4d5a58;margin-bottom:18px}
.inside{list-style:none;display:grid;gap:10px;margin-bottom:22px}.inside li{display:flex;gap:12px;align-items:center;background:#fff;border-radius:14px;padding:10px 14px;font-size:15.5px}.inside svg{width:26px;height:26px;flex-shrink:0}
.price{display:flex;align-items:baseline;gap:10px;margin-bottom:14px;font-size:30px;font-weight:700}.price s{font-size:17px;color:#8a948f;font-weight:400}.price small{font-size:13px;color:var(--accent);font-weight:700;background:#fff;padding:3px 10px;border-radius:999px}
.fine{font-size:13.5px;color:#5d6866;text-align:center;margin-top:12px}
.revs{display:grid;gap:14px;padding:48px 20px}@media(min-width:860px){.revs{grid-template-columns:repeat(3,1fr)}}.rv{background:#fff;border-radius:18px;padding:20px}.rv p{font-family:${SERIF};font-size:17px;margin:8px 0}.rv span{font-size:13px;color:#8a948f}
.foot{border-color:#e6e0d5}
`, `<div class="top">A gentle guide · 4 minute read</div>
<header class="mast"><div class="wrap"><b>Arbor</b><span>The slow mornings guide</span></div></header>
<section class="hero narrow"><span class="eyebrow">Eight small reasons</span>
  <h1>8 gentle reasons to start a <i>greens ritual</i> this month</h1>
  <p>No overhaul, no early alarm. Just one glass that makes the rest of the morning feel a little more cared for.</p>
  <div class="meta"><span class="stars">★★★★★</span> Loved by verified buyers</div></section>
<section class="grid wrap">${CALM.map(([i, bg, h, p], k) => `<article class="r"><div class="art" style="background:${bg}"><em>${String(k + 1).padStart(2, '0')}</em>${ic(i, '#3f5f5b')}</div><div><h2>${h}</h2><p>${p}</p></div></article>${k === 3 ? `<div class="q"><p>"It is the one calm minute I give myself before everyone else needs something."</p><span class="stars">★★★★★</span><br><span>Verified buyer</span></div>` : ''}`).join('')}</section>
<section class="wrap"><div class="kit" id="kit">
  <div class="kitart"><div class="p">${pouch('#5d8a7f', '#35574f')}</div><div class="s">${shaker()}</div><div class="c">Starter<br>kit</div></div>
  <div><span class="eyebrow">The starter kit</span><h2>Everything you need for a calm first month</h2><p>Begin with the kit, keep it on the counter, and let the habit form on its own.</p>
    <ul class="inside"><li>${ic('leaf', '#4d7470')}30-serving pouch of Arbor Daily Greens</li><li>${ic('glass', '#4d7470')}Glass shaker with a bamboo lid</li><li>${ic('scoop', '#4d7470')}Measuring scoop that lives in the pouch</li><li>${ic('sun', '#4d7470')}A one-page "first 30 mornings" card</li></ul>
    <div class="price">$49 <s>$64</s> <small>Save $15</small></div>
    <a class="btn" href="#">Start my starter kit →</a><p class="fine">Free shipping · 30-day money-back guarantee</p></div>
</div></section>
<section class="wrap revs">
  <div class="rv"><span class="stars">★★★★★</span><p>"Gentle taste, no fuss. It finally feels like a ritual, not a chore."</p><span>Verified buyer</span></div>
  <div class="rv"><span class="stars">★★★★★</span><p>"The shaker lives next to my kettle now. That is the whole trick."</p><span>Verified buyer</span></div>
  <div class="rv"><span class="stars">★★★★★</span><p>"First month of greens I have actually finished."</p><span>Verified buyer</span></div>
</section>
<div class="sticky"><a class="btn" href="#kit">Get the starter kit · $49</a></div>
<footer class="foot">This is an advertisement. Individual experiences vary.<br><br><a href="#">Privacy</a><a href="#">Terms</a><a href="#">Contact</a></footer>`);

// ================================================================ 2. Interactive (swipe) Listicle
const SWIPE = [
  ['#c8f04a', 'bolt', 'Ten seconds, start to finish', 'One scoop into cold water, a quick stir, done. Faster than finding your keys.'],
  ['#9be7ff', 'drop', 'No blender. No shaker ball.', 'It dissolves cold, so the only thing to wash is the glass you already used.'],
  ['#ffc9a8', 'leaf', 'It tastes like green apple', 'Light, fresh, a little mint. People drink it straight instead of hiding it in juice.'],
  ['#e4c8ff', 'scoop', 'One scoop, nothing to measure', 'Everything is in one serving. No row of jars, no guessing.'],
  ['#ffe48a', 'shield', 'Thirty days, risk free', 'If it has not earned a spot in your morning after a month, you get your money back.'],
];
const swipe = doc('Swipe: 5 reasons people stick with Arbor', '--accent:#c8f04a;--ink:#f4f6ff;--bg:#0f1430', `
.mast .wrap{height:62px;display:flex;align-items:center;justify-content:space-between}.mast b{font-size:20px;letter-spacing:-.03em}.mast span{font-size:13px;color:#9aa3c7}
.hero{text-align:center;padding:14px 20px 14px}@media(min-width:700px){.hero{padding:26px 20px 22px}}.hero .eyebrow{display:inline-block;background:#c8f04a1f;padding:6px 12px;border-radius:999px}
.hero h1{font-size:clamp(30px,5.4vw,52px);line-height:1.05;letter-spacing:-.035em;font-weight:800;margin:14px auto 12px;max-width:760px}.hero p{color:#aab2d5;font-size:18px}
.track{display:flex;gap:16px;overflow-x:auto;scroll-snap-type:x mandatory;padding:12px max(8vw,calc(50% - 230px)) 20px;scrollbar-width:none;position:relative;-webkit-overflow-scrolling:touch}.track::-webkit-scrollbar{display:none}
.card{flex:0 0 min(84vw,460px);scroll-snap-align:center;background:#fff;color:#0f1430;border-radius:28px;overflow:hidden;display:flex;flex-direction:column;transition:transform .3s,opacity .3s;opacity:.45;transform:scale(.94)}.card.on{opacity:1;transform:none}
.card .ill{height:170px;display:flex;align-items:center;justify-content:center;position:relative}@media(min-width:700px){.card .ill{height:240px}}.card .ill svg{width:84px;height:84px}
.card .n{position:absolute;top:16px;left:18px;font-size:13px;font-weight:800;letter-spacing:.08em;background:#0f1430;color:#fff;border-radius:999px;padding:5px 11px}
.card .tx{padding:20px 22px 22px;flex:1;display:flex;flex-direction:column}.card h2{font-size:26px;line-height:1.12;letter-spacing:-.03em;margin-bottom:10px}.card p{font-size:16.5px;color:#4a5170}
.card .hint{margin-top:auto;padding-top:18px;font-size:13.5px;font-weight:700;color:#6d7699}
.card.offer{background:#c8f04a}.card.offer .ill{background:#0f1430}.card.offer .ill>div{width:110px}
.card .pr{font-size:30px;font-weight:800;margin:4px 0 12px}.card .pr s{font-size:16px;color:#4a5170;font-weight:500;margin-left:6px}
.card .btn{background:#0f1430;box-shadow:none;margin-top:auto}
.ctl{display:flex;align-items:center;justify-content:center;gap:16px;padding:0 20px 8px}
.ctl button.ar{width:48px;height:48px;border-radius:50%;border:1.5px solid #ffffff30;background:transparent;color:#fff;font-size:20px;cursor:pointer}.ctl button.ar:disabled{opacity:.3;cursor:default}.ctl button.ar:not(:disabled):hover{background:#ffffff14}
.dots{display:flex;gap:7px}.dots button{width:8px;height:8px;border-radius:99px;border:0;background:#ffffff38;cursor:pointer;padding:0;transition:width .25s}.dots button.on{width:26px;background:var(--accent)}
.count{text-align:center;font-size:13px;color:#8d96bd;letter-spacing:.06em}
.proof{display:grid;gap:12px;padding:40px 20px 30px}@media(min-width:860px){.proof{grid-template-columns:repeat(3,1fr)}}
.proof div{border:1px solid #ffffff1f;border-radius:18px;padding:18px;font-size:15.5px;color:#d5daf0}.proof span:not(.stars){display:block;font-size:12.5px;color:#8d96bd;margin-top:6px}
.sticky{background:#0f1430ee;border-color:#ffffff14}.sticky .btn,.hero .btn{color:#0f1430}.foot{border-color:#ffffff14;color:#7c85ad}.foot a{color:#7c85ad}
`, `<header class="mast"><div class="wrap"><b>arbor</b><span>Swipe story</span></div></header>
<section class="hero narrow"><span class="eyebrow">Swipe through · 60 seconds</span><h1>5 reasons people finally stick with their greens</h1><p>Swipe or tap the arrows. The last card has this week’s offer.</p></section>
<div class="track" id="track">
${SWIPE.map(([bg, i, h, p], k) => `  <article class="card"><div class="ill" style="background:${bg}"><span class="n">${k + 1} / ${SWIPE.length + 1}</span>${ic(i, '#0f1430')}</div><div class="tx"><h2>${h}</h2><p>${p}</p><span class="hint">Next reason →</span></div></article>`).join('\n')}
  <article class="card offer"><div class="ill"><span class="n" style="background:#c8f04a;color:#0f1430">Your offer</span><div>${pouch()}</div></div><div class="tx"><h2>Try Arbor Daily Greens</h2><p>30 servings, free shipping and a 30-day money-back guarantee.</p><div class="pr">$49 <s>$59</s></div><a class="btn" href="#">Claim my offer →</a></div></article>
</div>
<div class="ctl"><button class="ar" id="prev" aria-label="Previous">←</button><div class="dots" id="dots"></div><button class="ar" id="next" aria-label="Next">→</button></div>
<div class="count" id="count">1 / 6</div>
<section class="wrap proof"><div><span class="stars">★★★★★</span> "Mixes in seconds and doesn't taste like grass."<span>Verified buyer</span></div><div><span class="stars">★★★★★</span> "The only habit I have kept all year."<span>Verified buyer</span></div><div><span class="stars">★★★★★</span> "Finished the whole pouch. A first."<span>Verified buyer</span></div></section>
<!-- No sticky CTA here: on phones it would cover the card controls, and the last card is the offer. -->
<footer class="foot">This is an advertisement.<br><br><a href="#">Privacy</a><a href="#">Terms</a></footer>
<script>(function(){var t=document.getElementById('track'),c=[].slice.call(t.children),d=document.getElementById('dots'),n=document.getElementById('count'),pv=document.getElementById('prev'),nx=document.getElementById('next'),i=0;
c.forEach(function(el,k){var b=document.createElement('button');b.setAttribute('aria-label','Card '+(k+1));b.onclick=function(){go(k)};d.appendChild(b);el.addEventListener('click',function(e){if(k!==i&&!e.target.closest('a')){go(k)}})});
function go(k){k=Math.max(0,Math.min(c.length-1,k));t.scrollTo({left:c[k].offsetLeft-(t.clientWidth-c[k].offsetWidth)/2,behavior:'smooth'})}
function upd(){var mid=t.scrollLeft+t.clientWidth/2,bd=1e9;c.forEach(function(el,k){var dd=Math.abs(el.offsetLeft+el.offsetWidth/2-mid);if(dd<bd){bd=dd;i=k}});c.forEach(function(el,k){el.classList.toggle('on',k===i)});[].forEach.call(d.children,function(b,k){b.classList.toggle('on',k===i)});n.textContent=(i+1)+' / '+c.length;pv.disabled=i===0;nx.disabled=i===c.length-1}
var raf;t.addEventListener('scroll',function(){cancelAnimationFrame(raf);raf=requestAnimationFrame(upd)});pv.onclick=function(){go(i-1)};nx.onclick=function(){go(i+1)};
document.addEventListener('keydown',function(e){if(e.key==='ArrowRight')go(i+1);if(e.key==='ArrowLeft')go(i-1)});upd();})();</script>`);

// ================================================================ 3. Persona Reasons Listicle
const jess = (s) => person({ bg: '#ffd9cf', skin: '#e9b48f', hair: '#5a2f22', top: '#c2416b', style: 'bun', size: s });
const PERSONA = [
  ['No blender at 6am. Ever.', 'I leave for my shift before the kids wake up. If it makes noise or needs washing, it does not happen. This dissolves in cold water with a spoon.', 'wait, no blender at all?'],
  ['It actually tastes nice', 'Green apple and a little mint. My eight-year-old asked for "the green lemonade", which is the highest compliment in our house.', null],
  ['One scoop. That is the whole system.', 'I do not have a pill organiser in me. One scoop, one glass, and I can tick "something green" off before the coffee is even ready.', 'ok that I could manage'],
  ['It survives night shifts', 'The pouch goes in my bag and the glass goes in the staff kitchen. A routine that travels is a routine that lasts.', null],
  ['It costs less than my old smoothie run', 'About the price of one café smoothie a week, for a whole month of mornings. My bank app noticed before I did.', 'how much is it?'],
  ['I could quit any time, and didn’t', 'It came with a 30-day money-back guarantee, so trying it felt low-stakes. Four months later, still here.', null],
];
const persona = doc('Jess’s 6 reasons', '--accent:#c2416b;--ink:#2a1c22;--bg:#fff6f1', `
.mast{background:#fff}.mast .wrap{height:60px;display:flex;align-items:center;justify-content:space-between}.mast b{font-size:20px;letter-spacing:-.03em}.mast span{font-size:13px;color:#8d7680}
.hero{display:grid;gap:26px;align-items:center;padding:36px 20px 30px}@media(min-width:880px){.hero{grid-template-columns:1.15fr .85fr;padding:56px 20px 44px}}
.hero h1{font-size:clamp(31px,5vw,52px);line-height:1.06;letter-spacing:-.035em;font-weight:800;margin:12px 0 14px}.hero h1 mark{background:none;color:var(--accent)}
.hero p{font-size:18.5px;color:#634e57;max-width:540px}
.who{display:flex;gap:14px;align-items:center;background:#fff;border-radius:18px;padding:12px 16px;margin-top:22px;max-width:460px;box-shadow:0 10px 30px -20px #c2416b80}.who b{display:block}.who small{font-size:13.5px;color:#8d7680}
.big{position:relative;width:min(340px,72vw);margin:0 auto}.big .av>span{width:100%!important;height:auto!important;aspect-ratio:1;box-shadow:0 0 0 14px #ffe9e2,0 0 0 28px #fff1ec}
.big .say{position:absolute;background:#fff;border-radius:18px 18px 18px 4px;padding:10px 14px;font-size:14.5px;font-weight:600;box-shadow:0 12px 30px -16px #0004}.big .s1{top:4%;right:-10%}.big .s2{bottom:10%;left:-8%;border-radius:18px 18px 4px 18px;background:var(--accent);color:#fff}
.chat{max-width:680px;margin:0 auto;padding:16px 16px 40px}
.day{text-align:center;font-size:12px;color:#a28f97;letter-spacing:.08em;text-transform:uppercase;margin:6px 0 18px}
.m{display:flex;gap:10px;align-items:flex-end;margin-bottom:12px}.m .b{background:#fff;border-radius:22px 22px 22px 6px;padding:16px 18px;box-shadow:0 1px 0 #f0dfe3;max-width:540px}
.m .tag{display:inline-block;font-size:11.5px;font-weight:800;letter-spacing:.08em;text-transform:uppercase;color:var(--accent);background:#fde7ee;border-radius:999px;padding:3px 9px;margin-bottom:8px}
.m h2{font-size:20px;line-height:1.2;letter-spacing:-.02em;margin-bottom:6px}.m p{font-size:16px;color:#54424a}
.me{display:flex;justify-content:flex-end;margin:4px 0 20px}.me span{background:var(--accent);color:#fff;border-radius:22px 22px 6px 22px;padding:10px 16px;font-size:15.5px;max-width:75%}
.typing{display:inline-flex;gap:4px;background:#fff;border-radius:18px;padding:12px 14px}.typing i{width:7px;height:7px;border-radius:50%;background:#d7b9c3;animation:bl 1.2s infinite}.typing i:nth-child(2){animation-delay:.2s}.typing i:nth-child(3){animation-delay:.4s}@keyframes bl{50%{opacity:.3}}
.offer{background:#fff;border:2px solid var(--accent);border-radius:24px;overflow:hidden;max-width:540px}
.offer .top{background:#fde7ee;display:flex;align-items:center;gap:14px;padding:16px}.offer .top>div:first-child{width:70px;flex-shrink:0}@media(min-width:600px){.offer .top>div:first-child{width:96px}}
.offer h3{font-size:21px;letter-spacing:-.02em;line-height:1.15}.offer .code{display:inline-block;margin-top:8px;border:1.5px dashed var(--accent);color:var(--accent);font-weight:800;padding:4px 10px;border-radius:8px;font-size:14px;letter-spacing:.06em}
.offer .bd{padding:18px}.offer ul{list-style:none;margin-bottom:14px}.offer li{padding:4px 0 4px 26px;position:relative;font-size:15.5px}.offer li::before{content:"✓";position:absolute;left:0;color:var(--accent);font-weight:800}
.note{font-size:12.5px;color:#a28f97;text-align:center;margin-top:14px}
`, `<header class="mast"><div class="wrap"><b>arbor</b><span>Real routines</span></div></header>
<section class="hero wrap"><div><span class="eyebrow">Six reasons, one tired nurse</span>
  <h1>"I’m Jess, and these are the <mark>6 reasons</mark> greens finally stuck for me"</h1>
  <p>Night shifts, two kids, zero patience for blenders. Here is what made the difference, in my own words.</p>
  <div class="who">${jess(52)}<div><b>Jess, 36</b><small>Night-shift nurse, mum of two · illustrative character</small></div></div></div>
  <div class="big"><div class="av">${jess(340)}</div><span class="say s1">Okay, story time 👋</span><span class="say s2">6 reasons, I promise</span></div></section>
<section class="chat"><div class="day">Jess · today</div>
${PERSONA.map(([h, p, reply], k) => `  <div class="m">${jess(36)}<div class="b"><span class="tag">Reason ${k + 1}</span><h2>${h}</h2><p>${p}</p></div></div>${reply ? `<div class="me"><span>${reply}</span></div>` : ''}`).join('\n')}
  <div class="m">${jess(36)}<div class="typing"><i></i><i></i><i></i></div></div>
  <div class="m" id="offer">${jess(36)}<div class="offer"><div class="top"><div>${pouch()}</div><div><h3>Here is the one I use. First order is cheaper with my code:</h3><span class="code">JESS15</span></div></div>
    <div class="bd"><ul><li>30 servings, dissolves in cold water</li><li>Free shipping</li><li>30-day money-back guarantee</li></ul><a class="btn" href="#">Try what Jess uses →</a></div></div></div>
  <p class="note">Jess is an illustrative character based on common customer stories. This is an advertisement.</p>
</section>
<div class="sticky"><a class="btn" href="#offer">Try what Jess uses →</a></div>
<footer class="foot">This is an advertisement. Individual experiences vary.<br><br><a href="#">Privacy</a><a href="#">Terms</a></footer>`);

// ================================================================ 4. Reasons to Buy Page (reasons + inline order)
const BUY = [
  ['drop', 'Dissolves in cold water', 'Stir and drink. No blender, no shaker ball, no sludge.'],
  ['leaf', 'Tastes like green apple', 'Fresh and light with a touch of mint. No masking needed.'],
  ['clock', 'Ten seconds a day', 'The whole routine takes less time than the kettle.'],
  ['scoop', 'One scoop, nothing to measure', 'Everything in a single serving, listed clearly on the pouch.'],
  ['truck', 'Free, fast shipping', 'Every order ships free and arrives in a recyclable pouch.'],
  ['shield', '30-day guarantee', 'Not for you? Email us and get every cent back.'],
];
const reasonsBuy = doc('6 reasons to choose Arbor, then order', '--accent:#2449d8;--ink:#0d1b2a;--bg:#fff', `
.bar{background:var(--ink);color:#fff;text-align:center;font-size:13px;padding:9px;font-weight:600}
.nav{border-bottom:1px solid #e9edf5}.nav .wrap{height:62px;display:flex;align-items:center;justify-content:space-between}.nav b{font-size:20px;letter-spacing:-.03em}
.nav a{font-size:14px;font-weight:700;color:var(--accent);text-decoration:none;border:1.5px solid var(--accent);border-radius:999px;padding:7px 14px}
.hero{display:grid;gap:24px;align-items:center;padding:34px 20px 20px}@media(min-width:900px){.hero{grid-template-columns:1.2fr .8fr;padding:56px 20px 30px}}
.hero h1{font-size:clamp(32px,5.4vw,56px);line-height:1.04;letter-spacing:-.04em;font-weight:800;margin:12px 0 14px}.hero h1 span{color:var(--accent)}.hero p{font-size:18.5px;color:#475467;max-width:520px}
.hero .ln{display:flex;flex-wrap:wrap;gap:14px;align-items:center;margin-top:22px;font-size:14px;color:#475467}.hero .ln a{font-weight:700;color:var(--accent)}
.hero .pic{background:radial-gradient(circle at 50% 60%,#dfe6ff,#eef2ff 60%);border-radius:28px;padding:26px 0;display:flex;justify-content:center}.hero .pic>div{width:min(220px,52vw)}
.rs{display:grid;gap:14px;padding:30px 20px 56px}@media(min-width:700px){.rs{grid-template-columns:1fr 1fr}}@media(min-width:1000px){.rs{grid-template-columns:repeat(3,1fr);gap:18px}}
.rc{border:1px solid #e6eaf2;border-radius:20px;padding:22px;position:relative;background:#fff}.rc .i{width:50px;height:50px;border-radius:14px;background:#eef2ff;display:flex;align-items:center;justify-content:center;margin-bottom:14px}.rc .i svg{width:28px;height:28px}
.rc .k{position:absolute;top:18px;right:20px;font-size:13px;font-weight:800;color:#c3cbe0}.rc h2{font-size:19px;letter-spacing:-.02em;margin-bottom:4px}.rc p{font-size:15.5px;color:#475467}
.order{background:#f4f6fb;padding:50px 0}.ob{display:grid;gap:28px}@media(min-width:900px){.ob{grid-template-columns:1fr 1fr;gap:48px;align-items:start}}
.gal{background:#fff;border-radius:24px;padding:20px;text-align:center}.gal>div:first-child{width:130px!important}@media(min-width:900px){.gal{padding:30px}.gal>div:first-child{width:240px!important}}@media(min-width:900px){.gal{position:sticky;top:20px}}.gal>div{width:min(240px,60vw);margin:0 auto}.gal .badges{display:flex;flex-wrap:wrap;gap:8px;justify-content:center;margin-top:16px}.gal .badges span{font-size:12.5px;font-weight:700;background:#eef2ff;color:var(--accent);padding:5px 10px;border-radius:999px}
.ob h2{font-size:clamp(26px,3.6vw,36px);letter-spacing:-.03em;line-height:1.1;margin:8px 0 6px}.ob .s{color:#475467;margin-bottom:18px}
.lbl{font-size:12.5px;font-weight:800;letter-spacing:.1em;text-transform:uppercase;color:#667085;margin:18px 0 10px}
.opt{display:flex;align-items:center;gap:12px;background:#fff;border:2px solid #e3e8f2;border-radius:16px;padding:14px 16px;margin-bottom:10px;cursor:pointer;position:relative}.opt:has(input:checked){border-color:var(--accent);box-shadow:0 10px 26px -18px var(--accent)}
.opt input{accent-color:var(--accent);width:20px;height:20px;flex-shrink:0}.opt b{display:block;font-size:16.5px}.opt small{font-size:13.5px;color:#667085}.opt .p{margin-left:auto;text-align:right;font-weight:800;font-size:18px}.opt .p s{display:block;font-size:12.5px;color:#98a2b3;font-weight:500}
.opt .f{position:absolute;top:-10px;right:14px;background:var(--accent);color:#fff;font-size:11px;font-weight:800;padding:3px 9px;border-radius:999px}
.seg{display:grid;grid-template-columns:1fr 1fr;gap:8px}.seg label{background:#fff;border:2px solid #e3e8f2;border-radius:14px;padding:12px;text-align:center;cursor:pointer;font-size:14.5px;font-weight:700}.seg label:has(input:checked){border-color:var(--accent);color:var(--accent)}.seg input{position:absolute;opacity:0}.seg small{display:block;font-weight:500;color:#667085;font-size:12.5px}
.sum{background:#fff;border-radius:16px;padding:14px 18px;margin:18px 0 14px;font-size:15px}.sum div{display:flex;justify-content:space-between;padding:4px 0}.sum .t{border-top:1px solid #eef0f4;margin-top:6px;padding-top:10px;font-weight:800;font-size:18px}.sum .d{color:#039855}
.trust{display:flex;flex-wrap:wrap;justify-content:center;gap:16px;margin-top:14px;font-size:13px;color:#667085}
.rv{display:flex;gap:12px;background:#fff;border-radius:16px;padding:14px 16px;margin-top:16px;font-size:15px}.rv span:not(.stars){font-size:12.5px;color:#98a2b3}
`, `<div class="bar">Free shipping on every order · 30-day guarantee</div>
<header class="nav"><div class="wrap"><b>arbor</b><a href="#order">Order now</a></div></header>
<section class="hero wrap"><div><span class="eyebrow">Before you order</span><h1>6 reasons to make Arbor your <span>daily scoop</span></h1><p>Read them in a minute, then order right here. No extra pages, no surprises at checkout.</p>
  <div class="ln"><span class="stars">★★★★★</span> Loved by verified buyers <a href="#order">Skip to order ↓</a></div></div>
  <div class="pic"><div>${pouch()}</div></div></section>
<section class="rs wrap">${BUY.map(([i, h, p], k) => `<div class="rc"><span class="k">0${k + 1}</span><div class="i">${ic(i, '#2449d8')}</div><h2>${h}</h2><p>${p}</p></div>`).join('')}</section>
<section class="order" id="order"><div class="wrap ob">
  <div class="gal"><div>${pouch()}</div><div class="badges"><span>30 servings</span><span>Cold-water mix</span><span>Free shipping</span></div></div>
  <form id="f" onsubmit="return false"><span class="eyebrow">Order</span><h2>Order Arbor Daily Greens</h2><p class="s">Choose a quantity and how you would like it delivered.</p>
    <div class="lbl">1. Quantity</div>
    <label class="opt"><input type="radio" name="q" value="1"><span><b>1 pouch</b><small>30 servings</small></span><span class="p">$59</span></label>
    <label class="opt"><span class="f">MOST POPULAR</span><input type="radio" name="q" value="2" checked><span><b>2 pouches</b><small>$53 per pouch</small></span><span class="p">$106<s>$118</s></span></label>
    <label class="opt"><span class="f" style="background:#039855">BEST VALUE</span><input type="radio" name="q" value="3"><span><b>3 pouches</b><small>$47 per pouch</small></span><span class="p">$141<s>$177</s></span></label>
    <div class="lbl">2. Delivery</div>
    <div class="seg"><label><input type="radio" name="t" value="one">One-time<small>Single order</small></label><label><input type="radio" name="t" value="sub" checked>Subscribe<small>Save 15%, skip anytime</small></label></div>
    <div class="sum"><div><span>Subtotal</span><span id="st">$106</span></div><div class="d"><span>Subscription saving</span><span id="sd">−$16</span></div><div><span>Shipping</span><span>Free</span></div><div class="t"><span>Total</span><span id="tt">$90</span></div></div>
    <button class="btn" id="go" type="submit">Continue to checkout · $90</button>
    <div class="trust"><span>🔒 Secure checkout</span><span>↩︎ 30-day guarantee</span><span>🚚 Free shipping</span></div>
    <div class="rv">${initials('MK', '#2449d8')}<div>"Took me two minutes to read and order. Mixes in seconds."<br><span class="stars">★★★★★</span> <span>Verified buyer</span></div></div>
  </form></div></section>
<div class="sticky"><a class="btn" href="#order">Order now · from $47</a></div>
<footer class="foot">© Arbor · Individual experiences vary.<br><br><a href="#">Privacy</a><a href="#">Terms</a><a href="#">Contact</a></footer>
<script>(function(){var P={1:59,2:106,3:141},f=document.getElementById('f'),$=function(i){return document.getElementById(i)};function upd(){var q=f.querySelector('input[name=q]:checked').value,s=f.querySelector('input[name=t]:checked').value==='sub',a=P[q],d=s?Math.round(a*.15):0;$('st').textContent='$'+a;$('sd').textContent=d?'\\u2212$'+d:'$0';$('tt').textContent='$'+(a-d);$('go').textContent='Continue to checkout \\u00b7 $'+(a-d)}f.addEventListener('change',upd);upd()})();</script>`);

// ================================================================ 5. Seven Reasons Listicle (bold magazine)
const SEVEN = [
  ['#ffcc29', 'Ten seconds. Cold water. Done.', 'No blender to drag out and no shaker ball rattling around. Stir it into a glass and you are out the door.'],
  ['#1b1b1b', 'It tastes like you chose it', 'Green apple with a cool hit of mint. The flavour people drink straight, not the one they hold their nose for.'],
  ['#3d5afe', 'One scoop replaces the jar collection', 'Everything in one serving, all listed on the pouch. Your counter gets its space back.'],
  ['#ff8a65', 'No clumps, no sludge, no film', 'It mixes fully in cold water, so the last sip is as smooth as the first.'],
  ['#9ccc65', 'Built to survive bad weeks', 'Five seconds of effort is a habit you can keep when everything else slips.'],
  ['#ffcc29', 'Less than a café smoothie', 'A month of mornings costs about the same as one smoothie run a week.'],
  ['#1b1b1b', 'Thirty days to make up your mind', 'If it has not become part of your routine, you get your money back.'],
];
const seven = doc('7 reasons: the greens issue', '--accent:#ffcc29;--ink:#111;--bg:#f4efe4', `
.btn{color:#111;box-shadow:none;border:2px solid #111}
.mast{border-bottom:3px solid #111}.mast .wrap{height:64px;display:flex;align-items:center;justify-content:space-between}.mast b{font-size:24px;font-weight:900;letter-spacing:-.05em;text-transform:uppercase}.mast span{font-size:12px;font-weight:800;letter-spacing:.14em;text-transform:uppercase}
.hero{padding:36px 20px 30px}.hero .iss{display:flex;gap:10px;font-size:12px;font-weight:800;letter-spacing:.14em;text-transform:uppercase}.hero .iss i{font-style:normal;background:#111;color:var(--accent);padding:3px 8px}
.hero h1{font-size:clamp(42px,9vw,112px);line-height:.92;letter-spacing:-.055em;font-weight:900;text-transform:uppercase;margin:18px 0 20px;max-width:1080px}
.hero h1 em{font-style:normal;background:linear-gradient(transparent 58%,var(--accent) 0)}
.hero .dk{display:grid;gap:14px;border-top:1px solid #111;padding-top:16px}@media(min-width:860px){.hero .dk{grid-template-columns:2fr 1fr;align-items:end}}
.hero .dk p{font-size:clamp(18px,2.2vw,22px);line-height:1.4;max-width:640px}.hero .dk>span{font-size:13px;font-weight:700;letter-spacing:.06em;text-transform:uppercase}
.tick{background:#111;color:var(--accent);overflow:hidden;white-space:nowrap;font-weight:900;font-size:15px;letter-spacing:.12em;padding:12px 0}
.row{display:grid;gap:22px;padding:40px 0;border-bottom:1px solid #1112;align-items:center}@media(min-width:880px){.row{grid-template-columns:1fr 1fr;gap:56px;padding:56px 0}.row:nth-child(even) .pic{order:2}}
.pic{border-radius:6px;aspect-ratio:16/10;position:relative;display:flex;align-items:center;justify-content:center;overflow:hidden}.pic>div{width:30%}@media(min-width:880px){.pic{aspect-ratio:5/4}.pic>div{width:38%}}.pic .st{position:absolute;bottom:16px;left:16px;background:#f4efe4;color:#111;font-size:12px;font-weight:900;letter-spacing:.12em;text-transform:uppercase;padding:6px 10px}
.pic::after{content:"";position:absolute;right:-12%;top:-18%;width:55%;aspect-ratio:1;border-radius:50%;background:#ffffff26}
.n{font-size:clamp(88px,13vw,168px);font-weight:900;line-height:.8;letter-spacing:-.06em;color:#111;text-shadow:.06em .06em 0 var(--accent);margin-bottom:18px}
.row h2{font-size:clamp(28px,3.6vw,42px);line-height:1;letter-spacing:-.04em;font-weight:900;text-transform:uppercase;margin-bottom:14px}.row p{font-size:18px;line-height:1.55;max-width:480px}
.pull{background:var(--accent);padding:50px 0;text-align:center}.pull p{font-size:clamp(26px,4.4vw,48px);font-weight:900;letter-spacing:-.04em;line-height:1.05;text-transform:uppercase;max-width:900px;margin:0 auto 12px}.pull span{font-size:13px;font-weight:800;letter-spacing:.12em;text-transform:uppercase}
.end{background:#111;color:#f4efe4;padding:56px 0}.end .g{display:grid;gap:30px;align-items:center}@media(min-width:880px){.end .g{grid-template-columns:.8fr 1.2fr}}
.end .art{background:var(--accent);border-radius:6px;aspect-ratio:1;display:flex;align-items:center;justify-content:center;max-width:420px;width:100%;margin:0 auto}@media(max-width:879px){.end .art{aspect-ratio:16/10}.end .art>div{width:30%!important}}.end .art>div{width:50%}
.end h2{font-size:clamp(36px,6vw,72px);line-height:.92;letter-spacing:-.05em;font-weight:900;text-transform:uppercase;color:var(--accent);margin:10px 0 16px}
.end p{font-size:18px;color:#cfc8b8;margin-bottom:20px}.end .pr{font-size:34px;font-weight:900;margin-bottom:16px}.end .pr s{font-size:18px;color:#8b857a;margin-left:8px}
.end .btn{border-color:var(--accent)}.end .eyebrow{color:#f4efe4}.end small{display:block;margin-top:12px;font-size:13px;color:#8b857a}
.sticky{background:#f4efe4f2}.foot{border-color:#1112}
`, `<header class="mast"><div class="wrap"><b>Arbor</b><span>The greens issue</span></div></header>
<section class="hero wrap"><div class="iss"><i>Issue 07</i><span>Seven reasons</span></div>
  <h1>7 reasons your next greens should be <em>this one</em></h1>
  <div class="dk"><p>We asked customers why they stopped quitting. The answers were short, specific and surprisingly practical.</p><span><span class="stars">★★★★★</span> Verified buyers · 5 min read</span></div></section>
<div class="tick">${'NO BLENDER ✦ NO CLUMPS ✦ GREEN APPLE + MINT ✦ ONE SCOOP ✦ 30-DAY GUARANTEE ✦ '.repeat(4)}</div>
<section class="wrap">${SEVEN.map(([bg, h, p], k) => `<div class="row"><div class="pic" style="background:${bg}"><div>${pouch(k % 3 === 1 ? '#ffcc29' : '#2f6b4f', k % 3 === 1 ? '#8a6a00' : '#1f4a37')}</div><span class="st">Reason ${k + 1}</span></div><div><div class="n">0${k + 1}</div><h2>${h}</h2><p>${p}</p></div></div>${k === 3 ? '</section><section class="pull"><div class="wrap"><p>"First greens I have ever finished. Then I ordered two more."</p><span>★★★★★ Verified buyer</span></div></section><section class="wrap">' : ''}`).join('')}</section>
<section class="end" id="offer"><div class="wrap g"><div class="art"><div>${pouch()}</div></div>
  <div><span class="eyebrow">The verdict</span><h2>Seven reasons. One scoop.</h2><p>Try Arbor Daily Greens with free shipping. Keep it if it fits your mornings, or get your money back.</p>
  <div class="pr">$49 <s>$59</s></div><a class="btn" href="#">Get Arbor at $49 →</a><small>30-day money-back guarantee · Cancel anytime</small></div></div></section>
<div class="sticky"><a class="btn" href="#offer">Get Arbor at $49 →</a></div>
<footer class="foot">This is an advertisement. Individual experiences vary.<br><br><a href="#">Privacy</a><a href="#">Terms</a></footer>`);

// ================================================================ 6. Ten Reasons Story Listicle (first-person)
const dave = (s) => person({ bg: '#f6dfc4', skin: '#e2b08a', hair: '#4b3526', top: '#2f4858', beard: true, size: s });
const TEN = [
  ['Day 1', 'I could make it half-asleep', 'My wife left a pouch on the counter with a note: "one scoop, cold water". I did it with one eye open. No blender, nothing to wash.'],
  ['Day 3', 'It did not taste like a lawn', 'I braced for pond water. It was green apple and mint. I drank it standing at the sink and did not make a face.'],
  ['Day 6', 'It fit between kettle and car keys', 'Ten seconds is the whole routine. I have spent longer looking for my sunglasses.'],
  ['Week 2', 'I stopped "starting Monday"', 'For years my plan to eat better began next week. This was the first thing that began today and kept going.'],
  ['Week 3', 'My kids started copying me', 'My youngest wanted "dad’s green drink". Now there are two glasses on the counter every morning.'],
  ['Week 4', 'It came on the work trip', 'The pouch went in my bag. Hotel glass, tap water, done. The streak survived.'],
  ['Week 6', 'It was cheaper than my old habit', 'I used to buy a smoothie on the way in "to be healthy". This costs less for the whole month.'],
  ['Week 8', 'Missing a day was no big deal', 'I forgot it twice. There was nothing to restart, so I just picked it up the next morning.'],
  ['Week 10', 'I finished a pouch. Then another.', 'Every other greens tub I have owned died half-full behind the oats. Not this one.'],
  ['Day 90', 'I never needed the guarantee', 'I only tried it because of the 30-day money-back promise. Ninety days later I have not thought about using it.'],
];
const tenStory = doc('10 reasons I kept going', '--accent:#b45309;--ink:#1f1b16;--bg:#fbf8f2', `
.mast{border-bottom:1px solid #ebe3d6}.mast .wrap{height:60px;display:flex;align-items:center;justify-content:space-between}.mast b{font-family:${SERIF};font-size:21px}.mast span{font-size:13px;color:#8a7f70}
.lay{max-width:1060px;margin:0 auto;padding:0 20px}@media(min-width:1100px){.lay{display:grid;grid-template-columns:230px 1fr;gap:64px}}
.toc{display:none}@media(min-width:1100px){.toc{display:block;position:sticky;top:24px;align-self:start;padding-top:44px}}
.toc b{font-size:12px;letter-spacing:.12em;text-transform:uppercase;color:#8a7f70}.toc ol{list-style:none;margin-top:12px;border-left:2px solid #ebe3d6}.toc a{display:block;text-decoration:none;font-size:14px;color:#5a5045;padding:6px 0 6px 14px;margin-left:-2px;border-left:2px solid transparent}.toc a:hover{border-color:var(--accent);color:var(--ink)}
.main{max-width:700px}
.hero{padding:40px 0 26px}.hero h1{font-family:${SERIF};font-size:clamp(31px,5vw,48px);line-height:1.1;letter-spacing:-.02em;margin:12px 0 16px}.hero .dek{font-size:19px;color:#5a5045}
.me{display:flex;gap:16px;align-items:center;margin:24px 0 8px;padding:16px;background:#fff;border:1px solid #ebe3d6;border-radius:18px}.me b{display:block;font-size:17px}.me small{font-size:13.5px;color:#8a7f70}
.intro{font-family:${SERIF};font-size:20px;line-height:1.7;margin:22px 0 8px}
.tl{position:relative;margin:26px 0 20px;padding-left:50px}.tl::before{content:"";position:absolute;left:18px;top:8px;bottom:8px;width:2px;background:repeating-linear-gradient(#e3d3bd 0 6px,transparent 6px 12px)}
.st{position:relative;padding-bottom:34px}.st .num{position:absolute;left:-50px;top:0;width:38px;height:38px;border-radius:50%;background:var(--accent);color:#fff;font-weight:800;font-size:17px;display:flex;align-items:center;justify-content:center;box-shadow:0 0 0 6px var(--bg)}
.st .when{display:inline-block;font-size:12px;font-weight:800;letter-spacing:.1em;text-transform:uppercase;color:var(--accent);background:#fbeedd;border-radius:999px;padding:3px 10px;margin:6px 0 8px}
.st h2{font-size:clamp(21px,2.6vw,25px);line-height:1.2;letter-spacing:-.02em;margin-bottom:8px}.st p{font-family:${SERIF};font-size:18.5px;line-height:1.65;color:#3a332b}
.st .ex{margin-top:14px}
.qt{background:#2f4858;color:#fff;border-radius:18px;padding:20px 22px;margin-top:14px;font-family:${SERIF};font-size:19px;font-style:italic;line-height:1.5}.qt span{display:block;font-family:${SANS};font-style:normal;font-size:13px;color:#b8c7d1;margin-top:8px}
.letter{background:#fff;border:1px solid #ebe3d6;border-radius:22px;padding:20px;margin:10px 0 50px}
.letter p{font-family:${SERIF};font-size:19px;line-height:1.65;margin-bottom:14px}.letter .sig{font-family:${SERIF};font-style:italic;font-size:22px;color:var(--accent)}
.pick{display:grid;gap:18px;align-items:center;background:#fbeedd;border-radius:18px;padding:20px;margin-top:18px}@media(min-width:640px){.pick{grid-template-columns:150px 1fr}.letter{padding:28px}}.pick h3{font-size:21px;letter-spacing:-.02em}.pick p{font-family:${SANS};font-size:15.5px;color:#5a5045;margin:4px 0 14px}
.pick .art{max-width:150px;width:100%;margin:0 auto}.pick .pr{font-weight:800;font-size:22px;margin-bottom:12px}.pick .pr s{color:#a39887;font-size:15px;font-weight:500;margin-left:6px}
`, `<header class="mast"><div class="wrap"><b>Arbor Stories</b><span>Reader story</span></div></header>
<div class="lay"><aside class="toc"><b>Ten reasons</b><ol>${TEN.map(([, h], k) => `<li><a href="#r${k + 1}">${k + 1}. ${h}</a></li>`).join('')}</ol></aside>
<main class="main"><section class="hero"><span class="eyebrow">One man, ninety days</span>
  <h1>I hated anything green. Here are 10 reasons I am still drinking it 90 days later.</h1>
  <p class="dek">I am not a wellness person. I am a dad who eats toast in the car. This is what actually happened.</p>
  <div class="me">${dave(60)}<div><b>Dave, 43</b><small>Dad of three, former vegetable avoider · illustrative story</small></div></div></section>
  <p class="intro">I have bought three greens powders in my life. All three died half-full at the back of the cupboard. So when my wife put a pouch of Arbor next to the kettle, I gave it a week, tops. Here is why I kept going, in the order it happened.</p>
  <div class="tl">${TEN.map(([w, h, p], k) => `<section class="st" id="r${k + 1}"><span class="num">${k + 1}</span><span class="when">${w}</span><h2>${h}</h2><p>${p}</p>${k === 2 ? `<div class="ex">${shot('linear-gradient(135deg,#f6e7d2,#efd5b3)', '#2f6b4f', '#1f4a37', 260)}</div>` : ''}${k === 4 ? `<div class="qt">"He used to skip breakfast. Now he makes two glasses before I am up."<span>His wife · verified buyer</span></div>` : ''}</section>`).join('')}</div>
  <div class="letter" id="offer"><p>If you are where I was 90 days ago, with a half-used tub behind the oats, start with one pouch. That is all I did.</p><p class="sig">— Dave</p>
    <div class="pick"><div class="art">${pouch()}</div><div><h3>Dave’s pick: Arbor Daily Greens</h3><p>30 servings, dissolves in cold water, free shipping and a 30-day money-back guarantee.</p><div class="pr">$49 <s>$59</s></div><a class="btn" href="#">Start where Dave started →</a></div></div></div>
</main></div>
<div class="sticky"><a class="btn" href="#offer">Start where Dave started →</a></div>
<footer class="foot">Dave is an illustrative character. This is an advertisement. Individual experiences vary.<br><br><a href="#">Privacy</a><a href="#">Terms</a></footer>`);

// ================================================================ 7. Advertorial With Ads (news portal)
const adBox = (title, cta) => `<div class="ad"><span class="adl">Advertisement</span><div class="adin"><div class="adp">${pouch()}</div><div><b>${title}</b><span class="stars">★★★★★</span><a href="#offer">${cta}</a></div></div></div>`;
const newsAds = doc('Morning Ledger: the ten-second habit', '--accent:#c8102e;--ink:#121212;--bg:#fff', `
.disc{background:#f2f2f2;font-size:11.5px;letter-spacing:.08em;text-transform:uppercase;color:#666;text-align:center;padding:6px}
.util{border-bottom:1px solid #eee;font-size:12.5px;color:#666}.util .wrap{display:flex;justify-content:space-between;height:34px;align-items:center}
.logo .wrap{display:flex;align-items:center;justify-content:center;height:78px}.logo b{font-family:${SERIF};font-size:clamp(30px,5vw,46px);letter-spacing:-.02em;font-weight:700}.logo b i{color:var(--accent);font-style:normal}
.tabs{border-top:3px solid var(--ink);border-bottom:1px solid #ddd}.tabs .wrap{display:flex;gap:22px;overflow-x:auto;white-space:nowrap;scrollbar-width:none;height:46px;align-items:center;font-size:14px;font-weight:700}.tabs a{text-decoration:none;color:#333}.tabs a.on{color:var(--accent);box-shadow:inset 0 -3px var(--accent);padding:13px 0}
.tick{background:#fafafa;border-bottom:1px solid #eee;font-size:13.5px}.tick .wrap{display:flex;gap:12px;align-items:center;height:40px;overflow:hidden;white-space:nowrap}.tick b{background:var(--accent);color:#fff;font-size:11px;letter-spacing:.08em;padding:3px 8px;border-radius:3px}.tick span{color:#444;overflow:hidden;text-overflow:ellipsis}
.lb{padding:18px 20px 0;text-align:center}.adl{display:block;font-size:10.5px;letter-spacing:.12em;text-transform:uppercase;color:#999;margin-bottom:5px}
.lb .bn{display:flex;align-items:center;justify-content:space-between;gap:14px;max-width:728px;margin:0 auto;background:linear-gradient(90deg,#123d2c,#1f6b4c);color:#fff;border-radius:6px;padding:10px 16px;text-align:left}.lb .bn>div:first-child{width:46px;flex-shrink:0}.lb .bn b{font-size:15px;flex:1}.lb .bn span{background:#fff;color:#123d2c;font-weight:800;font-size:13px;padding:8px 12px;border-radius:6px;white-space:nowrap}
.lay{display:grid;gap:40px;padding:26px 20px 40px}@media(min-width:1000px){.lay{grid-template-columns:minmax(0,1fr) 300px;gap:56px}}
.crumb{font-size:13px;color:var(--accent);font-weight:700;margin-bottom:10px}
h1{font-family:${SERIF};font-size:clamp(29px,4.6vw,44px);line-height:1.12;letter-spacing:-.015em;margin-bottom:14px}
.dek{font-size:19px;color:#444;line-height:1.5;margin-bottom:18px}
.by{display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap;border-top:1px solid #eee;border-bottom:1px solid #eee;padding:12px 0;margin-bottom:22px;font-size:13.5px;color:#666}.by>div{display:flex;gap:10px;align-items:center}.by b{color:#121212}
.share{display:flex;gap:6px}.share i{width:32px;height:32px;border-radius:50%;background:#f2f2f2;display:inline-flex;align-items:center;justify-content:center;font-style:normal;font-size:13px;font-weight:700;color:#555}
figure{margin:0 0 24px}figcaption{font-size:13px;color:#777;margin-top:8px;border-left:3px solid var(--accent);padding-left:10px}
.body p{font-family:${SERIF};font-size:19.5px;line-height:1.7;margin-bottom:20px;color:#222}.body h2{font-size:24px;letter-spacing:-.015em;margin:32px 0 12px}
.ad{border-top:1px solid #e6e6e6;border-bottom:1px solid #e6e6e6;padding:12px 0 16px;margin:26px 0}.adin{display:flex;gap:16px;align-items:center;background:#f7f9f6;border-radius:8px;padding:14px}.adp{width:84px;flex-shrink:0}
.adin b{display:block;font-size:17px;line-height:1.3;margin-bottom:2px}.adin .stars{display:block}.adin a{display:inline-block;margin-top:8px;background:var(--accent);color:#fff;text-decoration:none;font-weight:700;font-size:14px;padding:8px 14px;border-radius:6px}
.rv{background:#fafafa;border-left:3px solid var(--accent);padding:14px 18px;margin:18px 0;font-family:${SERIF};font-size:18px;font-style:italic}.rv span{display:block;font-family:${SANS};font-style:normal;font-size:13px;color:#777;margin-top:6px}
.offer{border:2px solid var(--ink);border-radius:10px;padding:24px;margin:30px 0;display:grid;gap:18px;align-items:center}@media(min-width:640px){.offer{grid-template-columns:150px 1fr}}.offer .p{max-width:150px;width:100%;margin:0 auto}
.offer h3{font-size:22px;letter-spacing:-.015em}.offer p{font-size:15.5px;color:#555;margin:6px 0 14px}
aside .box{margin-bottom:30px}aside h4{font-size:13px;letter-spacing:.1em;text-transform:uppercase;border-bottom:3px solid var(--ink);padding-bottom:8px;margin-bottom:6px}
.trend{list-style:none;counter-reset:t}.trend li{counter-increment:t;display:flex;gap:12px;padding:12px 0;border-bottom:1px solid #eee;font-family:${SERIF};font-size:16.5px;line-height:1.35}.trend li::before{content:counter(t);font-family:${SANS};font-size:24px;font-weight:800;color:var(--accent);line-height:1;min-width:20px}
.side{background:#f7f9f6;border-radius:8px;padding:18px;text-align:center}.side>div:first-child{width:130px;margin:6px auto 10px}.side b{display:block;font-size:17px;margin-bottom:4px}.side p{font-size:14px;color:#555;margin-bottom:12px}.side .btn{font-size:15px;padding:12px}
@media(min-width:1000px){.stick{position:sticky;top:20px}}
.nl{background:#121212;color:#fff;border-radius:8px;padding:18px}.nl b{display:block;font-family:${SERIF};font-size:19px;margin-bottom:10px}.nl div{background:#fff;border-radius:6px;padding:10px 12px;font-size:14px;color:#999}
`, `<div class="disc">Advertorial · Paid content presented by Arbor</div>
<div class="util"><div class="wrap"><span>Saturday edition</span><span>Subscribe · Sign in</span></div></div>
<header class="logo"><div class="wrap"><b>The Morning <i>Ledger</i></b></div></header>
<nav class="tabs"><div class="wrap"><a href="#">Home</a><a href="#">News</a><a class="on" href="#">Living</a><a href="#">Health</a><a href="#">Money</a><a href="#">Food</a><a href="#">Travel</a><a href="#">Opinion</a></div></nav>
<div class="tick"><div class="wrap"><b>TRENDING</b><span>Why readers are swapping café smoothies for a ten-second habit · The kitchen gadgets nobody uses</span></div></div>
<div class="lb"><span class="adl">Advertisement</span><a class="bn" href="#offer" style="text-decoration:none"><div>${pouch()}</div><b>Greens that dissolve in cold water. Try it risk free.</b><span>Shop now</span></a></div>
<div class="wrap lay"><article>
  <div class="crumb">Living › Health &amp; Habits</div>
  <h1>I was spending $60 a week on smoothies. My sister’s ten-second habit replaced all of them.</h1>
  <p class="dek">A first-person account of giving up the café run, and the cold-water greens powder that made it easy.</p>
  <div class="by"><div>${initials('RL', '#c8102e')}<div><b>As told to the Living desk</b><br>Sponsored · 5 min read</div></div><div class="share"><i>f</i><i>x</i><i>✉</i></div></div>
  <figure>${shot('linear-gradient(135deg,#eef3ec,#d9e6d6)', '#2f6b4f', '#1f4a37', 360)}<figcaption>"It sits next to the kettle now. That is the whole system."</figcaption></figure>
  <div class="body">
    <p>Every weekday I stopped at the same café and paid for a green smoothie. I told myself it was an investment. My bank statement disagreed.</p>
    <p>When I complained about it at a family dinner, my sister laughed and pulled a pouch out of her bag. "One scoop, cold water," she said. "That is it."</p>
    ${adBox('Arbor Daily Greens: one scoop, cold water, ten seconds', 'See today’s offer →')}
    <h2>Why I was sceptical</h2>
    <p>I had tried powders before. They clumped, they tasted like pond water, and they needed a blender I never wanted to clean. I expected the same.</p>
    <p>Instead it dissolved with a spoon and tasted like green apple and mint. I drank the whole glass before I noticed I had.</p>
    <div class="rv">"Mixes in seconds and doesn't taste like grass. I cancelled my smoothie habit the same week."<span>★★★★★ Verified buyer</span></div>
    <h2>Six weeks later</h2>
    <p>I have not been back to the café. The pouch costs less for a whole month than my old habit did in a week, and the routine takes ten seconds.</p>
    <div class="offer" id="offer"><div class="p">${pouch()}</div><div><h3>Readers get free shipping this week</h3><p>Try Arbor Daily Greens with a 30-day money-back guarantee. If it does not replace your old habit, you get your money back.</p><a class="btn" href="#">Check availability →</a></div></div>
  </div></article>
<aside><div class="box"><span class="adl">Advertisement</span><div class="side"><div>${pouch()}</div><b>Arbor Daily Greens</b><p>Dissolves in cold water. Free shipping.</p><a class="btn" href="#offer">Shop now</a></div></div>
  <div class="box"><h4>Trending in Living</h4><ol class="trend"><li>The kitchen gadgets readers say they never use</li><li>Why a ten-second habit beats a one-hour plan</li><li>Cold-water recipes for busy mornings</li><li>What a dietitian keeps in her own pantry</li><li>Readers share their cheapest healthy swaps</li></ol></div>
  <div class="box stick"><div class="nl"><b>Get the Living newsletter</b><div>Your email address</div></div></div></aside></div>
<div class="sticky"><a class="btn" href="#offer">Check availability →</a></div>
<footer class="foot">This is a paid advertisement presented in an editorial format, not a news article. Individual experiences vary.<br><br><a href="#">Privacy</a><a href="#">Terms</a><a href="#">Ad choices</a></footer>`);

// ================================================================ 8. News-Style Advertorial (newspaper)
const BARS = [['Taste', 46], ['Takes too long', 31], ['Forgot to take it', 15], ['Cost', 8]];
const newsStyle = doc('Special report: why greens habits fail', '--accent:#1d3557;--ink:#161412;--bg:#f4f0e6', `
.disc{background:var(--ink);color:#d9d2c3;font-size:11.5px;letter-spacing:.12em;text-transform:uppercase;text-align:center;padding:6px}
.mh{text-align:center;padding:22px 20px 0}.mh .row{display:flex;justify-content:space-between;font-size:11.5px;letter-spacing:.1em;text-transform:uppercase;color:#5c564c;border-bottom:1px solid var(--ink);padding-bottom:8px}
.mh b{display:block;font-family:${SERIF};font-size:clamp(34px,7vw,74px);font-weight:700;letter-spacing:-.02em;line-height:1;padding:16px 0 12px}
.mh .rule{border-top:3px double var(--ink);border-bottom:1px solid var(--ink);height:6px}
.sec{display:flex;gap:18px;justify-content:center;font-size:12.5px;font-weight:700;letter-spacing:.08em;text-transform:uppercase;padding:9px 0;width:calc(100% - 40px);max-width:1080px;border-bottom:1px solid var(--ink);overflow-x:auto;white-space:nowrap}
.head{padding:30px 0 20px;max-width:960px}
.brk{display:inline-flex;gap:8px;align-items:center;background:var(--accent);color:#fff;font-size:12px;font-weight:800;letter-spacing:.12em;text-transform:uppercase;padding:5px 10px}.brk i{width:8px;height:8px;border-radius:50%;background:#ff4d4d}
.head h1{font-family:${SERIF};font-size:clamp(32px,5.8vw,62px);line-height:1.04;letter-spacing:-.025em;margin:14px 0}.head .dek{font-family:${SERIF};font-style:italic;font-size:clamp(19px,2.4vw,23px);color:#3b372f;line-height:1.45}
.by{display:flex;gap:12px;align-items:center;margin-top:16px;font-size:13.5px;color:#5c564c}.by b{color:var(--ink)}
.cols{display:grid;gap:30px;border-top:1px solid var(--ink);padding-top:24px}@media(min-width:960px){.cols{grid-template-columns:minmax(0,2fr) minmax(0,1fr);gap:40px}}
.txt p{font-family:${SERIF};font-size:18.5px;line-height:1.65;margin-bottom:16px;hyphens:auto}@media(min-width:720px){.txt p{text-align:justify}.txt.two{column-count:2;column-gap:32px;column-rule:1px solid #cfc7b6}}
.txt p.lead::first-letter{float:left;font-size:70px;line-height:.85;padding:6px 8px 0 0;font-weight:700}
.txt h2{font-family:${SERIF};font-size:27px;line-height:1.2;margin:24px 0 12px;column-span:all}
.rail{border-left:0}@media(min-width:960px){.rail{border-left:1px solid #cfc7b6;padding-left:28px}}
.glance{border:1px solid var(--ink);padding:18px;margin-bottom:22px}.glance h3{font-size:12px;letter-spacing:.14em;text-transform:uppercase;border-bottom:1px solid var(--ink);padding-bottom:8px;margin-bottom:8px}.glance li{list-style:none;font-family:${SERIF};font-size:16.5px;padding:8px 0;border-bottom:1px dotted #b8ae9a}.glance li:last-child{border:0}
.fig{background:#ebe5d6;padding:20px}.fig h3{font-family:${SERIF};font-size:21px;line-height:1.2;margin-bottom:4px}.fig small{font-size:12px;color:#6d6658}
.bar{margin-top:14px}.bar div{display:flex;justify-content:space-between;font-size:13.5px;font-weight:700;margin-bottom:4px}.bar>span{display:block;height:12px;background:#d6cdb8}.bar>span i{display:block;height:100%;background:var(--accent)}
.stat{display:grid;gap:18px;align-items:center;background:var(--accent);color:#fff;padding:26px;margin:28px 0}@media(min-width:720px){.stat{grid-template-columns:auto 1fr}}.stat b{font-family:${SERIF};font-size:clamp(56px,9vw,86px);line-height:.9}.stat p{font-family:${SERIF};font-size:20px;line-height:1.45}.stat small{display:block;font-family:${SANS};font-size:12px;color:#b7c4d8;margin-top:8px}
.pq{font-family:${SERIF};font-style:italic;font-size:24px;line-height:1.35;border-top:3px solid var(--ink);padding-top:14px}.ph{margin:6px 0 20px}.ph figcaption{font-size:12.5px;color:#6d6658;padding-top:8px;border-bottom:1px solid #cfc7b6;padding-bottom:8px}
.voices{display:grid;gap:0;border-top:1px solid var(--ink);border-bottom:1px solid var(--ink);margin:30px 0}@media(min-width:760px){.voices{grid-template-columns:repeat(3,1fr)}.voices div+div{border-left:1px solid #cfc7b6}}
.voices div{padding:18px}.voices p{font-family:${SERIF};font-style:italic;font-size:17.5px;line-height:1.5;margin:6px 0}.voices span:not(.stars){font-size:12.5px;color:#6d6658}
.coupon{border:2px dashed var(--ink);padding:24px;margin:30px 0 50px;position:relative;background:#fbf8f1;display:grid;gap:18px;align-items:center}@media(min-width:720px){.coupon{grid-template-columns:150px 1fr auto}}
.coupon::before{content:"✂";position:absolute;top:-14px;left:22px;background:var(--bg);padding:0 6px;font-size:18px}
.coupon .p{max-width:140px;width:100%;margin:0 auto}.coupon h3{font-family:${SERIF};font-size:26px;line-height:1.15}.coupon p{font-size:15px;color:#4d473d;margin-top:6px}
.coupon .code{text-align:center;border:1px solid var(--ink);padding:12px 16px}.coupon .code small{display:block;font-size:11px;letter-spacing:.12em;text-transform:uppercase}.coupon .code b{font-size:22px;letter-spacing:.08em}
.coupon .btn{grid-column:1/-1}.sticky{background:#f4f0e6f2}.foot{border-color:#cfc7b6}
`, `<div class="disc">Advertisement · Sponsored report</div>
<header class="mh wrap"><div class="row"><span>Vol. 12 · No. 48</span><span>Special edition</span><span>Free</span></div><b>The Pantry Courier</b><div class="rule"></div></header>
<nav class="sec wrap"><span>Food</span><span>Habits</span><span>Home</span><span>Money</span><span>Reports</span></nav>
<main class="wrap">
  <section class="head"><span class="brk"><i></i>Special report</span>
    <h1>Why most people quit their greens within two weeks, and the simple fix readers swear by</h1>
    <p class="dek">It is rarely about willpower. Our report found the real reasons are taste and time, and one product was built around both.</p>
    <div class="by">${initials('PC', '#1d3557')}<div><b>By the Courier Habits Desk</b> · Sponsored by Arbor · 6 min read</div></div></section>
  <div class="cols"><div class="txt two">
    <p class="lead">Walk into almost any kitchen and you will find it: a half-used tub of greens powder, pushed behind the oats. It was bought with good intentions and abandoned within a fortnight.</p>
    <p>When we asked readers why, the answers were remarkably consistent. Almost nobody said they stopped believing in eating more greens. They said it tasted bad, or it took too long, or it needed a blender they did not want to wash.</p>
    <p>"It became a chore before it became a habit," one reader told us. That gap, between intention and a routine that actually survives a busy Tuesday, is where most healthy plans fall apart.</p>
    <h2>The friction problem</h2>
    <p>Habit researchers often talk about friction: every extra step makes it less likely you will repeat something tomorrow. A greens routine that needs measuring, blending and masking the taste has three steps too many.</p>
    <p>That is the problem Arbor set out to remove. Its greens powder dissolves in cold water with a spoon and tastes like green apple and mint, so the whole routine takes about ten seconds.</p>
  </div>
  <aside class="rail"><div class="glance"><h3>At a glance</h3><ul><li>Most quitters blame taste or time, not motivation</li><li>Fewer steps means a habit is easier to repeat</li><li>Arbor mixes in cold water in ten seconds</li></ul></div>
    <div class="fig"><h3>Why readers quit their greens</h3><small>Illustrative sample data. Replace with your own survey.</small>${BARS.map(([l, v]) => `<div class="bar"><div><span>${l}</span><span>${v}%</span></div><span><i style="width:${v}%"></i></span></div>`).join('')}</div></aside></div>
  <div class="stat"><b>10s</b><p>The time it takes to mix one serving of Arbor in a glass of cold water. No blender, no shaker, nothing to rinse.<small>Based on the product’s usage directions</small></p></div>
  <div class="cols" style="border:0;padding:0"><div class="txt">
    <figure class="ph">${shot('linear-gradient(135deg,#e7e0cf,#d6cbb2)', '#2f6b4f', '#1f4a37', 320)}<figcaption>One scoop, stirred into cold water. Photo illustration.</figcaption></figure>
    <h2>What readers noticed first</h2>
    <p>For most, it was not a dramatic change. It was that, for once, the pouch did not end up behind the oats. "I finished it," one reader wrote, "which has never happened before."</p>
  </div><aside class="rail"><div class="glance"><h3>How readers take it</h3><ul><li>One level scoop</li><li>A glass of cold water</li><li>Stir for ten seconds, then drink</li></ul></div>
    <p class="pq">"I finished it, which has never happened before."</p></aside></div>
  <div class="voices"><div><span class="stars">★★★★★</span><p>"Mixes in seconds and doesn't taste like grass."</p><span>Verified buyer</span></div><div><span class="stars">★★★★★</span><p>"First greens I've finished. Then I reordered."</p><span>Verified buyer</span></div><div><span class="stars">★★★★★</span><p>"Ten seconds is a habit I can actually keep."</p><span>Verified buyer</span></div></div>
  <div class="coupon" id="offer"><div class="p">${pouch()}</div><div><h3>Courier readers: free shipping on Arbor Daily Greens</h3><p>Covered by a 30-day money-back guarantee. Offer available while stock lasts.</p></div><div class="code"><small>Reader code</small><b>COURIER</b></div><a class="btn" href="#">Claim the reader offer →</a></div>
</main>
<div class="sticky"><a class="btn" href="#offer">Claim the reader offer →</a></div>
<footer class="foot">This page is an advertisement and not an independent news report. Survey figures shown are sample placeholders.<br><br><a href="#">Privacy</a><a href="#">Terms</a></footer>`);

// ================================================================ 9. Personal Story With Offer (skincare ritual)
const RITUAL = [
  [jar('#e7c3ae', '#8a4a35', 'MIRA', 'CLEANSING BALM'), 'Melt', 'Massage a scoop of the cleansing balm onto dry skin for a slow minute, then rinse with warm water.'],
  [bottle('#d9a4a0', '#7a3b36', 'MIRA'), 'Mist', 'Two sprays of the rose mist while skin is still a little damp. Press it in with your palms.'],
  [jar('#f1dfd0', '#8a4a35', 'MIRA', 'NIGHT CREAM'), 'Seal', 'A pea-sized amount of night cream, warmed between fingertips and pressed over face and neck.'],
];
const skinStory = doc('My evening ritual', '--accent:#b4583e;--ink:#3b2a24;--bg:#f6ece2', `
.disc{text-align:center;font-size:11.5px;letter-spacing:.12em;text-transform:uppercase;color:#9b7f72;padding:8px}
.mast{text-align:center;padding:6px 0 20px}.mast b{font-family:${SERIF};font-style:italic;font-size:28px;font-weight:400}.mast span{display:block;font-size:11.5px;letter-spacing:.2em;text-transform:uppercase;color:#9b7f72}
.paper{background:#fffaf4;max-width:820px;margin:0 auto;border-radius:6px;box-shadow:0 30px 60px -40px #6b3a2a66;padding:34px 22px 40px}@media(min-width:760px){.paper{padding:56px 72px 60px}}
.pol{display:flex;justify-content:center;gap:0;margin:0 0 30px}.pol figure{background:#fff;padding:10px 10px 34px;box-shadow:0 10px 24px -12px #0004;width:46%;max-width:220px;position:relative}.pol figure:first-child{transform:rotate(-4deg)}.pol figure:last-child{transform:rotate(3deg) translateY(14px);margin-left:-12px}
.pol .ph{aspect-ratio:1;display:flex;align-items:center;justify-content:center}.pol figcaption{position:absolute;bottom:8px;left:0;right:0;text-align:center;font-family:${SERIF};font-style:italic;font-size:14px;color:#7a5a4c}
h1{font-family:${SERIF};font-weight:400;font-size:clamp(30px,5vw,46px);line-height:1.15;letter-spacing:-.015em;text-align:center;margin:8px 0 14px}h1 em{color:var(--accent)}
.by{text-align:center;font-size:14px;color:#8a6f62;margin-bottom:30px}
.entry{margin:0 0 26px}.date{display:flex;align-items:center;gap:12px;font-size:12px;font-weight:700;letter-spacing:.14em;text-transform:uppercase;color:var(--accent);margin-bottom:10px}.date::after{content:"";flex:1;height:1px;background:#ead9cb}
.entry p{font-family:${SERIF};font-size:19.5px;line-height:1.75;margin-bottom:14px}
.note{font-family:${SERIF};font-style:italic;color:var(--accent);font-size:19px;border-left:2px solid #e4c3b3;padding:4px 0 4px 16px;margin:20px 0}
.rit{background:#f3e3d6;border-radius:20px;padding:28px 20px;margin:34px -6px}@media(min-width:760px){.rit{margin:40px -36px;padding:36px}}
.rit h2{font-family:${SERIF};font-weight:400;font-size:clamp(26px,3.6vw,34px);text-align:center;margin:4px 0 6px}.rit>p{text-align:center;color:#7a5a4c;margin-bottom:22px}.rit .eyebrow{display:block;text-align:center}
.steps{display:grid;gap:14px}@media(min-width:700px){.steps{grid-template-columns:repeat(3,1fr)}}
.step{background:#fffaf4;border-radius:16px;padding:18px;text-align:center;position:relative}.step .art{height:130px;display:flex;align-items:flex-end;justify-content:center;margin-bottom:12px}.step .art svg{height:100%;width:auto}
.step .k{position:absolute;top:12px;left:12px;width:30px;height:30px;border-radius:50%;background:var(--accent);color:#fff;font-family:${SERIF};font-size:15px;display:flex;align-items:center;justify-content:center}
.step h3{font-family:${SERIF};font-weight:400;font-size:22px;font-style:italic}.step p{font-size:14.5px;color:#6d5246;margin-top:4px}.step small{display:block;font-size:11.5px;letter-spacing:.1em;text-transform:uppercase;color:#b08b7a;margin-top:8px}
.rv{display:grid;gap:12px;margin:26px 0}@media(min-width:700px){.rv{grid-template-columns:1fr 1fr}}.rv div{border:1px solid #ead9cb;border-radius:14px;padding:16px;font-family:${SERIF};font-size:16.5px}.rv span{display:block;font-family:${SANS};font-size:12.5px;color:#9b7f72;margin-top:6px}
.set{border:1px solid #e4c3b3;border-radius:22px;overflow:hidden;margin-top:30px}.set .top{background:linear-gradient(160deg,#f3e3d6,#ecd2c1);display:flex;justify-content:center;align-items:flex-end;gap:4px;padding:26px 16px 18px}.set .top svg{height:120px;width:auto}
.set .bd{padding:22px;text-align:center}.set h3{font-family:${SERIF};font-weight:400;font-size:27px}.set p{color:#6d5246;font-size:15.5px;margin:6px 0 14px}.set .pr{font-size:26px;font-weight:700;margin-bottom:14px}.set .pr s{font-size:16px;color:#b08b7a;font-weight:400;margin-left:8px}
.set small{display:block;margin-top:12px;font-size:13px;color:#8a6f62}
.sticky{background:#fffaf4f2}.foot{border:0}
`, `<div class="disc">Advertorial</div>
<header class="mast"><b>mira journal</b><span>Evenings, slowly</span></header>
<article class="paper">
  <div class="pol"><figure><div class="ph" style="background:#ecd7c9">${person({ bg: '#ecd7c9', skin: '#efc6a8', hair: '#6b3a2a', top: '#d9a4a0', style: 'long', size: 150 })}</div><figcaption>me, most evenings</figcaption></figure><figure><div class="ph" style="background:#f3e7dc"><div style="width:80%">${jar('#e7c3ae', '#8a4a35', 'MIRA', 'CLEANSING BALM')}</div></div><figcaption>the jar that started it</figcaption></figure></div>
  <span class="eyebrow" style="display:block;text-align:center">A personal story</span>
  <h1>My skin felt tight every evening. A <em>ten-minute ritual</em> changed how I end the day.</h1>
  <p class="by">By Elena, a Mira customer · illustrative story · 4 min read</p>
  <div class="entry"><div class="date">October · week one</div><p>I used to take my make-up off with whatever wipe was closest, standing up, half-watching my phone. By the time I got into bed my skin felt tight and I felt rushed. It was the last thing I did each day and it was the worst part of it.</p></div>
  <div class="entry"><div class="date">October · week two</div><p>A friend gave me a small jar of cleansing balm and told me to do it slowly, sitting down, with the bathroom light low. It felt silly. Then it became the ten minutes I looked forward to.</p><p class="note">"It isn’t a routine, it’s a ritual," she said. I rolled my eyes. She was right.</p></div>
  <section class="rit"><span class="eyebrow">The ritual</span><h2>Three steps, ten slow minutes</h2><p>The exact order I still follow every night.</p>
    <div class="steps">${RITUAL.map(([art, h, p], k) => `<div class="step"><span class="k">${k + 1}</span><div class="art">${art}</div><h3>${h}</h3><p>${p}</p><small>${['4 minutes', '1 minute', '2 minutes'][k]}</small></div>`).join('')}</div></section>
  <div class="entry"><div class="date">December · eight weeks in</div><p>My skin feels softer to me when I wake up, and I no longer dread the end of the day. I cannot promise yours will feel the same, but the ritual itself is the part I would never give up now.</p></div>
  <div class="rv"><div>"The balm melts like butter. Evenings feel like mine again."<span>★★★★★ Verified buyer</span></div><div>"I bought it for my skin and kept it for the calm."<span>★★★★★ Verified buyer</span></div></div>
  <div class="set" id="offer"><div class="top">${jar('#e7c3ae', '#8a4a35', 'MIRA', 'BALM')}${bottle('#d9a4a0', '#7a3b36', 'MIRA')}${jar('#f1dfd0', '#8a4a35', 'MIRA', 'CREAM')}</div>
    <div class="bd"><span class="eyebrow">The ritual set</span><h3>Start your own evening ritual</h3><p>Cleansing balm, rose mist and night cream, with a free cotton headband and Elena’s ritual card.</p><div class="pr">$68 <s>$92</s></div><a class="btn" href="#">Begin my ritual →</a><small>Free shipping · 30-day happiness guarantee</small></div></div>
</article>
<div class="sticky"><a class="btn" href="#offer">Begin my ritual · $68</a></div>
<footer class="foot">This is an advertisement. Elena is an illustrative customer story. Individual experiences vary; this product is not intended to treat any skin condition.<br><br><a href="#">Privacy</a><a href="#">Terms</a></footer>`);

// ================================================================ 10. Transformation Advertorial (before / after)
const SKIN = ['#c7a890', '#d4b096', '#e2ba9c', '#efc5a5'];
const TONE = ['#d6d1cc', '#e0d9d1', '#ece0d5', '#f9e4d6'];
const face = (lv) => `<svg viewBox="0 0 300 340" aria-hidden="true"><path d="M86 80Q88 30 150 28Q212 30 214 80L224 262H76Z" fill="#4a3428"/><path d="M58 344Q66 266 150 258Q234 266 242 344Z" fill="${lv > 1 ? '#7fb4c4' : '#9a948e'}"/><rect x="130" y="212" width="40" height="56" rx="16" fill="${SKIN[lv]}"/><ellipse cx="150" cy="150" rx="62" ry="78" fill="${SKIN[lv]}"/><path d="M88 132Q92 72 150 70Q206 72 212 128Q196 96 160 94Q124 94 88 132Z" fill="#4a3428"/><path d="M110 134Q122 128 134 134M166 134Q178 128 190 134" stroke="#4a3428" stroke-width="3.5" fill="none" stroke-linecap="round"/><ellipse cx="122" cy="152" rx="5" ry="${lv > 1 ? 4.5 : 3}" fill="#2b211c"/><ellipse cx="178" cy="152" rx="5" ry="${lv > 1 ? 4.5 : 3}" fill="#2b211c"/>${lv < 2 ? `<path d="M110 165Q122 173 134 165M166 165Q178 173 190 165" stroke="#5a3a2a" stroke-opacity="${lv ? .14 : .24}" stroke-width="5" fill="none" stroke-linecap="round"/>` : ''}${lv === 0 ? '<g stroke="#5a3a2a" stroke-opacity=".2" stroke-width="2" stroke-linecap="round"><path d="M100 180l9 3M103 191l8 2M200 180l-9 3M197 191l-8 2M138 112l10 1M152 110l10 2"/></g>' : ''}<path d="M150 156Q145 178 150 184Q155 186 159 182" stroke="#5a3a2a" stroke-opacity=".3" stroke-width="2.5" fill="none" stroke-linecap="round"/><path d="M132 202Q150 ${lv > 1 ? 216 : 205} 168 202" stroke="#a5534a" stroke-width="4" fill="none" stroke-linecap="round"/>${lv > 1 ? `<ellipse cx="110" cy="184" rx="17" ry="9" fill="#f08d7e" opacity="${lv === 3 ? .35 : .2}"/><ellipse cx="190" cy="184" rx="17" ry="9" fill="#f08d7e" opacity="${lv === 3 ? .35 : .2}"/><ellipse cx="114" cy="170" rx="11" ry="4" fill="#fff" opacity=".5" transform="rotate(-18 114 170)"/><ellipse cx="186" cy="170" rx="11" ry="4" fill="#fff" opacity=".5" transform="rotate(18 186 170)"/><ellipse cx="151" cy="172" rx="2.5" ry="7" fill="#fff" opacity=".45"/>` : ''}${lv === 3 ? '<path d="M238 66l4 10 10 4-10 4-4 10-4-10-10-4 10-4ZM62 120l3 7 7 3-7 3-3 7-3-7-7-3 7-3Z" fill="#fff"/>' : ''}</svg>`;
const WEEKS = [['Week 0', 'Skin felt tight by lunch. Concealer settled into every line.'], ['Week 2', 'Felt less tight after washing. Still dull in photos.'], ['Week 4', 'Make-up started sitting better. Friends asked what changed.'], ['Week 8', 'Comfortable all day. Happy to be in photos again.']];
const transform = doc('Real story: 8 weeks, photographed', '--accent:#0b6e8f;--ink:#10222e;--bg:#f2f6f8', `
.disc{background:#e3ecf0;text-align:center;font-size:11.5px;letter-spacing:.1em;text-transform:uppercase;color:#56707e;padding:7px}
.mast{background:#fff;border-bottom:1px solid #e3ecf0}.mast .wrap{height:60px;display:flex;align-items:center;justify-content:space-between}.mast b{font-size:20px;letter-spacing:-.02em}.mast b i{color:var(--accent);font-style:normal}.mast span{font-size:13px;color:#6b8594}
.hd{padding:34px 0 22px}.hd h1{font-size:clamp(30px,5vw,48px);line-height:1.08;letter-spacing:-.03em;margin:12px 0 14px}.hd .dek{font-size:19px;color:#45606e}
.by{display:flex;gap:12px;align-items:center;margin-top:18px;font-size:14px;color:#6b8594}.by b{color:var(--ink)}
.ba{position:relative;aspect-ratio:1/1.05;border-radius:22px;overflow:hidden;--x:50%;user-select:none;box-shadow:0 30px 60px -36px #10222e66}@media(min-width:700px){.ba{aspect-ratio:4/3}}
.ba .p{position:absolute;inset:0;display:flex;justify-content:center}.ba .p svg{height:100%;width:auto}.ba .p1{clip-path:inset(0 0 0 var(--x))}
.ba .lb{position:absolute;top:14px;font-size:12.5px;font-weight:800;letter-spacing:.08em;text-transform:uppercase;background:#fff;border-radius:999px;padding:6px 12px}.ba .l{left:14px}.ba .r{right:14px;background:var(--accent);color:#fff}
.ba .h{position:absolute;top:0;bottom:0;left:var(--x);width:3px;margin-left:-1.5px;background:#fff;pointer-events:none}.ba .h::after{content:"⇆";position:absolute;top:50%;left:50%;transform:translate(-50%,-50%);width:44px;height:44px;border-radius:50%;background:#fff;display:flex;align-items:center;justify-content:center;font-size:20px;color:var(--accent);box-shadow:0 6px 18px #0003}
.ba input{position:absolute;inset:0;width:100%;height:100%;opacity:0;cursor:ew-resize;margin:0}
.cap{font-size:13px;color:#6b8594;margin:10px 0 26px;text-align:center}
.body p{font-size:18.5px;line-height:1.7;margin-bottom:18px;color:#22323c}.body h2{font-size:clamp(23px,3vw,28px);letter-spacing:-.02em;line-height:1.2;margin:30px 0 12px}
.weeks{display:grid;grid-template-columns:1fr 1fr;gap:12px;margin:18px 0 30px}@media(min-width:760px){.weeks{grid-template-columns:repeat(4,1fr)}}
.wk{background:#fff;border-radius:16px;overflow:hidden;border:1px solid #e3ecf0}.wk .t{height:130px;display:flex;justify-content:center}.wk .t svg{height:100%;width:auto}.wk div:last-child{padding:12px 14px 14px}.wk b{font-size:13px;letter-spacing:.08em;text-transform:uppercase;color:var(--accent)}.wk p{font-size:14px;color:#45606e;margin-top:4px;line-height:1.45}
.used{display:grid;gap:20px;align-items:center;background:#fff;border-radius:22px;padding:24px;margin:28px 0}@media(min-width:700px){.used{grid-template-columns:140px 1fr}}.used .art{width:80px;margin:0 auto}@media(min-width:700px){.used .art{width:110px}}
.used h3{font-size:21px;letter-spacing:-.02em;margin-bottom:8px}.used ol{margin-left:18px;font-size:15.5px;color:#45606e}.used li{margin:4px 0}
.qt{border-left:4px solid var(--accent);padding:6px 0 6px 18px;margin:24px 0;font-size:21px;line-height:1.45;font-weight:600;letter-spacing:-.01em}.qt span{display:block;font-size:13px;font-weight:500;color:#6b8594;margin-top:6px}
.offer{background:var(--ink);color:#fff;border-radius:24px;padding:28px 22px;margin:34px 0 50px;text-align:center}.offer .art{display:flex;justify-content:center;gap:6px;height:150px;margin-bottom:14px}.offer .art svg{height:100%;width:auto}
.offer h3{font-size:clamp(24px,3.4vw,30px);letter-spacing:-.025em;line-height:1.15}.offer p{color:#a9c0cc;margin:8px auto 16px;max-width:460px;font-size:16px}.offer .pr{font-size:30px;font-weight:800;margin-bottom:16px}.offer .pr s{font-size:17px;color:#7d97a5;margin-left:8px;font-weight:500}
.offer .btn{max-width:420px;margin:0 auto}.offer small{display:block;margin-top:12px;color:#7d97a5;font-size:13px}
`, `<div class="disc">Advertorial · Paid partnership with Dewline</div>
<header class="mast"><div class="wrap"><b>everyday<i>glow</i></b><span>Real stories</span></div></header>
<main class="narrow">
  <section class="hd"><span class="eyebrow">Before &amp; after</span><h1>"I stopped hiding from the camera": one reader’s 8-week routine, week by week</h1><p class="dek">Dry, tired-looking skin had her cropping herself out of every photo. Here is the simple routine she says changed how her skin feels.</p>
  <div class="by">${initials('EG', '#0b6e8f')}<div><b>Everyday Glow editors</b> · Reader story · 5 min read</div></div></section>
  <div class="ba" id="ba"><div class="p" style="background:${TONE[0]}">${face(0)}</div><div class="p p1" style="background:${TONE[3]}">${face(3)}</div><span class="lb l">Week 0</span><span class="lb r">Week 8</span><span class="h"></span><input type="range" min="0" max="100" value="50" aria-label="Drag to compare before and after"></div>
  <p class="cap">Drag to compare. Illustration based on the reader’s own description. Individual results vary.</p>
  <div class="body">
    <p>Nina, 38, says she had stopped recognising herself in photos. "My skin looked grey and felt tight by lunchtime. Make-up just sat on top of it."</p>
    <p>She had a shelf full of half-used products. What finally worked, she says, was the opposite of more: one hydrating serum, used the same way every morning and night.</p>
    <h2>Eight weeks, in her words</h2>
    <div class="weeks">${WEEKS.map(([w, p], k) => `<div class="wk"><div class="t" style="background:${TONE[k]}">${face(k)}</div><div><b>${w}</b><p>${p}</p></div></div>`).join('')}</div>
    <div class="qt">"The difference wasn’t a miracle. It was finally doing one simple thing every day."<span>Nina · verified buyer</span></div>
    <div class="used"><div class="art">${bottle('#9fd1de', '#0b5a74', 'DEWLINE', true)}</div><div><h3>What she used: Dewline Hydra Serum</h3><ol><li>Three drops on damp skin, morning and night</li><li>Press in gently, no rubbing</li><li>Follow with her usual moisturiser</li></ol></div></div>
    <p>"I take photos with my kids again," she says. "That is the after picture I care about."</p>
  </div>
  <div class="offer" id="offer"><div class="art">${bottle('#9fd1de', '#0b5a74', 'DEWLINE', true)}${bottle('#9fd1de', '#0b5a74', 'DEWLINE', true)}</div><span class="eyebrow" style="color:#7fd3ec">The 8-week kit</span><h3>Start your own before and after</h3><p>Two bottles of Dewline Hydra Serum, enough for eight weeks, with free shipping and a 60-day guarantee.</p><div class="pr">$58 <s>$78</s></div><a class="btn" href="#">Get the 8-week kit →</a><small>Individual results vary. Not intended to diagnose or treat any condition.</small></div>
</main>
<div class="sticky"><a class="btn" href="#offer">Get the 8-week kit →</a></div>
<footer class="foot">This is an advertisement. Nina’s story and images are illustrative. Individual results vary.<br><br><a href="#">Privacy</a><a href="#">Terms</a></footer>
<script>(function(){var b=document.getElementById('ba'),r=b.querySelector('input');r.addEventListener('input',function(){b.style.setProperty('--x',r.value+'%')})})();</script>`);

// ================================================================ 11. Tried Them All Advertorial (scored rundown)
const TRIED = [
  ['Powder B', '"The pond"', 'Grassy taste I could not get past, even blended with banana.', [3, 5, 6], 4.6],
  ['Powder D', '"The clumper"', 'Decent flavour, but it never fully dissolved. Gritty last sip every time.', [6, 3, 5], 4.7],
  ['Powder A', '"The blender one"', 'Fine in a smoothie. Useless without one, and I am not blending at 7am.', [5, 4, 5], 4.8],
  ['Powder E', '"The pricey one"', 'Tasted good and mixed OK, but it cost nearly double per serving.', [7, 6, 3], 5.4],
  ['Powder C', '"The capsules"', 'Six capsules a day. I forgot them by day four, every time.', [6, 7, 5], 5.8],
];
const scores = (s, win) => ['Taste', 'Mixability', 'Value'].map((l, k) => `<div class="sc"><span>${l}</span><i><b style="width:${s[k] * 10}%${win ? ';background:var(--accent)' : ''}"></b></i><em>${s[k]}</em></div>`).join('');
const triedAll = doc('I tried 6 greens powders', '--accent:#e8590c;--ink:#18181b;--bg:#fff', `
.disc{background:#18181b;color:#c4c4c8;text-align:center;font-size:11.5px;letter-spacing:.1em;text-transform:uppercase;padding:6px}
.mast{border-bottom:1px solid #eee}.mast .wrap{height:60px;display:flex;align-items:center;justify-content:space-between}.mast b{font-size:19px;letter-spacing:-.02em}.mast b i{font-style:normal;color:var(--accent)}.mast span{font-size:13px;color:#71717a}
.hero{padding:34px 0 10px}.hero h1{font-size:clamp(31px,5.2vw,50px);line-height:1.06;letter-spacing:-.035em;font-weight:800;margin:12px 0 14px}.hero h1 u{text-decoration:none;box-shadow:inset 0 -.32em #ffd8c2}.hero .dek{font-size:19px;color:#52525b}
.au{display:flex;gap:14px;align-items:center;margin:22px 0;font-size:14px;color:#71717a}.au b{display:block;color:var(--ink);font-size:16px}
.body p{font-size:18.5px;line-height:1.7;margin-bottom:18px;color:#27272a}.body h2{font-size:clamp(24px,3.2vw,30px);letter-spacing:-.025em;line-height:1.15;margin:34px 0 14px}
.how{background:#fafafa;border:1px solid #eee;border-radius:18px;padding:20px 22px;margin:22px 0}.how h3{font-size:13px;letter-spacing:.1em;text-transform:uppercase;color:#71717a;margin-bottom:10px}.how ul{list-style:none;display:grid;gap:8px}@media(min-width:640px){.how ul{grid-template-columns:repeat(3,1fr)}}.how li{background:#fff;border-radius:12px;padding:12px;font-size:14.5px;color:#52525b}.how li b{display:block;color:var(--ink);font-size:15.5px}
.board{border:1px solid #eee;border-radius:18px;overflow:hidden;margin:20px 0 10px}.board div{display:grid;grid-template-columns:44px 1fr auto;gap:10px;align-items:center;padding:12px 16px;border-bottom:1px solid #f1f1f1;font-size:15.5px}.board div:last-child{border:0}
.board .w{background:#fff4ec;font-weight:800}.board em{font-style:normal;font-weight:800;font-size:17px}.board .w em{color:var(--accent)}.board i{font-style:normal;color:#a1a1aa;font-weight:800}
.jump{display:inline-block;font-weight:700;color:var(--accent);font-size:15px;margin-bottom:10px}
.list{display:grid;gap:14px}@media(min-width:900px){.wide{max-width:900px}}
.it{border:1px solid #eee;border-radius:18px;padding:18px;display:grid;grid-template-columns:64px 1fr;gap:6px 16px;align-items:start}.it .ss{grid-column:2}@media(min-width:760px){.it{grid-template-columns:80px 1fr 260px;gap:24px;align-items:center;padding:20px 24px}.it .ss{grid-column:auto}.it p{margin:0}}.it .p{filter:grayscale(1);opacity:.7}
.it .rk{font-size:12px;font-weight:800;letter-spacing:.1em;text-transform:uppercase;color:#a1a1aa}.it h3{font-size:18px;letter-spacing:-.02em;margin:2px 0 4px}.it h3 span{color:#a1a1aa;font-weight:600}.it p{font-size:14.5px;color:#52525b;margin-bottom:10px}
.sc{display:grid;grid-template-columns:84px 1fr 22px;gap:8px;align-items:center;font-size:12.5px;color:#71717a;margin:4px 0}.sc i{height:7px;border-radius:9px;background:#f1f1f1;overflow:hidden}.sc i b{display:block;height:100%;background:#a1a1aa;border-radius:9px}.sc em{font-style:normal;font-weight:800;color:var(--ink);text-align:right}
.tot{display:inline-block;margin-top:6px;font-size:13px;font-weight:800;background:#f4f4f5;border-radius:8px;padding:4px 10px}
.win{border:3px solid var(--accent);border-radius:24px;padding:26px 22px;margin:30px 0;position:relative;display:grid;gap:22px}@media(min-width:760px){.win{grid-template-columns:200px 1fr;padding:32px}}
.win .rib{position:absolute;top:-15px;left:22px;background:var(--accent);color:#fff;font-size:12.5px;font-weight:800;letter-spacing:.08em;text-transform:uppercase;padding:6px 14px;border-radius:999px}
.win .art{max-width:190px;width:100%;margin:0 auto;position:relative}.win .big{position:absolute;right:-8px;top:-6px;width:64px;height:64px;border-radius:50%;background:var(--ink);color:#fff;display:flex;flex-direction:column;align-items:center;justify-content:center;font-weight:800;font-size:22px;line-height:1}.win .big small{font-size:10px;color:#a1a1aa;font-weight:600;margin-top:2px}
.win h3{font-size:clamp(23px,3vw,28px);letter-spacing:-.025em;line-height:1.15;margin-bottom:8px}.win p{font-size:16px;color:#52525b;margin-bottom:12px}.win .sc{font-size:13.5px}
.pros{list-style:none;margin:14px 0 18px}.pros li{padding:4px 0 4px 26px;position:relative;font-size:15.5px}.pros li::before{content:"✓";position:absolute;left:0;color:var(--accent);font-weight:800}
.rvs{display:grid;gap:12px;margin:20px 0}@media(min-width:700px){.rvs{grid-template-columns:1fr 1fr}}.rvs div{background:#fafafa;border-radius:16px;padding:16px;font-size:15.5px}.rvs span:not(.stars){display:block;font-size:12.5px;color:#a1a1aa;margin-top:6px}
.fin{background:#fff4ec;border-radius:22px;padding:28px 22px;text-align:center;margin:30px 0 50px}.fin h2{font-size:clamp(24px,3.4vw,32px);letter-spacing:-.03em;margin:8px 0}.fin p{color:#52525b;margin-bottom:16px}.fin .btn{max-width:420px;margin:0 auto}.fin small{display:block;margin-top:12px;font-size:13px;color:#71717a}
`, `<div class="disc">Advertorial · Scores are the author’s personal opinion</div>
<header class="mast"><div class="wrap"><b>the kitchen <i>test</i></b><span>Honest trials</span></div></header>
<main><div class="narrow">
  <section class="hero"><span class="eyebrow">6 products · 6 weeks</span><h1>I tried 6 greens powders so you don’t have to. <u>Only one</u> made it past the first pouch.</h1><p class="dek">I am a serial quitter. So I tested every format I could find against the only question that matters: would I still be drinking it in a month?</p>
  <div class="au">${person({ bg: '#ffe4d4', skin: '#d9a07a', hair: '#1e1a17', top: '#e8590c', style: 'short', size: 52 })}<div><b>Sam R.</b>Home cook, serial supplement quitter · illustrative author</div></div></section>
  <div class="body"><p>Every greens powder promises the same thing. What they do not tell you is what it is like to drink at 7am, half awake, with a toddler pulling at your sleeve. That is where I tested them.</p>
  <div class="how"><h3>How I scored them</h3><ul><li><b>Taste</b>Could I drink it straight, in water?</li><li><b>Mixability</b>Cold water, a spoon, ten seconds. Any clumps?</li><li><b>Value</b>Cost per serving against what I got.</li></ul></div>
  <h2>The final scoreboard</h2>
  <div class="board"><div class="w"><i>#1</i><span>Arbor Daily Greens</span><em>9.4</em></div>${[...TRIED].reverse().map(([n, nick, , , t], k) => `<div><i>#${k + 2}</i><span>${n} <span style="color:#a1a1aa">${nick}</span></span><em>${t}</em></div>`).join('')}</div>
  <a class="jump" href="#winner">Jump to the winner ↓</a>
  <h2>The five I quit</h2></div></div>
  <div class="wrap wide" style="margin:0 auto"><div class="list">${TRIED.map(([n, nick, p, s, t], k) => `<div class="it"><div class="p">${pouch('#a8a29e', '#57534e', 'GREENS', n.toUpperCase())}</div><div><span class="rk">Ranked #${6 - k}</span><h3>${n} <span>${nick}</span></h3><p>${p}</p></div><div class="ss">${scores(s)}<span class="tot">Overall ${t}/10</span></div></div>`).join('')}</div></div>
  <div class="narrow body"><h2 style="margin-top:44px">The one I am still drinking</h2>
  <div class="win" id="winner"><span class="rib">My #1 pick</span><div class="art">${pouch()}<span class="big">9.4<small>/ 10</small></span></div>
    <div><h3>Arbor Daily Greens</h3><p>The only one I could make half asleep. One scoop, cold water, stir, done. Green apple and mint, and not a clump in six weeks.</p>${scores([9, 10, 9], true)}
    <ul class="pros"><li>Dissolves fully in cold water with a spoon</li><li>Tastes good straight, no juice needed</li><li>Free shipping and a 30-day money-back guarantee</li></ul><a class="btn" href="#offer">Check today’s price →</a></div></div>
  <p>Honestly, I expected to quit this one too. Instead it is the only pouch I have ever finished, and I have reordered twice.</p>
  <div class="rvs"><div><span class="stars">★★★★★</span>"I've tried every greens powder out there. This is the first one I look forward to."<span>Verified buyer</span></div><div><span class="stars">★★★★★</span>"No blender, no clumps, no grass taste. Finally."<span>Verified buyer</span></div></div>
  <div class="fin" id="offer"><span class="eyebrow">Readers’ offer</span><h2>Try my #1 pick risk free</h2><p>Arbor Daily Greens ships free, and if it is not the one for you either, you get your money back within 30 days.</p><a class="btn" href="#">Try Arbor Daily Greens →</a><small>Other products are anonymised. Scores reflect one person’s experience.</small></div>
</div></main>
<div class="sticky"><a class="btn" href="#offer">Try my #1 pick →</a></div>
<footer class="foot">This is an advertisement. Sam is an illustrative author and the compared products are anonymised. Individual experiences vary.<br><br><a href="#">Privacy</a><a href="#">Terms</a></footer>`);

// ---------------------------------------------------------------- registry
export default [
  { id: 'list-calm-reasons', kind: 'listicle', category: 'listicle', name: 'Soft Illustrated List', description: 'Eight gentle, illustrated points that end on a starter kit.', html: calm,
    outline: ['Soft top line and quiet masthead', 'Gentle serif headline with one italic accent word, short dek and rating pill', 'Eight reason cards, each with a soft pastel illustration tile and number (4-column grid on desktop, image-left rows on mobile)', 'Calm customer pull quote after reason four', 'Starter-kit block: kit illustration (product, shaker, scoop)', 'What is inside list with small icons', 'Kit price with saving tag, CTA and guarantee line', 'Three short reviews (Verified buyer)', 'Sticky mobile CTA to the kit', 'Footer with advertising disclosure'] },
  { id: 'list-interactive-swipe', kind: 'listicle', category: 'listicle', name: 'Swipe Card List', description: 'Visitors flip through story cards one at a time.', html: swipe,
    outline: ['Dark minimal header', 'Hook headline with "swipe through" pill and one-line instruction', 'Horizontal scroll-snap card track (one card centred, neighbours dimmed)', 'Five reason cards: bright illustration panel with "n / total" badge, short headline, two-line copy', 'Final card is the offer: product, price with strikethrough, CTA', 'Prev / next arrow buttons, progress dots and counter (working JS, keyboard arrows)', 'Three short reviews (Verified buyer)', 'Sticky mobile CTA', 'Footer with disclosure'] },
  { id: 'list-persona-reasons', kind: 'listicle', category: 'listicle', name: 'Character Chat List', description: 'A friendly character makes six points in a chat thread.', html: persona,
    outline: ['Simple header', 'Hero: first-person quote headline from a relatable character, dek and character card (avatar, name, role, "illustrative character")', 'Large character illustration with speech bubbles', 'Chat thread: six reasons as speech bubbles from the character, each with a "Reason n" tag, headline and short story', 'Occasional reader reply bubbles that voice an objection or question', 'Typing indicator before the offer', 'Offer bubble: product, personal discount code, ticks and CTA', 'Illustrative-character note', 'Sticky mobile CTA', 'Footer with disclosure'] },
  { id: 'list-reasons-buy', kind: 'listicle', category: 'listicle', name: 'List With Order Form', description: 'Six points, with the order form on the same page.', html: reasonsBuy,
    outline: ['Shipping and guarantee bar', 'Nav with "Order now" link', 'Split hero: "6 reasons" headline, dek, rating and "skip to order" link, product image', 'Six reason cards in a 3-column grid with icon tile and number', 'Inline order section: sticky product image with badges', 'Quantity picker (1 / 2 / 3 with most-popular and best-value flags)', 'Delivery toggle (one-time vs subscribe and save)', 'Live order summary and checkout button showing the total', 'Trust row and one review', 'Sticky mobile CTA to the order form', 'Footer'] },
  { id: 'list-seven-reasons', kind: 'listicle', category: 'listicle', name: 'Bold Magazine List', description: 'Seven big magazine-style points before the offer.', html: seven,
    outline: ['Bold magazine masthead', 'Issue label and huge uppercase headline with marker highlight', 'Deck and byline row under a rule', 'Scrolling benefit ticker band', 'Seven reasons as alternating image/text rows with giant outlined numbers and colour-block product images', 'Full-width quote band after reason four', 'Dark verdict section: product on accent block, headline, price, CTA, guarantee', 'Sticky mobile CTA', 'Footer with disclosure'] },
  { id: 'list-ten-reasons-story', kind: 'listicle', category: 'listicle', name: 'Ninety Day Diary List', description: 'A first-person diary told in ten points, then the offer.', html: tenStory,
    outline: ['Story masthead', 'Desktop sticky table of contents listing the ten reasons', 'First-person headline and dek', 'Narrator card (avatar, name, age, role, "illustrative story")', 'Short intro paragraph setting up the scepticism', 'Ten reasons on a dotted timeline, each with number marker, time stamp (Day 1 to Day 90), headline and first-person paragraph', 'One inline photo and one family pull quote inside the timeline', 'Signed letter from the narrator', 'Narrator\'s pick offer card with price and CTA', 'Sticky mobile CTA', 'Footer with disclosure'] },
  { id: 'adv-news-ads', kind: 'advertorial', category: 'advertorial', name: 'News Site Story', description: 'A first-person story inside a news site layout, with ad boxes.', html: newsAds,
    outline: ['Advertorial disclosure strip', 'News-site chrome: utility bar, centred logo, section tabs, trending ticker', 'Leaderboard-style ad banner for the product', 'Breadcrumb, first-person headline, dek, byline with share icons', 'Hero image with caption', 'First-person story body with subheads', 'In-article "Advertisement" product boxes between paragraphs', 'Customer quote', 'End-of-article offer box with guarantee and CTA', 'Desktop sidebar: product ad slot, numbered trending list, sticky newsletter box', 'Sticky mobile CTA', 'Footer stating it is a paid advertisement'] },
  { id: 'adv-news-style', kind: 'advertorial', category: 'advertorial', name: 'Newspaper Report', description: 'A printed-newspaper report on a problem and its cause, then a coupon.', html: newsStyle,
    outline: ['Advertisement strip', 'Newspaper masthead with volume line, double rule and section row', '"Special report" label, big serif headline and italic dek', 'Desk byline (sponsored)', 'Two-column newspaper body with drop cap explaining the problem and its cause', 'Right rail: "at a glance" box and bar chart of reasons (sample data placeholder)', 'Full-width stat callout', 'Photo with caption and what readers noticed', 'Three reader voices between rules', 'Dashed coupon-style reader offer with code and CTA', 'Sticky mobile CTA', 'Footer disclosure'] },
  { id: 'adv-personal-skincare', kind: 'advertorial', category: 'advertorial', name: 'Journal Story', description: 'Diary entries lead up to a simple three-step routine.', html: skinStory,
    outline: ['Advertorial label and soft journal masthead', 'Polaroid pair (narrator and product)', 'Intimate serif headline with one italic accent phrase, byline', 'Dated journal entries telling the before', 'Handwritten-style margin note', 'Three-step ritual section with product illustrations, step numbers and time per step', 'Dated "weeks later" entry in first person (no promised results)', 'Two reviews (Verified buyer)', 'Ritual set offer: product trio, contents, price, CTA, guarantee', 'Sticky mobile CTA', 'Footer disclosure with results-vary line'] },
  { id: 'adv-transformation', kind: 'advertorial', category: 'advertorial', name: 'Before and After Story', description: 'A reader shares a visible change week by week.', html: transform,
    outline: ['Paid-partnership strip and magazine header', 'Quote headline, dek and editor byline', 'Draggable before/after comparison (week 0 vs week 8) with labels', 'Results-vary caption', 'Story body in the reader\'s words', 'Week-by-week timeline cards (0, 2, 4, 8) with progressive thumbnails', 'Pull quote', '"What she used" product box with the exact steps', 'Dark offer block: kit, price, CTA, guarantee, disclaimer', 'Sticky mobile CTA', 'Footer disclosure'] },
  { id: 'adv-tried-them-all', kind: 'comparison', category: 'advertorial', name: 'Product Shootout', description: 'One writer scores several options and picks a winner.', html: triedAll,
    outline: ['Advertorial strip noting scores are personal opinion', 'Blog-style header', 'Headline "I tried N so you don\'t have to" with highlighted phrase, dek', 'Author card (illustrative)', 'Short setup paragraph and "how I scored them" criteria', 'Final scoreboard table with the product at #1', 'Rundown cards of the anonymised options that lost, each with greyed product, verdict and score bars', 'Winner card with ribbon, score badge, accent score bars, pros and CTA', 'Short closing paragraph and two reviews', 'Readers\' offer block with guarantee', 'Sticky mobile CTA', 'Footer disclosure (anonymised products)'] },
];
