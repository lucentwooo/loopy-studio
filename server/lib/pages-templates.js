// Build templates: page kinds and funnels. Each page template carries a hand-written, self-contained
// HTML/CSS skeleton (mobile-first, system fonts, no external requests). The skeletons render as
// thumbnails in the UI and are handed to the Builder as the design reference for that kind.
// Sample copy uses a made-up product ("Arbor Daily Greens") and is replaced on every real build.

import { SANS, SERIF, BASE, pouch, shot, initials, doc } from './templates/kit.js';
import advertorialListicle from './templates/advertorial-listicle.js';
import productPages from './templates/product.js';
import salesQuiz from './templates/sales-quiz.js';
import checkoutInteractive from './templates/checkout-interactive.js';

/** Page kinds: what the Builder is asked to make. Funnel steps and the build_page tool use these ids. */
export const KINDS = [
  { id: 'advertorial', label: 'Advertorial' },
  { id: 'listicle', label: 'Listicle' },
  { id: 'product', label: 'Product Page' },
  { id: 'sales', label: 'Sales Page' },
  { id: 'quiz', label: 'Quiz' },
  { id: 'comparison', label: 'Comparison' },
  { id: 'expert', label: 'Expert Interview' },
  { id: 'bridge', label: 'Checkout Bridge' },
  { id: 'checkout', label: 'Checkout' },
  { id: 'vsl', label: 'VSL Page' },
  { id: 'lead', label: 'Lead Magnet' },
  { id: 'upsell', label: 'Upsell' },
  { id: 'thankyou', label: 'Thank You Page' },
  { id: 'interactive', label: 'Interactive Ad' },
];
export const kindLabel = (k) => KINDS.find((x) => x.id === k)?.label || (k === 'clone' ? 'Cloned Page' : k === 'custom' ? 'Custom Page' : k);

/** Gallery filter chips, in display order. Each template has one category. */
export const CATEGORIES = [
  { id: 'advertorial', label: 'Advertorial' },
  { id: 'listicle', label: 'Listicle' },
  { id: 'product', label: 'Product Page' },
  { id: 'sales', label: 'Sales Page' },
  { id: 'quiz', label: 'Quiz' },
  { id: 'checkout', label: 'Checkout' },
  { id: 'interactive', label: 'Playable Ads' },
];

// ---------------------------------------------------------------- Advertorial
const advertorial = doc('Why I stopped skipping greens', '--accent:#1f6b4c;--ink:#1b1d21;--bg:#fbfaf6', `
.adbar{background:#efece3;font-size:11.5px;color:#6b6656;text-align:center;padding:6px;letter-spacing:.08em;text-transform:uppercase}
.mast{border-bottom:1px solid #e6e1d3;background:#fff}.mast .wrap{display:flex;align-items:center;justify-content:space-between;height:58px}
.mast b{font-family:${SERIF};font-size:21px;letter-spacing:-.01em}.mast span{font-size:13px;color:#777}
article{padding:34px 0 30px}
.kicker{font-size:13px;font-weight:700;color:var(--accent);text-transform:uppercase;letter-spacing:.1em;margin-bottom:12px}
h1{font-family:${SERIF};font-size:clamp(30px,5.4vw,46px);line-height:1.12;letter-spacing:-.02em;font-weight:700;margin-bottom:16px}
.dek{font-size:20px;color:#4a4d55;line-height:1.5;margin-bottom:22px}
.by{display:flex;align-items:center;gap:12px;font-size:14px;color:#6b6e75;padding:14px 0;border-top:1px solid #e6e1d3;border-bottom:1px solid #e6e1d3;margin-bottom:26px}.by b{color:#1b1d21}
.body p{font-family:${SERIF};font-size:20px;line-height:1.7;margin:0 0 20px;color:#26282d}
.body p.lead::first-letter{float:left;font-size:64px;line-height:.9;padding:6px 10px 0 0;font-weight:700;color:var(--accent)}
.body h2{font-size:26px;line-height:1.25;letter-spacing:-.015em;margin:36px 0 14px}
figure{margin:26px 0}figcaption{font-size:13px;color:#8a8d94;margin-top:8px}
blockquote{border-left:4px solid var(--accent);background:#fff;padding:18px 22px;border-radius:0 12px 12px 0;margin:26px 0;font-family:${SERIF};font-size:21px;line-height:1.5;font-style:italic}
blockquote cite{display:block;margin-top:10px;font-style:normal;font-family:${SANS};font-size:14px;color:#6b6e75}
.mech{background:#fff;border:1px solid #e6e1d3;border-radius:16px;padding:24px;margin:28px 0}
.mech li{list-style:none;display:flex;gap:14px;padding:12px 0;border-bottom:1px dashed #e6e1d3;font-size:17px}.mech li:last-child{border:0}
.mech li i{font-style:normal;flex-shrink:0;width:28px;height:28px;border-radius:50%;background:var(--accent);color:#fff;font-size:14px;font-weight:700;display:flex;align-items:center;justify-content:center}
.offer{background:#fff;border:2px solid var(--accent);border-radius:20px;padding:26px;margin:34px 0;text-align:center}
.offer h3{font-size:24px;letter-spacing:-.015em;margin:14px 0 6px}.offer p{color:#555;font-size:16px;margin-bottom:18px}
.guar{display:flex;gap:10px;justify-content:center;align-items:center;font-size:14px;color:#555;margin-top:12px}
.reviews{display:grid;gap:14px;margin:24px 0}.rv{background:#fff;border:1px solid #ece8dc;border-radius:14px;padding:18px}.rv p{font-size:16px;margin:6px 0}.rv span{font-size:13px;color:#888}
`, `<div class="adbar">Advertorial</div>
<header class="mast"><div class="wrap"><b>Arbor Journal</b><span>Health &amp; Habits</span></div></header>
<article class="narrow">
  <div class="kicker">Health &amp; Habits</div>
  <h1>I bought greens powder three times and quit every time. Here is what finally stuck.</h1>
  <p class="dek">Most greens taste like lawn clippings, so the tub ends up behind the oats. A switch to one scoop that dissolves in cold water changed the routine.</p>
  <div class="by">${initials('AJ', '#1f6b4c')}<div><b>By the Arbor team</b><br>Updated this week · 4 min read</div></div>
  <figure>${shot('linear-gradient(135deg,#e9efe4,#d6e4d3)', '#2f6b4f', '#1f4a37', 360)}<figcaption>One scoop, cold water, ten seconds.</figcaption></figure>
  <div class="body">
    <p class="lead">For two years I told myself I would start "eating better on Monday". Breakfast was coffee, lunch was whatever was close, and the only green thing in my day was the coffee shop logo.</p>
    <p>I tried the powders. The first one clumped. The second tasted like a pond. The third was fine, but I needed a blender, and nobody is washing a blender at 7am.</p>
    <h2>The problem was never willpower</h2>
    <p>It was friction. Every extra step (measuring, blending, masking the taste) is a reason to skip a day. Skip three days and the habit is gone.</p>
    <blockquote>"I've tried every greens powder out there. This is the first one I actually look forward to in the morning."<cite><span class="stars">★★★★★</span> Verified customer</cite></blockquote>
    <h2>What is different about Arbor</h2>
    <ul class="mech">
      <li><i>1</i><div><b>Dissolves in cold water.</b> No blender, no shaker ball, no gritty sludge at the bottom.</div></li>
      <li><i>2</i><div><b>Tastes like green apple and mint.</b> Mild enough to drink straight.</div></li>
      <li><i>3</i><div><b>One scoop.</b> Everything is in one serving, so there is nothing to measure.</div></li>
    </ul>
    <p>The first week I drank it out of curiosity. By week three it was just what I do while the kettle boils.</p>
    <div class="reviews">
      <div class="rv"><span class="stars">★★★★★</span><p>"Mixes in seconds and doesn't taste like grass."</p><span>Verified buyer</span></div>
      <div class="rv"><span class="stars">★★★★★</span><p>"The only habit I've kept all year."</p><span>Verified buyer</span></div>
    </div>
    <div class="offer">
      <div style="width:150px;margin:0 auto">${pouch()}</div>
      <h3>Try Arbor Daily Greens</h3>
      <p>Start with one tub. If it is not part of your morning in 30 days, you get your money back.</p>
      <a class="btn" href="#">Check today's price →</a>
      <div class="guar">✓ Free shipping · ✓ 30-day guarantee · ✓ Cancel anytime</div>
    </div>
  </div>
</article>
<div class="sticky"><a class="btn" href="#">Check today's price →</a></div>
<footer class="foot">This is an advertisement. Results vary.<br><br><a href="#">Privacy</a><a href="#">Terms</a><a href="#">Contact</a></footer>`);

// ---------------------------------------------------------------- Listicle
const listicle = doc('7 reasons people are switching', '--accent:#e0532c;--ink:#17181c', `
.top{background:#17181c;color:#fff;text-align:center;font-size:13px;padding:9px;font-weight:600}
.mast{border-bottom:1px solid #eee}.mast .wrap{height:60px;display:flex;align-items:center;justify-content:space-between}.mast b{font-size:19px;letter-spacing:-.02em}
.hero{padding:36px 0 18px;text-align:center}
.hero h1{font-size:clamp(30px,5.6vw,50px);line-height:1.08;letter-spacing:-.03em;font-weight:800;margin:12px 0 14px}
.hero h1 em{font-style:normal;color:var(--accent)}
.hero p{font-size:19px;color:#555;max-width:600px;margin:0 auto}
.meta{display:flex;justify-content:center;gap:8px;align-items:center;font-size:14px;color:#777;margin-top:18px}
.list{padding:20px 0 10px}
.item{display:grid;gap:22px;padding:34px 0;border-bottom:1px solid #eee;align-items:center}
@media(min-width:820px){.item{grid-template-columns:1fr 1fr;gap:44px}.item:nth-child(even) .pic{order:2}}
.num{display:inline-flex;align-items:center;justify-content:center;width:44px;height:44px;border-radius:12px;background:var(--accent);color:#fff;font-weight:800;font-size:20px;margin-bottom:14px}
.item h2{font-size:clamp(23px,3.2vw,30px);line-height:1.2;letter-spacing:-.02em;margin-bottom:10px}
.item p{font-size:17.5px;color:#43464d}
.pic{position:relative}.pic .tag{position:absolute;top:14px;left:14px;background:#fff;border-radius:999px;font-size:12.5px;font-weight:700;padding:6px 12px;box-shadow:0 4px 12px #0001}
.close{background:#fff6f2;border-radius:24px;padding:34px 22px;margin:40px 0;text-align:center}
.close h2{font-size:clamp(26px,4vw,36px);letter-spacing:-.025em;line-height:1.15;margin:10px 0}
.close p{color:#555;margin-bottom:20px}
.close .row{display:grid;gap:22px;align-items:center;text-align:left}@media(min-width:820px){.close .row{grid-template-columns:260px 1fr}}
.ticks{list-style:none;margin:0 0 20px}.ticks li{padding:6px 0 6px 30px;position:relative;font-size:16.5px}.ticks li::before{content:"✓";position:absolute;left:0;top:6px;width:20px;height:20px;border-radius:50%;background:var(--accent);color:#fff;font-size:12px;display:flex;align-items:center;justify-content:center}
`, `<div class="top">Free shipping on every order this week</div>
<header class="mast"><div class="wrap"><b>Arbor</b><span style="font-size:13px;color:#777">Reviews &amp; guides</span></div></header>
<section class="hero narrow">
  <span class="eyebrow">Updated guide</span>
  <h1>7 reasons people are switching to <em>a greens powder that dissolves in cold water</em></h1>
  <p>If you have a half-used tub of greens in the cupboard, this list is for you.</p>
  <div class="meta"><span class="stars">★★★★★</span> Rated by verified buyers</div>
</section>
<section class="list wrap">
  <div class="item"><div class="pic">${shot('linear-gradient(135deg,#ffe9df,#ffd4c2)', '#2f6b4f', '#1f4a37', 320)}<span class="tag">No blender</span></div><div><div class="num">1</div><h2>It mixes in ten seconds, in cold water</h2><p>Shake it in a bottle or stir it in a glass. No clumps floating at the top, no sludge at the bottom.</p></div></div>
  <div class="item"><div class="pic">${shot('linear-gradient(135deg,#e8f1ea,#cfe3d4)', '#2f6b4f', '#1f4a37', 320)}<span class="tag">Green apple + mint</span></div><div><div class="num">2</div><h2>It tastes like something you would choose to drink</h2><p>Light green apple with a little mint. Customers drink it straight, no juice needed to hide it.</p></div></div>
  <div class="item"><div class="pic">${shot('linear-gradient(135deg,#eef0ff,#d9ddff)', '#2f6b4f', '#1f4a37', 320)}<span class="tag">1 scoop</span></div><div><div class="num">3</div><h2>One scoop replaces the pill organiser</h2><p>Everything is in one serving, so the routine takes less time than the kettle.</p></div></div>
  <div class="item"><div class="pic">${shot('linear-gradient(135deg,#fff5d9,#ffe8a8)', '#2f6b4f', '#1f4a37', 320)}<span class="tag">30-day guarantee</span></div><div><div class="num">4</div><h2>You can try it without the risk</h2><p>If it is not part of your morning after 30 days, the money comes back.</p></div></div>
</section>
<section class="wrap"><div class="close"><div class="row"><div style="max-width:220px;margin:0 auto">${pouch()}</div><div>
  <span class="eyebrow">The verdict</span><h2>Ready to make greens the easy part of your day?</h2>
  <ul class="ticks"><li>Dissolves in cold water</li><li>Green apple and mint flavour</li><li>Free shipping and a 30-day guarantee</li></ul>
  <a class="btn" href="#">See if Arbor is right for you →</a></div></div></div></section>
<div class="sticky"><a class="btn" href="#">See if Arbor is right for you →</a></div>
<footer class="foot">This is an advertisement.<br><br><a href="#">Privacy</a><a href="#">Terms</a></footer>`);

// ---------------------------------------------------------------- Product page
const product = doc('Arbor Daily Greens', '--accent:#14532d;--ink:#111317', `
.bar{background:var(--accent);color:#fff;font-size:13px;text-align:center;padding:9px;font-weight:600}
.nav{border-bottom:1px solid #eee}.nav .wrap{height:62px;display:flex;align-items:center;justify-content:space-between}.nav b{font-size:20px;letter-spacing:-.03em}.nav span{font-size:14px;color:#555}
.pdp{display:grid;gap:30px;padding:24px 20px 40px}@media(min-width:900px){.pdp{grid-template-columns:1.1fr 1fr;gap:56px;padding-top:40px}}
.gal .main{background:linear-gradient(160deg,#f1f5ef,#dfe9dc);border-radius:20px;aspect-ratio:1/1;display:flex;align-items:center;justify-content:center}.gal .main>div{width:56%}
.thumbs{display:grid;grid-template-columns:repeat(4,1fr);gap:10px;margin-top:10px}.thumbs div{aspect-ratio:1;border-radius:12px;background:#f3f4f1;display:flex;align-items:center;justify-content:center;border:2px solid transparent}.thumbs div:first-child{border-color:var(--ink)}.thumbs div>div{width:50%}
.buy h1{font-size:clamp(28px,4vw,40px);line-height:1.1;letter-spacing:-.03em;margin:8px 0 10px}
.rate{display:flex;align-items:center;gap:8px;font-size:14px;color:#555}
.price{font-size:26px;font-weight:800;margin:14px 0 4px}.price s{font-size:17px;color:#999;font-weight:500;margin-left:8px}
.sub{font-size:16px;color:#4b4e55;margin-bottom:18px}
.opts{display:grid;gap:10px;margin:18px 0}
.opt{display:flex;align-items:center;gap:12px;border:2px solid #e3e5e8;border-radius:14px;padding:14px 16px;cursor:pointer}.opt.on{border-color:var(--ink);background:#fafaf7}
.opt .dot{width:20px;height:20px;border-radius:50%;border:2px solid #bbb;flex-shrink:0}.opt.on .dot{border:6px solid var(--ink)}
.opt b{display:block;font-size:16px}.opt small{color:#666;font-size:13.5px}.opt .p{margin-left:auto;font-weight:700;text-align:right}
.save{display:inline-block;background:#dcfce7;color:#166534;font-size:11.5px;font-weight:700;padding:3px 8px;border-radius:999px;margin-left:6px}
.trust{display:grid;grid-template-columns:repeat(3,1fr);gap:8px;margin-top:14px;text-align:center;font-size:12.5px;color:#555}.trust div{background:#f6f7f5;border-radius:10px;padding:10px 6px}
.acc{margin-top:20px;border-top:1px solid #eee}.acc details{border-bottom:1px solid #eee;padding:15px 0}.acc summary{font-weight:700;cursor:pointer;list-style:none;display:flex;justify-content:space-between}.acc summary::after{content:"+";font-size:20px}.acc details[open] summary::after{content:"−"}.acc p{color:#555;margin-top:10px;font-size:15.5px}
.strip{background:#f6f7f3;padding:44px 0}.strip .g{display:grid;gap:18px;grid-template-columns:repeat(2,1fr)}@media(min-width:900px){.strip .g{grid-template-columns:repeat(4,1fr)}}
.strip .c{background:#fff;border-radius:16px;padding:20px}.strip .ic{width:42px;height:42px;border-radius:12px;background:#e3eee0;display:flex;align-items:center;justify-content:center;font-size:20px;margin-bottom:12px}.strip h3{font-size:17px;margin-bottom:4px}.strip p{font-size:14.5px;color:#555}
.revs{padding:50px 0}.revs h2{font-size:clamp(26px,3.6vw,34px);letter-spacing:-.025em;text-align:center;margin-bottom:24px}
.rg{display:grid;gap:14px}@media(min-width:900px){.rg{grid-template-columns:repeat(3,1fr)}}.rv{border:1px solid #eee;border-radius:16px;padding:20px}.rv p{margin:8px 0;font-size:16px}.rv span{font-size:13px;color:#888}
`, `<div class="bar">Free shipping on all orders · 30-day money-back guarantee</div>
<header class="nav"><div class="wrap"><b>arbor</b><span>Shop · Reviews · FAQ</span></div></header>
<section class="pdp wrap">
  <div class="gal"><div class="main"><div>${pouch()}</div></div><div class="thumbs"><div><div>${pouch()}</div></div><div><div>${pouch('#6b8f2f', '#46601f')}</div></div><div><div>${pouch('#2f5f6b', '#1f3f4a')}</div></div><div style="background:#e8efe5"></div></div></div>
  <div class="buy">
    <div class="rate"><span class="stars">★★★★★</span> Loved by verified buyers</div>
    <h1>Arbor Daily Greens</h1>
    <p class="sub">One scoop of greens that dissolves in cold water and tastes like green apple and mint.</p>
    <div class="price">$49 <s>$59</s></div>
    <div class="opts">
      <label class="opt on"><span class="dot"></span><span><b>Subscribe &amp; save <span class="save">SAVE 17%</span></b><small>Delivered monthly. Skip or cancel anytime.</small></span><span class="p">$49</span></label>
      <label class="opt"><span class="dot"></span><span><b>One-time purchase</b><small>30 servings</small></span><span class="p">$59</span></label>
    </div>
    <a class="btn" href="#">Add to cart</a>
    <div class="trust"><div>🚚<br>Free shipping</div><div>↩︎<br>30-day guarantee</div><div>🔒<br>Secure checkout</div></div>
    <div class="acc">
      <details open><summary>What is in it</summary><p>List the real ingredients from the product facts.</p></details>
      <details><summary>How to use it</summary><p>One scoop in 300 ml of cold water. Shake or stir.</p></details>
      <details><summary>Shipping and returns</summary><p>Free shipping. Not for you? Money back within 30 days.</p></details>
    </div>
  </div>
</section>
<section class="strip"><div class="wrap g">
  <div class="c"><div class="ic">💧</div><h3>Dissolves cold</h3><p>No blender, no clumps.</p></div>
  <div class="c"><div class="ic">🍏</div><h3>Tastes good</h3><p>Green apple and mint.</p></div>
  <div class="c"><div class="ic">⏱</div><h3>Ten seconds</h3><p>One scoop, done.</p></div>
  <div class="c"><div class="ic">✓</div><h3>Risk free</h3><p>30-day guarantee.</p></div>
</div></section>
<section class="revs wrap"><h2>What customers say</h2><div class="rg">
  <div class="rv"><span class="stars">★★★★★</span><p>"Mixes in seconds and doesn't taste like grass."</p><span>Verified buyer</span></div>
  <div class="rv"><span class="stars">★★★★★</span><p>"The first greens I've finished a whole tub of."</p><span>Verified buyer</span></div>
  <div class="rv"><span class="stars">★★★★★</span><p>"My kids even steal it."</p><span>Verified buyer</span></div>
</div></section>
<div class="sticky"><a class="btn" href="#">Add to cart · $49</a></div>
<footer class="foot">© Arbor<br><br><a href="#">Privacy</a><a href="#">Terms</a><a href="#">Contact</a></footer>`);

// ---------------------------------------------------------------- Sales page
const sales = doc('The morning habit that finally sticks', '--accent:#f2b705;--ink:#14161b', `
.hero{background:radial-gradient(1200px 500px at 50% -10%,#273449,#0d121b);color:#fff;padding:54px 0 60px;text-align:center}
.hero .eyebrow{color:var(--accent)}
.hero h1{font-size:clamp(32px,6vw,58px);line-height:1.05;letter-spacing:-.035em;font-weight:800;max-width:900px;margin:14px auto 18px}
.hero h1 u{text-decoration:none;background:linear-gradient(transparent 62%,#f2b70566 0)}
.hero p{font-size:19px;color:#c9d0db;max-width:640px;margin:0 auto 26px}
.hero .btn{max-width:420px;margin:0 auto;color:#14161b}
.hero .proof{margin-top:16px;font-size:14px;color:#9aa4b2}
.hero .art{max-width:240px;margin:34px auto 0}
.sec{padding:56px 0}.sec h2{font-size:clamp(27px,4vw,40px);letter-spacing:-.03em;line-height:1.12;margin-bottom:16px}
.sec p{font-size:18px;color:#3d4048;margin-bottom:16px}
.pain{background:#f6f4ef}
.grid{display:grid;gap:16px;margin-top:22px}@media(min-width:820px){.grid{grid-template-columns:repeat(3,1fr)}}
.card{background:#fff;border:1px solid #ebe8e0;border-radius:18px;padding:22px}.card b{display:block;font-size:18px;margin:10px 0 6px}.card p{font-size:15.5px;margin:0}
.card .n{width:36px;height:36px;border-radius:10px;background:#14161b;color:var(--accent);font-weight:800;display:flex;align-items:center;justify-content:center}
.quote{background:#14161b;color:#fff;border-radius:22px;padding:30px;margin-top:22px}.quote p{color:#fff;font-size:21px;line-height:1.5}.quote span{color:#9aa4b2;font-size:14px}
.bundles{display:grid;gap:16px;margin-top:26px}@media(min-width:900px){.bundles{grid-template-columns:repeat(3,1fr);align-items:end}}
.bd{border:2px solid #e6e3da;border-radius:20px;padding:24px;text-align:center;background:#fff;position:relative}.bd.pop{border-color:#14161b;box-shadow:0 20px 40px -20px #0005}
.bd .flag{position:absolute;top:-13px;left:50%;transform:translateX(-50%);background:var(--accent);font-size:12px;font-weight:800;padding:5px 12px;border-radius:999px}
.bd h3{font-size:19px}.bd .pp{font-size:34px;font-weight:800;margin:6px 0}.bd .pp small{font-size:15px;color:#888;font-weight:500}.bd .art{width:120px;margin:12px auto}
.bd .btn{background:#14161b;box-shadow:none}
.seal{display:flex;gap:18px;align-items:center;background:#fffbea;border:1px solid #f6e3a1;border-radius:20px;padding:22px;margin-top:30px}.seal .s{flex-shrink:0;width:84px;height:84px;border-radius:50%;background:var(--accent);display:flex;align-items:center;justify-content:center;text-align:center;font-weight:800;font-size:13px;line-height:1.1}
.faq details{border-bottom:1px solid #e6e3da;padding:16px 0}.faq summary{font-weight:700;cursor:pointer;font-size:17px}.faq p{margin:10px 0 0;font-size:16px}
`, `<section class="hero"><div class="narrow" style="max-width:920px">
  <span class="eyebrow">For people who have quit greens before</span>
  <h1>The morning habit you will <u>actually keep</u>, in one scoop of cold water</h1>
  <p>No blender, no pond taste, no pill organiser. Just a glass that takes ten seconds.</p>
  <a class="btn" href="#offer">Choose your bundle →</a>
  <div class="proof"><span class="stars">★★★★★</span> Rated by verified buyers</div>
  <div class="art">${pouch()}</div>
</div></section>
<section class="sec pain"><div class="narrow">
  <h2>You did not fail the habit. The habit failed you.</h2>
  <p>Most greens ask for a blender, a mask for the taste and five minutes you do not have at 7am. Three skipped days later, the tub moves behind the oats.</p>
  <p>The fix is not more discipline. It is fewer steps.</p>
</div></section>
<section class="sec"><div class="wrap">
  <div class="narrow" style="padding:0"><h2>Why this one is different</h2></div>
  <div class="grid">
    <div class="card"><div class="n">1</div><b>Dissolves in cold water</b><p>Stir and drink. Nothing to wash but the glass.</p></div>
    <div class="card"><div class="n">2</div><b>Tastes like green apple</b><p>Light and fresh, with a little mint.</p></div>
    <div class="card"><div class="n">3</div><b>One scoop</b><p>Nothing to measure, nothing to forget.</p></div>
  </div>
  <div class="quote"><span class="stars">★★★★★</span><p>"I've tried every greens powder out there. This is the first one I look forward to."</p><span>Verified customer</span></div>
</div></section>
<section class="sec pain" id="offer"><div class="wrap">
  <div style="text-align:center"><span class="eyebrow" style="color:#14161b">Choose your bundle</span><h2 style="margin-top:8px">Stock up and save</h2></div>
  <div class="bundles">
    <div class="bd"><h3>1 Tub</h3><div class="art">${pouch()}</div><div class="pp">$59</div><a class="btn" href="#">Choose 1 tub</a></div>
    <div class="bd pop"><span class="flag">MOST POPULAR</span><h3>3 Tubs</h3><div class="art">${pouch()}</div><div class="pp">$49<small>/tub</small></div><a class="btn" href="#">Choose 3 tubs</a></div>
    <div class="bd"><h3>6 Tubs</h3><div class="art">${pouch()}</div><div class="pp">$44<small>/tub</small></div><a class="btn" href="#">Choose 6 tubs</a></div>
  </div>
  <div class="seal"><div class="s">30-DAY<br>GUARANTEE</div><p style="margin:0;font-size:16px">Drink it every morning for 30 days. If it has not earned a place in your routine, email us and get every cent back.</p></div>
</div></section>
<section class="sec"><div class="narrow faq"><h2>Questions</h2>
  <details open><summary>How do I take it?</summary><p>One scoop in cold water each morning.</p></details>
  <details><summary>What if I don't like it?</summary><p>You are covered by the 30-day guarantee.</p></details>
</div></section>
<div class="sticky"><a class="btn" href="#offer" style="color:#14161b">Choose your bundle →</a></div>
<footer class="foot"><a href="#">Privacy</a><a href="#">Terms</a></footer>`);

// ---------------------------------------------------------------- Quiz
const quiz = doc('Find your greens routine', '--accent:#5b21b6;--ink:#17141f;--bg:#f7f5fc', `
.nav{height:60px;display:flex;align-items:center;justify-content:center;font-weight:800;font-size:19px;letter-spacing:-.02em}
.card{background:#fff;border-radius:24px;box-shadow:0 20px 50px -24px #2e106544;padding:30px 22px;margin:10px auto 60px;max-width:620px}
@media(min-width:700px){.card{padding:44px}}
.prog{height:6px;border-radius:99px;background:#ece8f6;overflow:hidden;margin-bottom:26px}.prog i{display:block;height:100%;background:var(--accent);width:0;transition:width .3s}
.step{display:none}.step.on{display:block;animation:in .3s}@keyframes in{from{opacity:0;transform:translateY(8px)}}
.q{font-size:clamp(24px,4vw,32px);line-height:1.2;letter-spacing:-.025em;font-weight:800;margin:6px 0 20px}
.ans{display:grid;gap:10px}
.ans button{font:inherit;font-size:17px;text-align:left;padding:17px 18px;border-radius:14px;border:2px solid #e5e0f2;background:#fff;cursor:pointer;display:flex;align-items:center;gap:12px}
.ans button:hover{border-color:var(--accent);background:#faf8ff}
.ans button span{width:32px;height:32px;border-radius:10px;background:#f1ecfb;display:flex;align-items:center;justify-content:center;font-size:17px}
.start h1{font-size:clamp(30px,5vw,42px);line-height:1.08;letter-spacing:-.03em;margin:12px 0}.start p{color:#5a5566;font-size:18px;margin-bottom:22px}
.res{text-align:center}.res .art{width:170px;margin:10px auto 16px}.res h2{font-size:28px;letter-spacing:-.025em;line-height:1.15;margin:8px 0}.res p{color:#5a5566;margin-bottom:20px}
.why{list-style:none;text-align:left;background:#f7f5fc;border-radius:16px;padding:16px 18px;margin-bottom:18px}.why li{padding:6px 0 6px 28px;position:relative}.why li::before{content:"✓";position:absolute;left:0;color:var(--accent);font-weight:800}
.note{font-size:13px;color:#8a8596;margin-top:12px;text-align:center}
`, `<header class="nav">arbor</header>
<main class="card">
  <div class="prog"><i id="bar"></i></div>
  <section class="step on start" data-step="0"><span class="eyebrow">60-second quiz</span><h1>Find the greens routine you will actually keep</h1><p>Answer 3 quick questions and we will show you where to start.</p><button class="btn" onclick="go(1)">Start the quiz →</button><p class="note">No email needed to see your result.</p></section>
  <section class="step" data-step="1"><div class="eyebrow">Question 1 of 3</div><div class="q">What usually stops you sticking with greens?</div><div class="ans"><button onclick="go(2)"><span>🤢</span>The taste</button><button onclick="go(2)"><span>⏱</span>Not enough time in the morning</button><button onclick="go(2)"><span>🧹</span>Blenders and cleanup</button><button onclick="go(2)"><span>🤷</span>I just forget</button></div></section>
  <section class="step" data-step="2"><div class="eyebrow">Question 2 of 3</div><div class="q">How do you like to drink it?</div><div class="ans"><button onclick="go(3)"><span>💧</span>Just water</button><button onclick="go(3)"><span>🥤</span>In a smoothie</button><button onclick="go(3)"><span>🧃</span>Mixed into juice</button></div></section>
  <section class="step" data-step="3"><div class="eyebrow">Question 3 of 3</div><div class="q">When would you take it?</div><div class="ans"><button onclick="go(4)"><span>🌅</span>First thing in the morning</button><button onclick="go(4)"><span>🏋️</span>After a workout</button><button onclick="go(4)"><span>🌙</span>Whenever I remember</button></div></section>
  <section class="step res" data-step="4"><span class="eyebrow">Your result</span><h2>Start with one scoop in cold water each morning</h2><div class="art">${pouch()}</div><ul class="why"><li>Dissolves cold, no blender</li><li>Green apple and mint flavour</li><li>30-day money-back guarantee</li></ul><a class="btn" href="#">See my starter offer →</a></section>
</main>
<footer class="foot"><a href="#">Privacy</a><a href="#">Terms</a></footer>
<script>function go(n){document.querySelectorAll('.step').forEach(function(s){s.classList.toggle('on',+s.dataset.step===n)});document.getElementById('bar').style.width=(n/4*100)+'%';window.scrollTo({top:0,behavior:'smooth'})}</script>`);

// ---------------------------------------------------------------- Comparison
const comparison = doc('Arbor vs. typical greens', '--accent:#0f766e;--ink:#111827', `
.nav{border-bottom:1px solid #eef0f2}.nav .wrap{height:60px;display:flex;align-items:center;justify-content:space-between}.nav b{font-size:20px;letter-spacing:-.03em}
.hero{padding:44px 0 20px;text-align:center}.hero h1{font-size:clamp(30px,5.4vw,50px);line-height:1.08;letter-spacing:-.03em;margin:12px auto 14px;max-width:820px}.hero p{font-size:19px;color:#4b5563;max-width:620px;margin:0 auto}
.vs{display:grid;grid-template-columns:1fr auto 1fr;gap:14px;align-items:center;max-width:720px;margin:30px auto 10px}
.vs .side{border-radius:20px;padding:20px;text-align:center}.vs .us{background:linear-gradient(160deg,#e6f5f2,#c9ebe4)}.vs .them{background:#f3f4f6;filter:grayscale(1);opacity:.75}
.vs .side>div{width:110px;margin:0 auto 10px}.vs b{font-size:16px}.vs .x{font-weight:900;font-size:22px;color:#9ca3af}
.tbl{max-width:820px;margin:34px auto;border-radius:20px;overflow:hidden;border:1px solid #e5e7eb}
.tbl .r{display:grid;grid-template-columns:1.3fr 1fr 1fr;border-bottom:1px solid #eef0f2;font-size:15.5px}.tbl .r:last-child{border:0}
.tbl .r>div{padding:15px 14px;display:flex;align-items:center}.tbl .r>div:nth-child(2){background:#effaf7;justify-content:center;font-weight:700;color:var(--accent);text-align:center}.tbl .r>div:nth-child(3){justify-content:center;color:#6b7280;text-align:center}
.tbl .h{background:#111827;color:#fff;font-weight:700}.tbl .h>div:nth-child(2){background:var(--accent);color:#fff}.tbl .h>div:nth-child(3){color:#cbd5e1}
.why{background:#f8fafc;padding:50px 0}.why h2{font-size:clamp(26px,3.8vw,36px);letter-spacing:-.025em;text-align:center;margin-bottom:24px}
.g{display:grid;gap:16px}@media(min-width:820px){.g{grid-template-columns:repeat(3,1fr)}}.c{background:#fff;border-radius:18px;padding:22px;border:1px solid #e5e7eb}.c b{display:block;font-size:18px;margin-bottom:6px}.c p{color:#4b5563;font-size:15.5px}
.cta{padding:50px 0;text-align:center}.cta h2{font-size:clamp(26px,4vw,38px);letter-spacing:-.03em;margin-bottom:10px}.cta p{color:#4b5563;margin-bottom:20px}.cta .btn{max-width:420px;margin:0 auto}
`, `<header class="nav"><div class="wrap"><b>arbor</b><span style="font-size:13px;color:#6b7280">Compare</span></div></header>
<section class="hero narrow"><span class="eyebrow">Side by side</span><h1>Arbor vs. the greens powder already in your cupboard</h1><p>Same goal, very different mornings. Here is how they compare.</p>
<div class="vs"><div class="side us"><div>${pouch()}</div><b>Arbor</b></div><span class="x">VS</span><div class="side them"><div>${pouch('#6b7280', '#4b5563', 'GREENS', 'TYPICAL POWDER')}</div><b>Typical greens</b></div></div></section>
<section class="wrap"><div class="tbl">
  <div class="r h"><div></div><div>Arbor</div><div>Typical greens</div></div>
  <div class="r"><div>Mixes in cold water</div><div>✓ Yes</div><div>Often needs a blender</div></div>
  <div class="r"><div>Taste</div><div>Green apple and mint</div><div>Earthy or grassy</div></div>
  <div class="r"><div>Servings per tub</div><div>30</div><div>Varies</div></div>
  <div class="r"><div>Money-back guarantee</div><div>✓ 30 days</div><div>Varies</div></div>
  <div class="r"><div>Free shipping</div><div>✓ Yes</div><div>Varies</div></div>
</div></section>
<section class="why"><div class="wrap"><h2>Why people switch</h2><div class="g">
  <div class="c"><span class="stars">★★★★★</span><b>"No more clumps"</b><p>"Mixes in seconds and doesn't taste like grass."</p></div>
  <div class="c"><span class="stars">★★★★★</span><b>"I finished the tub"</b><p>"The first greens I've finished a whole tub of."</p></div>
  <div class="c"><span class="stars">★★★★★</span><b>"Easy habit"</b><p>"The only habit I've kept all year."</p></div>
</div></div></section>
<section class="cta narrow"><h2>Make the switch, risk free</h2><p>Try Arbor for 30 days. Keep it or get your money back.</p><a class="btn" href="#">Try Arbor today →</a></section>
<div class="sticky"><a class="btn" href="#">Try Arbor today →</a></div>
<footer class="foot"><a href="#">Privacy</a><a href="#">Terms</a></footer>`);

// ---------------------------------------------------------------- Expert story
const expert = doc('A dietitian on why greens habits fail', '--accent:#9a3412;--ink:#1c1917;--bg:#fffdf9', `
.mast{border-bottom:1px solid #eee5da}.mast .wrap{height:58px;display:flex;align-items:center;justify-content:space-between}.mast b{font-family:${SERIF};font-size:21px}
.hero{padding:40px 0 24px}.hero h1{font-family:${SERIF};font-size:clamp(30px,5.2vw,46px);line-height:1.12;letter-spacing:-.02em;margin:12px 0 16px}.hero .dek{font-size:20px;color:#57534e}
.exp{display:flex;gap:16px;align-items:center;background:#fff;border:1px solid #eee5da;border-radius:18px;padding:16px 18px;margin:24px 0}
.exp .av{width:64px;height:64px;border-radius:50%;background:linear-gradient(135deg,#fed7aa,#fb923c);display:flex;align-items:center;justify-content:center;font-weight:800;color:#7c2d12;font-size:20px;flex-shrink:0}
.exp b{display:block;font-size:17px}.exp span{font-size:14px;color:#78716c}
.body p{font-family:${SERIF};font-size:20px;line-height:1.7;margin-bottom:20px;color:#292524}
.body h2{font-size:25px;letter-spacing:-.015em;margin:34px 0 12px}
.qa{border-left:3px solid var(--accent);padding-left:18px;margin:24px 0}.qa .qq{font-weight:800;font-size:18px;margin-bottom:8px}.qa p{margin-bottom:0}
.key{background:#fff7ed;border-radius:18px;padding:22px 24px;margin:28px 0}.key h3{font-size:14px;letter-spacing:.1em;text-transform:uppercase;color:var(--accent);margin-bottom:10px}.key li{margin:8px 0 8px 18px;font-size:17px}
.prod{display:grid;gap:18px;align-items:center;background:#fff;border:2px solid var(--accent);border-radius:22px;padding:24px;margin:34px 0}@media(min-width:760px){.prod{grid-template-columns:180px 1fr}}
.prod h3{font-size:23px;letter-spacing:-.015em;margin-bottom:6px}.prod p{font-size:16px;color:#57534e;margin-bottom:16px;font-family:${SANS}}
.disc{font-size:13px;color:#a8a29e;margin-top:10px}
`, `<header class="mast"><div class="wrap"><b>Arbor Notes</b><span style="font-size:13px;color:#78716c">Expert interview</span></div></header>
<article class="narrow">
  <section class="hero"><span class="eyebrow">Expert interview</span><h1>"Most people quit greens in week one. The reason is not what you think."</h1><p class="dek">We asked a dietitian why healthy habits fall apart, and what makes the ones that last different.</p>
  <div class="exp"><div class="av">MO</div><div><b>[Expert name], [credentials]</b><span>Only use a real expert who has agreed to be quoted.</span></div></div></section>
  <div class="body">
    <p>Everyone knows they should eat more greens. Very few people do it every day, and the gap is rarely about knowledge.</p>
    <div class="qa"><div class="qq">Why do people give up on greens powders so fast?</div><p>"Because the routine costs too much. If it needs a blender and tastes bad, you are asking for willpower every single morning."</p></div>
    <div class="qa"><div class="qq">So what should people look for?</div><p>"Something you can take in under a minute that you do not have to force down. The best habit is the one you repeat."</p></div>
    <div class="key"><h3>Key takeaways</h3><ul><li>Friction kills habits faster than taste.</li><li>Pick something that fits the routine you already have.</li><li>Give any change 30 days before you judge it.</li></ul></div>
    <h2>Where Arbor fits</h2>
    <p>Arbor dissolves in cold water and tastes like green apple and mint, which removes the two reasons people quit most.</p>
    <div class="prod"><div style="max-width:170px;margin:0 auto">${pouch()}</div><div><h3>Arbor Daily Greens</h3><p>One scoop, cold water, ten seconds. Backed by a 30-day money-back guarantee.</p><a class="btn" href="#">See if it fits your routine →</a></div></div>
    <p class="disc">The expert's views are their own. This page is an advertisement.</p>
  </div>
</article>
<div class="sticky"><a class="btn" href="#">See if it fits your routine →</a></div>
<footer class="foot"><a href="#">Privacy</a><a href="#">Terms</a></footer>`);

// ---------------------------------------------------------------- Checkout bridge
const bridge = doc('Choose your Arbor bundle', '--accent:#15803d;--ink:#111317;--bg:#f6f7f5', `
.nav{background:#fff;border-bottom:1px solid #e9ebe7}.nav .wrap{height:60px;display:flex;align-items:center;justify-content:space-between}.nav b{font-size:20px;letter-spacing:-.03em}
.steps{display:flex;gap:8px;align-items:center;font-size:13px;color:#888}.steps .on{color:var(--ink);font-weight:700}
.box{max-width:620px;margin:26px auto 60px;padding:0 16px}
h1{font-size:clamp(26px,4.4vw,36px);letter-spacing:-.03em;line-height:1.12;text-align:center;margin:8px 0}
.lead{text-align:center;color:#555;margin-bottom:22px}
.timer{background:#111317;color:#fff;border-radius:12px;padding:11px 14px;text-align:center;font-size:14px;margin-bottom:18px}
.pk{display:flex;align-items:center;gap:14px;background:#fff;border:2px solid #e3e6e1;border-radius:18px;padding:14px 16px;margin-bottom:10px;cursor:pointer;position:relative}
.pk.on{border-color:var(--accent);box-shadow:0 10px 30px -18px var(--accent)}
.pk .dot{width:22px;height:22px;border-radius:50%;border:2px solid #c7cbc4;flex-shrink:0}.pk.on .dot{border:7px solid var(--accent)}
.pk .art{width:58px;flex-shrink:0}.pk b{display:block;font-size:17px}.pk small{color:#666;font-size:13.5px}
.pk .pr{margin-left:auto;text-align:right;font-weight:800;font-size:19px}.pk .pr s{display:block;font-size:13px;color:#999;font-weight:500}
.pk .flag{position:absolute;top:-11px;right:16px;background:var(--accent);color:#fff;font-size:11px;font-weight:800;padding:4px 10px;border-radius:999px}
.sum{background:#fff;border-radius:16px;padding:16px 18px;margin:16px 0;font-size:15px}.sum div{display:flex;justify-content:space-between;padding:5px 0}.sum .t{font-weight:800;font-size:17px;border-top:1px solid #eee;margin-top:6px;padding-top:10px}
.pay{display:flex;justify-content:center;gap:8px;margin-top:12px;font-size:12px;color:#777}.pay span{border:1px solid #ddd;border-radius:6px;padding:3px 8px;background:#fff}
.g{display:flex;gap:14px;align-items:center;background:#fff;border-radius:16px;padding:16px;margin-top:18px;font-size:14.5px;color:#444}.g .s{width:54px;height:54px;border-radius:50%;background:#dcfce7;color:#166534;display:flex;align-items:center;justify-content:center;font-weight:800;font-size:12px;flex-shrink:0;text-align:center;line-height:1.1}
.mini{background:#fff;border-radius:16px;padding:16px;margin-top:12px;font-size:15px}.mini span{font-size:13px;color:#888}
`, `<header class="nav"><div class="wrap"><b>arbor</b><div class="steps"><span class="on">1 Choose</span>›<span>2 Checkout</span>›<span>3 Done</span></div></div></header>
<main class="box">
  <h1>Choose your starting bundle</h1><p class="lead">Every bundle ships free and is covered by our 30-day guarantee.</p>
  <label class="pk"><span class="dot"></span><span class="art">${pouch()}</span><span><b>1 Tub</b><small>30 servings</small></span><span class="pr">$59</span></label>
  <label class="pk on"><span class="flag">BEST VALUE</span><span class="dot"></span><span class="art">${pouch()}</span><span><b>3 Tubs</b><small>90 servings · $49 per tub</small></span><span class="pr">$147<s>$177</s></span></label>
  <label class="pk"><span class="dot"></span><span class="art">${pouch()}</span><span><b>6 Tubs</b><small>180 servings · $44 per tub</small></span><span class="pr">$264<s>$354</s></span></label>
  <div class="sum"><div><span>3 Tubs</span><span>$147</span></div><div><span>Shipping</span><span>Free</span></div><div class="t"><span>Total</span><span>$147</span></div></div>
  <a class="btn" href="#">Continue to secure checkout →</a>
  <div class="pay"><span>VISA</span><span>Mastercard</span><span>Amex</span><span>PayPal</span><span>Apple Pay</span></div>
  <div class="g"><div class="s">30-DAY<br>GUARANTEE</div><div>Try it for 30 days. If it is not for you, email us for a full refund.</div></div>
  <div class="mini"><span class="stars">★★★★★</span><br>"Mixes in seconds and doesn't taste like grass."<br><span>Verified buyer</span></div>
</main>
<footer class="foot"><a href="#">Privacy</a><a href="#">Terms</a></footer>`);

const CORE_TEMPLATES = [
  { id: 'advertorial-story', kind: 'advertorial', category: 'advertorial', name: 'Comfort Story Article', description: 'A daily annoyance turns into a reassuring story.', outline: ['Advertorial label and editorial masthead', 'Story headline and dek', 'Byline', 'Hero image', 'Relatable problem story', 'Customer pull quote', 'Why the old way fails', 'Mechanism list (what is different)', 'Customer reviews', 'Offer box with guarantee and CTA', 'Sticky mobile CTA'], html: advertorial },
  { id: 'listicle-reasons', kind: 'listicle', category: 'listicle', name: 'Numbered Reasons', description: 'Wins over new visitors one point at a time.', outline: ['Announcement bar', 'Headline "N reasons…" with highlight', 'Rating line', '4 to 7 numbered reasons, each with image and tag', 'Verdict block with product, ticks and CTA', 'Sticky mobile CTA'], html: listicle },
  { id: 'product-pdp', kind: 'product', category: 'product', name: 'Classic Product Page', description: 'Photos, price and the add to cart button come first.', outline: ['Shipping bar and nav', 'Gallery with thumbnails', 'Buy box: rating, title, one-line promise, price, purchase options, add to cart, trust badges', 'Accordion: ingredients, how to use, shipping', 'Benefits strip', 'Reviews grid', 'Sticky add-to-cart'], html: product },
  { id: 'sales-longform', kind: 'sales', category: 'sales', name: 'Long-Form Sales Page', description: 'Dark hero, the problem, the mechanism, proof, a bundle stack and the guarantee.', outline: ['Dark hero: eyebrow, big promise, CTA, rating', 'Problem and agitation', 'Mechanism (3 cards)', 'Customer quote', 'Bundle offer stack (1/3/6)', 'Guarantee seal', 'FAQ', 'Sticky CTA'], html: sales },
  { id: 'quiz-routine', kind: 'quiz', category: 'quiz', name: 'Routine Quiz', description: 'Three questions, then a personal recommendation and the offer.', outline: ['Start screen with promise', '3 multiple-choice questions with progress bar', 'Result: recommendation, reasons, product and CTA'], html: quiz },
  { id: 'comparison-vs', kind: 'comparison', category: 'listicle', name: 'Side by Side Comparison', description: 'Puts your product next to the best-known option.', outline: ['Headline: brand vs the usual option', 'VS visual', 'Comparison table (brand first, every row a win or tie)', 'Why people switch (reviews)', 'Risk-free CTA'], html: comparison },
  { id: 'expert-interview', kind: 'expert', category: 'advertorial', name: 'Expert Interview', description: 'A specialist explains the routine the product fits into.', outline: ['Masthead', 'Quote headline', 'Expert card (real, consenting expert only)', 'Q and A on the cause', 'Key takeaways box', 'Where the product fits', 'Product box with CTA', 'Disclosure'], html: expert },
  { id: 'bridge-bundles', kind: 'bridge', category: 'checkout', name: 'Checkout Bridge', description: 'Pick a bundle, see the total, then go to checkout.', outline: ['Nav with checkout steps', 'Headline', 'Bundle picker (1/3/6)', 'Order summary', 'Checkout button and payment marks', 'Guarantee', 'One review'], html: bridge },
];

const catOrder = (c) => { const i = CATEGORIES.findIndex((x) => x.id === c); return i < 0 ? 99 : i; };
/** Every page template, grouped by gallery category (stable within a category). */
export const PAGE_TEMPLATES = [...CORE_TEMPLATES, ...advertorialListicle, ...productPages, ...salesQuiz, ...checkoutInteractive]
  .filter((t) => t && t.id && t.html && KINDS.some((k) => k.id === t.kind))
  .map((t) => ({ ...t, category: t.category || t.kind }))
  .sort((a, b) => catOrder(a.category) - catOrder(b.category));

export const FUNNEL_TEMPLATES = [
  { id: 'custom', name: 'Build Your Own', tagline: 'Pick any templates, in any order.', steps: [], checkout: true },
  { id: 'article-product', name: 'Article to Product', tagline: 'A story article warms them up for the product page.', steps: ['advertorial', 'product'], checkout: true },
  { id: 'reasons-product', name: 'List to Product', tagline: 'A list of reasons, then the product page.', steps: ['listicle', 'product'], checkout: true },
  { id: 'vs-product', name: 'Comparison to Product', tagline: 'Show how you compare, then the product page.', steps: ['comparison', 'product'], checkout: true },
  { id: 'expert-product', name: 'Expert to Product', tagline: 'An expert explains, then the product page.', steps: ['expert', 'product'], checkout: true },
  { id: 'quiz-product', name: 'Quiz to Product', tagline: 'A personal result, then the product page.', steps: ['quiz', 'product'], checkout: true },
  { id: 'vsl-product', name: 'Video to Product', tagline: 'A video sales letter, then the buy box.', steps: ['vsl', 'product'], checkout: true },
  { id: 'article-reasons-product', name: 'Article, List, Product', tagline: 'A story, then the reasons, then the product page.', steps: ['advertorial', 'listicle', 'product'], checkout: true },
  { id: 'lead-product', name: 'Free Guide to Product', tagline: 'Trade a free guide for an email, then show the offer.', steps: ['lead', 'product'], checkout: true },
];

/** The template a bare kind (a funnel step, the build_page tool's `kind`) resolves to: the core one when there is one. */
const kindDefault = (kind) => CORE_TEMPLATES.find((t) => t.kind === kind) || PAGE_TEMPLATES.find((t) => t.kind === kind) || null;
export const getTemplate = (idOrKind) => PAGE_TEMPLATES.find((t) => t.id === idOrKind) || kindDefault(idOrKind);
export const getFunnel = (fid) => FUNNEL_TEMPLATES.find((f) => f.id === fid) || null;
export const templateList = () => PAGE_TEMPLATES.map(({ html, ...t }) => ({ ...t, kind_default: kindDefault(t.kind)?.id === t.id, kind_label: kindLabel(t.kind), category_label: CATEGORIES.find((c) => c.id === t.category)?.label || kindLabel(t.kind) }));
export const funnelList = () => FUNNEL_TEMPLATES.map((f) => ({ ...f, chain: [...f.steps.map(kindLabel).map((l) => (l === 'Advertorial' ? 'Article' : l)), ...(f.checkout && f.steps.length ? ['Shopify Checkout'] : [])] }));
