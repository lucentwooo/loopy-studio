// Build page templates: checkout steps (checkout, upsell, thank you) and playable ad end cards.
// See kit.js for the shared helpers and the template object shape. Sample copy uses made-up products.
import { SANS, SERIF, pouch, doc } from './kit.js';

const PAY_MARKS = '<span>VISA</span><span>Mastercard</span><span>Amex</span><span>PayPal</span><span>Apple Pay</span>';
const FORM_CSS = `button,input{font-family:inherit}
input[type=text],input[type=email],input:not([type]){font-size:15.5px;width:100%;padding:13px 14px;border:1.5px solid var(--line,#dfe3eb);border-radius:11px;background:var(--field,#fbfcfd);color:var(--ink)}
input:focus{outline:none;border-color:var(--accent);background:#fff}`;

// Interactive end cards: full-screen portrait on phones, a phone-shaped stage on a coloured backdrop on wide screens.
// Inside the stage, size with cqw/cqh so the card scales the same in both places.
const STAGE = (backdrop) => `html,body{height:100%}
body{display:flex;align-items:center;justify-content:center;background:${backdrop};overflow:hidden}
.stage{position:relative;width:100vw;height:100vh;height:100dvh;overflow:hidden;container-type:size;isolation:isolate}
@media(min-width:600px) and (min-height:560px){.stage{width:auto;height:min(calc(100vh - 56px),880px);aspect-ratio:390/844;border-radius:40px;box-shadow:0 0 0 9px #0c0c10,0 0 0 10px #ffffff26,0 60px 120px -40px #000d}}`;

// ---------------------------------------------------------------- 1. Four Step Checkout
const fourStep = doc('Checkout · Arbor', '--accent:#2448d8;--ink:#0b1220;--bg:#f2f4f8', `${FORM_CSS}
.nav{background:#fff;border-bottom:1px solid #e3e7ef}.nav .wrap{height:62px;display:flex;align-items:center;justify-content:space-between}
.nav b{font-size:21px;letter-spacing:-.04em}.lock{font-size:13px;color:#5b6478}
.lay{display:grid;gap:18px;padding:26px 20px 120px}@media(min-width:900px){.lay{grid-template-columns:1fr 384px;gap:34px;padding-top:34px;padding-bottom:60px;align-items:start}}
h1{font-size:clamp(26px,3.2vw,34px);letter-spacing:-.035em;line-height:1.1}.sub{color:#5b6478;font-size:15.5px;margin:6px 0 18px}
.packs{display:grid;grid-template-columns:repeat(3,1fr);gap:10px;margin-bottom:20px}
.pack{position:relative;background:#fff;border:2px solid #e1e5ee;border-radius:16px;padding:16px 8px 12px;text-align:center;cursor:pointer;color:inherit;font-size:15px}
.pack.on{border-color:var(--accent);background:#f7f8ff;box-shadow:0 14px 30px -20px var(--accent)}
.pack .art{display:flex;justify-content:center;height:56px;margin:0 auto 6px}.pack .art svg{width:44px;flex-shrink:0}.pack .art svg+svg{margin-left:-26px}.pack b{display:block}.pack .pp{display:block;font-weight:800;font-size:20px;letter-spacing:-.02em}.pack small{display:block;color:#7a8296;font-size:12px}
.pack .flag{position:absolute;top:-10px;left:50%;transform:translateX(-50%);background:var(--accent);color:#fff;font-size:10px;font-weight:800;padding:3px 9px;border-radius:99px;white-space:nowrap;letter-spacing:.06em}
.step{background:#fff;border:1px solid #e3e7ef;border-radius:18px;padding:20px;margin-bottom:12px}
.step h2{display:flex;align-items:center;gap:12px;font-size:17px;letter-spacing:-.01em;margin-bottom:14px}
.step h2 i{font-style:normal;width:28px;height:28px;border-radius:50%;background:var(--ink);color:#fff;font-size:13px;display:flex;align-items:center;justify-content:center}
.step h2 span{margin-left:auto;font-size:12.5px;color:#7a8296;font-weight:500}
.f{display:grid;gap:10px}.f2{display:grid;grid-template-columns:1fr 1fr;gap:10px}.f3{display:grid;grid-template-columns:1.4fr 1fr 1fr;gap:10px}
.chk{display:flex;gap:8px;align-items:center;font-size:14px;color:#5b6478}
.ship{display:flex;align-items:center;gap:12px;border:1.5px solid #dfe3eb;border-radius:12px;padding:12px 14px;cursor:pointer;margin-bottom:8px;font-size:15px}
.ship.on{border-color:var(--accent);background:#f5f7ff}.ship small{display:block;color:#7a8296;font-size:13px}.ship em{margin-left:auto;font-style:normal;font-weight:700}
.dot{width:20px;height:20px;border-radius:50%;border:2px solid #c3c9d6;flex-shrink:0}.on>.dot{border:6px solid var(--accent)}
.tabs{display:grid;grid-template-columns:repeat(3,1fr);gap:6px;background:#eef1f6;border-radius:12px;padding:4px;margin-bottom:12px}
.tabs button{border:0;background:none;padding:9px;border-radius:9px;font-size:14px;font-weight:600;color:#5b6478;cursor:pointer}.tabs .on{background:#fff;color:var(--ink);box-shadow:0 2px 6px #0b122014}
.alt{display:none;font-size:14.5px;color:#5b6478;background:#f6f8fb;border-radius:12px;padding:16px;text-align:center}
.sum{background:#fff;border:1px solid #e3e7ef;border-radius:20px;padding:22px}@media(min-width:900px){.sum{position:sticky;top:20px}}
.sum h3{font-size:16px;margin-bottom:14px}
.li{display:flex;gap:12px;align-items:center;padding-bottom:14px;border-bottom:1px solid #eef0f4}
.th{position:relative;width:58px;height:58px;border-radius:12px;background:#eef2ea;display:flex;align-items:center;justify-content:center;flex-shrink:0}.th svg{width:34px}
.th em{position:absolute;top:-7px;right:-7px;background:#5b6478;color:#fff;font-style:normal;font-size:11px;font-weight:700;width:20px;height:20px;border-radius:50%;display:flex;align-items:center;justify-content:center}
.li small{display:block;color:#7a8296;font-size:13px}.li .pr{margin-left:auto;font-weight:700}
.code{display:flex;gap:8px;margin:14px 0}.code button{border:0;background:#e9ecf3;border-radius:11px;padding:0 16px;font-weight:700;color:#5b6478;cursor:pointer}
.rows div{display:flex;justify-content:space-between;font-size:15px;padding:4px 0;color:#3c4456}.rows .sv{color:#15803d}
.rows .t{font-weight:800;font-size:19px;color:var(--ink);border-top:1px solid #eef0f4;margin-top:8px;padding-top:12px}
.sum .btn{margin-top:16px}
.pay{display:flex;flex-wrap:wrap;justify-content:center;gap:6px;margin-top:12px;font-size:11.5px;color:#6b7385}.pay span{border:1px solid #dfe3eb;border-radius:6px;padding:3px 7px;background:#fff;font-weight:600}
.g{display:flex;gap:12px;align-items:center;margin-top:16px;padding-top:16px;border-top:1px solid #eef0f4;font-size:13.5px;color:#4a5263}
.g b{flex-shrink:0;width:56px;height:56px;border-radius:50%;background:#e7ecff;color:var(--accent);font-size:9px;letter-spacing:.02em;line-height:1.1;text-align:center;display:flex;align-items:center;justify-content:center}
.rv{margin-top:12px;font-size:14px;color:#3c4456;background:#f6f8fb;border-radius:12px;padding:12px 14px}.rv span{font-size:12.5px;color:#7a8296}.rv .stars{color:#f5a623}
`, `<header class="nav"><div class="wrap"><b>arbor</b><span class="lock">🔒 Secure checkout</span></div></header>
<main class="wrap lay">
<div>
  <h1>Pick your pack size</h1><p class="sub">Every pack ships free and is covered by a 30-day money-back guarantee.</p>
  <div class="packs">
    <button class="pack" data-q="1" data-p="59" data-w="59"><span class="art">${pouch()}</span><b>1 Tub</b><span class="pp">$59</span><small>30 servings</small></button>
    <button class="pack on" data-q="3" data-p="147" data-w="177"><span class="flag">MOST POPULAR</span><span class="art">${pouch()}${pouch()}</span><b>3 Tubs</b><span class="pp">$147</span><small>$49 per tub</small></button>
    <button class="pack" data-q="6" data-p="264" data-w="354"><span class="art">${pouch()}${pouch()}${pouch()}</span><b>6 Tubs</b><span class="pp">$264</span><small>$44 per tub</small></button>
  </div>
  <section class="step"><h2><i>1</i>Contact<span>For order updates</span></h2><div class="f"><input type="email" placeholder="Email address"><label class="chk"><input type="checkbox" checked> Send me routine tips and early offers</label></div></section>
  <section class="step"><h2><i>2</i>Shipping address</h2><div class="f"><div class="f2"><input placeholder="First name"><input placeholder="Last name"></div><input placeholder="Street address"><div class="f3"><input placeholder="City"><input placeholder="State"><input placeholder="ZIP"></div></div></section>
  <section class="step"><h2><i>3</i>Shipping method</h2>
    <label class="ship on" data-s="0"><span class="dot"></span><span><b>Standard</b><small>3–5 business days, tracked</small></span><em>Free</em></label>
    <label class="ship" data-s="9"><span class="dot"></span><span><b>Express</b><small>1–2 business days</small></span><em>$9.00</em></label></section>
  <section class="step"><h2><i>4</i>Payment<span>🔒 Encrypted</span></h2>
    <div class="tabs"><button class="on" data-t="card">Card</button><button data-t="alt">PayPal</button><button data-t="alt">Apple Pay</button></div>
    <div class="f" id="cardf"><input placeholder="Card number"><div class="f2"><input placeholder="MM / YY"><input placeholder="CVC"></div><input placeholder="Name on card"></div>
    <div class="alt" id="altf">You will confirm the payment in a secure window after you press Pay.</div></section>
</div>
<aside class="sum"><h3>Order summary</h3>
  <div class="li"><span class="th">${pouch()}<em id="qty">3</em></span><span><b>Arbor Daily Greens</b><small id="lname">3 Tubs · 90 servings</small></span><span class="pr" id="lpr">$177.00</span></div>
  <div class="code"><input placeholder="Discount code"><button>Apply</button></div>
  <div class="rows"><div><span>Subtotal</span><span id="sub">$177.00</span></div><div class="sv"><span>Pack savings</span><span id="sav">−$30.00</span></div><div><span>Shipping</span><span id="shp">Free</span></div><div class="t"><span>Total</span><span id="tot">$147.00</span></div></div>
  <button class="btn paybtn">Pay $147.00</button>
  <div class="pay">${PAY_MARKS}</div>
  <div class="g"><b>30-DAY<br>GUARANTEE</b><span>Drink it for 30 days. Not for you? Email us for a full refund, no return needed.</span></div>
  <div class="rv"><span class="stars">★★★★★</span><br>"Mixes in seconds and doesn't taste like grass." <span>Verified buyer</span></div>
</aside>
</main>
<div class="sticky"><button class="btn paybtn">Pay $147.00</button></div>
<footer class="foot"><a href="#">Refund policy</a><a href="#">Privacy</a><a href="#">Terms</a></footer>
<script>(function(){var q=3,p=147,w=177,s=0,$=function(i){return document.getElementById(i)};
function m(n){return '$'+n.toFixed(2)}
function draw(){$('qty').textContent=q;$('lname').textContent=q+(q>1?' Tubs · ':' Tub · ')+q*30+' servings';$('lpr').textContent=m(w);$('sub').textContent=m(w);
$('sav').textContent=w>p?'−'+m(w-p):'$0.00';$('shp').textContent=s?m(s):'Free';$('tot').textContent=m(p+s);
document.querySelectorAll('.paybtn').forEach(function(b){b.textContent='Pay '+m(p+s)})}
document.querySelectorAll('.pack').forEach(function(b){b.onclick=function(){document.querySelectorAll('.pack').forEach(function(x){x.classList.toggle('on',x===b)});q=+b.dataset.q;p=+b.dataset.p;w=+b.dataset.w;draw()}});
document.querySelectorAll('.ship').forEach(function(b){b.onclick=function(){document.querySelectorAll('.ship').forEach(function(x){x.classList.toggle('on',x===b)});s=+b.dataset.s;draw()}});
document.querySelectorAll('.tabs button').forEach(function(b){b.onclick=function(){document.querySelectorAll('.tabs button').forEach(function(x){x.classList.toggle('on',x===b)});var c=b.dataset.t==='card';$('cardf').style.display=c?'':'none';$('altf').style.display=c?'none':'block'}});
draw()})()</script>`);

// ---------------------------------------------------------------- 2. Reserved Order Checkout
const reserved = doc('Your order is reserved', '--accent:#f5a524;--ink:#0d1526;--bg:#f4f1ea', `${FORM_CSS}
.res{position:sticky;top:0;z-index:5;background:var(--ink);color:#fff}
.res .wrap{display:flex;align-items:center;justify-content:center;gap:12px;height:56px;font-size:15px}
.res b{font-variant-numeric:tabular-nums;font-size:22px;letter-spacing:.02em;color:var(--accent);background:#ffffff12;padding:2px 10px;border-radius:8px}
.res i{position:absolute;left:0;right:0;bottom:0;height:3px;background:#ffffff1a}.res u{display:block;height:100%;width:100%;background:var(--accent);transition:width .25s linear}
.res.out b{color:#ff8a7a}
.brand{text-align:center;font-weight:800;font-size:20px;letter-spacing:-.04em;padding:18px 0 0}
.lay{display:grid;gap:18px;max-width:1040px;margin:18px auto 60px;padding:0 16px}@media(min-width:900px){.lay{grid-template-columns:1fr 1.05fr;gap:26px;margin-top:26px}}
.prod{background:radial-gradient(500px 300px at 30% 20%,#22324f,var(--ink));color:#fff;border-radius:24px;padding:24px;display:grid;grid-template-columns:96px 1fr;gap:16px;align-items:center}
@media(min-width:900px){.prod{display:block;padding:34px;text-align:left}.prod .art{width:200px;margin:6px auto 20px}}
.tag{display:inline-block;font-size:11px;font-weight:800;letter-spacing:.12em;color:var(--ink);background:var(--accent);padding:4px 9px;border-radius:6px;margin-bottom:10px}
.prod h1{font-size:clamp(21px,2.6vw,28px);line-height:1.15;letter-spacing:-.025em}
.price{margin:8px 0 2px;font-size:24px;font-weight:800}.price s{font-size:15px;color:#8d97ab;font-weight:500;margin:0 6px}.price em{font-style:normal;font-size:12.5px;background:#ffffff1a;padding:3px 8px;border-radius:99px;color:var(--accent)}
.inc{list-style:none;grid-column:1/-1;font-size:15px;color:#d4dae6;border-top:1px solid #ffffff1f;padding-top:14px;margin-top:4px}.inc li{padding:5px 0 5px 26px;position:relative}.inc li::before{content:"✓";position:absolute;left:0;color:var(--accent);font-weight:800}
.held{grid-column:1/-1;font-size:13.5px;color:#aab3c5}
.rv{grid-column:1/-1;background:#ffffff0f;border-radius:14px;padding:14px;font-size:14.5px;margin-top:6px}.rv span{display:block;color:#aab3c5;font-size:12.5px}.rv .stars{color:var(--accent);display:inline}
@media(max-width:899px){.held,.prod .rv{display:none}.inc{font-size:14px;padding-top:10px}.inc li{padding:3px 0 3px 24px}}
.form{background:#fff;border-radius:24px;padding:24px;box-shadow:0 30px 60px -40px #0d152655}@media(min-width:900px){.form{padding:32px}}
.form h2{font-size:22px;letter-spacing:-.025em}.form>p{color:#68708a;font-size:14.5px;margin:2px 0 18px}
.fl{display:grid;gap:10px;margin-bottom:18px}.f2{display:grid;grid-template-columns:1.5fr 1fr;gap:10px}
.lbl{font-size:12px;font-weight:800;letter-spacing:.1em;text-transform:uppercase;color:#8a90a2;margin-bottom:8px}
.pm{display:grid;gap:8px;margin-bottom:12px}
.opt{display:flex;align-items:center;gap:12px;border:1.5px solid #e2e5ec;border-radius:14px;padding:14px;cursor:pointer;font-weight:600;font-size:15.5px}
.opt.on{border-color:var(--ink);background:#fafbfc}.dot{width:20px;height:20px;border-radius:50%;border:2px solid #c3c9d6;flex-shrink:0}.opt.on .dot{border:6px solid var(--ink)}
.opt .mk{margin-left:auto;display:flex;gap:4px}.mk span{font-size:10px;font-weight:800;border:1px solid #dfe3eb;border-radius:5px;padding:2px 5px;color:#5b6478}
.ppnote{display:none;font-size:14.5px;color:#5b6478;background:#f6f7fa;border-radius:12px;padding:14px;margin-bottom:12px}
.form .btn{background:var(--accent);color:var(--ink);margin-top:6px}
.fine{font-size:12.5px;color:#8a90a2;text-align:center;margin-top:10px}
`, `<div class="res" id="res"><div class="wrap"><span id="msg">⏳ Your order is reserved for</span><b id="t">10:00</b></div><i><u id="bar"></u></i></div>
<div class="brand">arbor</div>
<main class="lay">
  <section class="prod">
    <div class="art">${pouch()}</div>
    <div><span class="tag">RESERVED FOR YOU</span><h1>Arbor Daily Greens · 3-Tub Pack</h1><div class="price">$147<s>$177</s><em>Save $30</em></div></div>
    <ul class="inc"><li>90 servings, green apple and mint</li><li>Free tracked shipping</li><li>30-day money-back guarantee</li></ul>
    <p class="held">Your price is held until the timer runs out.</p>
    <div class="rv"><span class="stars">★★★★★</span><br>"Took me a minute to order and it arrived in three days." <span>Verified buyer</span></div>
  </section>
  <form class="form" onsubmit="return false">
    <h2>Complete your order</h2><p>One form. About a minute.</p>
    <div class="lbl">Contact &amp; delivery</div>
    <div class="fl"><input type="email" placeholder="Email address"><input placeholder="Full name"><input placeholder="Street address"><div class="f2"><input placeholder="City"><input placeholder="ZIP"></div></div>
    <div class="lbl">Payment</div>
    <div class="pm"><label class="opt on" data-m="card"><span class="dot"></span>Credit or debit card<span class="mk"><span>VISA</span><span>MC</span><span>AMEX</span></span></label>
    <label class="opt" data-m="pp"><span class="dot"></span>PayPal<span class="mk"><span>PayPal</span></span></label></div>
    <div class="fl" id="cardf"><input placeholder="Card number"><div class="f2"><input placeholder="MM / YY"><input placeholder="CVC"></div></div>
    <div class="ppnote" id="ppf">You will log in to PayPal to confirm. Your reservation stays held.</div>
    <button class="btn" id="go">Complete order · $147</button>
    <p class="fine">🔒 Encrypted checkout · Charged once, no subscription</p>
  </form>
</main>
<footer class="foot"><a href="#">Refund policy</a><a href="#">Privacy</a><a href="#">Terms</a></footer>
<script>(function(){var $=function(i){return document.getElementById(i)},end=Date.now()+600000;
function pad(n){return (n<10?'0':'')+n}
function tick(){var s=Math.max(0,Math.ceil((end-Date.now())/1000));$('t').textContent=pad(Math.floor(s/60))+':'+pad(s%60);$('bar').style.width=(s/6)+'%';
if(s===0){$('res').classList.add('out');$('msg').textContent='Reservation ended. Order now to keep this price'}else setTimeout(tick,250)}
document.querySelectorAll('.opt').forEach(function(o){o.onclick=function(){document.querySelectorAll('.opt').forEach(function(x){x.classList.toggle('on',x===o)});var c=o.dataset.m==='card';
$('cardf').style.display=c?'':'none';$('ppf').style.display=c?'none':'block';$('go').textContent=c?'Complete order · $147':'Continue with PayPal · $147'}});
tick()})()</script>`);

// ---------------------------------------------------------------- 3. Single Offer Checkout
const single = doc('Arbor Daily Greens · Checkout', '--accent:#b4532a;--ink:#23201b;--bg:#f4efe6;--line:#e2d9ca;--field:#fffdf9', `${FORM_CSS}
.top{text-align:center;padding:22px 0 6px;font-family:${SERIF};font-size:26px;letter-spacing:.02em}.top small{display:block;font-family:${SANS};font-size:11px;letter-spacing:.24em;color:#8b7f6c;text-transform:uppercase}
.lay{display:grid;gap:22px;max-width:1060px;margin:16px auto 60px;padding:0 18px}@media(min-width:900px){.lay{grid-template-columns:1fr 1fr;gap:44px;align-items:start;margin-top:24px}}
.pic{background:radial-gradient(circle at 50% 40%,#f9e7d3,#ecc9a8);border-radius:28px;aspect-ratio:1/1;display:flex;align-items:center;justify-content:center;position:relative}.pic>div{width:46%}
@media(max-width:899px){.pic{aspect-ratio:16/11}.pic>div{width:34%}}
.pic .stamp{position:absolute;top:18px;left:18px;background:#fffdf9;border-radius:99px;padding:6px 12px;font-size:12.5px;font-weight:700}
.facts{display:grid;grid-template-columns:repeat(3,1fr);gap:8px;margin-top:10px}.facts div{background:#fffdf9;border-radius:14px;padding:12px;text-align:center;font-size:13px;color:#5d5446}.facts b{display:block;font-size:17px;color:var(--ink);font-family:${SERIF}}
h1{font-family:${SERIF};font-weight:600;font-size:clamp(32px,4vw,44px);line-height:1.05;letter-spacing:-.01em;margin:6px 0 8px}
.lead{color:#5d5446;font-size:17px;margin-bottom:20px}
.plan{border:2px solid var(--line);border-radius:20px;padding:18px;background:#fffdf9;transition:border-color .2s}.plan.on{border-color:var(--accent)}
.plan .row{display:flex;gap:14px;align-items:flex-start}.plan b{font-size:17px}.plan small{display:block;color:#6f6556;font-size:14px;margin-top:2px}
.sw{margin-left:auto;flex-shrink:0;width:52px;height:30px;border-radius:99px;border:0;background:#d4cab9;position:relative;cursor:pointer;transition:background .2s}
.sw i{position:absolute;top:3px;left:3px;width:24px;height:24px;border-radius:50%;background:#fff;box-shadow:0 2px 5px #0003;transition:transform .2s}.plan.on .sw{background:var(--accent)}.plan.on .sw i{transform:translateX(22px)}
.perks{list-style:none;display:grid;gap:4px;margin-top:12px;padding-top:12px;border-top:1px dashed var(--line);font-size:14.5px}.perks li::before{content:"✓ ";color:var(--accent);font-weight:800}
.plan:not(.on) .perks{opacity:.45}
.price{display:flex;align-items:baseline;gap:10px;margin:18px 0 16px;font-family:${SERIF}}.price b{font-size:38px;font-weight:600}.price s{color:#9a8f7c;font-size:19px}.price span{font-family:${SANS};font-size:14px;color:#6f6556}
.fl{display:grid;gap:10px;margin-bottom:14px}.f3{display:grid;grid-template-columns:2fr 1fr 1fr;gap:10px}
.lbl{font-size:12px;font-weight:700;letter-spacing:.14em;text-transform:uppercase;color:#8b7f6c;margin:4px 0 8px}
.btn{border-radius:99px}
.note{display:flex;gap:10px;align-items:center;justify-content:center;font-size:13px;color:#6f6556;margin-top:12px;flex-wrap:wrap}.note span{border:1px solid var(--line);border-radius:6px;padding:2px 7px;font-size:11px;font-weight:700;background:#fffdf9}
.rv{margin-top:20px;border-top:1px solid var(--line);padding-top:16px;font-family:${SERIF};font-size:17px;font-style:italic;color:#3d372e}.rv>span{display:block;font-family:${SANS};font-style:normal;font-size:12.5px;color:#8b7f6c;margin-top:4px}
@media(min-width:900px){.lay>div:first-child{position:sticky;top:24px}}
`, `<header class="top">Arbor<small>Daily Greens</small></header>
<main class="lay">
  <div><div class="pic"><span class="stamp">🍏 Green apple &amp; mint</span><div>${pouch()}</div></div>
    <div class="facts"><div><b>30</b>servings</div><div><b>10s</b>to mix</div><div><b>30-day</b>guarantee</div></div></div>
  <div>
    <span class="eyebrow">Checkout</span>
    <h1>Arbor Daily Greens</h1>
    <p class="lead">One scoop that dissolves in cold water. One short form below and it is on its way.</p>
    <div class="plan on" id="plan"><div class="row"><span><b>Refill plan · save 20%</b><small>A fresh tub every 30 days. Skip, pause or cancel in one click.</small></span><button class="sw" id="sw" role="switch" aria-checked="true" aria-label="Refill plan"><i></i></button></div>
      <ul class="perks"><li>$47.20 a tub instead of $59</li><li>Free shipping on every refill</li><li>Reminder email 3 days before each refill</li></ul></div>
    <div class="price"><b id="pr">$47.20</b><s id="was">$59.00</s><span id="per">every 30 days</span></div>
    <div class="lbl">Your details</div>
    <div class="fl"><input type="email" placeholder="Email address"><input placeholder="Full name"><input placeholder="Street address"><div class="f3"><input placeholder="City"><input placeholder="State"><input placeholder="ZIP"></div></div>
    <div class="lbl">Card</div>
    <div class="fl"><div class="f3"><input placeholder="Card number"><input placeholder="MM/YY"><input placeholder="CVC"></div></div>
    <button class="btn" id="go">Start my refill plan · $47.20</button>
    <div class="note">🔒 Secure · ${PAY_MARKS}</div>
    <p class="rv">"Ordered once on the refill plan and never had to think about it again."<span><span class="stars">★★★★★</span> Verified buyer</span></p>
  </div>
</main>
<footer class="foot"><a href="#">Refill terms</a><a href="#">Privacy</a><a href="#">Terms</a></footer>
<script>(function(){var $=function(i){return document.getElementById(i)},on=true;
$('sw').onclick=function(){on=!on;$('plan').classList.toggle('on',on);$('sw').setAttribute('aria-checked',on);
$('pr').textContent=on?'$47.20':'$59.00';$('was').style.display=on?'':'none';$('per').textContent=on?'every 30 days':'one time';
$('go').textContent=on?'Start my refill plan · $47.20':'Buy once · $59.00'}})()</script>`);

// ---------------------------------------------------------------- 4. One-Click Upsell
const upsell = doc('Wait, your order is not complete', '--accent:#0e9f6e;--ink:#1a1523;--bg:#fff9ee', `
.prog{max-width:720px;margin:0 auto;padding:22px 20px 18px}
.st{display:grid;grid-template-columns:repeat(3,1fr);font-size:13px;color:#958c7c;text-align:center;font-weight:600}.st .d{color:var(--accent)}.st .o{color:var(--ink)}
.bar{height:8px;background:#efe6d3;border-radius:99px;margin-top:10px;overflow:hidden}.bar i{display:block;height:100%;width:62%;background:linear-gradient(90deg,var(--accent),#34d399);border-radius:99px}
.warn{background:#d92d20;color:#fff;text-align:center;font-weight:800;font-size:clamp(17px,2.4vw,22px);letter-spacing:-.01em;padding:14px 16px}
.warn small{display:block;font-weight:500;font-size:14px;opacity:.9}
.off{display:grid;gap:26px;max-width:1040px;margin:0 auto;padding:30px 20px 60px;align-items:center}@media(min-width:900px){.off{grid-template-columns:1fr 1.1fr;gap:54px;padding-top:44px}}
.pic{position:relative;background:radial-gradient(circle at 50% 45%,#e9e3ff,#cfc4f5);border-radius:28px;aspect-ratio:1/1;display:flex;align-items:center;justify-content:center}
@media(max-width:899px){.pic{aspect-ratio:16/10}}
.pic .a{width:42%;transform:rotate(-4deg);position:relative;z-index:2}.pic .b{width:26%;position:absolute;right:14%;bottom:14%;opacity:.95;transform:rotate(6deg)}
.badge{position:absolute;top:18px;left:18px;background:var(--ink);color:#fff;font-size:12px;font-weight:800;letter-spacing:.1em;padding:7px 12px;border-radius:99px}
.pct{position:absolute;top:18px;right:18px;width:78px;height:78px;border-radius:50%;background:#ffd23f;display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center;font-weight:900;font-size:20px;line-height:1;transform:rotate(10deg)}.pct small{display:block;font-size:11px}
.copy .eyebrow{color:#d92d20}
h1{font-size:clamp(28px,3.6vw,40px);line-height:1.1;letter-spacing:-.035em;margin:10px 0 12px}
.copy>p{font-size:17.5px;color:#4b4558;margin-bottom:16px}
.ticks{list-style:none;margin-bottom:20px}.ticks li{padding:6px 0 6px 32px;position:relative;font-size:16.5px}.ticks li::before{content:"✓";position:absolute;left:0;top:7px;width:22px;height:22px;border-radius:50%;background:var(--accent);color:#fff;font-size:12px;font-weight:800;display:flex;align-items:center;justify-content:center}
.price{display:flex;align-items:baseline;gap:12px;margin-bottom:16px}.price b{font-size:40px;letter-spacing:-.03em}.price s{font-size:20px;color:#9a93a5}.price span{background:#ffe2de;color:#b42318;font-weight:800;font-size:13px;padding:4px 10px;border-radius:99px}
.yes{flex-direction:column;gap:2px;padding:20px;font-size:20px;animation:nudge 2.4s ease-in-out infinite}
@keyframes nudge{0%,80%,100%{transform:none}86%{transform:scale(1.03)}92%{transform:scale(.99)}}
.yes.done{background:var(--ink);animation:none}
.no{display:block;text-align:center;margin-top:14px;color:#7a7385;font-size:15px}
.fine{font-size:13px;color:#8a8494;text-align:center;margin-top:16px;border-top:1px solid #efe6d3;padding-top:14px}
`, `<div class="prog"><div class="st"><span class="d">✓ Order placed</span><span class="o">② One-time offer</span><span>③ Confirmation</span></div><div class="bar"><i></i></div></div>
<div class="warn">Wait, your order is not complete<small>One quick choice before we pack your box</small></div>
<main class="off">
  <div class="pic"><span class="badge">ONE-TIME OFFER</span><span class="pct">51%<small>OFF</small></span>
    <div class="a">${pouch('#5b47b8', '#33266e', 'ARBOR', 'EVENING CALM')}</div><div class="b">${pouch()}</div></div>
  <div class="copy">
    <span class="eyebrow">Only on this page</span>
    <h1>Add Arbor Evening Calm to your order for $19</h1>
    <p>Greens in the morning, calm at night. A caffeine-free chamomile and lemon balm blend that dissolves in warm water.</p>
    <ul class="ticks"><li>Pairs with the greens you just ordered</li><li>Ships in the same box, no extra shipping</li><li>Covered by the same 30-day guarantee</li></ul>
    <div class="price"><b>$19</b><s>$39</s><span>SAVE $20</span></div>
    <button class="btn yes" id="yes">Yes, add it to my order →<small>One click. No need to re-enter your card.</small></button>
    <a class="no" href="#">No thanks, I'll skip this offer</a>
    <p class="fine">Clicking "Yes" charges $19 to the card you just used. This price is not shown again after you leave this page.</p>
  </div>
</main>
<script>document.getElementById('yes').onclick=function(){this.classList.add('done');this.innerHTML='✓ Added to your order<small>Taking you to your confirmation…</small>'}</script>`);

// ---------------------------------------------------------------- 5. Thank You Page
const thankyou = doc('Thank you for your order', '--accent:#5b45e0;--ink:#1b1537;--bg:#f4f2fc', `
.nav{height:60px;display:flex;align-items:center;justify-content:center;font-weight:800;font-size:20px;letter-spacing:-.04em}
.hero{text-align:center;padding:18px 20px 30px}
.ok{width:74px;height:74px;margin:0 auto 16px}.ok circle{fill:var(--accent)}.ok path{fill:none;stroke:#fff;stroke-width:5;stroke-linecap:round;stroke-linejoin:round;stroke-dasharray:40;stroke-dashoffset:40;animation:tick .5s .3s ease forwards}
@keyframes tick{to{stroke-dashoffset:0}}
.hero h1{font-size:clamp(30px,4.6vw,46px);letter-spacing:-.04em;line-height:1.05;margin-bottom:10px}
.hero p{color:#5d5878;font-size:17px}.hero p b{color:var(--ink)}
.lay{display:grid;gap:18px;max-width:1080px;margin:0 auto;padding:0 18px 60px}@media(min-width:900px){.lay{grid-template-columns:1.25fr 1fr;gap:24px;align-items:start}}
.card{background:#fff;border-radius:22px;padding:24px;box-shadow:0 24px 50px -36px #1b153766}
.card h2{font-size:19px;letter-spacing:-.02em;margin-bottom:16px}
.tl{list-style:none;position:relative}.tl::before{content:"";position:absolute;left:15px;top:8px;bottom:60px;width:2px;background:#e4e0f5}
.tl li{position:relative;padding:0 0 18px 48px}.tl li:last-child{padding-bottom:0}
.tl i{position:absolute;left:0;top:0;width:32px;height:32px;border-radius:50%;background:#efecfd;color:var(--accent);font-style:normal;font-size:15px;display:flex;align-items:center;justify-content:center;border:2px solid #fff}
.tl li.done i{background:var(--accent);color:#fff}
.tl small{display:block;font-size:12px;font-weight:700;letter-spacing:.08em;text-transform:uppercase;color:var(--accent)}.tl b{display:block;font-size:16.5px}.tl span{font-size:15px;color:#5d5878}
.tip{margin-top:18px;background:#fbf7ea;border-radius:16px;padding:16px 18px;font-size:15px;color:#4b4527}.tip b{color:#2c2810}
.li{display:flex;gap:12px;align-items:center;padding:10px 0}.th{width:52px;height:52px;border-radius:12px;background:#eef2ea;display:flex;align-items:center;justify-content:center;flex-shrink:0}.th svg{width:30px}
.li small{display:block;color:#7c7896;font-size:13px}.li .pr{margin-left:auto;font-weight:700}
.rows{border-top:1px solid #efedf7;margin-top:6px;padding-top:10px}.rows div{display:flex;justify-content:space-between;padding:3px 0;font-size:15px;color:#4c4766}.rows .t{font-weight:800;color:var(--ink);font-size:17px}
.addr{font-size:14px;color:#5d5878;border-top:1px solid #efedf7;margin-top:12px;padding-top:12px}
.ref{margin-top:18px;background:linear-gradient(150deg,#2a2160,#5b45e0);color:#fff}
.ref h2{font-size:24px;line-height:1.15;margin-bottom:6px}.ref p{color:#d9d3ff;font-size:15px;margin-bottom:16px}
.code{display:flex;background:#ffffff1a;border:1.5px dashed #ffffff66;border-radius:14px;padding:6px 6px 6px 16px;align-items:center}
.code b{font-family:ui-monospace,Menlo,monospace;font-size:19px;letter-spacing:.08em;flex:1}
.code button{border:0;background:#fff;color:var(--ink);font:inherit;font-weight:800;font-size:15px;padding:11px 18px;border-radius:10px;cursor:pointer;min-width:96px}
.share{display:grid;grid-template-columns:repeat(3,1fr);gap:8px;margin-top:10px}.share a{text-align:center;text-decoration:none;background:#ffffff14;border-radius:10px;padding:10px;font-size:14px;font-weight:600}
.help{text-align:center;color:#7c7896;font-size:14px;margin-top:6px}
`, `<header class="nav">arbor</header>
<section class="hero">
  <svg class="ok" viewBox="0 0 74 74"><circle cx="37" cy="37" r="37"/><path d="M23 38l9 9 19-20"/></svg>
  <h1>Thank you, Jamie.<br>Your order is confirmed.</h1>
  <p>Order <b>#AR-20481</b> · A receipt is on its way to <b>jamie@example.com</b></p>
</section>
<main class="lay">
  <section class="card"><h2>What happens next</h2>
    <ol class="tl">
      <li class="done"><i>✓</i><small>Today</small><b>Order confirmed</b><span>We have your order and payment.</span></li>
      <li><i>📦</i><small>Within 24 hours</small><b>Packed and shipped</b><span>You get a tracking link by email the moment it leaves.</span></li>
      <li><i>🚚</i><small>3–5 business days</small><b>Arrives at your door</b><span>Tracked delivery, no signature needed.</span></li>
      <li><i>🍏</i><small>Day 1</small><b>Your first scoop</b><span>One scoop in 300 ml of cold water, stir for ten seconds.</span></li>
    </ol>
    <div class="tip"><b>Tip from customers:</b> keep the tub next to the kettle. The habit sticks when you see it every morning.</div>
  </section>
  <div>
    <section class="card"><h2>Order summary</h2>
      <div class="li"><span class="th">${pouch()}</span><span><b>Arbor Daily Greens</b><small>3 Tubs · 90 servings</small></span><span class="pr">$147.00</span></div>
      <div class="rows"><div><span>Shipping</span><span>Free</span></div><div class="t"><span>Total paid</span><span>$147.00</span></div></div>
      <div class="addr"><b>Shipping to</b><br>Jamie Rivera, 12 Example Street, Springfield 01101</div>
    </section>
    <section class="card ref"><h2>Give $15, get $15</h2><p>Share your code. Friends get $15 off their first order, and you get $15 credit when they order.</p>
      <div class="code"><b id="code">JAMIE-15</b><button id="copy">Copy</button></div>
      <div class="share"><a href="#">Text</a><a href="#">Email</a><a href="#">Copy link</a></div>
    </section>
  </div>
</main>
<p class="help">Questions about your order? Reply to your receipt email and a real person will answer.</p>
<footer class="foot"><a href="#">Privacy</a><a href="#">Terms</a></footer>
<script>document.getElementById('copy').onclick=function(){var b=this,c=document.getElementById('code').textContent;
function done(){b.textContent='Copied ✓';setTimeout(function(){b.textContent='Copy'},1800)}
function fb(){var t=document.createElement('textarea');t.value=c;document.body.appendChild(t);t.select();try{document.execCommand('copy')}catch(e){}t.remove();done()}
if(navigator.clipboard&&window.isSecureContext){navigator.clipboard.writeText(c).then(done,fb)}else fb()}</script>`);

// ---------------------------------------------------------------- 6. Book Page (interactive end card)
const INK = '#3a2818';
const bookArt = `<svg viewBox="0 0 300 250" fill="none" stroke="${INK}" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-label="Pen drawing of the product">
<defs><pattern id="h1" width="4" height="4" patternUnits="userSpaceOnUse" patternTransform="rotate(40)"><line x1="0" y1="0" x2="0" y2="4" stroke="${INK}" stroke-width=".8"/></pattern>
<pattern id="h2" width="5" height="5" patternUnits="userSpaceOnUse" patternTransform="rotate(-35)"><line x1="0" y1="0" x2="0" y2="5" stroke="${INK}" stroke-width=".6"/></pattern></defs>
<path d="M30 232 Q150 222 280 232" stroke-width="1"/><path d="M60 236 L250 236" stroke-width=".6" stroke-dasharray="3 4"/>
<path d="M150 226 Q186 220 215 226 Q186 232 150 226Z" fill="url(#h2)" stroke="none"/>
<path d="M58 40 Q102 30 146 40 L154 222 Q102 232 50 222 Z" fill="#f3e6c8"/>
<path d="M124 37 L146 40 L154 222 Q140 225 130 226 Z" fill="url(#h1)" stroke="none"/>
<path d="M58 40 Q102 30 146 40" stroke-width="2.2"/><path d="M60 50 Q102 42 144 50" stroke-width=".9"/>
<rect x="70" y="100" width="64" height="62" rx="4" fill="#f3e6c8"/><rect x="74" y="104" width="56" height="54" rx="2" stroke-width=".7"/>
<text x="102" y="128" text-anchor="middle" font-family="Georgia,serif" font-size="14" font-style="italic" fill="${INK}" stroke="none">Arbor</text>
<text x="102" y="143" text-anchor="middle" font-family="Georgia,serif" font-size="5.6" letter-spacing=".8" fill="${INK}" stroke="none">DAILY GREENS</text>
<path d="M90 150 Q102 146 114 150" stroke-width=".7"/>
<path d="M186 110 L246 110 L240 224 L192 224 Z" fill="#f3e6c8"/>
<ellipse cx="216" cy="110" rx="30" ry="5"/>
<path d="M189 140 Q216 146 243 140 L240 224 L192 224 Z" fill="url(#h2)" stroke="none"/><path d="M189 140 Q216 146 243 140" stroke-width="1.2"/>
<circle cx="205" cy="172" r="2.4"/><circle cx="224" cy="160" r="1.8"/><circle cx="214" cy="196" r="2.8"/><circle cx="230" cy="186" r="1.5"/>
<path d="M234 114 L229 218" stroke-width=".7"/><path d="M200 100 L236 30" stroke-width="2"/><path d="M233 36 Q246 28 250 34 Q248 42 236 40" stroke-width="1.2"/>
<path d="M30 226 Q40 196 62 186" stroke-width="1.3"/><path d="M40 208 Q20 196 22 178 Q38 186 40 208Z" fill="url(#h1)"/><path d="M40 208 Q30 194 24 182" stroke-width=".7"/>
<path d="M52 192 Q60 168 80 166 Q74 188 52 192Z"/><path d="M52 192 Q64 180 78 168" stroke-width=".7"/>
<path d="M262 232 Q268 210 282 200" stroke-width="1.2"/><path d="M270 214 Q282 196 296 198 Q288 214 270 214Z" fill="url(#h2)"/>
</svg>`;
const book = doc('Of the Glass Before Breakfast', '--accent:#2b1d12;--ink:#2e2116', `${STAGE('radial-gradient(900px 600px at 50% 30%,#5a3f28,#1c120b)')}
.stage{font-family:${SERIF};color:var(--ink);background:radial-gradient(circle at 16% 11%,#a8743a2e 0 1.6%,transparent 2.6%),radial-gradient(circle at 84% 74%,#9a6a3024 0 2.4%,transparent 3.8%),radial-gradient(circle at 72% 16%,#a070351f 0 1%,transparent 1.8%),radial-gradient(circle at 22% 88%,#8a5a2a1f 0 3%,transparent 5%),radial-gradient(ellipse at 52% 42%,#f7ecd3 0%,#efdfbb 52%,#d9bd88 100%)}
.stage::before{content:"";position:absolute;inset:0;z-index:-1;pointer-events:none;background:repeating-linear-gradient(0deg,#7a5a3009 0 1px,transparent 1px 3px),linear-gradient(90deg,#5a3c1e55,#5a3c1e10 6%,transparent 12%,transparent 94%,#5a3c1e22);box-shadow:inset 0 0 70px #7a4e2266}
.pg{position:absolute;inset:0;display:flex;flex-direction:column;padding:6cqh 9cqw 4.5cqh 11cqw}
.rh{display:flex;justify-content:space-between;font-size:2.8cqw;letter-spacing:.24em;text-transform:uppercase;color:#6b543c;border-bottom:.6px solid #6b543c88;padding-bottom:1.4cqh}
h1{font-weight:400;font-style:italic;font-size:8.4cqw;line-height:1.08;text-align:center;margin:3.4cqh 0 .6cqh;letter-spacing:-.01em}
.orn{text-align:center;color:#8a6b48;font-size:3.6cqw;letter-spacing:.8em;padding-left:.8em}
p{font-size:4.15cqw;line-height:1.5;text-align:justify;hyphens:auto;margin-top:2cqh}
p::first-letter{float:left;font-size:12.5cqw;line-height:.82;padding:.8cqw 1.8cqw 0 0;color:#7a2e1a}
figure{flex:1;min-height:0;display:flex;flex-direction:column;margin:1.4cqh 0 1cqh}
.ill{flex:1;min-height:0;position:relative}.ill svg{position:absolute;inset:0;width:100%;height:100%;max-width:none}
figcaption{text-align:center;font-style:italic;font-size:3.4cqw;color:#5b4632}figcaption b{font-style:normal;font-variant:small-caps;letter-spacing:.06em;font-weight:400}
.cta{display:block;text-align:center;text-decoration:none;background:var(--accent);color:#f6ead0;font-size:4.3cqw;letter-spacing:.16em;text-transform:uppercase;padding:2.1cqh 0;margin:2cqh 1cqw 0;box-shadow:0 0 0 1.5px var(--accent),0 0 0 4px #f1e2c0,0 0 0 5.2px var(--accent),0 10px 20px -10px #2b1d12aa;transition:transform .15s}
.cta:active{transform:scale(.98)}.cta small{display:block;font-size:2.9cqw;letter-spacing:.08em;text-transform:none;font-style:italic;color:#d9c49a;margin-top:.3cqh}
.fol{text-align:center;font-size:3cqw;color:#6b543c;margin-top:2cqh;letter-spacing:.1em}
`, `<div class="stage"><div class="pg">
  <div class="rh"><span>The Morning Habit</span><span>Chap. IV</span></div>
  <h1>Of the Glass Before Breakfast</h1>
  <div class="orn">❧</div>
  <p>It was observed that those who kept the habit longest were not the most disciplined, but those for whom it asked the least: a single scoop, a glass of cold water, and ten seconds of stirring while the kettle came to the boil.</p>
  <figure><div class="ill">${bookArt}</div><figcaption><b>Fig. 4.</b> The tub, the glass, and the sprig of mint.</figcaption></figure>
  <a class="cta" href="#">Try Arbor Daily Greens<small>Free shipping · 30-day guarantee</small></a>
  <div class="fol">— 47 —</div>
</div></div>`);

// ---------------------------------------------------------------- 7. Chalkboard (interactive end card)
const CHALK = `"Chalkboard SE","Chalkduster","Segoe Print","Bradley Hand","Comic Neue",cursive`;
const chalk = doc('Greens in 10 seconds', '--accent:#f6e27a;--ink:#f3f0e6', `${STAGE('radial-gradient(900px 600px at 50% 40%,#3c4a42,#141b17)')}
.stage{font-family:${CHALK};color:var(--ink);background:radial-gradient(ellipse at 30% 20%,#ffffff12,transparent 45%),radial-gradient(ellipse at 75% 65%,#ffffff0d,transparent 40%),repeating-linear-gradient(-12deg,#ffffff05 0 18px,transparent 18px 40px),linear-gradient(170deg,#2c3f37,#1f2e28 60%,#1b2823);box-shadow:inset 0 0 0 10px #7a5232,inset 0 0 0 12px #4e321c,inset 0 0 40px 14px #0007}
.bd{position:absolute;inset:0;display:flex;flex-direction:column;padding:7cqh 9cqw 12cqh}
.top{display:flex;justify-content:space-between;font-size:4cqw;opacity:.75}
h1{font-weight:400;font-size:11cqw;line-height:1.02;margin-top:3cqh;text-shadow:0 0 1px #fff8,0 0 6px #ffffff30}
h1 em{font-style:normal;color:var(--accent)}
.ul{width:62%;height:3cqh;margin-top:.4cqh}
.eq{flex:1;min-height:0;position:relative;margin:1.5cqh 0}.eq svg{position:absolute;inset:0;width:100%;height:100%;max-width:none}
.d{fill:none;stroke-width:3;stroke-linecap:round;stroke-linejoin:round;stroke-dasharray:1;stroke-dashoffset:1;animation:draw .9s ease forwards}
@keyframes draw{to{stroke-dashoffset:0}}
.fd{opacity:0;animation:fd .5s ease forwards}@keyframes fd{to{opacity:1}}
ul{list-style:none;font-size:5.2cqw;line-height:1.45;margin-bottom:3cqh}ul li{opacity:0;animation:fd .5s ease forwards}ul li::first-letter{color:#9fd3f0}
.cta{display:block;text-align:center;text-decoration:none;background:var(--accent);color:#1d2a24;font-size:6.2cqw;padding:2.2cqh 0;border-radius:3cqw 2.4cqw 3.2cqw 2.2cqw;box-shadow:0 0 0 2px #f6e27a55,0 0 18px #f6e27a33;transform:rotate(-1deg);opacity:0;animation:fd .5s 2.9s forwards,wob 2.6s 3.4s ease-in-out infinite}
@keyframes wob{0%,100%{transform:rotate(-1deg)}50%{transform:rotate(1deg) scale(1.03)}}
.ledge{position:absolute;left:0;right:0;bottom:0;height:7cqh;background:linear-gradient(#8a5d39,#5e3d22);box-shadow:0 -6px 12px #0006}
.ledge i{position:absolute;bottom:4.2cqh;height:1.8cqw;border-radius:1cqw;background:#f4f1e6}.ledge i:nth-child(1){left:14cqw;width:11cqw;transform:rotate(-4deg)}.ledge i:nth-child(2){left:30cqw;width:7cqw;background:#f4a6b8;transform:rotate(6deg)}.ledge i:nth-child(3){left:41cqw;width:6cqw;background:#9fd3f0}
.ledge b{position:absolute;right:12cqw;bottom:3.6cqh;width:22cqw;height:5cqw;border-radius:1cqw;background:linear-gradient(#c9b48c 55%,#4a4a52 55%)}
`, `<div class="stage"><div class="bd">
  <div class="top"><span>Lesson 1</span><span>Mon.</span></div>
  <h1>Greens in <em>10 seconds</em></h1>
  <svg class="ul" viewBox="0 0 200 12" preserveAspectRatio="none"><path class="d" pathLength="1" stroke="#f6e27a" d="M3 8 Q60 2 120 6 T197 5" style="animation-delay:.3s"/></svg>
  <div class="eq"><svg viewBox="0 0 340 240" font-family='${CHALK}' aria-label="Chalk drawing: one scoop plus cold water equals done">
    <defs><filter id="ch"><feTurbulence type="fractalNoise" baseFrequency="1.1" numOctaves="2" result="n"/><feDisplacementMap in="SourceGraphic" in2="n" scale="2.4"/></filter></defs>
    <g filter="url(#ch)">
      <path class="d" pathLength="1" stroke="#f3f0e6" d="M28 70 Q68 60 108 70 L114 200 Q68 210 22 200 Z" style="animation-delay:.6s"/>
      <rect class="d" pathLength="1" stroke="#f3f0e6" x="40" y="112" width="56" height="46" rx="4" style="animation-delay:1s"/>
      <text class="fd" x="68" y="141" text-anchor="middle" fill="#f3f0e6" font-size="15" style="animation-delay:1.2s">ARBOR</text>
      <path class="d" pathLength="1" stroke="#f6e27a" d="M128 135 h22 M139 124 v22" style="animation-delay:1.3s"/>
      <path class="d" pathLength="1" stroke="#9fd3f0" d="M168 92 L228 92 L222 200 L174 200 Z" style="animation-delay:1.5s"/>
      <path class="d" pathLength="1" stroke="#9fd3f0" d="M171 122 Q184 115 198 122 T225 122" style="animation-delay:1.8s"/>
      <path class="d" pathLength="1" stroke="#f6e27a" d="M244 128 h22 M244 141 h22" style="animation-delay:2s"/>
      <circle class="d" pathLength="1" stroke="#f4a6b8" cx="302" cy="136" r="28" style="animation-delay:2.2s"/>
      <path class="d" pathLength="1" stroke="#f4a6b8" stroke-width="4" d="M289 137 L299 148 L317 124" style="animation-delay:2.5s"/>
      <text class="fd" x="40" y="40" fill="#f6e27a" font-size="17" style="animation-delay:.9s">1 scoop</text>
      <path class="d" pathLength="1" stroke="#f6e27a" d="M70 46 Q82 54 74 62 M68 58 L74 62 L78 56" style="animation-delay:1s"/>
      <text class="fd" x="198" y="228" text-anchor="middle" fill="#9fd3f0" font-size="17" style="animation-delay:1.9s">cold water</text>
      <text class="fd" x="302" y="88" text-anchor="middle" fill="#f4a6b8" font-size="18" style="animation-delay:2.6s">done!</text>
    </g></svg></div>
  <ul><li style="animation-delay:2.5s">✓ no blender</li><li style="animation-delay:2.65s">✓ tastes like green apple</li><li style="animation-delay:2.8s">✓ 30-day money back</li></ul>
  <a class="cta" href="#">Try it today →</a>
</div><div class="ledge"><i></i><i></i><i></i><b></b></div></div>`);

// ---------------------------------------------------------------- 8. Chat Story (interactive end card)
const chat = doc('Chat with Arbor', '--accent:#ff6b4a;--ink:#1d1a17', `${STAGE('linear-gradient(140deg,#ffd9c7,#ff8a66 60%,#e2543a)')}
.stage{background:#f3efe9;display:flex;flex-direction:column}
.hd{display:flex;align-items:center;gap:3cqw;padding:5.5cqh 4.5cqw 1.6cqh;background:#fff;border-bottom:1px solid #0000000f}
.hd .av{width:10.5cqw;height:10.5cqw;border-radius:50%;background:linear-gradient(135deg,#2f6b4f,#1f4a37);color:#fff;font-weight:800;display:flex;align-items:center;justify-content:center;font-size:4.6cqw}
.hd b{display:block;font-size:4.3cqw}.hd small{font-size:3.2cqw;color:#2f9e5f}.hd .x{margin-left:auto;font-size:3.1cqw;color:#9b958d;border:1px solid #e5e0d8;border-radius:99px;padding:.6cqh 2.6cqw}
.teaser{background:#fff4ef;color:#c2452a;font-size:3.4cqw;font-weight:700;text-align:center;padding:1.1cqh 4cqw}
.feed>:first-child{margin-top:auto}.hint{width:100%;text-align:right;font-size:3.1cqw;color:#9b958d}
.feed{flex:1;overflow-y:auto;padding:2.4cqh 4cqw 1cqh;display:flex;flex-direction:column;gap:1.1cqh;scroll-behavior:smooth}
.day{align-self:center;font-size:3cqw;color:#9b958d;background:#e9e4dc;border-radius:99px;padding:.4cqh 3cqw;margin-bottom:.6cqh}
.m{max-width:80%;padding:1.5cqh 4cqw;border-radius:5cqw;font-size:4.1cqw;line-height:1.38;animation:pop .28s ease both}
.m.b{align-self:flex-start;background:#fff;border-bottom-left-radius:1.4cqw;box-shadow:0 1px 2px #0000000d}.m.u{align-self:flex-end;background:var(--accent);color:#fff;border-bottom-right-radius:1.4cqw}
@keyframes pop{from{opacity:0;transform:translateY(8px) scale(.97)}}
.ph{padding:1cqw;width:62%}.ph .img{border-radius:4cqw;background:radial-gradient(circle at 50% 45%,#e8f1e4,#c6dcc3);aspect-ratio:4/3;display:flex;align-items:center;justify-content:center}.ph .img svg{width:38%}
.ph span{display:block;padding:1cqh 2.4cqw .6cqh;font-size:3.6cqw;color:#6b655d}
.typing{display:flex;gap:1.2cqw;padding:2cqh 4.4cqw}.typing i{width:1.8cqw;height:1.8cqw;border-radius:50%;background:#b8b1a6;animation:bl 1s infinite}.typing i:nth-child(2){animation-delay:.15s}.typing i:nth-child(3){animation-delay:.3s}
@keyframes bl{50%{opacity:.3;transform:translateY(-3px)}}
.card{align-self:flex-start;width:86%;background:#fff;border-radius:5cqw;padding:2cqh 4.4cqw;animation:pop .3s ease both;box-shadow:0 1px 2px #0000000d}
.card h4{font-size:3.2cqw;letter-spacing:.12em;text-transform:uppercase;color:var(--accent);margin-bottom:1cqh}
.card ol{list-style:none;counter-reset:s}.card li{counter-increment:s;display:flex;gap:3cqw;align-items:center;font-size:3.9cqw;padding:.7cqh 0}
.card li::before{content:counter(s);flex-shrink:0;width:7cqw;height:7cqw;border-radius:50%;background:#fff0eb;color:var(--accent);font-weight:800;font-size:3.6cqw;display:flex;align-items:center;justify-content:center}
.rv{font-size:3.9cqw}.rv span{display:block;font-size:3.1cqw;color:#9b958d;margin-top:.4cqh}.rv .stars{color:#f5a623;font-size:3.4cqw;margin:0 0 .4cqh}
.offer{align-self:stretch;width:auto;background:var(--ink);color:#fff;text-align:center;padding:2.6cqh 5cqw}
.offer .art{width:22cqw;margin:0 auto 1cqh}.offer b{display:block;font-size:6.4cqw;line-height:1.1;letter-spacing:-.02em}.offer p{font-size:3.5cqw;color:#cfc8bf;margin:.8cqh 0 1.8cqh}
.offer .btn{font-size:4.6cqw;padding:2cqh;border-radius:3.4cqw}
.chips{display:flex;flex-wrap:wrap;gap:2cqw;justify-content:flex-end;padding:1.6cqh 4cqw 4.4cqh;background:#f3efe9;min-height:12cqh;align-content:flex-start}
.chips button{border:1.5px solid var(--accent);background:#fff;color:var(--accent);font:inherit;font-weight:700;font-size:3.9cqw;padding:1.3cqh 4cqw;border-radius:99px;cursor:pointer;animation:pop .3s ease both}
.chips button:active{background:var(--accent);color:#fff}
`, `<div class="stage">
  <div class="hd"><span class="av">A</span><span><b>Arbor</b><small>● Online now</small></span><span class="x">Ad</span></div>
  <div class="teaser" id="teaser">🎁 Answer 2 quick questions to unlock 30% off</div>
  <div class="feed" id="feed">
    <span class="day">Today 9:41</span>
    <div class="m b">Hey 👋 quick question before you scroll on</div>
    <div class="m b ph"><div class="img">${pouch()}</div><span>This is Arbor Daily Greens</span></div>
    <div class="m b">Do you actually drink your greens every day?</div>
  </div>
  <div class="chips" id="chips"><span class="hint">Tap a reply</span><button>Honestly, no 😅</button><button>Most days</button><button>What greens?</button></div>
</div>
<script>(function(){var feed=document.getElementById('feed'),chips=document.getElementById('chips'),busy=false;
var POUCH=document.querySelector('.ph .img').innerHTML;
var steps=[
 {bot:['Same for most people. It is usually the taste, or the blender you have to wash.','Here is the 10-second routine our customers use:',
  '<div class="card"><h4>The routine</h4><ol><li>One scoop into a glass</li><li>Add cold water, stir 10 seconds</li><li>Drink it with breakfast</li></ol></div>'],
  chips:['Does it taste ok?','Show me reviews']},
 {bot:['Green apple and mint. But do not take our word for it:',
  '<div class="card rv"><span class="stars">★★★★★</span>"Mixes in seconds and doesn\\'t taste like grass."<span>Verified buyer</span></div>',
  '<div class="card rv"><span class="stars">★★★★★</span>"The first greens I have finished a whole tub of."<span>Verified buyer</span></div>',
  'You made it to the end of the chat, so here is something for you 🎁',
  '<div class="card offer"><div class="art">'+POUCH+'</div><b>30% off your first tub</b><p>Free shipping · 30-day money-back guarantee</p><a class="btn" href="#">Claim 30% off →</a></div>'],
  chips:[]}];
var tz=document.getElementById('teaser');
var at=0;
function add(html,cls){var d=document.createElement('div');if(html.charAt(0)==='<'){d.innerHTML=html;d=d.firstChild}else{d.className='m '+cls;d.textContent=html}feed.appendChild(d);feed.scrollTop=feed.scrollHeight}
function botSeq(list,done){if(!list.length)return done();var t=document.createElement('div');t.className='m b typing';t.innerHTML='<i></i><i></i><i></i>';feed.appendChild(t);feed.scrollTop=feed.scrollHeight;
 setTimeout(function(){t.remove();add(list[0],'b');botSeq(list.slice(1),done)},650)}
function setChips(list){chips.innerHTML=list.length?'<span class="hint">Tap a reply</span>':'';if(!list.length){tz.textContent='🎁 30% off unlocked';chips.style.display='none'}list.forEach(function(c){var b=document.createElement('button');b.textContent=c;chips.appendChild(b)})}
chips.addEventListener('click',function(e){var b=e.target.closest('button');if(!b||busy||at>=steps.length)return;busy=true;add(b.textContent,'u');chips.innerHTML='';
 var s=steps[at++];setTimeout(function(){botSeq(s.bot,function(){setChips(s.chips);busy=false})},300)});
})()</script>`);

// ---------------------------------------------------------------- 9. Looping Video (interactive end card)
const loop = doc('Arbor in 5 seconds', '--accent:#c6f36b;--ink:#10241a', `${STAGE('radial-gradient(800px 600px at 50% 40%,#d9ecd9,#7fa58b)')}
.stage{background:#10241a;color:#fff}
.scene{position:absolute;inset:0;transform-origin:56% 62%;animation:kb 5s cubic-bezier(.45,0,.55,1) infinite}
@keyframes kb{0%{transform:scale(1)}100%{transform:scale(1.16) translate(-2%,-1%)}}
.frame{position:absolute;top:13%;right:-6%;width:58%;height:36%;border-radius:3cqw;background:linear-gradient(160deg,#fffdf2,#f3f7e8);box-shadow:inset 0 0 0 2.4cqw #e6dcc4;opacity:.75;filter:blur(1.5px)}.frame::before,.frame::after{content:"";position:absolute;background:#e6dcc4}.frame::before{left:50%;top:0;bottom:0;width:2cqw}.frame::after{top:50%;left:0;right:0;height:2cqw}
.wall{position:absolute;inset:0 0 38% 0;background:linear-gradient(180deg,#cfe7d6,#e9efdc 70%,#f3ead6)}
.win{position:absolute;top:-6%;left:-12%;width:70%;height:78%;background:linear-gradient(115deg,#fffbe9cc,#fffbe900 70%);transform:skewX(-14deg);filter:blur(6px)}
.leafsh{position:absolute;top:10%;right:-8%;width:56%;opacity:.16;filter:blur(3px)}
.counter{position:absolute;left:0;right:0;bottom:0;height:38%;background:linear-gradient(180deg,#e8d7b9,#d5bf98 40%,#bfa47a)}.counter::before{content:"";position:absolute;inset:0 0 auto 0;height:2.2cqh;background:linear-gradient(#f4e8cf,#dcc7a3)}
.pouch{position:absolute;left:9%;bottom:29%;width:54%;filter:drop-shadow(0 18px 18px #4a3a2040)}
.glass{position:absolute;right:8%;bottom:30%;width:31%}
.bub{position:absolute;border-radius:50%;background:#ffffffb0;width:1.6cqw;height:1.6cqw;animation:up 1.7s linear infinite}
@keyframes up{0%{transform:translateY(0);opacity:0}15%{opacity:1}100%{transform:translateY(-16cqh);opacity:0}}
.mint{position:absolute;bottom:26%;left:56%;width:16%}
.shade{position:absolute;inset:0;background:linear-gradient(180deg,#0000 64%,#10241acc 86%,#10241a)}
.bars{position:absolute;top:4.6cqh;left:4cqw;right:4cqw;height:3px;border-radius:9px;background:#ffffff55;overflow:hidden}.bars i{display:block;height:100%;background:#fff;transform-origin:left;animation:fill 5s linear infinite}
@keyframes fill{from{transform:scaleX(0)}to{transform:scaleX(1)}}
.meta{position:absolute;top:7.4cqh;left:4cqw;right:4cqw;display:flex;justify-content:space-between;align-items:center;font-size:3.3cqw;color:#10241a;font-weight:700}
.meta span:last-child{background:#10241a99;color:#fff;border-radius:99px;padding:.4cqh 2.6cqw;font-weight:600}
.beats{position:absolute;top:15cqh;left:7cqw;right:7cqw;height:20cqh}
.beat{position:absolute;left:0;top:0;opacity:0;font-weight:900;font-size:11cqw;line-height:1.02;letter-spacing:-.04em;color:var(--ink)}
.beat span{background:#fff;box-decoration-break:clone;-webkit-box-decoration-break:clone;padding:0 2.4cqw;border-radius:2cqw}
.beat small{display:block;font-size:4.4cqw;font-weight:700;letter-spacing:0;margin-top:1.2cqh;color:#10241acc}
.b1{animation:b1 5s infinite}.b2{animation:b2 5s infinite}.b3{animation:b3 5s infinite}
@keyframes b1{0%,30%{opacity:1;transform:none}36%,100%{opacity:0;transform:translateY(-10px)}}
@keyframes b2{0%,33%{opacity:0;transform:translateY(12px)}39%,63%{opacity:1;transform:none}69%,100%{opacity:0;transform:translateY(-10px)}}
@keyframes b3{0%,66%{opacity:0;transform:translateY(12px)}72%,96%{opacity:1;transform:none}100%{opacity:0}}
.foot2{position:absolute;left:5cqw;right:5cqw;bottom:4.5cqh}
.brand{display:flex;align-items:center;gap:3cqw;margin-bottom:2cqh}.brand .av{width:10cqw;height:10cqw;border-radius:50%;background:var(--accent);color:var(--ink);font-weight:900;display:flex;align-items:center;justify-content:center;font-size:4.6cqw}
.brand b{display:block;font-size:4.3cqw}.brand small{font-size:3.3cqw;color:#cfe0d4}
.foot2 .btn{background:var(--accent);color:var(--ink);font-size:5cqw;padding:2.3cqh;border-radius:4cqw;box-shadow:0 10px 30px -10px #c6f36b88}
`, `<div class="stage">
  <div class="scene">
    <div class="wall"></div><div class="frame"></div><div class="win"></div>
    <svg class="leafsh" viewBox="0 0 200 200"><g fill="#10241a"><ellipse cx="60" cy="60" rx="50" ry="18" transform="rotate(-30 60 60)"/><ellipse cx="120" cy="110" rx="58" ry="20" transform="rotate(25 120 110)"/><ellipse cx="70" cy="150" rx="44" ry="15" transform="rotate(-10 70 150)"/></g></svg>
    <div class="counter"></div>
    <div class="pouch">${pouch()}</div>
    <svg class="glass" viewBox="0 0 100 150"><path d="M8 10 L92 10 L84 146 L16 146 Z" fill="#ffffff55" stroke="#ffffffcc" stroke-width="2"/><path d="M11 46 Q50 40 89 46 L84 146 L16 146 Z" fill="#8cc63f"/><path d="M11 46 Q50 52 89 46" fill="none" stroke="#c4e88a" stroke-width="3"/><path d="M76 16 L70 140" stroke="#ffffff99" stroke-width="4" stroke-linecap="round"/></svg>
    <div style="position:absolute;right:8%;bottom:30%;width:31%;height:20cqh"><i class="bub" style="left:30%;bottom:10%"></i><i class="bub" style="left:55%;bottom:4%;animation-delay:.6s"></i><i class="bub" style="left:44%;bottom:18%;animation-delay:1.1s"></i></div>
    <svg class="mint" viewBox="0 0 60 40"><path d="M6 30 Q20 4 46 8 Q36 32 6 30Z" fill="#3f8f4a"/><path d="M8 29 Q26 18 44 10" stroke="#2c6b35" fill="none" stroke-width="1.5"/><path d="M30 36 Q44 20 58 26 Q48 40 30 36Z" fill="#57a55e"/></svg>
  </div>
  <div class="shade"></div>
  <div class="bars"><i></i></div>
  <div class="meta"><span>arbor · Sponsored</span><span>🔇 0:05</span></div>
  <div class="beats">
    <div class="beat b1"><span>One scoop.</span><small>No measuring, no pill organiser.</small></div>
    <div class="beat b2"><span>Cold water.</span><small>No blender. No clumps.</small></div>
    <div class="beat b3"><span>Ten seconds.</span><small>Green apple and mint. Done.</small></div>
  </div>
  <div class="foot2">
    <div class="brand"><span class="av">A</span><span><b>Arbor Daily Greens</b><small><span class="stars" style="font-size:3.2cqw">★★★★★</span> Loved by verified buyers</small></span></div>
    <a class="btn" href="#">Shop Arbor →</a>
  </div>
</div>`);

// ---------------------------------------------------------------- 10. Offer Card (interactive end card)
const COND = `"Avenir Next Condensed","Helvetica Neue","Arial Narrow",${SANS}`;
const offer = doc('30% off your first tub', '--accent:#1a0d05;--ink:#fff1dc', `${STAGE('radial-gradient(900px 640px at 50% 40%,#ff7a3d,#7a1e05)')}
.stage{background:#ff5a1f;color:var(--ink);font-family:${COND};text-align:center}
.rays{position:absolute;left:50%;top:46%;width:240cqh;height:240cqh;margin:-120cqh 0 0 -120cqh;background:repeating-conic-gradient(#ffffff1c 0 7deg,transparent 7deg 18deg);border-radius:50%;animation:spin 40s linear infinite;z-index:-1}
@keyframes spin{to{transform:rotate(360deg)}}
.glow{position:absolute;left:50%;top:50%;width:90cqw;height:90cqw;transform:translate(-50%,-50%);background:radial-gradient(#ffd08a,#ffd08a00 65%);z-index:-1}
.in{position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;padding:7cqh 7cqw 5cqh}
.kick{font-weight:800;font-size:5cqw;letter-spacing:.2em;text-transform:uppercase;background:var(--accent);color:var(--ink);padding:.8cqh 4cqw;border-radius:99px}
h1{font-weight:900;font-size:33cqw;line-height:.82;letter-spacing:-.04em;margin-top:2cqh;text-shadow:0 1.2cqw 0 #b8380c,0 2.4cqw 0 var(--accent)}
h1 small{display:block;font-size:11.5cqw;letter-spacing:.02em;line-height:1;margin-top:1.2cqh}
.hero{position:relative;flex:1;min-height:0;width:100%;display:flex;align-items:center;justify-content:center}
.hero .p{height:92%;aspect-ratio:220/280;animation:float 3s ease-in-out infinite}.hero .p svg{width:100%;height:100%}
@keyframes float{0%,100%{transform:rotate(-7deg) translateY(0)}50%{transform:rotate(-4deg) translateY(-1.6cqh)}}
.stk{position:absolute;border-radius:50%;display:flex;align-items:center;justify-content:center;font-weight:900;line-height:.95;font-size:4.2cqw;text-transform:uppercase;box-shadow:0 8px 16px -6px #0005}
.s1{right:4cqw;top:8%;width:24cqw;height:24cqw;background:#d4f25b;color:var(--accent);transform:rotate(12deg)}
.s2{left:3cqw;bottom:12%;width:22cqw;height:22cqw;background:var(--ink);color:#ff5a1f;transform:rotate(-10deg)}
.line{font-family:${SANS};font-size:4cqw;font-weight:600;margin-bottom:1.6cqh}
.arrow{width:8cqw;height:8cqw;animation:bob 1s ease-in-out infinite;margin-bottom:.6cqh}@keyframes bob{50%{transform:translateY(1cqh)}}
.cta{position:relative;display:block;width:100%;background:var(--accent);color:var(--ink);text-decoration:none;font-weight:900;font-size:7.6cqw;letter-spacing:.02em;text-transform:uppercase;padding:2.4cqh 0;border-radius:99px;animation:pulse 1.4s ease-in-out infinite}
.cta::after{content:"";position:absolute;inset:0;border-radius:inherit;box-shadow:0 0 0 0 #1a0d05aa;animation:ring 1.4s ease-out infinite}
@keyframes pulse{0%,100%{transform:scale(1)}50%{transform:scale(1.05)}}@keyframes ring{to{box-shadow:0 0 0 4cqw #1a0d0500}}
.terms{font-family:${SANS};font-size:2.9cqw;opacity:.8;margin-top:1.6cqh}
`, `<div class="stage"><div class="rays"></div><div class="glow"></div><div class="in">
  <span class="kick">Arbor Daily Greens</span>
  <h1>30%<small>off your first tub</small></h1>
  <div class="hero"><div class="p">${pouch()}</div><span class="stk s1">Free<br>ship&shy;ping</span><span class="stk s2">30-day<br>money<br>back</span></div>
  <p class="line">One scoop. Cold water. Ten seconds.</p>
  <svg class="arrow" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="M12 4v15M5 12l7 7 7-7"/></svg>
  <a class="cta" href="#">Get 30% off</a>
  <p class="terms">New customers only. Offer ends Sunday.</p>
</div></div>`);

// ---------------------------------------------------------------- 11. Tap to Stop (interactive end card)
const tap = doc('Tap to stop, win 40% off', '--accent:#c6ff3d;--ink:#f4f0ff', `${STAGE('radial-gradient(900px 640px at 50% 40%,#3a1f78,#0b0820)')}
.stage{background:radial-gradient(circle at 50% 42%,#2c1f63,#120d2a 62%);color:var(--ink);text-align:center;user-select:none;-webkit-user-select:none;cursor:pointer}
.stage::before{content:"";position:absolute;inset:0;z-index:-1;background-image:radial-gradient(circle,#fff 0 1px,transparent 1.6px),radial-gradient(circle,#fff 0 .8px,transparent 1.3px),radial-gradient(circle,#ffd6f0 0 1.2px,transparent 1.8px);background-size:97px 113px,61px 79px,149px 131px;background-position:13px 7px,41px 53px,88px 21px;opacity:.4}
.in{position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;padding:7cqh 6cqw 4.5cqh}
.kick{font-size:3.3cqw;font-weight:800;letter-spacing:.22em;color:#ff5fa2}
h1{font-size:10cqw;line-height:1;letter-spacing:-.04em;margin:1.4cqh 0 1cqh;font-weight:900}h1 em{font-style:normal;color:var(--accent)}
.sub{font-size:4cqw;color:#bdb3e6}
.dial{position:relative;width:min(80cqw,44cqh);aspect-ratio:1;margin:auto 0}
.dial svg{width:100%;height:100%}
.hub{position:absolute;left:50%;top:50%;width:30%;height:30%;transform:translate(-50%,-50%);border-radius:50%;background:radial-gradient(circle at 35% 30%,#ff8fc0,#ff2f86);display:flex;align-items:center;justify-content:center;font-weight:900;font-size:5.6cqw;letter-spacing:.04em;box-shadow:0 0 0 1.6cqw #120d2a,0 0 30px #ff2f8688}
.tries{display:flex;gap:2cqw;justify-content:center;margin:1.4cqh 0 2cqh;font-size:3.4cqw;color:#bdb3e6;align-items:center}.tries i{width:2.6cqw;height:2.6cqw;border-radius:50%;background:var(--accent)}.tries i.off{background:#ffffff26}
.stop{width:100%;border:0;font:inherit;font-weight:900;font-size:7cqw;letter-spacing:.08em;color:#120d2a;background:var(--accent);padding:2.4cqh 0;border-radius:99px;box-shadow:0 1.4cqh 0 #7ea81c,0 2cqh 30px #c6ff3d55;cursor:pointer}
.stop:active{transform:translateY(.8cqh);box-shadow:0 .6cqh 0 #7ea81c}
.prize{display:flex;align-items:center;gap:3cqw;margin-top:3cqh;background:#ffffff10;border-radius:4cqw;padding:1.4cqh 4cqw;width:100%;text-align:left;font-size:3.5cqw;color:#bdb3e6}.prize b{color:var(--ink);display:block;font-size:3.9cqw}.prize .t{width:9cqw;flex-shrink:0}
.msg{position:absolute;left:6cqw;right:6cqw;bottom:4.5cqh;background:#fff;color:#120d2a;border-radius:6cqw;padding:3cqh 6cqw;transform:translateY(calc(100% + 8cqh));visibility:hidden;transition:transform .4s cubic-bezier(.2,1.2,.4,1),visibility 0s .4s;cursor:default;box-shadow:0 -10px 40px #0008}
.msg.on{transform:none;visibility:visible;transition:transform .4s cubic-bezier(.2,1.2,.4,1)}.msg h2{font-size:8cqw;letter-spacing:-.03em;line-height:1.05}.msg p{font-size:3.9cqw;color:#5a5378;margin:1cqh 0 2cqh}
.msg .code{display:inline-block;border:2px dashed #5b45e0;border-radius:3cqw;padding:1cqh 5cqw;font-family:ui-monospace,Menlo,monospace;font-weight:800;font-size:5.4cqw;letter-spacing:.12em;margin-bottom:2cqh}
.msg .btn{background:#120d2a;font-size:5cqw;padding:2.2cqh;border-radius:99px;box-shadow:none}
.cf{position:absolute;top:-4cqh;width:2cqw;height:3.4cqw;border-radius:1px;animation:fall 1.8s ease-in forwards;z-index:3;pointer-events:none}
@keyframes fall{to{transform:translateY(110cqh) rotate(540deg);opacity:.6}}
`, `<div class="stage" id="stage"><div class="in">
  <div class="kick">ARBOR DAILY GREENS</div>
  <h1>Stop in the <em>green</em><br>to win 40% off</h1>
  <p class="sub">Tap anywhere when the needle is in the zone</p>
  <div class="dial"><svg viewBox="0 0 240 240" aria-label="Spinning dial">
    <circle cx="120" cy="120" r="112" fill="none" stroke="#ffffff14" stroke-width="2"/>
    <circle cx="120" cy="120" r="96" fill="none" stroke="#2a2157" stroke-width="26"/>
    <circle cx="120" cy="120" r="96" fill="none" stroke="#ffffff33" stroke-width="26" stroke-dasharray="1.2 11.37" />
    <circle id="zone" cx="120" cy="120" r="96" fill="none" stroke="#c6ff3d" stroke-width="26"/>
    <text id="zl" font-size="9" font-weight="900" fill="#120d2a" text-anchor="middle" dominant-baseline="middle" font-family="Arial,sans-serif">WIN</text>
    <g id="needle"><path d="M120 12 L111 34 L129 34 Z" fill="#fff"/><rect x="118" y="30" width="4" height="70" rx="2" fill="#fff"/></g>
  </svg><div class="hub">TAP</div></div>
  <div class="tries"><span>Tries</span><i></i><i></i><i></i></div>
  <button class="stop" id="stop">STOP</button>
  <div class="prize"><span class="t">${pouch()}</span><span><b>Prize: 40% off your first tub</b>Free shipping · 30-day guarantee</span></div>
</div>
<div class="msg" id="msg"></div></div>
<script>(function(){var $=function(i){return document.getElementById(i)},C=2*Math.PI*96,WS=128,WW=40,a=0,run=true,left=3,last=0;
function zone(){var z=$('zone');z.setAttribute('stroke-dasharray',(C*WW/360)+' '+C);z.setAttribute('transform','rotate('+(WS-90)+' 120 120)');
 var m=(WS+WW/2-90)*Math.PI/180;$('zl').setAttribute('x',120+96*Math.cos(m));$('zl').setAttribute('y',120+96*Math.sin(m))}
function set(x){$('needle').setAttribute('transform','rotate('+x+' 120 120)')}
function frame(t){if(run){a=(a+(last?(t-last):16)*.26)%360;set(a)}last=t;requestAnimationFrame(frame)}
function dots(){document.querySelectorAll('.tries i').forEach(function(d,i){d.classList.toggle('off',i>=left)})}
function confetti(){var cs=['#c6ff3d','#ff5fa2','#ffd23f','#7cc7ff','#fff'];for(var i=0;i<36;i++){var s=document.createElement('i');s.className='cf';s.style.left=Math.random()*100+'%';s.style.background=cs[i%5];s.style.animationDelay=Math.random()*.5+'s';$('stage').appendChild(s);setTimeout(s.remove.bind(s),2600)}}
function show(h){$('msg').innerHTML=h;$('msg').classList.add('on')}
function stop(){if(!run)return;run=false;left--;dots();var hit=a>=WS&&a<=WS+WW;
 if(!hit&&left===0){hit=true;a=WS+WW/2;set(a)}
 if(hit){confetti();document.querySelector('.hub').textContent='WIN';show('<h2>You won 40% off! 🎉</h2><p>Your code is saved for 24 hours.</p><div class="code">STOP40</div><a class="btn" href="#">Claim 40% off →</a>')}
 else{var miss=Math.round(Math.min((WS-a+360)%360,(a-WS-WW+360)%360));
  show('<h2>So close!</h2><p>Missed by '+miss+'°. '+(left===1?'Last try, and we made the zone bigger.':left+' tries left.')+'</p><button class="btn retry">Try again</button>')}}
function retry(){$('msg').classList.remove('on');if(left===1){WW=90;zone()}run=true}
$('stage').addEventListener('pointerdown',function(e){if(e.target.closest('.retry')){e.preventDefault();retry();return}if(e.target.closest('.msg'))return;stop()});
zone();dots();requestAnimationFrame(frame)})()</script>`);

export default [
  { id: 'checkout-four-step', kind: 'checkout', category: 'checkout', name: 'Step by Step Checkout', description: 'Choose a pack size, then pay in four short steps.', outline: ['Slim nav with brand and secure-checkout lock', 'Headline and one-line reassurance (free shipping, guarantee)', 'Pack size picker (1/3/6) with most-popular flag and per-unit price', 'Step 1: contact email with opt-in', 'Step 2: shipping address', 'Step 3: shipping method (standard free, express paid)', 'Step 4: payment tabs (card, PayPal, Apple Pay) with card fields', 'Order summary sidebar: line item, discount code, savings, shipping, live total', 'Pay button with payment marks', 'Guarantee block and one verified-buyer review', 'Sticky mobile pay bar with the total'], html: fourStep },
  { id: 'checkout-reserved', kind: 'checkout', category: 'checkout', name: 'Timed Hold Checkout', description: 'Holds the order for 10 minutes. One form, card or PayPal.', outline: ['Sticky reservation bar with live 10:00 countdown and draining progress line', 'Reserved product panel: image, pack name, price with savings', 'What is included (3 ticks) and price-held note', 'One verified-buyer review', 'Single form: email, name, address', 'Payment choice: card or PayPal (card fields only for card)', 'Complete-order button with the total', 'Security and charged-once note', 'Expired-timer state copy'], html: reserved },
  { id: 'checkout-single-offer', kind: 'checkout', category: 'checkout', name: 'One Product Checkout', description: 'A single product, a single form and an optional refill plan.', outline: ['Centered serif wordmark header', 'Product image panel with flavour tag and three quick facts', 'Product name and one-line promise', 'Refill plan toggle (on by default) with perks', 'Live price: plan price vs one-time price', 'One short form: email, address, card', 'Pay button whose label follows the plan choice', 'Payment marks and security note', 'One verified-buyer review'], html: single },
  { id: 'checkout-one-click-upsell', kind: 'upsell', category: 'checkout', name: 'One-Click Upsell', description: 'Add a matching product to the order in one click.', outline: ['Order progress bar: order placed ✓, one-time offer, confirmation', 'Red "Wait, your order is not complete" band', 'Matching product image with one-time-offer badge and % off sticker', 'Headline: add product X to your order for $Y', 'Why it pairs with the first purchase (3 ticks)', 'Price with strikethrough and savings', 'Big one-click YES button (no card re-entry)', 'Plain "No thanks" decline link', 'Fine print: card on file, same box, offer not shown again'], html: upsell },
  { id: 'checkout-thank-you', kind: 'thankyou', category: 'checkout', name: 'Thank You Page', description: 'Order confirmed, what happens next, and a referral.', outline: ['Confirmation hero: animated check, thank-you headline with first name, order number, receipt email', 'What happens next timeline (confirmed, packed, arrives, first use)', 'First-day usage tip', 'Order summary: item, shipping, total, delivery address', 'Referral card: give/get offer and share code with copy button', 'Share buttons (text, email, link)', 'Support line'], html: thankyou },
  { id: 'play-book-page', kind: 'interactive', category: 'interactive', name: 'Storybook Page', description: 'Looks like a page from an old book, with an ink sketch.', outline: ['Full-screen portrait page of aged paper (phone stage on wide screens)', 'Running head: book title and chapter', 'Italic chapter title and ornament', 'One short story paragraph with a drop cap', 'Pen-and-ink line drawing of the product with a figure caption', 'Printed-plate CTA that opens the store or landing page', 'Folio (page number)'], html: book },
  { id: 'play-chalkboard', kind: 'interactive', category: 'interactive', name: 'Chalk Sketch End Card', description: 'A chalk drawing made in code, with a tap button.', outline: ['Full-screen wood-framed chalkboard (phone stage on wide screens)', 'Lesson header and handwritten headline with a drawn underline', 'Chalk equation drawn stroke by stroke: product + water = result', 'Chalk annotations in coloured chalk', 'Three chalk ticks (benefits)', 'Chalk-yellow CTA that appears last and wobbles', 'Ledge with chalk sticks and eraser'], html: chalk },
  { id: 'play-chat-story', kind: 'interactive', category: 'interactive', name: 'Text Message Story', description: 'The viewer texts back and forth with the brand and ends at the offer.', outline: ['Messaging header with brand avatar, online status and Ad label', 'Opening bot messages with a product photo bubble', 'Question with tappable reply chips', 'Typing indicator, empathy reply and a 3-step routine card', 'Second round of reply chips', 'Verified-buyer review bubbles', 'Offer card with product, discount, guarantee and CTA'], html: chat },
  { id: 'play-looping-video', kind: 'interactive', category: 'interactive', name: 'Living Photo', description: 'A still image that moves like a short video loop.', outline: ['Story-style 5-second progress bar, Sponsored label and sound-off badge', 'One product scene (wall, window light, counter, product, glass) with a slow Ken Burns zoom', 'Three caption beats timed across the 5-second loop', 'Small motion details (rising bubbles)', 'Brand row with rating', 'Persistent CTA button'], html: loop },
  { id: 'play-offer-card', kind: 'interactive', category: 'interactive', name: 'Full Screen Ad', description: 'Your ad fills the screen, with a button that bounces.', outline: ['Full-bleed colour with a slowly rotating sunburst', 'Brand kicker pill', 'Huge discount headline', 'Floating product with two sticker badges', 'One-line promise', 'Bouncing arrow and pulsing CTA', 'Offer terms line'], html: offer },
  { id: 'play-tap-to-stop', kind: 'interactive', category: 'interactive', name: 'Stop the Wheel Game', description: 'Tap at the right moment to win the offer.', outline: ['Dark arcade stage with prize headline', 'Instruction: tap when the needle is in the green zone', 'Spinning dial with highlighted win zone and needle', 'Tries-left dots', 'Big STOP button (tapping anywhere also works)', 'Miss state: "So close" with retry, zone widens on the last try', 'Win state: confetti, discount code and claim CTA', 'Prize row with product thumbnail'], html: tap },
];
