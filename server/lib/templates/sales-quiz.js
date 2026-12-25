// Build page templates: sales pages (promo, problem-solution, signs, VSL, letter, lead magnet) and quizzes.
// See kit.js for the shared helpers and the template object shape. Sample copy uses made-up products
// ("Arbor Daily Greens", "Arbor Unwind Balm") and is replaced on every real build.
// Inline <script>s avoid template-literal syntax and backslashes so they survive this file's `...` strings.
import { SANS, SERIF, pouch, doc } from './kit.js';

const rv = (q, who = 'Verified buyer') => `<div class="rv"><span class="stars">★★★★★</span><p>“${q}”</p><span>${who}</span></div>`;

/** Starburst sale sticker. */
function burst(fill, big, small, ink = '#fff') {
  const pts = Array.from({ length: 36 }, (_, i) => { const r = i % 2 ? 53 : 62; const a = (Math.PI * 2 * i) / 36; return `${(64 + r * Math.cos(a)).toFixed(1)},${(64 + r * Math.sin(a)).toFixed(1)}`; }).join(' ');
  return `<svg viewBox="0 0 128 128" xmlns="http://www.w3.org/2000/svg" aria-hidden="true"><polygon points="${pts}" fill="${fill}"/><text x="64" y="66" text-anchor="middle" font-family="Arial,sans-serif" font-weight="900" font-size="34" fill="${ink}">${big}</text><text x="64" y="88" text-anchor="middle" font-family="Arial,sans-serif" font-weight="800" font-size="15" letter-spacing="2" fill="${ink}">${small}</text></svg>`;
}
/** Balm jar illustration (sample product for the body-map quiz). */
const jar = (c1 = '#0b84c6', c2 = '#0f2a3d') => `<svg viewBox="0 0 220 200" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Product"><ellipse cx="110" cy="188" rx="84" ry="9" fill="#00000018"/><rect x="34" y="58" width="152" height="124" rx="22" fill="${c1}"/><rect x="28" y="20" width="164" height="46" rx="14" fill="${c2}"/><rect x="34" y="66" width="152" height="8" fill="#00000022"/><rect x="58" y="92" width="104" height="64" rx="10" fill="#fff"/><text x="110" y="120" text-anchor="middle" font-family="Arial,sans-serif" font-weight="800" font-size="19" fill="${c2}">ARBOR</text><text x="110" y="140" text-anchor="middle" font-family="Arial,sans-serif" font-weight="600" font-size="9" letter-spacing="2" fill="${c2}">UNWIND BALM</text></svg>`;
/** Free-guide cover for the lead magnet page. */
const ebook = `<svg viewBox="0 0 300 400" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Free guide cover"><defs><linearGradient id="eb" x1="0" x2="1" y1="0" y2="1"><stop offset="0" stop-color="#fbf3e6"/><stop offset="1" stop-color="#f0dfc3"/></linearGradient></defs><rect width="300" height="400" rx="4" fill="url(#eb)"/><rect x="0" y="0" width="300" height="160" fill="#0e3b43"/><g><ellipse cx="226" cy="100" rx="46" ry="18" transform="rotate(-35 226 100)" fill="#5fae8f"/><ellipse cx="258" cy="134" rx="34" ry="13" transform="rotate(-8 258 134)" fill="#8fd0a8"/><ellipse cx="196" cy="136" rx="30" ry="11" transform="rotate(-62 196 136)" fill="#3f8c6e"/></g><text x="34" y="54" font-family="Arial,sans-serif" font-size="11" font-weight="800" letter-spacing="3" fill="#ff9f6e">FREE GUIDE</text><text font-family="Georgia,serif" font-weight="700" fill="#15282b"><tspan x="34" y="214" font-size="30">The 10-Minute</tspan><tspan x="34" y="252" font-size="30">Green Morning</tspan></text><text x="34" y="284" font-family="Arial,sans-serif" font-size="13" fill="#5a6b6c">A 7-day plan for people who</text><text x="34" y="302" font-family="Arial,sans-serif" font-size="13" fill="#5a6b6c">have quit greens before</text><rect x="34" y="334" width="56" height="3" fill="#ff9f6e"/><text x="34" y="368" font-family="Arial,sans-serif" font-size="12" font-weight="800" letter-spacing="3" fill="#15282b">ARBOR</text><text x="266" y="368" text-anchor="end" font-family="Arial,sans-serif" font-size="11" fill="#8a8f86">24 pages</text><rect x="0" y="0" width="10" height="400" fill="#00000022"/></svg>`;
const playIcon = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5v14l11-7z" fill="currentColor"/></svg>`;

// ---------------------------------------------------------------- Discount promo sales page
const discount = doc('Winter Sale · 40% off Arbor Daily Greens', '--accent:#e23d28;--ink:#1d1411', `
.sale{background:#1d1411;color:#fff;padding:10px 16px;font-size:14px;font-weight:600;display:flex;gap:8px 16px;align-items:center;justify-content:center;flex-wrap:wrap;text-align:center}
.sale b{color:#ffcf4a;letter-spacing:.1em}
.clock{display:inline-flex;gap:4px;align-items:center;font-variant-numeric:tabular-nums}.clock span{background:var(--accent);color:#fff;border-radius:6px;padding:3px 0;width:34px;text-align:center;font-weight:800}.clock em{font-style:normal;opacity:.5;font-weight:800}
.nav .wrap{height:62px;display:flex;align-items:center;justify-content:space-between}.nav b{font-size:23px;letter-spacing:-.05em}.nav a{font-size:14px;font-weight:800;color:var(--accent);text-decoration:none}
.hero{background:#fff0e8;padding:30px 0 44px}.hero .wrap{display:grid;gap:30px;align-items:center}
@media(min-width:900px){.hero{padding:54px 0 70px}.hero .wrap{grid-template-columns:1.1fr 1fr;gap:64px}}
.code{display:inline-flex;align-items:center;background:#fff;border:1.5px dashed var(--accent);color:var(--accent);font-weight:800;font-size:12.5px;padding:7px 13px;border-radius:999px;letter-spacing:.06em}
.hero h1{font-size:clamp(40px,6.2vw,72px);line-height:.97;letter-spacing:-.05em;font-weight:900;margin:18px 0 16px}.hero h1 em{font-style:normal;color:var(--accent)}
.hero p{font-size:19px;color:#5f4d45;max-width:520px;margin-bottom:22px}
.pr{display:flex;align-items:center;gap:12px;margin-bottom:18px;flex-wrap:wrap}.pr b{font-size:48px;letter-spacing:-.04em;line-height:1}.pr s{color:#a38f86;font-size:22px}.pr i{font-style:normal;background:#1d1411;color:#ffcf4a;font-weight:800;font-size:13px;padding:5px 10px;border-radius:6px}
.hero .btn{max-width:460px}
.mini{display:flex;gap:6px 18px;flex-wrap:wrap;font-size:14px;color:#6f5c53;margin-top:14px}
.pic{position:relative;background:radial-gradient(circle at 50% 42%,#ffe2d4,#ffae90);border-radius:30px;aspect-ratio:1/1;display:flex;align-items:center;justify-content:center}.pic>div:first-child{width:50%}
.pic .bs{position:absolute;top:5%;right:5%;width:30%;transform:rotate(12deg)}
.pic .lbl{position:absolute;left:6%;bottom:6%;background:#fff;border-radius:14px;padding:10px 14px;font-size:14px;color:#6f5c53;box-shadow:0 12px 30px -14px #0005}.pic .lbl b{display:block;font-size:16px;color:#1d1411}
.trust{border-bottom:1px solid #f1e6e0}.trust .wrap{display:grid;grid-template-columns:repeat(2,1fr);gap:12px;padding-top:18px;padding-bottom:18px;font-size:14.5px;font-weight:700;text-align:center}@media(min-width:900px){.trust .wrap{grid-template-columns:repeat(4,1fr)}}
.sec{padding:64px 0}.sec h2{font-size:clamp(30px,4.4vw,46px);line-height:1.04;letter-spacing:-.04em;margin:8px 0 14px}.lede{font-size:18.5px;color:#5f4d45;max-width:640px}
.ben{display:grid;gap:14px;margin-top:30px}@media(min-width:900px){.ben{grid-template-columns:repeat(4,1fr)}}
.ben div{border:1px solid #f0e2da;border-radius:20px;padding:22px}.ben i{font-style:normal;font-size:28px}.ben b{display:block;font-size:18px;margin:10px 0 4px}.ben p{font-size:15px;color:#6f5c53}
.how{background:#1d1411;color:#fff}.how .lede{color:#c9b9b1}
.steps{display:grid;gap:16px;margin-top:30px;counter-reset:s}@media(min-width:900px){.steps{grid-template-columns:repeat(3,1fr)}}
.steps div{background:#2a1f1b;border-radius:20px;padding:24px}.steps div::before{counter-increment:s;content:counter(s);display:flex;width:38px;height:38px;border-radius:50%;background:var(--accent);align-items:center;justify-content:center;font-weight:800;margin-bottom:14px}.steps b{font-size:19px}.steps p{color:#c9b9b1;font-size:15.5px;margin-top:4px}
.rg{display:grid;gap:14px;margin-top:28px}@media(min-width:900px){.rg{grid-template-columns:repeat(3,1fr)}}
.rv{background:#fff6f1;border-radius:20px;padding:22px}.rv p{font-size:17px;margin:8px 0}.rv span{font-size:13px;color:#8d7a71}
.deal{background:#fff0e8}.dh{display:flex;flex-wrap:wrap;gap:14px 20px;align-items:flex-end;justify-content:space-between;margin-bottom:30px}
.dh small{display:block;font-size:12px;font-weight:800;letter-spacing:.12em;margin-bottom:6px}.dh .clock span{width:46px;padding:9px 0;font-size:21px;border-radius:10px;background:#1d1411}.dh .clock em{color:#1d1411}
.packs{display:grid;gap:18px}@media(min-width:900px){.packs{grid-template-columns:repeat(3,1fr)}}
.pk{background:#fff;border:2px solid #f3dcd1;border-radius:24px;padding:26px 22px;text-align:center;position:relative}.pk.best{border-color:var(--accent);box-shadow:0 24px 50px -28px var(--accent)}
.pk .flag{position:absolute;top:-13px;left:50%;transform:translateX(-50%);background:var(--accent);color:#fff;font-size:12px;font-weight:800;padding:5px 12px;border-radius:999px;white-space:nowrap}
.pk h3{font-size:20px}.pk .art{width:104px;margin:12px auto}.pk .now{font-size:38px;font-weight:900;letter-spacing:-.04em}.pk .now small{font-size:15px;color:#8d7a71;font-weight:500;letter-spacing:0}.pk s{color:#a38f86;font-size:15px}
.pk .sv{display:inline-block;background:#ffe3d8;color:var(--accent);font-weight:800;font-size:12.5px;padding:4px 10px;border-radius:999px;margin:8px 0 18px}.pk .btn{background:#1d1411;box-shadow:none}.pk.best .btn{background:var(--accent)}
.guar{display:flex;gap:18px;align-items:center;margin-top:26px;background:#fff;border-radius:20px;padding:20px}.guar .s{flex-shrink:0;width:78px;height:78px;border-radius:50%;border:3px solid var(--accent);color:var(--accent);display:flex;align-items:center;justify-content:center;text-align:center;font-weight:900;font-size:12px;line-height:1.1}.guar p{font-size:16px;color:#5f4d45}
.faq details{border-bottom:1px solid #f0e2da;padding:16px 0}.faq summary{font-weight:700;font-size:17px;cursor:pointer}.faq p{margin-top:8px;color:#5f4d45}
`, `<div class="sale"><b>WINTER SALE</b><span>40% off every bundle · ends in</span><span class="clock"><span>02</span><em>:</em><span>47</span><em>:</em><span>12</span></span></div>
<header class="nav"><div class="wrap"><b>arbor</b><a href="#deal">Shop the sale →</a></div></header>
<section class="hero"><div class="wrap">
  <div>
    <span class="code">🏷 CODE WINTER40 · APPLIED AT CHECKOUT</span>
    <h1>The greens you will actually drink, now <em>40% off.</em></h1>
    <p>One scoop of Arbor Daily Greens in cold water, every morning. This is our biggest discount of the year, and it ends when the timer does.</p>
    <div class="pr"><b>$35</b><s>$59</s><i>YOU SAVE $24</i></div>
    <a class="btn" href="#deal">Claim 40% off →</a>
    <div class="mini"><span><span class="stars">★★★★★</span> Verified buyers</span><span>✓ Free shipping</span><span>✓ 30-day guarantee</span></div>
  </div>
  <div class="pic"><div>${pouch()}</div><div class="bs">${burst('#e23d28', '40%', 'OFF')}</div><div class="lbl"><b>Sale price locked</b>while the timer runs</div></div>
</div></section>
<section class="trust"><div class="wrap"><span>🚚 Free shipping</span><span>↩︎ 30-day guarantee</span><span>💧 Dissolves in cold water</span><span>🍏 Green apple + mint</span></div></section>
<section class="sec"><div class="wrap"><span class="eyebrow">Why it is worth it</span><h2>Worth it at full price.<br>Easy to say yes at 40% off.</h2><p class="lede">Most greens end up behind the oats because they need a blender and taste like a pond. Arbor removes both reasons people quit.</p>
  <div class="ben"><div><i>💧</i><b>Dissolves cold</b><p>Stir into water. No blender, no clumps.</p></div><div><i>🍏</i><b>Tastes good</b><p>Green apple and mint, mild enough to drink straight.</p></div><div><i>⏱</i><b>Ten seconds</b><p>One scoop, nothing to measure.</p></div><div><i>📦</i><b>30 servings</b><p>A full month in every tub.</p></div></div>
</div></section>
<section class="sec how"><div class="wrap"><span class="eyebrow">How it works</span><h2>Ten seconds, every morning</h2><p class="lede">No new kit, no new habit to learn. It slots in next to the kettle.</p>
  <div class="steps"><div><b>Scoop</b><p>One level scoop. Nothing to weigh.</p></div><div><b>Stir</b><p>300 ml of cold water. Shake or stir.</p></div><div><b>Sip</b><p>Done before the coffee is ready.</p></div></div>
</div></section>
<section class="sec"><div class="wrap"><span class="eyebrow">Reviews</span><h2>Customers who bought at full price</h2><div class="rg">${rv('Mixes in seconds and does not taste like grass.')}${rv('The only habit I have kept all year.')}${rv('Stocked up on the 6-pack last sale. Doing it again.')}</div></div></section>
<section class="sec deal" id="deal"><div class="wrap">
  <div class="dh"><div><span class="eyebrow">Winter sale bundles</span><h2 style="margin-bottom:0">Pick your bundle</h2></div><div><small>SALE ENDS IN</small><span class="clock"><span>02</span><em>:</em><span>47</span><em>:</em><span>12</span></span></div></div>
  <div class="packs">
    <div class="pk"><h3>1 Tub</h3><div class="art">${pouch()}</div><div class="now">$35</div><s>$59</s><br><span class="sv">SAVE 40%</span><a class="btn" href="#">Get 1 tub</a></div>
    <div class="pk best"><span class="flag">MOST POPULAR</span><h3>3 Tubs</h3><div class="art">${pouch()}</div><div class="now">$29<small>/tub</small></div><s>$177</s> <b>$87 total</b><br><span class="sv">SAVE $90</span><a class="btn" href="#">Get 3 tubs</a></div>
    <div class="pk"><h3>6 Tubs</h3><div class="art">${pouch()}</div><div class="now">$26<small>/tub</small></div><s>$354</s> <b>$156 total</b><br><span class="sv">SAVE $198</span><a class="btn" href="#">Get 6 tubs</a></div>
  </div>
  <div class="guar"><div class="s">30-DAY<br>MONEY<br>BACK</div><p>Sale orders get the same guarantee. Drink it for 30 days; if it has not earned a spot in your morning, email us for a full refund.</p></div>
</div></section>
<section class="sec"><div class="narrow faq"><h2>Sale questions</h2>
  <details open><summary>When does the sale end?</summary><p>When the timer reaches zero. Prices go back to normal after that.</p></details>
  <details><summary>Do I need a code?</summary><p>No. WINTER40 is applied automatically at checkout.</p></details>
  <details><summary>What if it is not for me?</summary><p>You are still covered by the 30-day money-back guarantee.</p></details>
</div></section>
<div class="sticky"><a class="btn" href="#deal">Claim 40% off · ends soon</a></div>
<footer class="foot">Sale prices shown are examples. © Arbor<br><br><a href="#">Privacy</a><a href="#">Terms</a><a href="#">Contact</a></footer>
<script>(function(){var end=Date.now()+((2*60+47)*60+12)*1000;function p(n){return ('0'+n).slice(-2)}function t(){var s=Math.max(0,Math.floor((end-Date.now())/1000));var v=[p(Math.floor(s/3600)),p(Math.floor(s%3600/60)),p(s%60)];document.querySelectorAll('.clock').forEach(function(c){c.querySelectorAll('span').forEach(function(x,i){x.textContent=v[i]})})}t();setInterval(t,1000)})()</script>`);

// ---------------------------------------------------------------- Problem-solution page
const problem = doc('Your 3pm slump is not a willpower problem', '--accent:#2747d8;--ink:#121620', `
.nav{border-bottom:1px solid #eceef2}.nav .wrap{height:58px;display:flex;align-items:center;justify-content:space-between}.nav b{font-size:22px;letter-spacing:-.05em}.nav a{font-size:14px;font-weight:700;text-decoration:none}
.split{display:grid}@media(min-width:900px){.split{grid-template-columns:1fr 1fr}}
.pb,.fx{padding:40px 22px 46px}.pb{background:#151a24;color:#eef1f6}.fx{background:#ffd84d}
@media(min-width:900px){.pb{padding:72px 56px 80px max(24px,calc(50vw - 540px))}.fx{padding:72px max(24px,calc(50vw - 540px)) 80px 56px}}
.lab{display:inline-block;font-size:12px;font-weight:800;letter-spacing:.14em;text-transform:uppercase;padding:6px 12px;border-radius:999px}.pb .lab{background:#2a3142;color:#ff8f7a}.fx .lab{background:#121620;color:#ffd84d}
.pb h1{font-size:clamp(32px,4.3vw,54px);line-height:1.03;letter-spacing:-.04em;margin:18px 0 24px}
.x{list-style:none}.x li{padding:13px 0 13px 38px;position:relative;border-top:1px solid #283041;color:#b9c1d0;font-size:17px}.x li::before{content:"✕";position:absolute;left:0;top:13px;width:24px;height:24px;border-radius:50%;background:#3b2329;color:#ff8f7a;font-size:11px;font-weight:900;display:flex;align-items:center;justify-content:center}
.fx h2{font-size:clamp(28px,3.5vw,44px);line-height:1.05;letter-spacing:-.04em;margin:18px 0 12px}.fx p{font-size:18px;color:#3b3620;margin-bottom:24px;max-width:470px}
.fx .row{display:flex;gap:24px;align-items:center}.fx .art{width:130px;flex-shrink:0}.fx .btn{background:#121620;box-shadow:none}.fx small{display:block;margin-top:10px;font-size:13.5px;color:#5b5330}
.sec{padding:66px 0}.sec h2{font-size:clamp(28px,4vw,42px);line-height:1.08;letter-spacing:-.035em;margin:8px 0 14px}.lede{font-size:18.5px;color:#4b5263;max-width:640px}.gray{background:#f3f4f7}
.thinks{display:grid;gap:14px;margin-top:28px}@media(min-width:900px){.thinks{grid-template-columns:repeat(3,1fr)}}
.th{background:#fff;border-radius:20px;padding:24px}.th q{display:block;font-size:21px;font-weight:800;letter-spacing:-.02em;line-height:1.25;margin-bottom:10px}.th p{font-size:15.5px;color:#5b6273}
.fails{margin-top:22px;border-radius:20px;overflow:hidden;background:#fff}.fails div{display:grid;grid-template-columns:1fr 1.5fr;border-top:1px solid #e4e6ec}.fails div:first-child{border:0;background:#151a24}
.fails span{padding:15px 18px;font-size:16px}.fails span:first-child{font-weight:700}.fails span+span{color:#5b6273}.fails div:first-child span{color:#fff;font-size:13px;letter-spacing:.08em;text-transform:uppercase}
.turn{background:#ffd84d}.turn .lede{color:#3b3620}
.pairs{display:grid;gap:14px;margin-top:28px}@media(min-width:900px){.pairs{grid-template-columns:repeat(3,1fr)}}
.pr{background:#fff;border-radius:20px;overflow:hidden}.pr .p{padding:14px 20px;background:#151a24;color:#9aa3b5;font-size:14px}.pr .p s{color:#ff8f7a}.pr .f{padding:20px}.pr .f b{display:block;font-size:19px;letter-spacing:-.01em;margin-bottom:4px}.pr .f p{font-size:15.5px;color:#4b5263}
.day{display:grid;gap:16px;margin-top:28px}@media(min-width:900px){.day{grid-template-columns:1fr 1fr}}
.col{border-radius:22px;padding:24px}.col.wo{background:#f3f4f7;color:#5b6273}.col.wi{background:#eef1ff;border:2px solid var(--accent)}
.col h3{font-size:18px;margin-bottom:10px;color:#121620}.col li{list-style:none;display:grid;grid-template-columns:62px 1fr;gap:10px;padding:11px 0;border-top:1px solid #0000000f;font-size:15.5px}.col li b{font-variant-numeric:tabular-nums;color:#121620}
.rg{display:grid;gap:14px;margin-top:26px}@media(min-width:900px){.rg{grid-template-columns:repeat(3,1fr)}}.rv{background:#fff;border-radius:20px;padding:22px}.rv p{margin:8px 0;font-size:16.5px}.rv span{font-size:13px;color:#8a90a0}
.offer{display:grid;gap:26px;align-items:center;background:#151a24;color:#fff;border-radius:28px;padding:30px 24px}@media(min-width:900px){.offer{grid-template-columns:260px 1fr;gap:50px;padding:46px 54px}}
.offer h2{color:#fff}.offer p{color:#b9c1d0;margin-bottom:18px}.offer .pp{font-size:36px;font-weight:800;margin-bottom:16px}.offer .pp s{font-size:18px;color:#7d8699;font-weight:500;margin-left:8px}
.offer .btn{background:#ffd84d;color:#121620;box-shadow:none;max-width:420px}.offer .g{font-size:14px;color:#9aa3b5;margin-top:12px}
`, `<header class="nav"><div class="wrap"><b>arbor</b><a href="#offer">See the fix →</a></div></header>
<section class="split">
  <div class="pb"><span class="lab">The problem</span><h1>By 3pm, lunch has worn off and the snack drawer is winning.</h1>
    <ul class="x"><li>Breakfast was coffee, again</li><li>Vegetables happen at dinner, if at all</li><li>The greens powder you bought is behind the oats</li></ul></div>
  <div class="fx"><span class="lab">The fix</span><h2>One glass of greens at 7am. Ten seconds, no blender.</h2><p>Arbor Daily Greens dissolves in cold water and tastes like green apple and mint, so it becomes the easiest healthy thing you do all day.</p>
    <div class="row"><div class="art">${pouch()}</div><div style="flex:1"><a class="btn" href="#offer">Fix my mornings →</a><small><span class="stars">★★★★★</span> Verified buyers · 30-day guarantee</small></div></div></div>
</section>
<section class="sec gray"><div class="wrap"><span class="eyebrow">Sound familiar?</span><h2>The problem is not that you do not care</h2><p class="lede">You know what a good morning looks like. The routine just asks for more time and effort than a weekday has.</p>
  <div class="thinks"><div class="th"><q>I’ll start eating better on Monday.</q><p>And Monday quietly becomes next Monday.</p></div><div class="th"><q>Just one more coffee.</q><p>The fastest fix in reach, so it wins every afternoon.</p></div><div class="th"><q>I already bought the powder.</q><p>It needed a blender. It is still in the cupboard.</p></div></div>
  <div class="fails"><div><span>The usual fix</span><span>Why it does not stick</span></div><div><span>Another coffee</span><span>A lift now, the same slump an hour later</span></div><div><span>Blender smoothies</span><span>Great until you have to wash the blender at 7am</span></div><div><span>Pure willpower</span><span>Runs out by Thursday, every week</span></div></div>
</div></section>
<section class="sec turn"><div class="wrap"><span class="eyebrow" style="color:#121620">The fix, explained</span><h2>Take out the steps that make you quit</h2><p class="lede">Arbor was built around the three reasons people abandon greens.</p>
  <div class="pairs"><div class="pr"><div class="p">Problem: <s>needs a blender</s></div><div class="f"><b>Dissolves in cold water</b><p>Stir it into a glass. Nothing to wash but the glass.</p></div></div><div class="pr"><div class="p">Problem: <s>tastes like a pond</s></div><div class="f"><b>Green apple and mint</b><p>Light enough to drink straight, no juice to hide it.</p></div></div><div class="pr"><div class="p">Problem: <s>too many steps</s></div><div class="f"><b>One scoop, ten seconds</b><p>Everything in one serving, so there is nothing to measure.</p></div></div></div>
</div></section>
<section class="sec"><div class="wrap"><span class="eyebrow">Before and after</span><h2>Same day, two ways</h2>
  <div class="day"><div class="col wo"><h3>Without a morning habit</h3><ul><li><b>7:00</b>Coffee on an empty stomach</li><li><b>10:30</b>Pastry from the meeting</li><li><b>15:00</b>Second coffee and something sweet</li><li><b>21:00</b>"Tomorrow I will eat better"</li></ul></div>
  <div class="col wi"><h3>With Arbor</h3><ul><li><b>7:00</b>One scoop of greens, then coffee</li><li><b>12:30</b>Lunch with one green thing on the plate</li><li><b>15:00</b>Water and a short walk</li><li><b>21:00</b>Tomorrow’s scoop is already by the kettle</li></ul></div></div>
</div></section>
<section class="sec gray"><div class="wrap"><span class="eyebrow">Reviews</span><h2>People who fixed their mornings</h2><div class="rg">${rv('I used to skip breakfast entirely. Now I at least have this.')}${rv('No blender. That was the whole problem for me.')}${rv('Tastes like apple, not grass. Finished the whole tub.')}</div></div></section>
<section class="sec" id="offer"><div class="wrap"><div class="offer"><div style="max-width:210px;margin:0 auto;width:100%">${pouch()}</div><div><span class="eyebrow" style="color:#ffd84d">Start the fix</span><h2>Try Arbor for 30 days</h2><p>One tub, thirty mornings. If it does not stick, you get your money back.</p><div class="pp">$49<s>$59</s></div><a class="btn" href="#">Get Arbor Daily Greens →</a><div class="g">✓ Free shipping · ✓ 30-day money-back guarantee · ✓ Cancel anytime</div></div></div></div></section>
<div class="sticky"><a class="btn" href="#offer">Fix my mornings →</a></div>
<footer class="foot">© Arbor<br><br><a href="#">Privacy</a><a href="#">Terms</a><a href="#">Contact</a></footer>`);

// ---------------------------------------------------------------- Signs explained sales page
const SIGNS = [
  ['Breakfast is coffee', 'or something beige, eaten standing up.', 'Mornings are the busiest part of the day, so food is the first thing that gets cut.', 'Something you can drink in the time it takes the kettle to boil.'],
  ['Vegetables only show up at dinner', 'if they show up at all.', 'Lunch is whatever is nearest. Greens need planning most weekdays do not have room for.', 'One serving of greens before 8am, so the day starts ahead.'],
  ['A greens powder sits in your cupboard', 'that you stopped using.', 'Most need a blender and taste like a pond, so they lose to cereal.', 'A powder that dissolves in cold water and tastes like green apple.'],
  ['3pm means a second coffee', 'or a trip to the snack drawer.', 'A rushed breakfast and a quick lunch leave the afternoon running on fumes.', 'A steadier start: water, greens and a proper lunch.'],
  ['"Eat better" has been on your list', 'since January.', 'Big goals with no first step stay on the list.', 'One tiny daily action you can tick off before work.'],
  ['Anything with a blender is out', 'because nobody washes a blender at 7am.', 'Every extra step is a reason to skip a day.', 'One scoop, one glass, nothing to wash.'],
];
const signs = doc('6 signs your mornings are running on empty', '--accent:#c4572e;--ink:#2b1d14;--bg:#f8f1e7', `
.nav .wrap{height:60px;display:flex;align-items:center;justify-content:space-between}.nav b{font-size:22px;letter-spacing:-.04em}.nav span{font-size:13px;color:#8a7766}
.hero{padding:26px 0 56px}.hero .wrap{display:grid;gap:30px;align-items:center}@media(min-width:900px){.hero{padding:44px 0 80px}.hero .wrap{grid-template-columns:1fr 480px;gap:64px}}
.hero h1{font-family:${SERIF};font-size:clamp(36px,5.4vw,64px);line-height:1.02;letter-spacing:-.025em;margin:14px 0 18px}.hero h1 em{color:var(--accent)}
.hero p{font-size:19px;color:#6a5646;max-width:520px;margin-bottom:18px}.meta{font-size:14px;color:#8a7766}
.check{background:#fff;border-radius:26px;padding:24px;box-shadow:0 30px 60px -34px #6b3a1f66}.ch{font-weight:800;font-size:19px;letter-spacing:-.01em;margin-bottom:4px}.chs{font-size:14px;color:#8a7766;margin-bottom:12px}
.check label{display:flex;gap:12px;align-items:flex-start;padding:11px 0;border-top:1px solid #f1e8dc;cursor:pointer;font-size:15.5px;line-height:1.4}
.check input{position:absolute;opacity:0}.bx{flex-shrink:0;width:24px;height:24px;border-radius:7px;border:2px solid #d9c6b2;display:flex;align-items:center;justify-content:center;color:#fff;font-size:14px;font-weight:900;margin-top:-1px;transition:.15s}
.check input:checked+.bx{background:var(--accent);border-color:var(--accent)}.check input:checked+.bx::after{content:"✓"}.check input:focus-visible+.bx{outline:2px solid var(--accent);outline-offset:2px}
.tally{background:#f8f1e7;border-radius:16px;padding:14px 16px;margin:12px 0 14px}.meter{height:8px;border-radius:9px;background:#ead9c6;overflow:hidden;margin-bottom:10px}.meter i{display:block;height:100%;width:0;background:var(--accent);transition:width .3s}
.tally b{font-size:17px}.tally span{font-size:14.5px;color:#6a5646}
.sec{padding:68px 0}.sec h2{font-family:${SERIF};font-size:clamp(30px,4.4vw,48px);line-height:1.05;letter-spacing:-.02em;margin:8px 0 14px}.lede{font-size:18.5px;color:#6a5646;max-width:640px}
.white{background:#fff}
.sg{display:grid;gap:16px;margin-top:30px}@media(min-width:900px){.sg{grid-template-columns:1fr 1fr;gap:20px}}
.s{display:grid;grid-template-columns:64px 1fr;gap:16px;border:1px solid #efe4d6;border-radius:22px;padding:22px;background:#fffdf9}
.s .n{font-family:${SERIF};font-size:46px;line-height:1;color:var(--accent);font-weight:700}.s h3{font-size:19px;line-height:1.3;letter-spacing:-.01em;margin-bottom:8px}.s p{font-size:15.5px;color:#6a5646}.s .fx{margin-top:10px;color:#284a3a;font-weight:600}
.fix{background:#284a3a;color:#f8f1e7}.fix .wrap{display:grid;gap:34px;align-items:center}@media(min-width:900px){.fix .wrap{grid-template-columns:1fr 1.1fr;gap:64px}}
.fix .art{background:#f8f1e7;border-radius:50%;aspect-ratio:1;max-width:400px;width:100%;margin:0 auto;display:flex;align-items:center;justify-content:center}.fix .art>div{width:52%}
.fix .eyebrow{color:#f0b48f}.fix .lede{color:#cfdccf}
.maps{list-style:none;margin:22px 0 26px}.maps li{display:flex;gap:14px;padding:13px 0;border-top:1px solid #ffffff1f;font-size:16.5px}.maps li i{font-style:normal;flex-shrink:0;font-size:12px;font-weight:800;background:#f0b48f;color:#284a3a;border-radius:999px;padding:3px 10px;height:fit-content;margin-top:2px}
.fix .btn{max-width:420px}
.rg{display:grid;gap:14px;margin-top:26px}@media(min-width:900px){.rg{grid-template-columns:repeat(3,1fr)}}.rv{background:#fff;border-radius:20px;padding:22px}.rv p{margin:8px 0;font-size:16.5px}.rv span{font-size:13px;color:#8a7766}
.co{max-width:560px;margin:0 auto;background:#fff;border-radius:26px;padding:28px 22px;box-shadow:0 30px 60px -40px #6b3a1f66}.co h2{text-align:center}
.opt{display:flex;align-items:center;gap:14px;border:2px solid #efe4d6;border-radius:16px;padding:14px 16px;margin-bottom:10px;cursor:pointer}.opt:has(input:checked){border-color:var(--accent);background:#fff8f3}.opt input{accent-color:var(--accent);width:20px;height:20px}
.opt b{display:block}.opt small{color:#8a7766;font-size:13.5px}.opt .p{margin-left:auto;font-weight:800;font-size:19px}
.pay{text-align:center;font-size:13px;color:#8a7766;margin-top:12px}
`, `<header class="nav"><div class="wrap"><b>arbor</b><span>1-minute self-check</span></div></header>
<section class="hero"><div class="wrap">
  <div><span class="eyebrow">Self-check · 6 signs</span><h1>6 signs your mornings are running on empty, <em>and the 10-second fix</em></h1><p>Tick the ones that sound like you. Then scroll down to see why each one happens and what actually helps.</p><div class="meta"><span class="stars">★★★★★</span> Loved by verified buyers</div></div>
  <div class="check" id="check"><div class="ch">Which sound like you?</div><div class="chs">Tick all that apply. Nothing is saved.</div>
    ${SIGNS.map((s) => `<label><input type="checkbox"><span class="bx"></span><span><b>${s[0]}</b> ${s[1]}</span></label>`).join('')}
    <div class="tally"><div class="meter"><i id="m"></i></div><b id="n">0 of 6</b> · <span id="msg">Tick any that sound like you.</span></div>
    <a class="btn" href="#signs">Explain my signs →</a></div>
</div></section>
<section class="sec white" id="signs"><div class="wrap"><span class="eyebrow">The signs, explained</span><h2>Why each one happens, and what helps</h2><p class="lede">None of these are about willpower. They are what a rushed routine looks like from the inside.</p>
  <div class="sg">${SIGNS.map((s, i) => `<div class="s"><div class="n">0${i + 1}</div><div><h3>${s[0]} ${s[1]}</h3><p><b>Why it happens:</b> ${s[2]}</p><p class="fx">→ What helps: ${s[3]}</p></div></div>`).join('')}</div>
</div></section>
<section class="sec fix"><div class="wrap"><div class="art"><div>${pouch()}</div></div><div><span class="eyebrow">The fix</span><h2>One scoop of Arbor in cold water</h2><p class="lede">One small habit covers most of the list, because it takes less effort than skipping it.</p>
  <ul class="maps"><li><i>Signs 1 + 6</i>Dissolves in cold water. No blender, ten seconds.</li><li><i>Signs 2 + 4</i>A serving of greens before the day gets going.</li><li><i>Sign 3</i>Green apple and mint, so it does not end up in the cupboard.</li><li><i>Sign 5</i>A first step small enough to do every day.</li></ul>
  <a class="btn" href="#checkout">Fix my mornings →</a></div></div></section>
<section class="sec"><div class="wrap"><span class="eyebrow">Reviews</span><h2>From people who ticked four or more</h2><div class="rg">${rv('Ticked five of six. Three weeks in, I have not missed a morning.')}${rv('The cupboard one got me. This one I actually finish.')}${rv('Easiest healthy thing I do all day.')}</div></div></section>
<section class="sec white" id="checkout"><div class="wrap"><div class="co"><h2>Start your fix</h2>
  <label class="opt"><input type="radio" name="b"><span><b>1 Tub</b><small>30 mornings</small></span><span class="p">$59</span></label>
  <label class="opt"><input type="radio" name="b" checked><span><b>3 Tubs · most popular</b><small>90 mornings · $49 per tub</small></span><span class="p">$147</span></label>
  <a class="btn" href="#">Go to checkout →</a><div class="pay">🔒 Secure checkout · Free shipping · 30-day money-back guarantee</div></div></div></section>
<div class="sticky"><a class="btn" href="#checkout">Fix my mornings →</a></div>
<footer class="foot">This page is an advertisement. It is not medical advice.<br><br><a href="#">Privacy</a><a href="#">Terms</a><a href="#">Contact</a></footer>
<script>(function(){var b=document.querySelectorAll('#check input');function t(){var n=0;b.forEach(function(x){if(x.checked)n++});document.getElementById('n').textContent=n+' of 6';document.getElementById('m').style.width=(n/6*100)+'%';document.getElementById('msg').textContent=n===0?'Tick any that sound like you.':n<3?'A couple of small gaps. Easy to close.':n<5?'Your mornings are doing a lot of heavy lifting.':'Your routine needs a reset. The fix is below.'}b.forEach(function(x){x.addEventListener('change',t)})})()</script>`);

// ---------------------------------------------------------------- VSL page
const vsl = doc('Watch: why your greens end up behind the oats', '--accent:#ff6b35;--ink:#f4f1ec;--bg:#0d0d0f', `
.bar .wrap{height:58px;display:flex;align-items:center;justify-content:space-between}.bar b{font-size:22px;letter-spacing:-.05em}.bar span{font-size:13px;color:#8d8880}
.head{text-align:center;padding:18px 0 24px}.kick{display:inline-block;color:var(--accent);font-weight:800;font-size:12.5px;letter-spacing:.16em;border:1px solid #ff6b3555;border-radius:999px;padding:6px 14px}
.head h1{font-size:clamp(28px,4.4vw,52px);line-height:1.05;letter-spacing:-.04em;max-width:900px;margin:16px auto 10px}.head h1 em{font-style:normal;color:var(--accent)}.head p{color:#9d978e;font-size:17px}
.vwrap{max-width:980px;margin:0 auto;padding:0 16px}
.player{position:relative;aspect-ratio:16/9;border-radius:18px;overflow:hidden;background:radial-gradient(120% 120% at 80% 30%,#3a2a20,#141416 60%);box-shadow:0 50px 100px -40px #ff6b3540,0 0 0 1px #ffffff14}
.poster{position:absolute;inset:0;display:grid;grid-template-columns:1fr 1fr;align-items:center;padding:0 6%;gap:12%;transition:opacity .3s}.poster>div:first-child{max-width:92%}.poster small{color:var(--accent);font-weight:800;font-size:clamp(9px,1.2vw,13px);letter-spacing:.16em}
.poster h2{font-size:clamp(14px,2.9vw,36px);line-height:1.05;letter-spacing:-.04em;margin-top:8px}.poster .art{width:78%;justify-self:center}
.playing .poster{opacity:.25}@media(max-width:600px){.poster>div:first-child{visibility:hidden}}
.big{position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);width:clamp(64px,9vw,96px);height:clamp(64px,9vw,96px);border-radius:50%;background:var(--accent);color:#fff;border:0;cursor:pointer;box-shadow:0 0 0 14px #ff6b3533,0 0 0 30px #ff6b3514;display:flex;align-items:center;justify-content:center;padding-left:5px}.big svg{width:44%}
.playing .big{opacity:0;pointer-events:none}
.snd{position:absolute;top:14px;left:14px;background:#000a;border-radius:999px;font-size:12.5px;padding:6px 12px;font-weight:700}
.ctrl{position:absolute;left:0;right:0;bottom:0;padding:22px 16px 12px;background:linear-gradient(transparent,#000d);display:flex;align-items:center;gap:12px;font-size:12.5px;font-variant-numeric:tabular-nums}
.ctrl button{background:none;border:0;color:#fff;cursor:pointer;width:22px;height:22px;padding:0}.ctrl button svg{width:100%}
.track{flex:1;height:5px;background:#ffffff33;border-radius:9px;position:relative}.track i{position:absolute;left:0;top:0;bottom:0;background:var(--accent);border-radius:9px;width:0}.track b{position:absolute;top:-3px;width:3px;height:11px;background:#fff;border-radius:2px;opacity:.8}
.chap{display:grid;grid-template-columns:repeat(2,1fr);gap:10px;margin-top:14px}@media(min-width:900px){.chap{grid-template-columns:repeat(4,1fr)}}
.chap button{font:inherit;text-align:left;background:#17171b;color:#8d8880;border:1px solid #26262b;border-radius:12px;padding:11px 14px;cursor:pointer;font-size:13px}.chap button b{display:block;color:#f4f1ec;font-size:15px}.chap button.on{border-color:var(--accent);background:#1f1712}.chap button.on b{color:var(--accent)}
.unlock{text-align:center;margin:30px auto 56px;color:#8d8880;font-size:15px;max-width:520px}.unlock b{display:block;color:#f4f1ec;font-size:18px;margin-bottom:4px}.unlock.on{color:var(--accent)}
.light{background:#f4f1ec;color:#141416;padding:64px 0}.light h2{font-size:clamp(28px,4.2vw,44px);line-height:1.06;letter-spacing:-.04em;margin:8px 0 12px}.light .lede{color:#5c574f;font-size:18px;max-width:620px}
.off{display:grid;gap:30px;align-items:center;margin-top:28px}@media(min-width:900px){.off{grid-template-columns:1fr 1fr;gap:56px}}
.off .art{background:radial-gradient(circle,#ffe3d4,#ffc6a8);border-radius:28px;aspect-ratio:4/3.4;display:flex;align-items:center;justify-content:center}.off .art>div{width:42%}
.opts{display:grid;gap:10px;margin-bottom:16px}.o{display:flex;align-items:center;gap:14px;background:#fff;border:2px solid #e8e2d8;border-radius:16px;padding:15px 16px}.o.on{border-color:var(--accent)}
.o b{display:block;font-size:16.5px}.o small{color:#7a746b;font-size:13.5px}.o .p{margin-left:auto;text-align:right;font-weight:800;font-size:20px}.o .p s{display:block;font-size:13px;color:#a19a8f;font-weight:500}
.light .btn{color:#141416}.fine{font-size:13.5px;color:#7a746b;margin-top:12px;text-align:center}
.rg{display:grid;gap:14px;margin-top:26px}@media(min-width:900px){.rg{grid-template-columns:repeat(3,1fr)}}.rv{background:#fff;border-radius:20px;padding:22px}.rv p{margin:8px 0;font-size:16.5px}.rv span{font-size:13px;color:#7a746b}
.faq details{border-bottom:1px solid #e2dbcf;padding:16px 0}.faq summary{font-weight:700;cursor:pointer}.faq p{color:#5c574f;margin-top:8px}
.sticky{background:#0d0d0fee;border-color:#ffffff14}.sticky .btn{color:#141416}.foot{border-color:#ffffff14;color:#6d6860}.foot a{color:#6d6860}
`, `<header class="bar"><div class="wrap"><b>arbor</b><span>🔒 Private presentation</span></div></header>
<section class="head"><div class="wrap"><span class="kick">WATCH THIS SHORT VIDEO</span><h1>Why your greens end up behind the oats, and the <em>10-second fix</em></h1><p>12 minutes. The offer appears below the video.</p></div></section>
<div class="vwrap">
  <div class="player" id="player">
    <div class="poster"><div><small>THE 10-SECOND HABIT</small><h2>The real reason healthy mornings fall apart</h2></div><div class="art">${pouch()}</div></div>
    <span class="snd">🔊 Sound on</span>
    <button class="big" id="big" aria-label="Play video">${playIcon}</button>
    <div class="ctrl"><button id="pp" aria-label="Play or pause">${playIcon}</button><span id="tm">0:00 / 12:00</span><div class="track"><i id="prog"></i><b style="left:18.75%"></b><b style="left:47.2%"></b><b style="left:79.2%"></b></div><span>CC</span><span>HD</span></div>
  </div>
  <div class="chap" id="chap"><button class="on" data-t="0"><b>The problem</b>0:00</button><button data-t="135"><b>Why habits fail</b>2:15</button><button data-t="340"><b>How it works</b>5:40</button><button data-t="570"><b>The offer</b>9:30</button></div>
  <div class="unlock" id="unlock"><b>▼ The offer is below the video</b>Watch to the end or jump to “The offer” chapter.</div>
</div>
<section class="light" id="offer"><div class="wrap">
  <span class="eyebrow">Viewer offer</span><h2>Start your 10-second habit today</h2><p class="lede">The bundle from the video, with free shipping and the 30-day guarantee.</p>
  <div class="off"><div class="art"><div>${pouch()}</div></div><div>
    <div class="opts"><div class="o"><span><b>1 Tub</b><small>30 mornings</small></span><span class="p">$59</span></div><div class="o on"><span><b>3 Tubs · viewer price</b><small>90 mornings · $45 per tub</small></span><span class="p">$135<s>$177</s></span></div><div class="o"><span><b>6 Tubs</b><small>180 mornings · $40 per tub</small></span><span class="p">$240<s>$354</s></span></div></div>
    <a class="btn" href="#">Claim the viewer offer →</a><div class="fine">✓ Free shipping · ✓ 30-day money-back guarantee</div></div></div>
  <div class="rg">${rv('Watched the video, ordered, and it really is ten seconds.')}${rv('The part about friction made so much sense.')}${rv('Tastes like apple. My partner drinks it too.')}</div>
  <div class="narrow faq" style="margin-top:44px;padding:0"><h2>Questions</h2><details open><summary>Do I have to watch the whole video?</summary><p>No. The offer is right here.</p></details><details><summary>What if it is not for me?</summary><p>Email us within 30 days for a full refund.</p></details></div>
</div></section>
<div class="sticky"><a class="btn" href="#offer">See the viewer offer ↓</a></div>
<footer class="foot">This video is a sample placeholder. © Arbor<br><br><a href="#">Privacy</a><a href="#">Terms</a></footer>
<script>(function(){var T=720,t=0,on=false,iv=null,CH=[0,135,340,570];var $=function(s){return document.getElementById(s)};var bs=document.querySelectorAll('#chap button');
function f(s){s=Math.floor(s);return Math.floor(s/60)+':'+('0'+s%60).slice(-2)}
function draw(){$('prog').style.width=(t/T*100)+'%';$('tm').textContent=f(t)+' / '+f(T);var a=0;CH.forEach(function(c,i){if(t>=c)a=i});bs.forEach(function(b,i){b.classList.toggle('on',i===a)});if(t>=CH[3]){$('unlock').classList.add('on');$('unlock').innerHTML='<b>✓ Offer unlocked</b>Scroll down to claim it.'}}
function toggle(){on=!on;$('player').classList.toggle('playing',on);clearInterval(iv);if(on)iv=setInterval(function(){t=Math.min(T,t+2);draw();if(t>=T)toggle()},100)}
$('big').onclick=toggle;$('pp').onclick=toggle;bs.forEach(function(b){b.onclick=function(){t=+b.dataset.t;draw();if(!on)toggle()}})})()</script>`);

// ---------------------------------------------------------------- Long-form sales letter
const letter = doc('An open letter to anyone who has quit greens before', '--accent:#b3261e;--ink:#1d1a16;--bg:#e9e1cf', `
.desk{padding:34px 18px 0;text-align:center}.pre{font-weight:800;color:var(--accent);font-size:13px;letter-spacing:.14em;text-transform:uppercase}
.desk h1{font-family:${SERIF};font-size:clamp(32px,5.2vw,62px);line-height:1.07;letter-spacing:-.02em;max-width:1000px;margin:16px auto}.desk h1 span{color:var(--accent)}
.desk .sub{font-family:${SERIF};font-style:italic;font-size:clamp(18px,2.2vw,23px);color:#4c4437;max-width:760px;margin:0 auto 36px}
.paper{background:#fffdf7;max-width:800px;margin:0 auto 60px;padding:40px 24px 50px;box-shadow:0 40px 70px -40px #5a4a2a88,0 1px 2px #0000001a;font-family:${SERIF};font-size:20px;line-height:1.75}
@media(min-width:800px){.paper{padding:64px 80px 72px}}
.paper p{margin-bottom:22px}.paper h2{font-family:inherit;font-size:clamp(24px,3vw,30px);line-height:1.2;margin:42px 0 18px;color:var(--accent);text-align:center}
mark{background:linear-gradient(transparent 52%,#fff07a 0);color:inherit;padding:0 2px}
.from{font-size:15px;color:#7a7060;display:flex;justify-content:space-between;gap:12px;flex-wrap:wrap;border-bottom:1px solid #eee3cc;padding-bottom:14px;margin-bottom:30px;font-style:italic}
.proof{border:2px dashed #d8ccb0;padding:22px 24px;margin:30px 0;background:#fffbea}.proof p{font-style:italic;margin-bottom:6px}.proof span{display:block;font-size:14px;color:#7a7060;margin-bottom:16px;font-style:normal}.proof span:last-child{margin-bottom:0}
.bul{margin:0 0 24px}.bul li{list-style:none;padding:7px 0 7px 36px;position:relative}.bul li::before{content:"✔";position:absolute;left:4px;color:var(--accent);font-weight:800}
.coupon{border:3px dashed var(--accent);padding:28px 22px;margin:40px 0;text-align:center;background:#fff;line-height:1.5}
.coupon .row{display:grid;gap:18px;align-items:center}@media(min-width:700px){.coupon .row{grid-template-columns:150px 1fr;text-align:left}}
.coupon h3{font-size:24px;margin-bottom:6px}.coupon .price{font-size:16px;color:#5a5246;margin-bottom:14px}.coupon .price b{font-size:38px;color:var(--ink)}.coupon .price s{color:#a1977f;margin:0 6px}
.coupon .btn{background:#f2c200;color:#1d1a16;box-shadow:0 5px 0 #b08d00;border-radius:8px}.coupon small{display:block;font-size:13.5px;color:#7a7060;margin-top:12px}
.seal{float:right;width:110px;height:110px;margin:0 0 12px 18px;border-radius:50%;background:var(--accent);color:#fff;display:flex;align-items:center;justify-content:center;text-align:center;font-weight:700;font-size:13px;line-height:1.15;box-shadow:inset 0 0 0 5px #fffdf7,inset 0 0 0 7px var(--accent)}
.sig{width:200px;margin:4px 0}.ps{border-top:1px solid #eee3cc;padding-top:22px}
`, `<header class="desk">
  <div class="pre">A letter for anyone who has quit greens before</div>
  <h1>“How a ten-second glass of cold water <span>finally ended my on-again, off-again greens habit</span>”</h1>
  <p class="sub">And why the problem was never your willpower. Please read this short letter before you buy another tub of anything.</p>
</header>
<article class="paper">
  <div class="from"><span>From the kitchen table at Arbor</span><span>Tuesday, 6:52 am</span></div>
  <p>Dear friend,</p>
  <p>If you are like most of the people who write to us, you have a tub of greens powder somewhere in your kitchen. It is probably about two-thirds full. And it has not been opened in weeks.</p>
  <p>You did not stop because you stopped caring. You stopped because <mark>every morning it asked for a blender, five minutes and a strong stomach</mark>, and weekday mornings do not have any of those to spare.</p>
  <h2>The day I worked out what was wrong</h2>
  <p>We tested dozens of routines with real, busy people. The ones that lasted had one thing in common. They took less effort than skipping them.</p>
  <p><mark>That is the whole secret.</mark> Not discipline. Not a 30-day challenge. Just fewer steps between you and the glass.</p>
  <div class="proof"><p>“Two-thirds of a tub in my cupboard for a year. This one I finished in a month and reordered.”</p><span><span class="stars">★★★★★</span> Verified buyer</span><p>“No blender. Honestly, that was the whole problem.”</p><span><span class="stars">★★★★★</span> Verified buyer</span></div>
  <h2>Here is what you get</h2>
  <ul class="bul"><li><b>Arbor Daily Greens</b>, one scoop that dissolves in cold water</li><li>A flavour you will not need to hide: <b>green apple and mint</b></li><li><b>30 servings</b> per tub, so a full month of mornings</li><li>Free shipping, and a guarantee that puts the risk on us</li></ul>
  <div class="coupon"><div class="row"><div style="max-width:140px;width:100%;margin:0 auto">${pouch()}</div><div><h3>Your reader price</h3><div class="price"><s>$59</s><b>$49</b> per tub</div><a class="btn" href="#">Yes, send me Arbor →</a><small>Free shipping · 30-day money-back guarantee</small></div></div></div>
  <div class="seal">30-DAY<br>MONEY-BACK<br>PROMISE</div>
  <p>Drink it every morning for 30 days. If it has not become part of your routine, email us and we will refund every cent. You do not even need to send the tub back.</p>
  <p>To your easier mornings,</p>
  <svg class="sig" viewBox="0 0 220 60" aria-hidden="true"><path d="M8 42 C26 8 40 10 42 38 S58 52 70 30 S92 10 98 36 S122 48 132 28 C142 12 152 20 154 34 S178 42 192 22 L214 16" fill="none" stroke="#1d3a8a" stroke-width="2.4" stroke-linecap="round"/></svg>
  <p><b>The Arbor kitchen team</b></p>
  <p class="ps"><b>P.S.</b> If you only skimmed: one scoop, cold water, ten seconds, green apple and mint. Try it for 30 days or get your money back. <a href="#">Claim your reader price here.</a></p>
  <p><b>P.P.S.</b> The reader price is for this letter only. If you close the page, you will see the regular price next time.</p>
</article>
<div class="sticky"><a class="btn" href="#" style="background:#f2c200;color:#1d1a16">Claim the reader price →</a></div>
<footer class="foot" style="border-color:#d8cdb4;color:#7a7060">This letter is an advertisement. Results vary.<br><br><a href="#" style="color:#7a7060">Privacy</a><a href="#" style="color:#7a7060">Terms</a></footer>`);

// ---------------------------------------------------------------- Lead magnet page
const lead = doc('Free guide: The 10-Minute Green Morning', '--accent:#ff9f6e;--ink:#15282b;--bg:#fbf6ef', `
.hero{background:radial-gradient(900px 520px at 80% 25%,#17545d,#0e3b43 62%);color:#f3efe8;padding:0 0 60px}
.nav{display:flex;justify-content:space-between;align-items:center;height:64px;margin-bottom:18px}.nav b{font-size:22px;letter-spacing:-.05em}.nav span{font-size:13px;color:#9fc2c2}
.hg{display:grid;gap:40px;align-items:center}@media(min-width:900px){.hg{grid-template-columns:1.15fr .85fr;gap:64px}.hero{padding-bottom:84px}}
.free{display:inline-block;background:var(--accent);color:#15282b;font-weight:800;font-size:12px;letter-spacing:.14em;padding:6px 12px;border-radius:6px}
.hero h1{font-size:clamp(36px,5.4vw,62px);line-height:1.02;letter-spacing:-.04em;margin:16px 0 16px}.hero h1 em{font-style:normal;color:var(--accent)}
.hero p.l{font-size:19px;color:#c3d6d4;max-width:540px;margin-bottom:20px}
.inside{list-style:none;margin-bottom:26px}.inside li{padding:6px 0 6px 32px;position:relative;font-size:16.5px}.inside li::before{content:"✓";position:absolute;left:0;top:7px;width:22px;height:22px;border-radius:50%;background:#ff9f6e33;color:var(--accent);font-size:12px;font-weight:900;display:flex;align-items:center;justify-content:center}
.fbox{display:flex;flex-direction:column;gap:8px;background:#fff;border-radius:18px;padding:8px;max-width:540px}@media(min-width:600px){.fbox{flex-direction:row}}
.fbox input{flex:1;border:0;font:inherit;font-size:17px;padding:14px;border-radius:12px;color:#15282b;outline:none;min-width:0}.fbox .btn{width:auto;color:#15282b;box-shadow:none;white-space:nowrap}
.bad .fbox{box-shadow:0 0 0 3px #ff7a6b}.err{color:#ffb4a0;font-size:14px;min-height:22px;margin-top:8px}.priv{font-size:13px;color:#8fb0ae}
.ok{display:none;background:#fff;color:#15282b;border-radius:20px;padding:24px;max-width:540px}.ok h3{font-size:22px;letter-spacing:-.02em;margin-bottom:6px}.ok p{color:#4d5f60;margin-bottom:14px;font-size:16px}
.ok .cp{display:inline-block;border:2px dashed var(--accent);border-radius:10px;padding:6px 14px;font-weight:800;letter-spacing:.1em;margin-bottom:14px}.ok .btn{color:#15282b}
.book{perspective:1400px;display:flex;justify-content:center}.book>div{position:relative;width:min(320px,78%);transform:rotateY(-16deg) rotateX(3deg);box-shadow:30px 40px 60px -20px #0009;border-radius:4px}
.book>div::after{content:"";position:absolute;top:6px;bottom:6px;right:-12px;width:12px;background:repeating-linear-gradient(#fff 0 2px,#e5ddcf 2px 3px);transform:skewY(-30deg) translateY(-3px);border-radius:0 3px 3px 0}
.badge{position:absolute;top:-16px;right:-18px;width:86px;height:86px;border-radius:50%;background:var(--accent);color:#15282b;display:flex;align-items:center;justify-content:center;text-align:center;font-weight:900;font-size:14px;line-height:1.05;transform:rotate(10deg);z-index:2}
.sec{padding:66px 0}.sec h2{font-size:clamp(28px,4vw,42px);line-height:1.08;letter-spacing:-.035em;margin:8px 0 14px}.lede{font-size:18px;color:#5b6b6c;max-width:620px}.eyebrow{color:#c4643a}
.two{display:grid;gap:30px;margin-top:28px}@media(min-width:900px){.two{grid-template-columns:1.2fr 1fr;gap:56px}}
.toc li{list-style:none;display:flex;align-items:baseline;gap:10px;padding:15px 0;border-bottom:1px solid #e9e0d2;font-size:17px}.toc i{font-style:normal;font-weight:800;color:#c4643a;width:30px}.toc u{flex:1;border-bottom:2px dotted #d9cdbb;text-decoration:none;transform:translateY(-4px)}.toc em{font-style:normal;color:#8a8f86;font-size:14px}
.rv{background:#fff;border-radius:20px;padding:22px;margin-bottom:14px}.rv p{margin:8px 0;font-size:16.5px}.rv span{font-size:13px;color:#8a8f86}
.soft{background:#fff;border-radius:28px;display:grid;gap:24px;align-items:center;padding:30px 24px;border:1px solid #efe5d6}@media(min-width:900px){.soft{grid-template-columns:200px 1fr auto;padding:36px 44px;gap:40px}}
.soft h3{font-size:24px;letter-spacing:-.02em;margin-bottom:6px}.soft p{color:#5b6b6c}.soft .btn{background:#15282b;box-shadow:none;width:auto}
.again{text-align:center}.again .btn{max-width:360px;margin:20px auto 0;color:#15282b}
`, `<section class="hero"><div class="wrap">
  <div class="nav"><b>arbor</b><span>Free guide</span></div>
  <div class="hg"><div id="get">
    <span class="free">FREE 24-PAGE GUIDE</span>
    <h1>The 10-Minute <em>Green Morning</em></h1>
    <p class="l">A simple 7-day plan for people who have bought greens before and quit by Thursday. Get it free by email.</p>
    <ul class="inside"><li>The 10-second rule that makes habits stick</li><li>Five greens swaps for busy weeks</li><li>A 7-day starter plan and printable tracker</li></ul>
    <form class="lead" novalidate><div class="fbox"><input type="email" placeholder="Your email address" aria-label="Email address" autocomplete="email"><button class="btn" type="submit">Send me the guide →</button></div><div class="err" role="alert"></div><div class="priv">🔒 No spam. Unsubscribe in one click.</div></form>
    <div class="ok" role="status"><h3>It is on its way 🎉</h3><p>Check <b class="em">your inbox</b> in the next few minutes. While you wait: guide readers get 15% off their first tub of Arbor Daily Greens.</p><span class="cp">GUIDE15</span><a class="btn" href="#">Use my 15% off →</a></div>
  </div>
  <div class="book"><div><span class="badge">100%<br>FREE</span>${ebook}</div></div></div>
</div></section>
<section class="sec"><div class="wrap"><span class="eyebrow">What is inside</span><h2>24 pages, five short chapters</h2><p class="lede">Read it in one coffee. Use it for a week. No recipes that need a blender.</p>
  <div class="two"><ol class="toc"><li><i>01</i>Why morning habits fail<u></u><em>p. 3</em></li><li><i>02</i>The 10-second rule<u></u><em>p. 7</em></li><li><i>03</i>Five greens swaps for busy weeks<u></u><em>p. 11</em></li><li><i>04</i>Your 7-day starter plan<u></u><em>p. 16</em></li><li><i>05</i>Shopping list and printable tracker<u></u><em>p. 21</em></li></ol>
  <div>${rv('Short, practical, and I actually did the 7 days.', 'Verified reader')}${rv('The tracker is on my fridge. Day 12 and counting.', 'Verified reader')}</div></div>
</div></section>
<section class="sec" style="padding-top:0"><div class="wrap"><div class="soft"><div style="max-width:170px;width:100%;margin:0 auto">${pouch()}</div><div><span class="eyebrow">Want the shortcut?</span><h3>Day 1 of the plan, in one scoop</h3><p>Arbor Daily Greens dissolves in cold water and tastes like green apple. Guide readers get 15% off the first tub.</p></div><a class="btn" href="#">See Arbor Daily Greens</a></div></div></section>
<section class="sec again" style="padding-top:10px"><div class="narrow"><h2>Start with the free guide</h2><p class="lede" style="margin:0 auto">It takes ten seconds to get, and ten minutes to read.</p><a class="btn" href="#get">Get the free guide ↑</a></div></section>
<footer class="foot">We only email about Arbor. Unsubscribe anytime. © Arbor<br><br><a href="#">Privacy</a><a href="#">Terms</a></footer>
<script>(function(){var f=document.querySelector('form.lead');f.addEventListener('submit',function(e){e.preventDefault();var i=f.querySelector('input'),v=i.value.trim(),at=v.indexOf('@'),dot=v.lastIndexOf('.');var good=at>0&&dot>at+1&&dot<v.length-1&&v.indexOf(' ')<0;var er=f.querySelector('.err');if(!good){er.textContent=v?'That email does not look right. Check it and try again.':'Enter your email so we know where to send the guide.';f.classList.add('bad');i.focus();return}f.classList.remove('bad');er.textContent='';var ok=document.querySelector('.ok');ok.querySelector('.em').textContent=v;f.style.display='none';ok.style.display='block'});f.querySelector('input').addEventListener('input',function(){f.classList.remove('bad');f.querySelector('.err').textContent=''})})()</script>`);

// ---------------------------------------------------------------- Body map quiz
const AREAS = [['Head & jaw', 'Unclench: tongue to the roof of your mouth, five slow breaths.'], ['Neck', 'Slow neck tilts, five each side, breathing out as you lower.'], ['Shoulders', 'Shoulder rolls against a wall, ten back and ten forward.'], ['Chest & upper back', 'Doorway chest opener, three rounds of 20 seconds.'], ['Arms & hands', 'Wrist circles and finger stretches for 30 seconds.'], ['Lower back', 'Knees to chest on the floor for 60 seconds.'], ['Hips', 'Figure-four stretch, 30 seconds each side.'], ['Legs & knees', 'Calf and hamstring stretch on a step, 30 seconds each.'], ['Feet', 'Roll each foot over a ball for a minute.']];
const bodySvg = `<svg viewBox="0 0 240 460" xmlns="http://www.w3.org/2000/svg" role="group" aria-label="Body map">
<g class="rg" data-a="Arms &amp; hands"><rect x="50" y="108" width="24" height="132" rx="12" transform="rotate(10 62 108)"/><rect x="166" y="108" width="24" height="132" rx="12" transform="rotate(-10 178 108)"/><circle cx="38" cy="252" r="13"/><circle cx="202" cy="252" r="13"/></g>
<g class="rg" data-a="Chest &amp; upper back"><rect x="80" y="96" width="80" height="80" rx="22"/></g>
<g class="rg" data-a="Lower back"><rect x="86" y="178" width="68" height="46" rx="12"/></g>
<g class="rg" data-a="Hips"><rect x="82" y="226" width="76" height="36" rx="16"/></g>
<g class="rg" data-a="Legs &amp; knees"><rect x="86" y="264" width="31" height="150" rx="15"/><rect x="123" y="264" width="31" height="150" rx="15"/></g>
<g class="rg" data-a="Feet"><ellipse cx="98" cy="428" rx="20" ry="10"/><ellipse cx="142" cy="428" rx="20" ry="10"/></g>
<g class="rg" data-a="Shoulders"><ellipse cx="82" cy="104" rx="26" ry="14"/><ellipse cx="158" cy="104" rx="26" ry="14"/></g>
<g class="rg" data-a="Neck"><rect x="106" y="72" width="28" height="24" rx="8"/></g>
<g class="rg" data-a="Head &amp; jaw"><circle cx="120" cy="44" r="30"/></g></svg>`;
const opts = (k, list) => `<div class="ans">${list.map(([v, t, e]) => `<button data-k="${k}" data-v="${v}"><span>${e}</span>${t}</button>`).join('')}</div>`;
const bodyMap = doc('Find your evening unwind routine', '--accent:#0b84c6;--ink:#0f2a3d;--bg:#eef5fa', `
.nav{height:64px;display:flex;align-items:center;justify-content:space-between}.nav b{font-size:22px;letter-spacing:-.05em}.nav span{font-size:13px;color:#5d7486}
.shell{display:grid;gap:18px;padding-bottom:50px}@media(min-width:900px){.shell{grid-template-columns:400px 1fr;gap:28px;align-items:start;padding-bottom:70px}}
.map{background:linear-gradient(170deg,#dcecf7,#c8e0f0);border-radius:28px;padding:20px;text-align:center;position:relative}@media(min-width:900px){.map{position:sticky;top:16px;padding:28px}}
.map .mh{font-weight:800;font-size:14px;letter-spacing:.08em;text-transform:uppercase;color:#3f6b88}.map svg{max-height:240px;margin:10px auto}@media(min-width:900px){.map svg{max-height:470px}}
.rg{fill:#fff;stroke:#c8e0f0;stroke-width:3;cursor:pointer;transition:fill .2s}.rg:hover{fill:#bfe0f5}.rg.on{fill:#ff7b54}
.sel{font-size:14px;color:#3f6b88;min-height:22px}.sel b{color:#ff7b54}
.panel{background:#fff;border-radius:28px;padding:26px 22px 30px;box-shadow:0 30px 60px -40px #0f2a3d55;min-height:540px}@media(min-width:900px){.panel{padding:40px 48px}}
.top{display:flex;align-items:center;gap:14px;margin-bottom:28px;font-size:13px;color:#5d7486;font-weight:700}
.back{background:none;border:0;font:inherit;font-weight:700;color:#0f2a3d;cursor:pointer;padding:6px 0}.prog{flex:1;height:6px;border-radius:9px;background:#e3eef6;overflow:hidden}.prog i{display:block;height:100%;width:0;background:var(--accent);transition:width .3s}
.step{display:none}.step.on{display:block;animation:in .3s}@keyframes in{from{opacity:0;transform:translateY(8px)}}
.step h1{font-size:clamp(32px,4.4vw,50px);line-height:1.04;letter-spacing:-.04em;margin:12px 0 14px}.step .l{font-size:18px;color:#4d6577;margin-bottom:22px;max-width:520px}
.feat{display:flex;gap:8px 20px;flex-wrap:wrap;font-size:14.5px;color:#4d6577;margin-top:18px}
.q{font-size:clamp(24px,3.2vw,34px);line-height:1.15;letter-spacing:-.03em;font-weight:800;margin-bottom:8px}.hint{color:#5d7486;margin-bottom:20px}
.chips{display:flex;flex-wrap:wrap;gap:8px;margin-bottom:22px}.chips button{font:inherit;font-size:15px;border:2px solid #d6e6f1;background:#fff;border-radius:999px;padding:9px 16px;cursor:pointer}.chips button.on{background:#ff7b54;border-color:#ff7b54;color:#fff}
.btn:disabled{opacity:.4;cursor:not-allowed;transform:none}
.ans{display:grid;gap:10px}@media(min-width:700px){.ans{grid-template-columns:1fr 1fr}}
.ans button{font:inherit;font-size:16.5px;text-align:left;padding:18px;border-radius:16px;border:2px solid #e1ecf4;background:#fff;cursor:pointer;display:flex;align-items:center;gap:12px}.ans button:hover{border-color:var(--accent);background:#f5fbff}
.ans button span{width:36px;height:36px;border-radius:10px;background:#eef5fa;display:flex;align-items:center;justify-content:center;font-size:18px;flex-shrink:0}
.scale{display:grid;grid-template-columns:repeat(5,1fr);gap:8px}.scale button{font:inherit;border:2px solid #e1ecf4;background:#fff;border-radius:16px;padding:18px 4px;cursor:pointer;font-size:24px;font-weight:800}.scale button:hover{border-color:var(--accent)}
.scale button small{display:block;font-size:11.5px;font-weight:600;color:#5d7486;margin-top:4px}
.res h2{font-size:clamp(28px,3.6vw,40px);letter-spacing:-.035em;line-height:1.08;margin:8px 0 10px}.tags{display:flex;flex-wrap:wrap;gap:6px;margin:10px 0 18px}.tags span{background:#fff0ea;color:#c4502c;border-radius:999px;padding:5px 12px;font-size:13.5px;font-weight:700}
.rt{counter-reset:r;list-style:none;margin:0 0 22px}.rt li{position:relative;padding:12px 0 12px 46px;border-top:1px solid #eef3f7;font-size:16px}.rt li::before{counter-increment:r;content:counter(r);position:absolute;left:0;top:11px;width:30px;height:30px;border-radius:50%;background:var(--accent);color:#fff;font-weight:800;font-size:14px;display:flex;align-items:center;justify-content:center}
.when{background:#eef5fa;border-radius:14px;padding:12px 16px;font-size:15px;margin-bottom:20px}
.prod{display:grid;grid-template-columns:110px 1fr;gap:18px;align-items:center;background:#0f2a3d;color:#fff;border-radius:22px;padding:20px}.prod b{font-size:18px}.prod p{font-size:14.5px;color:#a9c3d6;margin:4px 0 12px}.prod .btn{padding:14px 18px;font-size:16px}
.note{font-size:12.5px;color:#7b8d9a;margin-top:16px}
`, `<header class="nav wrap"><b>arbor</b><span>Unwind routine finder</span></header>
<main class="wrap shell">
  <aside class="map"><div class="mh">Tap where you feel it</div>${bodySvg}<div class="sel" id="sel">Tap the body to choose areas</div></aside>
  <section class="panel">
    <div class="top"><button class="back" id="back" style="visibility:hidden">← Back</button><div class="prog"><i id="bar"></i></div><span id="cnt">2 min</span></div>
    <div class="step on" data-step="0"><span class="eyebrow">Body map quiz</span><h1>Where does the day settle in your body?</h1><p class="l">Tap the spots that feel tight by evening, answer three quick questions, and get a 5 to 10 minute unwind routine built around them.</p><button class="btn" style="max-width:340px" data-go="1">Start with the body map →</button><div class="feat"><span>✓ 4 questions</span><span>✓ Personal routine</span><span>✓ No email needed</span></div></div>
    <div class="step" data-step="1"><div class="q">Where do you feel it at the end of the day?</div><p class="hint">Tap the body map or pick from the list. Choose as many as you like.</p><div class="chips">${AREAS.map(([a]) => `<button data-a="${a.replace('&', '&amp;')}">${a.replace('&', '&amp;')}</button>`).join('')}</div><button class="btn" id="cont" style="max-width:300px" data-go="2" disabled>Continue →</button></div>
    <div class="step" data-step="2"><div class="q">When do you notice it most?</div><p class="hint">Pick the closest one.</p>${opts('when', [['morning', 'Right after I wake up', '🌅'], ['sit', 'After a long day sitting', '💻'], ['workout', 'After a workout', '🏃'], ['night', 'When I lie down at night', '🌙']])}</div>
    <div class="step" data-step="3"><div class="q">On a typical day, how strong is it?</div><p class="hint">1 is barely there, 5 is hard to ignore.</p><div class="scale">${[1, 2, 3, 4, 5].map((n) => `<button data-k="level" data-v="${n}">${n}<small>${['Barely', 'Mild', 'Noticeable', 'Strong', 'Hard to ignore'][n - 1]}</small></button>`).join('')}</div></div>
    <div class="step" data-step="4"><div class="q">What do you do about it now?</div><p class="hint">No wrong answers.</p>${opts('now', [['stretch', 'Stretch now and then', '🙆'], ['bath', 'Hot shower or bath', '🛁'], ['roller', 'Foam roller or massage tool', '🧘'], ['none', 'Nothing yet', '🤷']])}</div>
    <div class="step res" data-step="5"><span class="eyebrow">Your routine</span><h2 id="rt">Your unwind routine</h2><div class="tags" id="tags"></div><div class="when" id="when"></div><ol class="rt" id="steps"></ol>
      <div class="prod"><div>${jar()}</div><div><b>Arbor Unwind Balm</b><p>A warming balm for step one of your routine. $34 · free shipping · 30-day guarantee.</p><a class="btn" href="#">Get my routine kit →</a></div></div>
      <p class="note">This is a routine suggestion, not medical advice. If discomfort is strong, lasting, or follows an injury, talk to a health professional.</p></div>
  </section>
</main>
<footer class="foot">© Arbor<br><br><a href="#">Privacy</a><a href="#">Terms</a></footer>
<script>(function(){var R=${JSON.stringify(Object.fromEntries(AREAS))};var WHEN={morning:'Best time: right after you get up, before the day starts.',sit:'Best time: as soon as you finish work for the day.',workout:'Best time: after training, once you have cooled down.',night:'Best time: in the half hour before bed.'};
var sel=[],A={},hist=[0],N=5;var $=function(s){return document.querySelector(s)},$$=function(s){return Array.prototype.slice.call(document.querySelectorAll(s))};
function show(n){$$('.step').forEach(function(s){s.classList.toggle('on',+s.dataset.step===n)});$('#bar').style.width=(n/N*100)+'%';$('#back').style.visibility=n>0?'visible':'hidden';$('#cnt').textContent=n===0?'2 min':n<N?n+' / 4':'Done';if(n===N)result();window.scrollTo({top:0,behavior:'smooth'})}
function go(n){hist.push(n);show(n)}
$('#back').onclick=function(){if(hist.length>1){hist.pop();show(hist[hist.length-1])}};
function paint(){$$('.rg,.chips button').forEach(function(g){g.classList.toggle('on',sel.indexOf(g.dataset.a)>-1)});$('#sel').innerHTML=sel.length?'<b>'+sel.length+' selected:</b> '+sel.join(' · '):'Tap the body to choose areas';$('#cont').disabled=!sel.length}
function toggle(a){var i=sel.indexOf(a);if(i<0)sel.push(a);else sel.splice(i,1);paint();if(hist[hist.length-1]===0)go(1)}
$$('.rg,.chips button').forEach(function(g){g.addEventListener('click',function(){toggle(g.dataset.a)})});
$$('[data-go]').forEach(function(b){b.addEventListener('click',function(){go(+b.dataset.go)})});
$$('[data-k]').forEach(function(b){b.addEventListener('click',function(){A[b.dataset.k]=b.dataset.v;go(+b.closest('.step').dataset.step+1)})});
function list(a){return a.length<2?a.join(''):a.slice(0,-1).join(', ')+' and '+a[a.length-1]}
function result(){var m=+A.level>=4?10:5;$('#rt').textContent='Your '+m+'-minute unwind routine';$('#tags').innerHTML=sel.map(function(a){return '<span>'+a+'</span>'}).join('');$('#when').textContent=WHEN[A.when]+(A.now==='bath'?' Do it straight after your shower, while you are warm.':'');
var st=['<b>Warm the spot.</b> Massage a little Arbor Unwind Balm into your '+list(sel).toLowerCase()+' for 60 seconds.'].concat(sel.slice(0,4).map(function(a){return '<b>'+a+'.</b> '+R[a]})).concat(['<b>Switch off.</b> Lights low, phone away, five slow breaths.']);$('#steps').innerHTML=st.map(function(s){return '<li>'+s+'</li>'}).join('')}})()</script>`);

// ---------------------------------------------------------------- Cause score quiz
const CAUSES = [['sleep', 'Sleep'], ['fuel', 'Fuel (food & greens)'], ['water', 'Hydration'], ['move', 'Movement'], ['stress', 'Screens & stress']];
const CQ = [
  { t: 'range', c: 'sleep', q: 'How many hours do you sleep on a work night?', min: 4, max: 9, step: 0.5, v: 7, unit: 'hours' },
  { t: 'scale', c: 'sleep', q: 'I wake up feeling rested.', rev: true },
  { t: 'scale', c: 'fuel', q: 'Breakfast is coffee, or something quick eaten standing up.' },
  { t: 'scale', c: 'fuel', q: 'Vegetables show up in fewer than two meals a day.' },
  { t: 'range', c: 'water', q: 'How many glasses of water do you drink on a normal day?', min: 0, max: 10, step: 1, v: 4, unit: 'glasses' },
  { t: 'scale', c: 'move', q: 'I sit for three hours or more without getting up.' },
  { t: 'scale', c: 'stress', q: 'I check my phone in the first ten minutes after waking.' },
  { t: 'scale', c: 'stress', q: 'Afternoons feel rushed or tense.' },
];
const causeScore = doc('What is draining your afternoons?', '--accent:#d97706;--ink:#1f1a14;--bg:#fffaf1', `
.nav{height:64px;display:flex;align-items:center;justify-content:space-between}.nav b{font-size:22px;letter-spacing:-.05em}.nav span{font-size:13px;color:#8b7d6b}
.shell{display:grid;gap:20px;padding-bottom:60px}@media(min-width:900px){.shell{grid-template-columns:1.35fr 1fr;gap:28px;align-items:start}}
.card{background:#fff;border-radius:28px;padding:26px 22px 30px;box-shadow:0 30px 60px -40px #7a4a0a55;min-height:520px}@media(min-width:900px){.card{padding:42px 48px}}
.top{display:flex;align-items:center;gap:14px;margin-bottom:26px;font-size:13px;color:#8b7d6b;font-weight:700}.back{background:none;border:0;font:inherit;font-weight:700;cursor:pointer;color:var(--ink)}
.prog{flex:1;height:6px;border-radius:9px;background:#f4ead9;overflow:hidden}.prog i{display:block;height:100%;width:0;background:var(--accent);transition:width .3s}
.step{display:none}.step.on{display:block;animation:in .3s}@keyframes in{from{opacity:0;transform:translateY(8px)}}
.step h1{font-size:clamp(32px,4.4vw,52px);line-height:1.03;letter-spacing:-.04em;margin:12px 0 14px}.step .l{font-size:18px;color:#6b5f50;margin-bottom:22px}
.causes{display:flex;flex-wrap:wrap;gap:8px;margin:0 0 24px}.causes span{background:#fdf2e0;color:#92560a;border-radius:999px;padding:6px 12px;font-size:13.5px;font-weight:700}
.qn{font-size:12.5px;font-weight:800;letter-spacing:.1em;text-transform:uppercase;color:var(--accent)}.q{font-size:clamp(24px,3.2vw,34px);line-height:1.15;letter-spacing:-.03em;font-weight:800;margin:8px 0 26px}
.scale{display:grid;grid-template-columns:repeat(5,1fr);gap:8px}.scale button{font:inherit;font-size:14px;font-weight:700;border:2px solid #f0e4d2;background:#fff;border-radius:14px;padding:16px 2px;cursor:pointer}.scale button:hover{border-color:var(--accent);background:#fffaf1}
.scale button i{display:block;margin:0 auto 8px;border-radius:50%;background:#f4ead9;border:2px solid #e8d6bb}.scale button:nth-child(1) i{width:14px;height:14px}.scale button:nth-child(2) i{width:18px;height:18px}.scale button:nth-child(3) i{width:22px;height:22px}.scale button:nth-child(4) i{width:26px;height:26px}.scale button:nth-child(5) i{width:30px;height:30px}
.rng{background:#fffaf1;border-radius:20px;padding:24px 20px;margin-bottom:20px}.rng output{display:block;font-size:48px;font-weight:900;letter-spacing:-.04em;text-align:center}.rng output small{font-size:16px;color:#8b7d6b;font-weight:600;letter-spacing:0;margin-left:6px}
.rng input{width:100%;accent-color:var(--accent);height:28px}.rng .ends{display:flex;justify-content:space-between;font-size:13px;color:#8b7d6b}
.side{background:#1f1a14;color:#fff;border-radius:28px;padding:28px 24px;display:none}@media(min-width:900px){.side{display:block;position:sticky;top:16px;padding:34px}}
.side h3{font-size:20px;letter-spacing:-.02em}.side p{color:#b5a893;font-size:14.5px;margin:4px 0 22px}
.bars .b{margin-bottom:16px}.bars .b div{display:flex;justify-content:space-between;font-size:14.5px;margin-bottom:6px}.bars .b em{font-style:normal;font-weight:800;font-variant-numeric:tabular-nums}
.bars .t{height:12px;border-radius:9px;background:#ffffff1a;overflow:hidden}.bars .t i{display:block;height:100%;width:0;border-radius:9px;background:linear-gradient(90deg,#fbbf24,#ea580c);transition:width .5s}
.bars.lt .t{background:#f4ead9}.bars.lt .b div{color:var(--ink)}
.mb{margin:6px 0 20px}@media(min-width:900px){.mb{display:none}}
.res h2{font-size:clamp(28px,3.6vw,42px);letter-spacing:-.035em;line-height:1.06;margin:8px 0 10px}.res .l{font-size:17px}
.plan{list-style:none;margin:0 0 22px}.plan li{display:grid;grid-template-columns:auto 1fr;gap:14px;padding:14px 0;border-top:1px solid #f4ead9;font-size:16px}.plan li i{font-style:normal;font-size:12px;font-weight:800;background:#1f1a14;color:#fbbf24;border-radius:8px;padding:4px 8px;height:fit-content;white-space:nowrap}
.prod{display:grid;grid-template-columns:96px 1fr;gap:18px;align-items:center;background:#fdf2e0;border-radius:22px;padding:18px 20px}.prod b{font-size:17px}.prod p{font-size:14.5px;color:#6b5f50;margin:2px 0 12px}.prod .btn{padding:14px;font-size:16px}
.note{font-size:12.5px;color:#9a8d7b;margin-top:16px}
`, `<header class="nav wrap"><b>arbor</b><span>Afternoon energy check</span></header>
<main class="wrap shell">
  <section class="card">
    <div class="top"><button class="back" id="back" style="visibility:hidden">← Back</button><div class="prog"><i id="bar"></i></div><span id="cnt">2 min</span></div>
    <div class="step on" data-step="0"><span class="eyebrow">Cause score quiz</span><h1>What is really draining your afternoons?</h1><p class="l">Eight quick questions score the five everyday causes of the 3pm slump. Then we build a plan around your top two.</p><div class="causes">${CAUSES.map(([, l]) => `<span>${l.replace('&', '&amp;')}</span>`).join('')}</div><button class="btn" style="max-width:320px" data-go="1">Score my causes →</button></div>
    ${CQ.map((q, i) => `<div class="step" data-step="${i + 1}"><div class="qn">Question ${i + 1} of ${CQ.length}</div><div class="q">${q.q}</div>${q.t === 'scale'
    ? `<div class="scale">${['Never', 'Rarely', 'Sometimes', 'Often', 'Always'].map((l, j) => `<button data-q="${i}" data-v="${q.rev ? 100 - j * 25 : j * 25}"><i></i>${l}</button>`).join('')}</div>`
    : `<div class="rng"><output id="o${i}">${q.v}<small>${q.unit}</small></output><input type="range" id="r${i}" min="${q.min}" max="${q.max}" step="${q.step}" value="${q.v}" data-unit="${q.unit}" aria-label="${q.unit}"><div class="ends"><span>${q.min}</span><span>${q.max}${q.c === 'water' ? '+' : ''}</span></div></div><button class="btn" style="max-width:260px" data-r="${i}">Next →</button>`}</div>`).join('\n    ')}
    <div class="step res" data-step="${CQ.length + 1}"><span class="eyebrow">Your result</span><h2 id="top">Your top driver</h2><p class="l" id="topd"></p><div class="bars lt mb" id="mbars"></div><h3 style="font-size:19px;margin-bottom:6px">Your plan, in order</h3><ul class="plan" id="plan"></ul>
      <div class="prod"><div>${pouch('#d97706', '#92400e')}</div><div><b>Arbor Daily Greens</b><p>Covers the Fuel step in ten seconds: one scoop in cold water. $49 · 30-day guarantee.</p><a class="btn" href="#">Start my plan →</a></div></div>
      <p class="note">Scores reflect everyday habits only. This is not medical advice.</p></div>
  </section>
  <aside class="side"><h3 id="sh">Your cause scores</h3><p id="sp">Fills in live as you answer. Higher means a bigger drain.</p><div class="bars" id="bars"></div></aside>
</main>
<footer class="foot">© Arbor<br><br><a href="#">Privacy</a><a href="#">Terms</a></footer>
<script>(function(){var C=${JSON.stringify(CAUSES)},Q=${JSON.stringify(CQ.map((q) => q.c))},N=Q.length+1,A={},hist=[0];
var TIP={sleep:'Set a wind-down alarm 30 minutes before bed and charge your phone outside the bedroom.',fuel:'Start the day with one scoop of Arbor Daily Greens in cold water, before the coffee.',water:'Fill a 1-litre bottle at breakfast and aim to finish it by 3pm.',move:'Stand up every hour: a 3-minute walk, the stairs or a stretch.',stress:'Keep the first 15 minutes of the day phone-free.'};
var DESC={sleep:'Short or broken nights leave less in the tank by mid-afternoon.',fuel:'A quick or skipped breakfast and few greens make for a bumpy afternoon.',water:'Most people drink less than they think, and notice it around 3pm.',move:'Long stretches of sitting make afternoons feel heavier.',stress:'Starting the day on the phone sets a rushed pace that lasts.'};
var $=function(s){return document.querySelector(s)},$$=function(s){return Array.prototype.slice.call(document.querySelectorAll(s))};
function scores(){var s={};C.forEach(function(c){var v=[];Q.forEach(function(q,i){if(q===c[0]&&A[i]!=null)v.push(A[i])});s[c[0]]=v.length?Math.round(v.reduce(function(a,b){return a+b},0)/v.length):null});return s}
function bars(s,order){return order.map(function(c){var v=s[c[0]];return '<div class="b"><div><span>'+c[1]+'</span><em>'+(v==null?'–':v)+'</em></div><div class="t"><i style="width:'+(v||0)+'%"></i></div></div>'}).join('')}
function paint(){var s=scores();$('#bars').innerHTML=bars(s,C)}
function show(n){$$('.step').forEach(function(x){x.classList.toggle('on',+x.dataset.step===n)});$('#bar').style.width=(n/N*100)+'%';$('#back').style.visibility=n>0?'visible':'hidden';$('#cnt').textContent=n===0?'2 min':n<N?n+' / '+(N-1):'Done';if(n===N)result();else{$('#sh').textContent='Your cause scores';paint()}}
function go(n){hist.push(n);show(n)}
$('#back').onclick=function(){if(hist.length>1){hist.pop();show(hist[hist.length-1])}};
$$('[data-go]').forEach(function(b){b.onclick=function(){go(+b.dataset.go)}});
$$('.scale button').forEach(function(b){b.onclick=function(){A[+b.dataset.q]=+b.dataset.v;go(+b.dataset.q+2)}});
function rv(i){var el=$('#r'+i),v=+el.value;return Q[i]==='sleep'?Math.round(Math.max(0,Math.min(1,(8.5-v)/4))*100):Math.round(Math.max(0,Math.min(1,(8-v)/8))*100)}
$$('input[type=range]').forEach(function(el){var i=+el.id.slice(1);el.oninput=function(){$('#o'+i).innerHTML=el.value+'<small>'+el.dataset.unit+'</small>';A[i]=rv(i);paint()}});
$$('[data-r]').forEach(function(b){b.onclick=function(){var i=+b.dataset.r;A[i]=rv(i);go(i+2)}});
function result(){var s=scores(),o=C.slice().sort(function(a,b){return (s[b[0]]||0)-(s[a[0]]||0)});$('#bars').innerHTML=bars(s,o);$('#mbars').innerHTML=bars(s,o);$('#sh').textContent='Final scores';$('#sp').textContent='Sorted from biggest drain to smallest.';
$('#top').textContent='Your top driver: '+o[0][1].split(' (')[0];$('#topd').textContent=DESC[o[0][0]]+' Your second biggest is '+o[1][1].split(' (')[0].toLowerCase()+'.';
var p=o.slice(0,3).map(function(c){return c[0]});if(p.indexOf('fuel')<0)p.push('fuel');$('#plan').innerHTML=p.map(function(c,i){return '<li><i>'+(i<3?'Week '+(i+1):'Bonus')+'</i><span>'+TIP[c]+'</span></li>'}).join('')}
paint()})()</script>`);

// ---------------------------------------------------------------- Chat consultation quiz
const chat = doc('Chat with an Arbor routine guide', '--accent:#4f46e5;--ink:#161a2e;--bg:#eceef8', `
.nav{height:64px;display:flex;align-items:center;justify-content:space-between}.nav b{font-size:22px;letter-spacing:-.05em}.nav span{font-size:13px;color:#646a85}
.shell{display:grid;gap:26px;padding-bottom:60px;align-items:center}@media(min-width:900px){.shell{grid-template-columns:1fr 460px;gap:70px;padding:10px 20px 80px}}
.intro h1{font-size:clamp(32px,4.8vw,58px);line-height:1.02;letter-spacing:-.045em;margin:14px 0 16px}.intro h1 em{font-style:normal;color:var(--accent)}.intro p{font-size:19px;color:#535a78;max-width:500px}
.pts{list-style:none;margin:22px 0}.pts li{display:flex;gap:12px;align-items:center;padding:8px 0;font-size:16.5px}.pts li i{font-style:normal;width:34px;height:34px;border-radius:10px;background:#fff;display:flex;align-items:center;justify-content:center;box-shadow:0 4px 14px -6px #4f46e544}
.small{font-size:13px;color:#7d829c}
@media(max-width:899px){.intro p,.pts{display:none}.intro h1{font-size:28px;margin:6px 0 0}}
.win{background:#fff;border-radius:28px;overflow:hidden;box-shadow:0 40px 80px -40px #2a2580aa;display:flex;flex-direction:column;height:640px}@media(max-width:899px){.win{height:calc(100vh - 150px);min-height:520px}}
.wh{display:flex;align-items:center;gap:12px;padding:14px 16px;border-bottom:1px solid #eef0f6}.av{width:42px;height:42px;border-radius:50%;background:linear-gradient(135deg,#8b5cf6,#4f46e5);color:#fff;font-weight:800;display:flex;align-items:center;justify-content:center;font-size:15px;flex-shrink:0}
.wh b{display:block;font-size:16px}.wh small{font-size:12.5px;color:#22a06b}.undo{margin-left:auto;background:#f2f3f9;border:0;border-radius:999px;font:inherit;font-size:13px;font-weight:700;padding:7px 12px;cursor:pointer;color:#3c4160}.undo:disabled{opacity:.35;cursor:default}
.pg{height:3px;background:#eef0f6}.pg i{display:block;height:100%;width:0;background:var(--accent);transition:width .3s}
.body{flex:1;overflow-y:auto;padding:18px 16px;display:flex;flex-direction:column;gap:8px;background:#f7f8fc}
.b{flex-shrink:0;max-width:82%;padding:11px 15px;border-radius:18px;font-size:15.5px;line-height:1.45;animation:pop .25s}@keyframes pop{from{opacity:0;transform:translateY(6px)}}
.bot{background:#fff;align-self:flex-start;border-bottom-left-radius:6px;box-shadow:0 1px 2px #0000000d}.me{background:var(--accent);color:#fff;align-self:flex-end;border-bottom-right-radius:6px}
.typing{display:flex;gap:4px;padding:14px 16px}.typing i{width:7px;height:7px;border-radius:50%;background:#a3a8c3;animation:blink 1s infinite}.typing i:nth-child(2){animation-delay:.15s}.typing i:nth-child(3){animation-delay:.3s}@keyframes blink{50%{opacity:.25;transform:translateY(-2px)}}
.card{max-width:92%;padding:0;overflow:hidden}.card .ch{background:linear-gradient(135deg,#4f46e5,#7c3aed);color:#fff;padding:16px 18px}.card .ch small{font-size:11.5px;font-weight:800;letter-spacing:.12em;opacity:.8}.card .ch b{display:block;font-size:20px;letter-spacing:-.02em}
.card ul{list-style:none;padding:10px 18px}.card li{padding:7px 0;border-bottom:1px solid #f0f1f7;font-size:14.5px}.card li:last-child{border:0}
.card .pr{display:flex;gap:12px;align-items:center;padding:4px 18px 16px}.card .pr>div:first-child{width:62px;flex-shrink:0}.card .pr b{font-size:15px}.card .pr span{display:block;font-size:13px;color:#646a85}
.card .btn{margin:0 18px 12px;width:calc(100% - 36px);padding:14px;font-size:16px}.card .nt{font-size:11.5px;color:#8a8fa8;padding:0 18px 14px}
.chips{display:flex;flex-wrap:wrap;gap:8px;padding:12px 14px 16px;border-top:1px solid #eef0f6;justify-content:flex-end;min-height:66px}
.chips button{font:inherit;font-size:14.5px;border:2px solid var(--accent);color:var(--accent);background:#fff;border-radius:999px;padding:8px 15px;cursor:pointer;font-weight:600}.chips button:hover{background:var(--accent);color:#fff}
`, `<header class="nav wrap"><b>arbor</b><span>Free routine consultation</span></header>
<main class="wrap shell">
  <div class="intro"><span class="eyebrow">2-minute chat · no email needed</span><h1>Not sure where to start? <em>Ask the guide.</em></h1><p>Answer four quick questions in the chat and get a morning routine that fits the way your day actually goes.</p>
    <ul class="pts"><li><i>💬</i>Four questions, tap to answer</li><li><i>🧭</i>A routine matched to your mornings</li><li><i>🎁</i>A starter offer at the end</li></ul><p class="small">The guide gives everyday routine suggestions, not medical advice.</p></div>
  <div class="win"><div class="wh"><div class="av">AG</div><div><b>Arbor Guide</b><small>● Online · replies instantly</small></div><button class="undo" id="undo" disabled>Undo</button></div><div class="pg"><i id="bar"></i></div>
    <div class="body" id="body"><div class="b bot">Hi there 👋 I’m the Arbor routine guide.</div><div class="b bot">Four quick questions, then I’ll suggest a routine that fits your day. Ready?</div></div>
    <div class="chips" id="chips"><button>Let’s go 👍</button></div></div>
</main>
<footer class="foot">© Arbor<br><br><a href="#">Privacy</a><a href="#">Terms</a></footer>
<script>(function(){var Q=[{m:['Hi there 👋 I’m the Arbor routine guide.','Four quick questions, then I’ll suggest a routine that fits your day. Ready?'],c:['Let’s go 👍']},
{m:['Great. What would you most like to change?'],c:['More steady energy','Eat more greens','A calmer morning','Fewer 3pm snacks']},
{m:['Got it. What does breakfast usually look like?'],c:['Just coffee','Something quick on the go','A proper sit-down meal','I skip it']},
{m:['When could a 10-second habit fit in?'],c:['Right when I wake up','With breakfast','At my desk mid-morning','After the gym']},
{m:['Last one. How do you feel about the taste of greens?'],c:['Love them','Fine if it’s mild','Honestly, not a fan']}];
var NAME={'More steady energy':'The Steady Morning','Eat more greens':'The Easy Greens Start','A calmer morning':'The Slow-Start Ritual','Fewer 3pm snacks':'The Afternoon Anchor'};
var A=[],gen=0,body=document.getElementById('body'),chips=document.getElementById('chips');
function bub(t,cls,html){var d=document.createElement('div');d.className='b '+cls;if(html)d.innerHTML=t;else d.textContent=t;body.appendChild(d);body.scrollTop=body.scrollHeight;return d}
function say(ms,done,instant){var g=gen,i=0;if(instant){ms.forEach(function(m){bub(m,'bot')});done();return}(function next(){if(g!==gen)return;if(i>=ms.length)return done();var t=bub('<i></i><i></i><i></i>','bot typing',true);setTimeout(function(){if(g!==gen)return;t.remove();bub(ms[i++],'bot');setTimeout(next,200)},750)})()}
function set(list,fn){chips.innerHTML='';list.forEach(function(c){var b=document.createElement('button');b.textContent=c;b.onclick=function(){fn(c)};chips.appendChild(b)})}
function prog(){document.getElementById('bar').style.width=(Math.max(0,A.length-1)/(Q.length-1)*100)+'%';document.getElementById('undo').disabled=!A.length}
function ask(i,instant){chips.innerHTML='';say(Q[i].m,function(){set(Q[i].c,function(c){chips.innerHTML='';A.push(c);bub(c,'me');prog();next(false)})},instant)}
function next(instant){if(A.length<Q.length)ask(A.length,instant);else finish(instant)}
function card(){var g=A[1],bf=A[2],w=A[3],ta=A[4];var tips=['⏰ <b>When:</b> '+w.toLowerCase(),'🥤 <b>How:</b> one scoop of Arbor in 300 ml cold water'+(ta==='Love them'?'':', with a squeeze of lemon if you like it milder'),bf==='Just coffee'||bf==='I skip it'?'☕ <b>Tip:</b> have it before the first coffee, so breakfast is never zero':'🍳 <b>Tip:</b> keep the tub next to where you make breakfast',g==='Fewer 3pm snacks'?'🕒 <b>Bonus:</b> a glass of water and a short walk at 3pm':'📅 <b>Goal:</b> 21 mornings in a row, then it runs itself'];
return '<div class="ch"><small>YOUR ROUTINE</small><b>'+NAME[g]+'</b></div><ul>'+tips.map(function(t){return '<li>'+t+'</li>'}).join('')+'</ul><div class="pr"><div>${pouch()}</div><div><b>Arbor Daily Greens · starter tub</b><span>$49 · free shipping · 30-day guarantee</span></div></div><a class="btn" href="#">Get my starter tub →</a><div class="nt">A routine suggestion, not medical advice.</div>'}
function finish(instant){say(['Thanks! Based on your answers, here’s the routine I’d start with 👇'],function(){bub(card(),'bot card',true);set(['↺ Start over'],function(){A=[];render()})},instant)}
function render(){gen++;body.innerHTML='';A.forEach(function(a,i){Q[i].m.forEach(function(m){bub(m,'bot')});bub(a,'me')});prog();next(true)}
document.getElementById('undo').onclick=function(){A.pop();render()};render()})()</script>`);

// ---------------------------------------------------------------- Discount unlock quiz
const DQ = [
  ['Energy', 'How do your afternoons usually feel?', ['Running on empty', 'Up and down', 'Mostly fine', 'Steady all day']],
  ['Greens', 'How many meals have something green in them?', ['Rarely any', 'About one a day', 'Two a day', 'Most meals']],
  ['Water', 'How much water do you drink on a normal day?', ['A glass or two', 'Three to five glasses', 'Six or seven', 'Eight or more']],
  ['Routine', 'How consistent are your mornings?', ['Different every day', 'Weekdays only', 'Mostly the same', 'Like clockwork']],
  ['Wake-up', 'How do you wake up most days?', ['Snooze, three times', 'Groggy for an hour', 'Fine after coffee', 'Ready to go']],
];
const discountUnlock = doc('Take the quiz, unlock up to 25% off', '--accent:#ff2e7e;--ink:#1b0f1f;--bg:#1b0f1f', `
body{color:#fff}
.nav{height:64px;display:flex;align-items:center;justify-content:space-between}.nav b{font-size:22px;letter-spacing:-.05em}.nav span{font-size:13px;color:#c9a8c4}
.shell{display:grid;gap:24px;padding-bottom:60px;align-items:center}@media(min-width:900px){.shell{grid-template-columns:1fr 540px;gap:64px;padding-top:20px;padding-bottom:90px}}
.pitch .eyebrow{color:#ffd23f}.pitch h1{font-size:clamp(36px,5.6vw,72px);line-height:.98;letter-spacing:-.05em;margin:14px 0 16px}.pitch h1 em{font-style:normal;color:#ffd23f}
.pitch p{font-size:18.5px;color:#d9bfd5;max-width:470px}
.meter{display:flex;align-items:center;gap:18px;margin-top:26px;background:#2a1730;border-radius:22px;padding:16px 20px;max-width:420px}.meter svg{width:92px;flex-shrink:0}.meter b{display:block;font-size:18px}.meter span{font-size:14px;color:#c9a8c4}
.ring{fill:none;stroke-width:11}.ring.bg{stroke:#ffffff1a}.ring.fg{stroke:url(#rg);stroke-linecap:round;transition:stroke-dashoffset .5s;transform:rotate(-90deg);transform-origin:50% 50%}
@media(max-width:899px){.pitch p{display:none}.pitch h1{font-size:34px}.meter{margin-top:14px;padding:12px 16px}.meter svg{width:64px}}
.card{background:#fff;color:var(--ink);border-radius:28px;padding:24px 20px 28px;box-shadow:0 40px 80px -30px #ff2e7e55;min-height:470px}@media(min-width:900px){.card{padding:36px 38px}}
.top{display:flex;align-items:center;gap:12px;margin-bottom:22px;font-size:13px;font-weight:700;color:#8a7a88}.back{background:none;border:0;font:inherit;font-weight:700;cursor:pointer;color:var(--ink)}
.prog{flex:1;display:grid;grid-template-columns:repeat(5,1fr);gap:4px}.prog i{height:6px;border-radius:9px;background:#f1e6ef}.prog i.on{background:var(--accent)}
.step{display:none}.step.on{display:block;animation:in .3s}@keyframes in{from{opacity:0;transform:translateY(8px)}}
.step h2{font-size:clamp(26px,3vw,34px);letter-spacing:-.035em;line-height:1.1;margin:8px 0 12px}.step .l{color:#6e5d6c;margin-bottom:20px}
.q{font-size:clamp(23px,2.8vw,30px);line-height:1.15;letter-spacing:-.03em;font-weight:800;margin:4px 0 20px}.plus{display:inline-block;background:#fff4c4;color:#8a6500;font-size:12px;font-weight:800;border-radius:999px;padding:4px 10px}
.ans{display:grid;grid-template-columns:1fr 1fr;gap:10px}.ans button{font:inherit;font-size:15.5px;font-weight:600;text-align:left;padding:18px 16px;border-radius:16px;border:2px solid #f1e6ef;background:#fff;cursor:pointer;min-height:84px;display:flex;flex-direction:column;justify-content:space-between;gap:8px}
.ans button:hover{border-color:var(--accent);background:#fff5f9}.ans button i{display:flex;gap:3px}.ans button i b{width:14px;height:5px;border-radius:3px;background:#f1e6ef}.ans button i b.f{background:var(--accent)}
.chart{display:block;margin:0 auto 4px;max-width:320px}.chart text{font:700 11.5px Arial,sans-serif;fill:#6e5d6c}
.low{background:#fff5f9;border-radius:14px;padding:12px 16px;font-size:15px;margin-bottom:16px}
.code{display:flex;gap:8px;align-items:center;border:2px dashed var(--accent);border-radius:16px;padding:10px 10px 10px 16px;margin-bottom:12px}.code span{flex:1;font-weight:900;font-size:22px;letter-spacing:.12em;font-variant-numeric:tabular-nums}
.code button{font:inherit;font-weight:800;font-size:14px;border:0;border-radius:10px;background:var(--ink);color:#fff;padding:11px 14px;cursor:pointer}
.res .btn{background:var(--accent)}.tmr{text-align:center;font-size:13px;color:#8a7a88;margin-top:10px}
.foot{border-color:#ffffff14;color:#8a7a88}.foot a{color:#8a7a88}
`, `<header class="nav wrap"><b>arbor</b><span>Morning check · 30 seconds</span></header>
<main class="wrap shell">
  <div class="pitch"><span class="eyebrow">5 questions · 30 seconds</span><h1>Answer 5 questions. <em>Unlock up to 25% off.</em></h1><p>Every answer unlocks another 5%. At the end you get a chart of your mornings and a code for your first tub of Arbor Daily Greens.</p>
    <div class="meter"><svg viewBox="0 0 100 100"><defs><linearGradient id="rg"><stop offset="0" stop-color="#ffd23f"/><stop offset="1" stop-color="#ff2e7e"/></linearGradient></defs><circle class="ring bg" cx="50" cy="50" r="42"/><circle class="ring fg" id="ring" cx="50" cy="50" r="42" stroke-dasharray="263.9" stroke-dashoffset="263.9"/><text x="50" y="57" text-anchor="middle" font-family="Arial" font-weight="900" font-size="22" fill="#fff" id="pct">0%</text></svg><div><b id="mt">0% unlocked</b><span id="ms">Answer the first question to start.</span></div></div></div>
  <section class="card">
    <div class="top"><button class="back" id="back" style="visibility:hidden">←</button><div class="prog" id="prog">${'<i></i>'.repeat(5)}</div><span id="cnt">0/5</span></div>
    <div class="step on" data-step="0"><span class="plus">UP TO 25% OFF</span><h2>How do your mornings really stack up?</h2><p class="l">Five quick taps. We will chart your answers and show where the easiest win is.</p><button class="btn" data-go="1">Start and unlock 5% →</button></div>
    ${DQ.map(([, q, a], i) => `<div class="step" data-step="${i + 1}"><span class="plus">+5% ON ANSWER</span><div class="q" style="margin-top:12px">${q}</div><div class="ans">${a.map((t, j) => `<button data-q="${i}" data-v="${j + 1}">${t}<i>${[1, 2, 3, 4].map((k) => `<b class="${k <= j + 1 ? 'f' : ''}"></b>`).join('')}</i></button>`).join('')}</div></div>`).join('\n    ')}
    <div class="step res" data-step="6"><span class="plus">25% UNLOCKED 🎉</span><h2>Your morning chart</h2><svg class="chart" id="chart" viewBox="0 0 320 290"></svg><div class="low" id="low"></div>
      <div class="code"><span id="cd">ARBOR-••••</span><button id="rev">Reveal my code</button></div><a class="btn" href="#">Apply 25% and shop →</a><div class="tmr" id="tmr">Your code is reserved for 15:00 once revealed.</div></div>
  </section>
</main>
<footer class="foot">Discount applies to your first order. © Arbor<br><br><a href="#">Privacy</a><a href="#">Terms</a></footer>
<script>(function(){var AX=${JSON.stringify(DQ.map((d) => d[0]))},A={},hist=[0],$=function(s){return document.querySelector(s)},$$=function(s){return Array.prototype.slice.call(document.querySelectorAll(s))};
function meter(){var n=Object.keys(A).length,p=n*5;$('#ring').style.strokeDashoffset=263.9*(1-p/25);$('#pct').textContent=p+'%';$('#mt').textContent=p+'% unlocked';$('#ms').textContent=n<5?'Answer '+(5-n)+' more to unlock '+(25-p)+'% more.':'Maximum discount unlocked.';$$('#prog i').forEach(function(x,i){x.classList.toggle('on',i<n)});$('#cnt').textContent=n+'/5'}
function show(n){$$('.step').forEach(function(x){x.classList.toggle('on',+x.dataset.step===n)});$('#back').style.visibility=n>0&&n<6?'visible':'hidden';if(n===6)chart();meter()}
function go(n){hist.push(n);show(n)}
$('#back').onclick=function(){if(hist.length>1){hist.pop();var n=hist[hist.length-1];delete A[n-1];show(n)}};
$$('[data-go]').forEach(function(b){b.onclick=function(){go(1)}});
$$('.ans button').forEach(function(b){b.onclick=function(){A[+b.dataset.q]=+b.dataset.v;go(+b.dataset.q+2)}});
function pt(i,r){var a=-Math.PI/2+i*2*Math.PI/5;return [160+r*Math.cos(a),150+r*Math.sin(a)]}
function poly(f){return AX.map(function(_,i){return pt(i,f(i)).map(function(v){return v.toFixed(1)}).join(',')}).join(' ')}
function chart(){var s='';[.25,.5,.75,1].forEach(function(k){s+='<polygon points="'+poly(function(){return 100*k})+'" fill="none" stroke="#f1e6ef" stroke-width="1.5"/>'});
AX.forEach(function(l,i){var e=pt(i,100),t=pt(i,124);s+='<line x1="160" y1="150" x2="'+e[0]+'" y2="'+e[1]+'" stroke="#f1e6ef"/><text x="'+t[0]+'" y="'+(t[1]+4)+'" text-anchor="middle">'+l+'</text>'});
s+='<polygon points="'+poly(function(i){return (A[i]||1)*25})+'" fill="#ff2e7e33" stroke="#ff2e7e" stroke-width="2.5" stroke-linejoin="round"/>';AX.forEach(function(_,i){var p=pt(i,(A[i]||1)*25);s+='<circle cx="'+p[0]+'" cy="'+p[1]+'" r="4.5" fill="#ff2e7e"/>'});$('#chart').innerHTML=s;
var lo=0;AX.forEach(function(_,i){if((A[i]||1)<(A[lo]||1))lo=i});$('#low').innerHTML='<b>Easiest win: '+AX[lo]+'.</b> '+(AX[lo]==='Greens'?'One scoop of Arbor in cold water covers it in ten seconds.':'Start there, and let a 10-second scoop of greens anchor the rest of your morning.')}
var left=900,iv=null;$('#rev').onclick=function(){var b=this;if(b.dataset.done){try{navigator.clipboard.writeText('MORNING25')}catch(e){}b.textContent='Copied ✓';return}$('#cd').textContent='MORNING25';b.textContent='Copy';b.dataset.done=1;iv=setInterval(function(){left=Math.max(0,left-1);$('#tmr').textContent='Code reserved for '+Math.floor(left/60)+':'+('0'+left%60).slice(-2);if(!left)clearInterval(iv)},1000)};meter()})()</script>`);

// ---------------------------------------------------------------- Personal summary quiz (8 slides)
const SQ = [
  ['goal', 'What would you most like from your mornings?', ['Steady energy', 'More greens in my day', 'Calmer mornings', 'Better habits overall']],
  ['block', 'What usually gets in the way?', ['No time', 'The taste', 'I forget', 'Too much hassle']],
  ['when', 'When would a new habit fit best?', ['As soon as I wake up', 'With breakfast', 'Mid-morning', 'After a workout']],
  ['flavour', 'Which flavour sounds best?', ['Fresh and fruity', 'Minty', 'As mild as possible', 'I will try anything']],
  ['days', 'How many days a week can you commit to?', ['2 to 3 days', '4 to 5 days', 'Every day']],
  ['pace', 'How would you describe your mornings now?', ['Chaotic', 'Rushed but OK', 'Pretty calm']],
];
const summary = doc('Your personal morning summary', '--accent:#ff8a3d;--ink:#f5f3ff;--bg:#0f1530', `
.nav{height:64px;display:flex;align-items:center;justify-content:space-between}.nav b{font-size:22px;letter-spacing:-.05em}.nav span{font-size:13px;color:#8f96c0}
.stage{display:grid;gap:22px;padding-bottom:50px;align-items:center}@media(min-width:900px){.stage{grid-template-columns:1fr 400px;gap:80px;padding:10px 20px 80px}}
.side h1{font-size:clamp(30px,4.6vw,56px);line-height:1.03;letter-spacing:-.045em;margin:14px 0 18px}.side h1 em{font-style:normal;background:linear-gradient(90deg,#ff8a3d,#ff3d77);-webkit-background-clip:text;background-clip:text;color:transparent}
.side .eyebrow{color:#ffb27d}
.toc{list-style:none;counter-reset:t;display:grid;grid-template-columns:1fr 1fr;gap:8px;max-width:520px}.toc li{counter-increment:t;background:#1a2147;border-radius:12px;padding:10px 12px;font-size:14.5px;color:#a7aed6;display:flex;gap:10px;transition:.2s}.toc li::before{content:"0" counter(t);font-weight:800;color:#5d669c}
.toc li.on{background:#fff;color:#0f1530}.toc li.on::before{color:var(--accent)}.toc li.done{color:#fff}
@media(max-width:899px){.toc{display:none}.side h1{font-size:26px;margin:4px 0 0}}
.phone{position:relative;width:100%;max-width:400px;margin:0 auto;height:680px;border-radius:34px;overflow:hidden;background:#161d3d;box-shadow:0 0 0 8px #1f2750,0 50px 100px -40px #000}@media(max-width:899px){.phone{height:600px}}
.step{display:none;position:absolute;inset:0;padding:22px 22px 26px;flex-direction:column}.step.on{display:flex;animation:in .3s}@keyframes in{from{opacity:0}}
.intro{background:linear-gradient(165deg,#6d4bff,#ff3d77 75%,#ff8a3d);justify-content:flex-end}
.stack{position:absolute;top:44px;left:50%;transform:translateX(-50%);width:66%;height:44%}.stack div{position:absolute;inset:0;border-radius:22px;background:#ffffff26;border:1px solid #ffffff40}.stack div:nth-child(1){transform:rotate(-9deg) translateX(-16px)}.stack div:nth-child(2){transform:rotate(6deg) translateX(14px)}
.stack div:nth-child(3){background:#fff;color:#0f1530;padding:20px;display:flex;flex-direction:column;justify-content:flex-end}.stack small{font-size:11px;font-weight:800;letter-spacing:.14em;color:var(--accent)}.stack b{font-size:22px;line-height:1.1;letter-spacing:-.03em}
.intro h2{font-size:32px;line-height:1.05;letter-spacing:-.04em;margin-bottom:10px}.intro p{color:#fff;opacity:.9;margin-bottom:18px;font-size:16px}.intro .btn{background:#fff;color:#0f1530}
.qtop{display:flex;align-items:center;gap:10px;margin-bottom:30px}.back{background:#ffffff1a;border:0;color:#fff;width:34px;height:34px;border-radius:50%;cursor:pointer;font-size:16px}
.segs{flex:1;display:flex;gap:4px}.segs i{flex:1;height:4px;border-radius:4px;background:#ffffff2e;overflow:hidden}.segs i.on{background:#fff}
.q{font-size:27px;line-height:1.12;letter-spacing:-.035em;font-weight:800;margin-bottom:auto}
.ans{display:grid;gap:9px}.ans button{font:inherit;font-size:16px;font-weight:600;text-align:left;color:#fff;background:#ffffff12;border:1.5px solid #ffffff26;border-radius:16px;padding:16px 18px;cursor:pointer}.ans button:hover{background:#fff;color:#0f1530}
.load{align-items:center;justify-content:center;text-align:center}.load .dots{display:flex;gap:8px;margin-bottom:18px}.load .dots i{width:12px;height:12px;border-radius:50%;background:var(--accent);animation:bo 1s infinite}.load .dots i:nth-child(2){animation-delay:.15s;background:#ff3d77}.load .dots i:nth-child(3){animation-delay:.3s;background:#6d4bff}@keyframes bo{50%{transform:translateY(-10px)}}
.sl{padding:0}.sl .segs{position:absolute;top:16px;left:16px;right:16px;z-index:3}
.slide{position:absolute;inset:0;padding:70px 26px 30px;display:flex;flex-direction:column;justify-content:flex-end;animation:in .35s}.slide .k{font-size:12px;font-weight:800;letter-spacing:.16em;text-transform:uppercase;opacity:.8}
.slide .n{position:absolute;top:44px;right:22px;font-size:120px;font-weight:900;line-height:1;opacity:.14;letter-spacing:-.06em}
.slide h3{font-size:38px;line-height:1.02;letter-spacing:-.045em;margin:10px 0 12px}.slide p{font-size:16.5px;opacity:.92}
.slide ol{list-style:none;counter-reset:r;margin-top:6px}.slide ol li{counter-increment:r;display:flex;gap:12px;padding:10px 0;border-top:1px solid #ffffff33;font-size:15.5px}.slide ol li::before{content:counter(r);font-weight:900}
.slide .art{width:150px;margin:0 0 6px;order:-1}.slide .btn{background:#fff;color:#0f1530;margin-top:16px;box-shadow:none}
.tap{position:absolute;top:0;bottom:0;width:35%;background:none;border:0;z-index:2;cursor:pointer}.tap.l{left:0}.tap.r{right:0}
.ctrl{display:none;align-items:center;justify-content:center;gap:18px;margin-top:16px;font-weight:700;color:#a7aed6;font-variant-numeric:tabular-nums}.ctrl button{width:44px;height:44px;border-radius:50%;border:0;background:#1f2750;color:#fff;font-size:18px;cursor:pointer}.ctrl.on{display:flex}
.foot{border-color:#ffffff14;color:#6f77a3}.foot a{color:#6f77a3}
`, `<header class="nav wrap"><b>arbor</b><span>Personal summary</span></header>
<main class="wrap stage">
  <div class="side"><span class="eyebrow">6 questions · 8-slide summary</span><h1>Your answers become <em>an 8-slide summary</em> of your mornings. Then a plan.</h1>
    <ol class="toc" id="toc"><li>Your summary</li><li>Your goal</li><li>What gets in the way</li><li>Your best window</li><li>Your taste</li><li>Your pace</li><li>Your routine</li><li>Your plan</li></ol></div>
  <div>
  <div class="phone">
    <div class="step on intro" data-step="0"><div class="stack"><div></div><div></div><div><span style="font-size:46px;margin-bottom:auto">🌅</span><small>SLIDE 01</small><b>Six answers. One clear picture.</b></div></div><h2>What do your mornings say about you?</h2><p>Answer 6 quick questions and swipe through your personal summary.</p><button class="btn" data-go="1">Start →</button></div>
    ${SQ.map(([k, q, a], i) => `<div class="step" data-step="${i + 1}"><div class="qtop"><button class="back" aria-label="Back">←</button><div class="segs">${SQ.map((_, j) => `<i class="${j <= i ? 'on' : ''}"></i>`).join('')}</div></div><div class="q">${q}</div><div class="ans">${a.map((t) => `<button data-k="${k}">${t}</button>`).join('')}</div></div>`).join('\n    ')}
    <div class="step load" data-step="7"><div class="dots"><i></i><i></i><i></i></div><b style="font-size:20px">Building your summary…</b><p style="color:#a7aed6;margin-top:6px">Reading your 6 answers</p></div>
    <div class="step sl" data-step="8"><div class="segs" id="segs">${'<i></i>'.repeat(8)}</div><div id="sl"></div><button class="tap l" aria-label="Previous slide"></button><button class="tap r" aria-label="Next slide"></button></div>
  </div>
  <div class="ctrl" id="ctrl"><button id="pv" aria-label="Previous">‹</button><span id="ct">1 / 8</span><button id="nx" aria-label="Next">›</button></div>
  </div>
</main>
<footer class="foot">Summaries describe everyday habits, not health. © Arbor<br><br><a href="#">Privacy</a><a href="#">Terms</a></footer>
<script>(function(){var A={},hist=[0],cur=0,$=function(s){return document.querySelector(s)},$$=function(s){return Array.prototype.slice.call(document.querySelectorAll(s))};
var BG=['linear-gradient(165deg,#6d4bff,#2b1a7a)','linear-gradient(165deg,#ff5f6d,#ffb36b)','linear-gradient(165deg,#0f7a6c,#27b36a)','linear-gradient(165deg,#f7971e,#ffd200)','linear-gradient(165deg,#8e2de2,#4a00e0)','linear-gradient(165deg,#fc466b,#3f5efb)','linear-gradient(165deg,#0f2027,#2c5364)','linear-gradient(165deg,#ff8a3d,#ff3d77)'];
var FIX={'No time':'Good news: the routine takes ten seconds.','The taste':'So we picked something that tastes like green apple, not grass.','I forget':'So we tie it to something you already do.','Too much hassle':'So there is no blender, no measuring, nothing to wash.'};
var START={'2 to 3 days':'Start with 3 mornings a week.','4 to 5 days':'Start with weekdays.','Every day':'Start every day, from tomorrow.'};
var PACE={'Chaotic':'A ten-second habit is the only kind that survives a chaotic morning.','Rushed but OK':'One small anchor makes a rushed morning feel more in control.','Pretty calm':'You have room for a ritual. Make it a slow one.'};
function slides(){return [['Your summary','Six answers. One clear picture of your mornings.','Tap the right side to see what they say →'],['Your goal',A.goal,'Everything that follows is built around this.'],['What gets in the way',A.block,FIX[A.block]],['Your best window',A.when,'Tie the habit to something you already do then, so it runs on autopilot.'],['Your taste',A.flavour,'Arbor tastes like green apple and mint, mild enough to drink straight.'],['Your pace',A.pace+', '+A.days.toLowerCase()+' a week',PACE[A.pace]+' '+START[A.days]],['Your routine','Three steps',null],['Your plan','Arbor Daily Greens',null]]}
function draw(){var S=slides()[cur],h='<div class="slide" style="background:'+BG[cur]+(cur===3?';color:#2a1a00':'')+'"><div class="n">0'+(cur+1)+'</div><div class="k">'+S[0]+'</div><h3>'+S[1]+'</h3>';
if(cur===6)h+='<ol><li>Scoop of Arbor in cold water, '+A.when.toLowerCase()+'</li><li>'+START[A.days]+'</li><li>Tick it off on the fridge tracker</li></ol>';
else if(cur===7)h+='<div class="art">${pouch()}</div><p>A 30-day starter tub, matched to your answers. $49 · free shipping · 30-day guarantee.</p><a class="btn" href="#" style="position:relative;z-index:4">Start my plan →</a>';else h+='<p>'+S[2]+'</p>';
$('#sl').innerHTML=h+'</div>';$$('#segs i').forEach(function(x,i){x.className=i<=cur?'on':''});$$('#toc li').forEach(function(x,i){x.className=i===cur?'on':i<cur?'done':''});$('#ct').textContent=(cur+1)+' / 8'}
function move(d){cur=Math.max(0,Math.min(7,cur+d));draw()}
function show(n){$$('.step').forEach(function(x){x.classList.toggle('on',+x.dataset.step===n)});$('#ctrl').classList.toggle('on',n===8);if(n===8){cur=0;draw()}else $$('#toc li').forEach(function(x){x.className=''})}
function go(n){hist.push(n);show(n)}
$$('[data-go]').forEach(function(b){b.onclick=function(){go(1)}});$$('.back').forEach(function(b){b.onclick=function(){if(hist.length>1){hist.pop();show(hist[hist.length-1])}}});
$$('[data-k]').forEach(function(b){b.onclick=function(){A[b.dataset.k]=b.textContent;var n=+b.closest('.step').dataset.step+1;go(n);if(n===7)setTimeout(function(){go(8)},1400)}});
$('.tap.l').onclick=function(){move(-1)};$('.tap.r').onclick=function(){move(1)};$('#pv').onclick=function(){move(-1)};$('#nx').onclick=function(){move(1)};
document.addEventListener('keydown',function(e){if(hist[hist.length-1]===8){if(e.key==='ArrowRight')move(1);if(e.key==='ArrowLeft')move(-1)}})})()</script>`);

// ---------------------------------------------------------------- Quiz that ends in a 12-week plan (answers are photos)
const PQ = [
  ['morning', 'Which looks most like your morning?', [['coffee', 'Coffee and go', '☕', '#ffe2c4,#ffb37a'], ['gym', 'Gym first', '🏋️', '#d8ecff,#9cc9ff'], ['kids', 'Kids and chaos', '🧸', '#ffe0ea,#ffa9c3'], ['slow', 'Slow and quiet', '🧘', '#e0f5e6,#a6e0b8']]],
  ['plate', 'What is on your plate most days?', [['sandwich', 'Quick sandwiches', '🥪', '#fff1c9,#ffd66b'], ['salad', 'Salads', '🥗', '#e4f6d8,#b4e293'], ['pasta', 'Pasta and comfort food', '🍝', '#ffe0d2,#ffab8a'], ['any', 'Whatever is nearby', '🍱', '#e6e4ff,#b9b3ff']]],
  ['goal', 'Pick the goal that matters most', [['energy', 'Steady energy', '⚡', '#fff3c4,#ffd23f'], ['greens', 'More greens', '🥦', '#dcf5de,#8fd99a'], ['light', 'Feeling lighter', '🌿', '#e2f4f1,#9ad8cc'], ['fit', 'Support my training', '🏃', '#dfe9ff,#9db8ff']]],
  ['move', 'How active is a normal week?', [['sit', 'Mostly sitting', '🛋️', '#efe7dd,#d6c3ac'], ['walk', 'Daily walks', '🚶', '#e1f2ff,#a6d3ff'], ['three', 'Workouts 3x a week', '🚴', '#ffe6d6,#ffb894'], ['daily', 'Training every day', '🔥', '#ffe0e0,#ff9e9e']]],
];
const profilePlan = doc('Build your profile and 12-week plan', '--accent:#f97316;--ink:#0c1a33;--bg:#fff', `
.nav{border-bottom:1px solid #eef0f4}.nav .wrap{height:62px;display:flex;align-items:center;justify-content:space-between}.nav b{font-size:22px;letter-spacing:-.05em}.nav span{font-size:13px;color:#6b7590}
.step{display:none}.step.on{display:block;animation:in .3s}@keyframes in{from{opacity:0;transform:translateY(8px)}}
.hero{display:grid;gap:30px;align-items:center;padding:30px 20px 60px}@media(min-width:900px){.hero{grid-template-columns:1fr 1.05fr;gap:60px;padding:56px 20px 80px}}
.hero h1{font-size:clamp(36px,5.4vw,64px);line-height:1.01;letter-spacing:-.05em;margin:14px 0 16px}.hero h1 em{font-style:normal;color:var(--accent)}.hero p{font-size:19px;color:#56607a;max-width:500px;margin-bottom:24px}.hero .btn{max-width:340px}
.how{display:flex;gap:8px 22px;flex-wrap:wrap;margin-top:18px;font-size:14px;color:#56607a}
.mosaic{display:grid;grid-template-columns:1fr 1fr;gap:14px}.mosaic .ph:nth-child(2){transform:translateY(26px)}.mosaic .ph:nth-child(4){transform:translateY(26px)}
.ph{position:relative;border-radius:22px;aspect-ratio:4/4.4;overflow:hidden;display:flex;align-items:center;justify-content:center}.ph::before{content:"";position:absolute;width:70%;aspect-ratio:1;border-radius:50%;background:#ffffff55;top:12%}
.ph .e{position:relative;font-size:clamp(46px,6vw,72px);margin-bottom:22%;filter:drop-shadow(0 10px 14px #0002)}.ph .t{position:absolute;left:10px;right:10px;bottom:10px;background:#fff;border-radius:12px;padding:10px 12px;font-weight:700;font-size:15px;color:var(--ink);text-align:left}
.qz{padding:26px 20px 60px;max-width:1040px;margin:0 auto}
.top{display:flex;align-items:center;gap:14px;margin-bottom:26px;font-size:13px;font-weight:700;color:#6b7590}.back{background:#f2f4f8;border:0;border-radius:999px;font:inherit;font-weight:700;padding:8px 14px;cursor:pointer;color:var(--ink)}
.prog{flex:1;height:6px;border-radius:9px;background:#f1f3f7;overflow:hidden}.prog i{display:block;height:100%;width:0;background:var(--accent);transition:width .3s}
.q{font-size:clamp(26px,3.6vw,40px);line-height:1.1;letter-spacing:-.04em;font-weight:800;margin-bottom:6px;text-align:center}.hint{text-align:center;color:#6b7590;margin-bottom:24px}
.tiles{display:grid;grid-template-columns:1fr 1fr;gap:12px}@media(min-width:900px){.tiles{grid-template-columns:repeat(4,1fr);gap:18px}}
.tiles button{border:3px solid transparent;padding:0;cursor:pointer;font:inherit;transition:transform .15s,border-color .15s}.tiles button:hover{transform:translateY(-3px);border-color:var(--accent)}
.res{padding:30px 20px 60px}
.prof{display:grid;gap:22px;background:var(--ink);color:#fff;border-radius:30px;padding:26px;align-items:center}@media(min-width:900px){.prof{grid-template-columns:auto 1fr 1.1fr;gap:36px;padding:36px 40px}}
.badge{width:110px;height:110px;border-radius:30px;background:linear-gradient(135deg,#ffb37a,#f97316);display:flex;align-items:center;justify-content:center;font-size:56px}
.prof small{font-size:12px;font-weight:800;letter-spacing:.14em;color:#ffb37a}.prof h2{font-size:clamp(28px,3.6vw,40px);letter-spacing:-.04em;line-height:1.05;margin:6px 0 8px}.prof p{color:#aab4cc;font-size:15.5px}
.traits{display:grid;grid-template-columns:1fr 1fr;gap:10px}.traits div{background:#ffffff10;border-radius:14px;padding:12px 14px}.traits span{display:block;font-size:12px;color:#8e9ab7;font-weight:700;text-transform:uppercase;letter-spacing:.08em}.traits b{font-size:15.5px}
.plan h3{font-size:clamp(26px,3.4vw,36px);letter-spacing:-.04em;margin:46px 0 6px}.plan>p{color:#56607a;margin-bottom:22px}
.phs{display:grid;gap:16px}@media(min-width:900px){.phs{grid-template-columns:repeat(3,1fr)}}
.phz{border-radius:22px;padding:18px;background:#fff7f0}.phz:nth-child(2){background:#fff1e4}.phz:nth-child(3){background:#ffe8d4}.phz h4{font-size:13px;letter-spacing:.1em;text-transform:uppercase;color:#c2560c}.phz h5{font-size:20px;letter-spacing:-.02em;margin:2px 0 12px}
.wk{display:grid;grid-template-columns:44px 1fr;gap:10px;align-items:start;background:#fff;border-radius:14px;padding:11px 12px;margin-top:8px;font-size:14.5px}.wk b{font-size:12px;background:var(--ink);color:#fff;border-radius:8px;text-align:center;padding:4px 0}
.offer{display:grid;gap:20px;align-items:center;border:2px solid var(--accent);border-radius:26px;padding:24px;margin-top:34px}@media(min-width:900px){.offer{grid-template-columns:150px 1fr 320px;padding:28px 36px;gap:34px}}
.offer h4{font-size:22px;letter-spacing:-.02em}.offer p{color:#56607a;font-size:15.5px}.offer .pp{font-size:30px;font-weight:900;letter-spacing:-.03em}.offer .pp s{font-size:16px;color:#9aa3b8;font-weight:500;margin-left:6px}
`, `<header class="nav"><div class="wrap"><b>arbor</b><span>Profile + 12-week plan</span></div></header>
<main>
  <section class="step on" data-step="0"><div class="wrap hero"><div><span class="eyebrow">4 picture questions · 1 minute</span><h1>Tap the pictures. Get <em>your profile</em> and a 12-week plan.</h1><p>No long forms. Pick the photo that looks most like your life, and we will build a week-by-week plan around it.</p><button class="btn" data-go="1">Build my profile →</button><div class="how"><span>✓ 4 questions</span><span>✓ Personal profile</span><span>✓ 12-week plan</span></div></div>
    <div class="mosaic">${PQ[0][2].map(([, t, e, g]) => `<div class="ph" style="background:linear-gradient(160deg,${g})"><span class="e">${e}</span><span class="t">${t}</span></div>`).join('')}</div></div></section>
  ${PQ.map(([k, q, a], i) => `<section class="step" data-step="${i + 1}"><div class="qz"><div class="top"><button class="back">← Back</button><div class="prog"><i style="width:${(i / PQ.length) * 100}%"></i></div><span>${i + 1} / ${PQ.length}</span></div><div class="q">${q}</div><p class="hint">Tap a picture</p><div class="tiles">${a.map(([v, t, e, g]) => `<button class="ph" data-k="${k}" data-v="${v}" data-t="${t}" data-e="${e}" style="background:linear-gradient(160deg,${g})"><span class="e">${e}</span><span class="t">${t}</span></button>`).join('')}</div></div></section>`).join('\n  ')}
  <section class="step" data-step="5"><div class="wrap res">
    <div class="top" style="max-width:none"><button class="back">← Change answers</button><div class="prog"><i style="width:100%"></i></div><span>Done</span></div>
    <div class="prof"><div class="badge" id="pe">☕</div><div><small>YOUR PROFILE</small><h2 id="pn">The Busy Starter</h2><p id="pd"></p></div><div class="traits" id="tr"></div></div>
    <div class="plan"><h3>Your 12-week plan</h3><p>One small step a week. Each phase builds on the last.</p><div class="phs" id="phs"></div></div>
    <div class="offer"><div style="max-width:130px;width:100%;margin:0 auto">${pouch()}</div><div><h4>Your 12-week supply</h4><p>3 tubs of Arbor Daily Greens, one per phase. Free shipping, 30-day guarantee.</p></div><div><div class="pp">$147<s>$177</s></div><a class="btn" href="#">Start week 1 →</a></div></div>
  </div></section>
</main>
<footer class="foot">Plans describe everyday habits and are not medical advice. © Arbor<br><br><a href="#">Privacy</a><a href="#">Terms</a></footer>
<script>(function(){var A={},hist=[0],$=function(s){return document.querySelector(s)},$$=function(s){return Array.prototype.slice.call(document.querySelectorAll(s))};
var NAME={coffee:'The Busy Starter',gym:'The Early Mover',kids:'The Juggler',slow:'The Slow Riser'},DESC={coffee:'Mornings move fast, so your habits need to take seconds, not steps.',gym:'You already have a routine. The plan rides along with it.',kids:'Everyone else comes first in the morning. This plan fits around them.',slow:'You have time for a ritual. The plan turns it into one.'};
var TRIG={coffee:'before the first coffee',gym:'in your gym bottle',kids:'while breakfast is on the table',slow:'with your first quiet minute'};
var PLATE={sandwich:'your sandwich: spinach or rocket',salad:'your salad: one new leaf',pasta:'your pasta: peas or broccoli',any:'lunch: a side salad counts'};
var MOVE={sit:'Add a 10-minute walk after lunch',walk:'Make one walk a week a brisk one',three:'Have a glass after workouts too',daily:'Keep a cold bottle in your kit bag'};
var GOAL={energy:'Have your greens before coffee, not after',greens:'Try one new vegetable this week',light:'Eat dinner a little earlier, three nights',fit:'Add a protein-rich breakfast after training'};
function plan(){var w=['One scoop '+TRIG[A.morning.v],'Same glass, same spot, every day','Add one green to '+PLATE[A.plate.v],'Check-in: count your days','Swap one snack for fruit or nuts',MOVE[A.move.v],'Prep tomorrow’s glass the night before','Check-in: what slipped? Fix one thing','Keep it going on weekends',GOAL[A.goal.v],'Add a second green meal twice a week','Check-in: keep what worked'];var P=[['Weeks 1–4','Build the habit'],['Weeks 5–8','Stack it'],['Weeks 9–12','Make it yours']];
$('#phs').innerHTML=P.map(function(p,i){return '<div class="phz"><h4>'+p[0]+'</h4><h5>'+p[1]+'</h5>'+w.slice(i*4,i*4+4).map(function(t,j){return '<div class="wk"><b>W'+(i*4+j+1)+'</b><span>'+t+'</span></div>'}).join('')+'</div>'}).join('')}
function result(){$('#pe').textContent=A.morning.e;$('#pn').textContent=NAME[A.morning.v];$('#pd').textContent=DESC[A.morning.v];$('#tr').innerHTML=[['Mornings',A.morning.t],['Plate',A.plate.t],['Goal',A.goal.t],['Movement',A.move.t]].map(function(x){return '<div><span>'+x[0]+'</span><b>'+x[1]+'</b></div>'}).join('');plan()}
function show(n){$$('.step').forEach(function(x){x.classList.toggle('on',+x.dataset.step===n)});if(n===5)result();window.scrollTo({top:0,behavior:'smooth'})}
function go(n){hist.push(n);show(n)}
$$('[data-go]').forEach(function(b){b.onclick=function(){go(1)}});$$('.back').forEach(function(b){b.onclick=function(){if(hist.length>1){hist.pop();show(hist[hist.length-1])}}});
$$('[data-k]').forEach(function(b){b.onclick=function(){A[b.dataset.k]={v:b.dataset.v,t:b.dataset.t,e:b.dataset.e};go(+b.closest('.step').dataset.step+1)}})})()</script>`);

// ---------------------------------------------------------------- Quiz to checkout
const KQ = [
  ['goal', 'What do you want from a daily greens habit?', [['Steady energy', '⚡'], ['More greens, less effort', '🥦'], ['A healthier morning routine', '🌅'], ['Fewer afternoon snacks', '🍪']]],
  ['now', 'How often do you eat greens right now?', [['Most days', '😊'], ['A few times a week', '🙂'], ['Rarely', '😬']]],
  ['who', 'Who is it for?', [['Just me', '🙋'], ['Me and a partner', '👫'], ['The whole household', '🏡']]],
  ['commit', 'How long do you want to give it?', [['Try it for a month', '🗓'], ['Give it a real go: 3 months', '📈'], ['Make it a long-term habit', '🌳']]],
];
const quizCheckout = doc('Find your routine, then choose your plan', '--accent:#1f4d3a;--ink:#1b1b18;--bg:#f6f1e8', `
.nav{background:#fff;border-bottom:1px solid #ebe4d6}.nav .wrap{height:64px;display:flex;align-items:center;justify-content:space-between;gap:16px}.nav b{font-size:22px;letter-spacing:-.05em}
.stp{display:flex;gap:6px;align-items:center;font-size:13px;color:#9a917f;font-weight:600}.stp span{display:flex;align-items:center;gap:6px}.stp span i{font-style:normal;width:22px;height:22px;border-radius:50%;border:1.5px solid #d5ccba;display:flex;align-items:center;justify-content:center;font-size:11.5px}
.stp span.on{color:var(--ink)}.stp span.on i{background:var(--accent);border-color:var(--accent);color:#fff}.stp u{width:18px;height:1.5px;background:#d5ccba;text-decoration:none}@media(max-width:700px){.stp span:not(.on) em{display:none}}.stp em{font-style:normal}
.shell{display:grid;grid-template-columns:minmax(0,1fr);gap:20px;padding-top:30px;padding-bottom:60px}@media(min-width:900px){.shell{grid-template-columns:1.45fr 1fr;gap:28px;align-items:start;padding-top:44px}}
.card{background:#fff;border-radius:26px;padding:26px 22px 30px;min-height:500px}@media(min-width:900px){.card{padding:40px 46px}}
.top{display:flex;align-items:center;gap:12px;margin-bottom:24px;font-size:13px;font-weight:700;color:#9a917f}.back{background:none;border:0;font:inherit;font-weight:700;cursor:pointer;color:var(--ink)}
.prog{flex:1;height:6px;border-radius:9px;background:#f1ebdf;overflow:hidden}.prog i{display:block;height:100%;width:0;background:var(--accent);transition:width .3s}
.step{display:none}.step.on{display:block;animation:in .3s}@keyframes in{from{opacity:0;transform:translateY(8px)}}
.kick{font-size:13px;font-weight:700;color:#9a917f;margin-bottom:6px}.q{font-size:clamp(26px,3.4vw,38px);line-height:1.1;letter-spacing:-.04em;font-weight:800;margin-bottom:24px}
.ans{display:grid;gap:10px}.ans button{font:inherit;font-size:17px;text-align:left;padding:18px;border-radius:16px;border:2px solid #ece5d8;background:#fff;cursor:pointer;display:flex;align-items:center;gap:14px}.ans button:hover{border-color:var(--accent);background:#f7faf8}
.ans button span{width:38px;height:38px;border-radius:12px;background:#f6f1e8;display:flex;align-items:center;justify-content:center;font-size:19px;flex-shrink:0}.ans button::after{content:"→";margin-left:auto;color:#c5bba7}
.side{background:#fff;border-radius:26px;padding:26px 24px}@media(min-width:900px){.side{position:sticky;top:16px;padding:32px}}.side.quiz{display:none}@media(min-width:900px){.side.quiz{display:block}}
.side h3{font-size:18px;margin-bottom:4px}.side h3+p{font-size:14.5px;color:#7a7262;margin-bottom:16px}
.sofar{list-style:none}.sofar li{display:flex;justify-content:space-between;gap:12px;padding:11px 0;border-top:1px solid #f1ebdf;font-size:14.5px}.sofar li span{color:#9a917f}.sofar li b{text-align:right}.sofar li.e b{color:#c5bba7;font-weight:500}
.mini{display:flex;gap:14px;align-items:center;background:#f6f1e8;border-radius:18px;padding:14px;margin-top:16px}.mini>div:first-child{width:56px;flex-shrink:0}.mini b{display:block;font-size:15px}.mini span{font-size:13px;color:#7a7262}
.res h2{font-size:clamp(28px,3.4vw,38px);letter-spacing:-.04em;line-height:1.08;margin:6px 0 12px}.why{list-style:none;margin-bottom:26px}.why li{padding:7px 0 7px 30px;position:relative;font-size:16px}.why li::before{content:"✓";position:absolute;left:0;top:8px;width:20px;height:20px;border-radius:50%;background:var(--accent);color:#fff;font-size:11px;display:flex;align-items:center;justify-content:center;font-weight:900}
.res h3{font-size:19px;margin-bottom:12px}
.plans{display:grid;gap:10px;margin-bottom:14px}.pl{display:flex;align-items:center;gap:14px;border:2px solid #ece5d8;border-radius:18px;padding:16px;cursor:pointer;position:relative;background:#fff}.pl.on{border-color:var(--accent);background:#f5f9f6}
.pl .dot{width:22px;height:22px;border-radius:50%;border:2px solid #cfc6b4;flex-shrink:0}.pl.on .dot{border:7px solid var(--accent)}.pl b{display:block;font-size:16.5px}.pl small{color:#7a7262;font-size:13.5px}.pl .p{margin-left:auto;text-align:right;font-weight:800;font-size:19px}.pl .p small{display:block;font-weight:500}
.pl .rec{position:absolute;top:-11px;right:16px;background:#e9b44c;color:#1b1b18;font-size:11px;font-weight:800;padding:4px 10px;border-radius:999px;display:none}.pl.rcm .rec{display:block}
.sub{display:flex;gap:12px;align-items:center;background:#f6f1e8;border-radius:14px;padding:13px 16px;font-size:15px;cursor:pointer}.sub input{width:20px;height:20px;accent-color:var(--accent)}
.osum div{display:flex;justify-content:space-between;padding:7px 0;font-size:15px}.osum .s{color:#1f7a4d}.osum .t{border-top:1px solid #ece5d8;margin-top:6px;padding-top:12px;font-weight:800;font-size:19px}
.side .btn{margin-top:14px}.pay{display:flex;flex-wrap:wrap;gap:6px;justify-content:center;margin-top:12px;font-size:11.5px;color:#7a7262}.pay span{border:1px solid #e2dacb;border-radius:6px;padding:3px 8px}
.g{font-size:13.5px;color:#7a7262;text-align:center;margin-top:12px}
`, `<header class="nav"><div class="wrap"><b>arbor</b><div class="stp" id="stp"><span class="on"><i>1</i><em>Quiz</em></span><u></u><span><i>2</i><em>Routine</em></span><u></u><span><i>3</i><em>Plan</em></span><u></u><span><i>4</i><em>Checkout</em></span></div></div></header>
<main class="wrap shell">
  <section class="card">
    <div class="top" id="tp"><button class="back" id="back" style="visibility:hidden">← Back</button><div class="prog"><i id="bar" style="width:25%"></i></div><span id="cnt">1 / 4</span></div>
    ${KQ.map(([k, q, a], i) => `<div class="step${i === 0 ? ' on' : ''}" data-step="${i}"><div class="kick">${i === 0 ? 'Find your routine in 4 questions' : `Question ${i + 1} of ${KQ.length}`}</div><div class="q">${q}</div><div class="ans">${a.map(([t, e]) => `<button data-k="${k}" data-v="${t}"><span>${e}</span>${t}</button>`).join('')}</div></div>`).join('\n    ')}
    <div class="step res" data-step="4"><span class="eyebrow">Your routine</span><h2 id="rn">The Daily Starter</h2><ul class="why" id="why"></ul>
      <h3>Choose your plan</h3><div class="plans" id="plans">
        <div class="pl" data-n="1" data-p="59" data-was="59"><span class="rec">RECOMMENDED FOR YOU</span><span class="dot"></span><span><b>1 month</b><small>1 tub · 30 servings</small></span><span class="p">$59<small>$59/tub</small></span></div>
        <div class="pl on rcm" data-n="3" data-p="147" data-was="177"><span class="rec">RECOMMENDED FOR YOU</span><span class="dot"></span><span><b>3 months</b><small>3 tubs · 90 servings</small></span><span class="p">$147<small>$49/tub</small></span></div>
        <div class="pl" data-n="6" data-p="264" data-was="354"><span class="rec">RECOMMENDED FOR YOU</span><span class="dot"></span><span><b>6 months</b><small>6 tubs · 180 servings</small></span><span class="p">$264<small>$44/tub</small></span></div></div>
      <label class="sub"><input type="checkbox" id="subs" checked><span><b>Subscribe and save 10% more.</b> Skip or cancel anytime.</span></label></div>
  </section>
  <aside class="side quiz" id="side">
    <div id="sf"><h3>Your routine so far</h3><p>Builds as you answer.</p><ul class="sofar" id="sofar"></ul><div class="mini"><div>${pouch()}</div><div><b>Arbor Daily Greens</b><span>One scoop in cold water. Green apple and mint.</span></div></div></div>
    <div id="os" style="display:none"><h3>Order summary</h3><p id="ol">3 months · 3 tubs</p><div class="osum"><div><span>Plan</span><span id="s1">$177</span></div><div class="s"><span>Plan savings</span><span id="s2">−$30</span></div><div class="s"><span>Subscribe and save</span><span id="s3">−$14.70</span></div><div><span>Shipping</span><span>Free</span></div><div class="t"><span>Total</span><span id="s4">$132.30</span></div></div>
      <a class="btn" href="#" id="cta">Continue to checkout →</a><div class="pay"><span>VISA</span><span>Mastercard</span><span>Amex</span><span>PayPal</span></div><div class="g">🔒 Secure checkout · 30-day money-back guarantee</div></div>
  </aside>
</main>
<footer class="foot">© Arbor<br><br><a href="#">Privacy</a><a href="#">Terms</a></footer>
<script>(function(){var K=${JSON.stringify(KQ.map((q) => [q[0], q[1]]))},LBL={goal:'Goal',now:'Greens now',who:'For',commit:'Commitment'},A={},hist=[0],$=function(s){return document.querySelector(s)},$$=function(s){return Array.prototype.slice.call(document.querySelectorAll(s))};
var NAME={'Steady energy':'The Steady Starter','More greens, less effort':'The Easy Greens Routine','A healthier morning routine':'The Morning Reset','Fewer afternoon snacks':'The Afternoon Anchor'};
function sofar(){$('#sofar').innerHTML=K.map(function(k){var v=A[k[0]];return '<li class="'+(v?'':'e')+'"><span>'+LBL[k[0]]+'</span><b>'+(v||'…')+'</b></li>'}).join('')}
function money(n){return '$'+(Math.round(n*100)/100).toFixed(2).replace('.00','')}
function total(){var p=$('.pl.on'),n=+p.dataset.n,pr=+p.dataset.p,was=+p.dataset.was,sub=$('#subs').checked?pr*.1:0;$('#ol').textContent=(n===1?'1 month · 1 tub':n+' months · '+n+' tubs')+($('#subs').checked?' · subscription':'');$('#s1').textContent=money(was);$('#s2').textContent='−'+money(was-pr);$('#s3').textContent='−'+money(sub);$('#s4').textContent=money(pr-sub);$('#cta').textContent='Continue to checkout · '+money(pr-sub)+' →'}
function stp(n){$$('#stp span').forEach(function(s,i){s.classList.toggle('on',n<4?i===0:i===1||i===2)})}
function show(n){$$('.step').forEach(function(x){x.classList.toggle('on',+x.dataset.step===n)});$('#back').style.visibility=n>0?'visible':'hidden';$('#bar').style.width=(n<4?(n+1)/4*100:100)+'%';$('#cnt').textContent=n<4?(n+1)+' / 4':'Done';stp(n);var r=n===4;$('#side').className='side '+(r?'sum':'quiz');$('#sf').style.display=r?'none':'block';$('#os').style.display=r?'block':'none';if(r)result();sofar()}
function go(n){hist.push(n);show(n)}
$('#back').onclick=function(){if(hist.length>1){hist.pop();var n=hist[hist.length-1];if(n<4)delete A[K[n][0]];show(n)}};
$$('[data-k]').forEach(function(b){b.onclick=function(){A[b.dataset.k]=b.dataset.v;go(+b.closest('.step').dataset.step+1)}});
function result(){$('#rn').textContent=NAME[A.goal];var rec=A.who==='The whole household'||A.commit==='Make it a long-term habit'?6:A.commit==='Try it for a month'&&A.who==='Just me'?1:3;
$('#why').innerHTML=['One scoop in cold water every morning, ten seconds','Built for "'+A.goal.toLowerCase()+'", starting from "'+A.now.toLowerCase()+'"',(A.who==='Just me'?'Enough for you':'Enough for '+A.who.toLowerCase().replace('me and','you and'))+' for '+(rec===1?'a month':rec+' months')].map(function(t){return '<li>'+t+'</li>'}).join('');
$$('.pl').forEach(function(p){var m=+p.dataset.n===rec;p.classList.toggle('rcm',m);p.classList.toggle('on',m)});total()}
$$('.pl').forEach(function(p){p.onclick=function(){$$('.pl').forEach(function(x){x.classList.remove('on')});p.classList.add('on');total()}});$('#subs').onchange=total;sofar()})()</script>`);

// ---------------------------------------------------------------- Type profile quiz
const TYPES = {
  s: { n: 'The Sprinter', c: '#ff6b4a', i: '⚡', d: 'Out the door in ten minutes. You need habits that take seconds, not steps.', r: [['Morning', 'Shake one scoop into a cold bottle and drink it on the way.'], ['Midday', 'Keep a single-serve scoop in your bag for the 3pm dip.'], ['Evening', 'Fill tomorrow’s bottle with water before bed.']] },
  p: { n: 'The Planner', c: '#12867a', i: '📋', d: 'You like a system. Give you a slot and a streak, and you will keep it.', r: [['Morning', 'Same time, same glass: right after you make the bed.'], ['Midday', 'Tick the day off on a 30-day tracker.'], ['Evening', 'Sunday: set out the week’s scoops in a row.']] },
  g: { n: 'The Grazer', c: '#e0a100', i: '🍎', d: 'Little and often. You eat when you are hungry, not when the clock says so.', r: [['Morning', 'Half a scoop with your first bite of anything.'], ['Midday', 'The other half when you would reach for a snack.'], ['Evening', 'Keep fruit, not biscuits, at eye level.']] },
  o: { n: 'The Night Owl', c: '#6d4bd8', i: '🌙', d: 'Your day starts later and ends later. Mornings are not your moment.', r: [['Late morning', 'Make your scoop part of your first meal, whenever it is.'], ['Afternoon', 'A big glass of water when your energy peaks.'], ['Evening', 'Prep tomorrow’s glass while you are still up.']] },
};
const TQ = [
  ['Your alarm goes off. You…', ['Jump up. Already late.', 's'], ['Get up on the first ring, as planned', 'p'], ['Snooze, then grab something to eat', 'g'], ['Alarm? I wake up when I wake up', 'o']],
  ['Breakfast is usually…', ['Coffee in a travel cup', 's'], ['The same thing every day', 'p'], ['A few bites here and there', 'g'], ['Brunch, honestly', 'o']],
  ['Your phone’s home screen has…', ['A dozen unread messages', 's'], ['A calendar widget', 'p'], ['A food delivery app', 'g'], ['A podcast queued up', 'o']],
  ['When do you feel most like yourself?', ['First hour at work, full speed', 's'], ['When the list is ticked off', 'p'], ['After a good snack', 'g'], ['Late in the evening', 'o']],
  ['Pick a weekend', ['Packed with plans', 's'], ['Chores Saturday, rest Sunday', 'p'], ['Long lunch, lots of snacks', 'g'], ['Late nights, late mornings', 'o']],
];
const typeProfile = doc('Which morning type are you?', '--accent:#1a1a1a;--ink:#1a1a1a;--bg:#fdf6e3', `
.nav{height:64px;display:flex;align-items:center;justify-content:space-between}.nav b{font-size:22px;letter-spacing:-.05em}.nav span{font-size:13px;color:#857d6a}
.step{display:none}.step.on{display:block;animation:in .3s}@keyframes in{from{opacity:0;transform:translateY(8px)}}
.hero{display:grid;gap:30px;align-items:center;padding:24px 20px 60px}@media(min-width:900px){.hero{grid-template-columns:1fr 1fr;gap:64px;padding:50px 20px 90px}}
.hero h1{font-family:${SERIF};font-size:clamp(40px,6vw,76px);line-height:.98;letter-spacing:-.03em;margin:14px 0 18px}.hero h1 i{color:#ff6b4a}.hero p{font-size:19px;color:#5e5748;max-width:470px;margin-bottom:24px}.hero .btn{max-width:320px}
.types{display:grid;grid-template-columns:1fr 1fr;gap:12px}.ty{border-radius:24px;padding:20px;color:#fff;aspect-ratio:1/1.05;display:flex;flex-direction:column;justify-content:space-between;position:relative;overflow:hidden}.ty::after{content:"";position:absolute;right:-30px;bottom:-30px;width:120px;height:120px;border-radius:50%;background:#ffffff1f}
.ty span{font-size:40px}.ty b{font-family:${SERIF};font-size:clamp(20px,2.2vw,28px);line-height:1.05}.ty small{display:block;font-size:12.5px;opacity:.85;margin-top:4px;font-family:${SANS}}.types .ty:nth-child(2){transform:translateY(22px)}.types .ty:nth-child(4){transform:translateY(22px)}
.qz{max-width:760px;margin:0 auto;padding:20px 20px 60px}
.top{display:flex;align-items:center;gap:12px;margin-bottom:30px;font-size:13px;font-weight:700;color:#857d6a}.back{background:#fff;border:0;border-radius:999px;font:inherit;font-weight:700;padding:8px 14px;cursor:pointer}
.dots{flex:1;display:flex;gap:6px}.dots i{flex:1;height:6px;border-radius:9px;background:#ece3cb}.dots i.on{background:var(--ink)}
.q{font-family:${SERIF};font-size:clamp(30px,4.4vw,46px);line-height:1.08;letter-spacing:-.02em;margin-bottom:26px}
.ans{display:grid;gap:10px}@media(min-width:700px){.ans{grid-template-columns:1fr 1fr}}.ans button{font:inherit;font-size:17px;font-weight:600;text-align:left;padding:22px 20px;border-radius:18px;border:2px solid #1a1a1a;background:#fff;cursor:pointer;box-shadow:4px 4px 0 #1a1a1a;transition:transform .1s,box-shadow .1s}
.ans button:hover{transform:translate(2px,2px);box-shadow:2px 2px 0 #1a1a1a}
.band{color:#fff;padding:40px 0 46px}.band .wrap{display:grid;gap:22px;align-items:center}@media(min-width:900px){.band .wrap{grid-template-columns:auto 1fr 340px;gap:40px}.band{padding:56px 0 64px}}
.big{width:120px;height:120px;border-radius:32px;background:#ffffff2e;display:flex;align-items:center;justify-content:center;font-size:62px}
.band small{font-size:12.5px;font-weight:800;letter-spacing:.16em}.band h2{font-family:${SERIF};font-size:clamp(38px,5.4vw,66px);line-height:1;letter-spacing:-.03em;margin:6px 0 10px}.band p{font-size:18px;opacity:.92;max-width:520px}
.match{background:#ffffff26;border-radius:20px;padding:18px}.match div{display:grid;grid-template-columns:110px 1fr 40px;gap:10px;align-items:center;font-size:14px;padding:5px 0}.match i{height:8px;border-radius:9px;background:#ffffff40;overflow:hidden}.match i b{display:block;height:100%;background:#fff}.match em{font-style:normal;font-weight:800;text-align:right}
.sec{padding:50px 20px}.sec h3{font-family:${SERIF};font-size:clamp(28px,3.6vw,40px);letter-spacing:-.02em;margin-bottom:20px}
.rt{display:grid;gap:14px}@media(min-width:900px){.rt{grid-template-columns:repeat(3,1fr)}}.rt div{background:#fff;border-radius:22px;padding:22px;border-top:6px solid var(--tc)}.rt small{font-size:12px;font-weight:800;letter-spacing:.12em;text-transform:uppercase;color:var(--tc)}.rt p{font-size:17px;margin-top:8px}
.prod{display:grid;gap:22px;align-items:center;background:#fff;border-radius:26px;padding:26px;margin-top:22px}@media(min-width:900px){.prod{grid-template-columns:160px 1fr 300px;padding:30px 40px;gap:36px}}.prod h4{font-size:22px}.prod p{color:#5e5748}.prod .btn{background:var(--tc)}
.others{display:flex;flex-wrap:wrap;gap:10px;margin-top:26px;align-items:center;font-size:14px;color:#857d6a}.others button{font:inherit;font-size:14.5px;font-weight:700;border:0;border-radius:999px;padding:9px 15px;color:#fff;cursor:pointer}
.note{font-size:12.5px;color:#9a917c;margin-top:18px}
`, `<header class="nav wrap"><b>arbor</b><span>Morning type quiz</span></header>
<main>
  <section class="step on" data-step="0"><div class="wrap hero"><div><span class="eyebrow">5 questions · 4 types</span><h1>Which <i>morning type</i> are you?</h1><p>Five quick questions sort you into one of four types. Each type gets its own routine, so the habit fits the way you already live.</p><button class="btn" data-go="1">Find my type →</button></div>
    <div class="types">${Object.values(TYPES).map((t) => `<div class="ty" style="background:${t.c}"><span>${t.i}</span><b>${t.n}<small>${t.d.split('.')[0]}.</small></b></div>`).join('')}</div></div></section>
  ${TQ.map(([q, ...a], i) => `<section class="step" data-step="${i + 1}"><div class="wrap qz"><div class="top"><button class="back">← Back</button><div class="dots">${TQ.map((_, j) => `<i class="${j <= i ? 'on' : ''}"></i>`).join('')}</div><span>${i + 1} / ${TQ.length}</span></div><div class="q">${q}</div><div class="ans">${a.map(([t, v]) => `<button data-v="${v}">${t}</button>`).join('')}</div></div></section>`).join('\n  ')}
  <section class="step" data-step="6" id="res"><div class="band" id="band"><div class="wrap"><div class="big" id="ti">⚡</div><div><small>YOUR MORNING TYPE</small><h2 id="tn">The Sprinter</h2><p id="td"></p></div><div class="match" id="match"></div></div></div>
    <div class="wrap sec"><h3>Your matched routine</h3><div class="rt" id="rt"></div>
      <div class="prod"><div style="max-width:140px;width:100%;margin:0 auto">${pouch()}</div><div><h4>Arbor Daily Greens</h4><p id="tip">One scoop in cold water, ten seconds. Fits every type.</p></div><div><a class="btn" href="#">Get my type’s starter tub →</a></div></div>
      <div class="others" id="others"></div><p class="note">Types describe everyday habits for fun and are not medical advice. <a href="#" id="again">Retake the quiz</a></p></div></section>
</main>
<footer class="foot">© Arbor<br><br><a href="#">Privacy</a><a href="#">Terms</a></footer>
<script>(function(){var T=${JSON.stringify(TYPES)},A=[],hist=[0],$=function(s){return document.querySelector(s)},$$=function(s){return Array.prototype.slice.call(document.querySelectorAll(s))};
function counts(){var c={s:0,p:0,g:0,o:0};A.forEach(function(v){c[v]++});return c}
function render(k){var t=T[k],c=counts();$('#band').style.background=t.c;$('#res').style.setProperty('--tc',t.c);$('#ti').textContent=t.i;$('#tn').textContent=t.n;$('#td').textContent=t.d;
$('#match').innerHTML=Object.keys(T).map(function(x){var p=Math.round(c[x]/Math.max(1,A.length)*100);return '<div><span>'+T[x].n.replace('The ','')+'</span><i><b style="width:'+p+'%"></b></i><em>'+p+'%</em></div>'}).join('');
$('#rt').innerHTML=t.r.map(function(r){return '<div><small>'+r[0]+'</small><p>'+r[1]+'</p></div>'}).join('');$('#tip').textContent='One scoop in cold water, ten seconds. '+t.n+' tip: '+t.r[0][1].charAt(0).toLowerCase()+t.r[0][1].slice(1);
$('#others').innerHTML='<span>See the other types:</span>'+Object.keys(T).filter(function(x){return x!==k}).map(function(x){return '<button data-t="'+x+'" style="background:'+T[x].c+'">'+T[x].i+' '+T[x].n+'</button>'}).join('');$$('#others button').forEach(function(b){b.onclick=function(){render(b.dataset.t);window.scrollTo({top:0,behavior:'smooth'})}})}
function result(){var c=counts(),best=A[A.length-1];Object.keys(c).forEach(function(k){if(c[k]>c[best])best=k});render(best)}
function show(n){$$('.step').forEach(function(x){x.classList.toggle('on',+x.dataset.step===n)});if(n===6)result();window.scrollTo({top:0,behavior:'smooth'})}
function go(n){hist.push(n);show(n)}
$$('[data-go]').forEach(function(b){b.onclick=function(){go(1)}});$$('.back').forEach(function(b){b.onclick=function(){if(hist.length>1){hist.pop();A.pop();show(hist[hist.length-1])}}});
$$('.ans button').forEach(function(b){b.onclick=function(){var n=+b.closest('.step').dataset.step;A=A.slice(0,n-1);A.push(b.dataset.v);go(n+1)}});
$('#again').onclick=function(e){e.preventDefault();A=[];hist=[0];show(0)}})()</script>`);

export default [
  { id: 'sales-discount-promo', kind: 'sales', category: 'sales', name: 'Big Sale Page', description: 'A sale banner first, then every reason to buy.', outline: ['Sale banner with live countdown timer', 'Nav with "shop the sale" link', 'Hero: auto-applied code pill, headline with the discount, sale price vs. regular price, CTA, mini trust line; product shot with a % OFF sticker', 'Trust strip (shipping, guarantee, two product facts)', 'Why it is worth it: 4 benefit cards', 'How it works: 3 dark numbered steps', 'Reviews (3)', 'Sale bundles (1/3/6) with sale vs. regular price, savings pills and a second countdown', 'Guarantee seal', 'Sale FAQ (when it ends, codes, refunds)', 'Sticky mobile CTA and footer'], html: discount },
  { id: 'sales-problem-solution', kind: 'sales', category: 'sales', name: 'Problem and Fix Page', description: 'Describes the problem, then shows how the product fixes it.', outline: ['Nav', 'Split hero: dark "The problem" half with headline and ✕ list, bright "The fix" half with product, promise and CTA', 'Sound familiar: 3 inner-thought cards', 'Why the usual fixes fail: two-column table', 'The fix explained: 3 problem → solution pair cards', 'Before and after: the same day without and with the product', 'Reviews (3)', 'Dark offer card with price, CTA and guarantee line', 'Sticky mobile CTA and footer'], html: problem },
  { id: 'sales-signs-explained', kind: 'sales', category: 'sales', name: 'Warning Signs Page', description: 'Lists the warning signs, explains the fix and links to checkout.', outline: ['Nav', 'Hero: "N signs…" serif headline beside an interactive checklist card with live tally meter and message', 'Each sign explained: numbered cards with why it happens and what helps', 'The fix: product section mapping each sign to a product benefit', 'Reviews from people who ticked several signs', 'Checkout block: bundle radio options, checkout button, trust line', 'Disclaimer that it is not medical advice', 'Sticky mobile CTA and footer'], html: signs },
  { id: 'vsl-video-offer', kind: 'vsl', category: 'sales', name: 'VSL Page', description: 'A video sales letter, then the offer below the fold.', outline: ['Minimal dark header', 'Watch-this pill and curiosity headline above the video', 'Large 16:9 video player with poster, big play button, sound badge, control bar and chapter ticks', 'Clickable chapter list (problem, why habits fail, how it works, the offer)', 'Offer-unlock note that changes once the offer chapter is reached', 'Light offer section: product art, bundle options with viewer pricing, CTA, guarantee', 'Reviews (3)', 'Short FAQ', 'Sticky mobile CTA and footer'], html: vsl },
  { id: 'sales-letter-classic', kind: 'sales', category: 'sales', name: 'Long-Form Sales Letter', description: 'A classic letter: headline, story, proof, offer, P.S.', outline: ['Red pre-headline naming the reader', 'Big serif quote headline with a highlighted promise', 'Italic subhead', 'Paper letter: from/date line and "Dear friend"', 'Story of the problem with highlighted key lines', 'Turning-point subhead and the insight', 'Proof box with customer quotes', '"Here is what you get" check bullets', 'Dashed coupon offer box with price and button', 'Guarantee paragraph with seal, sign-off and signature', 'P.S. and P.P.S.', 'Sticky mobile CTA and footer'], html: letter },
  { id: 'lead-magnet-guide', kind: 'lead', category: 'sales', name: 'Lead Magnet Page', description: 'A free guide for an email, then a soft offer.', outline: ['Dark hero with nav', 'Free-guide label, headline and one-line promise', 'What you will learn: 3 check bullets', 'Email capture form with validation, privacy line and a success state that reveals a discount code', '3D ebook cover with a FREE badge', 'What is inside: chapter list with page numbers', 'Reader quotes', 'Soft product offer card for guide readers', 'Repeat CTA back to the form', 'Footer with email consent note'], html: lead },
  { id: 'quiz-body-map', kind: 'quiz', category: 'quiz', name: 'Tap the Body Quiz', description: 'Questions and a tap-the-body step lead to a matched offer.', outline: ['Nav', 'Sticky clickable body map panel (tap areas, selected list)', 'Intro step with promise and start button', 'Step 1: where do you feel it (body map plus chip list, multi-select)', 'Step 2: when you notice it most', 'Step 3: strength on a 1–5 scale', 'Step 4: what you do about it now', 'Progress bar, step counter and back button throughout', 'Result: routine title sized by answers, chosen-area tags, best time, numbered routine built from the areas', 'Product card with CTA', 'Not-medical-advice note and footer'], html: bodyMap },
  { id: 'quiz-cause-score', kind: 'quiz', category: 'quiz', name: 'Root Cause Quiz', description: 'Rates what is behind the problem, then builds a plan.', outline: ['Nav', 'Intro: headline, the five causes as pills, start button', 'Live score panel beside the quiz with one bar per cause', '8 questions mixing sliders (hours, glasses) and 5-point frequency scales', 'Progress bar, counter and back button', 'Result: top driver named and explained, sorted score bars', 'Plan in order: one step per top cause, week by week', 'Product card tied to the relevant cause, CTA', 'Not-medical-advice note and footer'], html: causeScore },
  { id: 'quiz-chat-consult', kind: 'quiz', category: 'quiz', name: 'Guided Chat Quiz', description: 'A guide asks questions in a chat, then shares a result and the offer.', outline: ['Nav', 'Intro column: headline, three benefit points, routine-not-medical note', 'Chat window: guide header with online status, undo button, progress line', 'Greeting bubbles and a first answer chip', 'Four questions asked by the guide with typing indicator; answers as tappable chips that become user bubbles', 'Result card in the chat: routine name, when/how/tip lines from the answers, product, price and CTA', 'Start-over chip', 'Footer'], html: chat },
  { id: 'quiz-discount-unlock', kind: 'quiz', category: 'quiz', name: 'Quiz for a Discount', description: 'A short quiz and a results chart, then a reward code.', outline: ['Nav', 'Pitch column: headline promising up to X% off, discount ring meter that fills with each answer', 'Quiz card with segmented progress and back button', 'Intro step with start button', '5 quick questions as 2×2 answer tiles, each worth +5%', 'Result: radar chart of the answers, easiest win callout', 'Hidden discount code with reveal and copy, reservation timer', 'Shop CTA and footer'], html: discountUnlock },
  { id: 'quiz-personal-summary', kind: 'quiz', category: 'quiz', name: 'Slide Summary Quiz', description: 'Answers turn into a short slide deck about them, then a plan.', outline: ['Nav', 'Side column: headline and the 8 slide titles (highlights the current slide)', 'Phone-frame intro with stacked preview cards and start button', '6 questions in story style with segment progress and back button', 'Building-your-summary loader', '8-slide story carousel built from answers: summary, goal, blocker, best window, taste, pace, routine, plan', 'Tap zones, arrows, counter and keyboard navigation', 'Final slide with product offer and CTA', 'Footer'], html: summary },
  { id: 'quiz-profile-plan', kind: 'quiz', category: 'quiz', name: 'Picture Quiz With Plan', description: 'Pick-a-picture answers build a profile and a 12-week plan.', outline: ['Nav', 'Hero: headline, promise, start button beside a mosaic of photo answers', 'Q1 photo tiles: which morning looks like yours', 'Q2 photo tiles: what is on your plate', 'Q3 photo tiles: the goal that matters most', 'Q4 photo tiles: how active a normal week is', 'Progress bar, counter and back button on every question', 'Profile card: badge, profile name, description, four traits from answers', '12-week plan in three 4-week phases, each week a step built from answers', 'Supply offer matched to the plan length, price and CTA', 'Footer with not-medical-advice note'], html: profilePlan },
  { id: 'quiz-to-checkout', kind: 'quiz', category: 'quiz', name: 'Quiz Into Checkout', description: 'Find the right routine, then pick a plan and pay.', outline: ['Nav with 4-step checkout stepper (Quiz, Routine, Plan, Checkout)', 'Quiz card starting on question 1, with progress and back', 'Side panel: "your routine so far" building from answers, product mini card', '4 questions (goal, current habit, who it is for, commitment)', 'Result: routine name and three reasons from the answers', 'Plan picker (1/3/6 months) with the recommended plan preselected from answers', 'Subscribe-and-save toggle', 'Order summary with savings, total and checkout button, payment marks, guarantee', 'Footer'], html: quizCheckout },
  { id: 'quiz-type-profile', kind: 'quiz', category: 'quiz', name: 'Personality Type Quiz', description: 'Find out which type they are, then show the routine for it.', outline: ['Nav', 'Hero: serif headline and start button beside the four type cards', '5 personality-style questions with dot progress and back', 'Result band in the type colour: icon, type name, description, match % for every type', 'Matched routine: 3 time-of-day cards', 'Product card with a type-specific tip and CTA', 'Switch to see the other types', 'Retake link, light note and footer'], html: typeProfile },
];
