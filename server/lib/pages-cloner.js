// Clone support: headless Chrome screenshots, screenshot tiles for vision, and a structural read of a
// source page (sections, persuasion flow, visual style). The rebuild keeps the layout pattern and
// flow, never the source brand's name, logo, images or copy.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { fetchPage, htmlToText, meta } from './web.js';
import { assertPublicUrl, publicProxy } from './net.js';
import { completeJson } from './llm.js';
import { config } from './env.js';
import { saveAssetFromFile } from './storage.js';

const pexec = promisify(execFile);
import { requireChrome } from './chrome.js';
const IPHONE_UA = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1';

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/**
 * Full-page screenshot through the DevTools protocol, so the viewport can be a real 390 px phone
 * (the --screenshot flag cannot go below 500 px wide) and the height follows the page.
 */
export async function screenshot(url, opts = {}) {
  await assertPublicUrl(url); // web pages only: never file://, this computer or the local network
  try { return await cdpScreenshot(url, opts); } catch (e) {
    if (e.status) throw e; // a refused address, not a Chrome problem
    console.warn(`[pages] screenshot failed (${e.message}); trying once more`);
    return cdpScreenshot(url, opts);
  }
}

async function cdpScreenshot(url, { width = 1280, height = 6000, mobile = false, out, waitMs = 2500, viewHeight, script } = {}) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'lb-cdp-'));
  const file = out || path.join(dir, `${mobile ? 'mobile' : 'desktop'}.png`);
  const { spawn } = await import('node:child_process');
  requireChrome();
  const proxy = await publicProxy();
  const proc = spawn(requireChrome(), ['--headless=new', '--disable-gpu', '--no-first-run', '--no-default-browser-check', '--hide-scrollbars', '--mute-audio', `--proxy-server=http://127.0.0.1:${proxy.port}`, '--proxy-bypass-list=<-loopback>', '--disable-quic', '--force-webrtc-ip-handling-policy=disable_non_proxied_udp', '--remote-debugging-port=0', `--user-data-dir=${path.join(dir, 'profile')}`, 'about:blank'], { stdio: 'ignore' });
  let ws, spawnErr = null;
  proc.on('error', (e) => { spawnErr = e; });
  try {
    const portFile = path.join(dir, 'profile', 'DevToolsActivePort');
    let port;
    for (let i = 0; i < 100 && !port; i++) { await sleep(100); if (fs.existsSync(portFile)) port = fs.readFileSync(portFile, 'utf8').split('\n')[0].trim(); }
    if (!port) throw new Error(spawnErr ? `Chrome could not start: ${spawnErr.message}` : 'Chrome did not start');
    const targets = await (await fetch(`http://127.0.0.1:${port}/json/list`)).json();
    const page = targets.find((t) => t.type === 'page');
    ws = new WebSocket(page.webSocketDebuggerUrl);
    await new Promise((res, rej) => { ws.onopen = res; ws.onerror = () => rej(new Error('DevTools socket failed')); });
    let seq = 0;
    const pending = new Map();
    const listeners = new Set();
    ws.onmessage = (m) => {
      const msg = JSON.parse(m.data);
      if (msg.id && pending.has(msg.id)) { const p = pending.get(msg.id); pending.delete(msg.id); msg.error ? p.rej(new Error(msg.error.message)) : p.res(msg.result); }
      else if (msg.method) for (const l of listeners) l(msg);
    };
    const send = (method, params = {}) => new Promise((res, rej) => { const i = ++seq; pending.set(i, { res, rej }); ws.send(JSON.stringify({ id: i, method, params })); });
    await send('Page.enable');
    await send('Emulation.setDeviceMetricsOverride', { width, height: viewHeight || (mobile ? 844 : 900), deviceScaleFactor: 1, mobile });
    if (mobile) { await send('Emulation.setUserAgentOverride', { userAgent: IPHONE_UA }); await send('Emulation.setTouchEmulationEnabled', { enabled: true }); }
    const loaded = new Promise((res) => { const l = (m) => { if (m.method === 'Page.loadEventFired') { listeners.delete(l); res(); } }; listeners.add(l); });
    await send('Page.navigate', { url });
    await Promise.race([loaded, sleep(30000)]);
    // Scroll through once so lazy images load, then back to the top.
    await send('Runtime.evaluate', { awaitPromise: true, expression: `(async()=>{const H=Math.min(document.documentElement.scrollHeight,${height});for(let y=0;y<H;y+=700){scrollTo(0,y);await new Promise(r=>setTimeout(r,110))}scrollTo(0,0);const imgs=[...document.images];imgs.forEach(i=>{if(i.loading==='lazy')i.loading='eager'});await Promise.race([Promise.all(imgs.map(i=>i.complete?0:new Promise(r=>{i.onload=i.onerror=r}))),new Promise(r=>setTimeout(r,6000))])})()` }).catch(() => {});
    if (script) { await send('Runtime.evaluate', { expression: script, awaitPromise: true }).catch(() => {}); await sleep(800); }
    await sleep(waitMs);
    // A script on the page can still send the browser elsewhere: check where it ended up before keeping the picture.
    const at = await send('Runtime.evaluate', { expression: 'location.href', returnByValue: true });
    await assertPublicUrl(at.result?.value);
    const m = await send('Page.getLayoutMetrics');
    const h = Math.max(400, Math.min(height, Math.ceil((m.cssContentSize || m.contentSize).height)));
    const shot = await send('Page.captureScreenshot', { format: 'png', captureBeyondViewport: true, clip: { x: 0, y: 0, width, height: h, scale: 1 } });
    fs.writeFileSync(file, Buffer.from(shot.data, 'base64'));
    return file;
  } finally {
    try { ws?.close(); } catch { /* closed */ }
    proc.kill('SIGKILL');
    proxy.close();
    setTimeout(() => fs.rmSync(path.join(dir, 'profile'), { recursive: true, force: true }), 1500);
  }
}

/**
 * Cuts a tall screenshot into tiles (JPEG data URLs) for vision models. Near-blank tiles (the empty
 * space below a short page) are dropped by size.
 */
export async function tiles(png, { tileH = 1500, width = 1280, max = 4, scaleW = 900 } = {}) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'lb-tiles-'));
  const out = [];
  for (let i = 0; i < max; i++) {
    const f = path.join(dir, `t${i}.jpg`);
    try {
      await pexec('ffmpeg', ['-v', 'error', '-y', '-i', png, '-vf', `crop=${width}:'min(${tileH},ih-${i * tileH})':0:${i * tileH},scale=${scaleW}:-2`, '-frames:v', '1', '-q:v', '5', f], { timeout: 30000 });
    } catch { break; }
    if (!fs.existsSync(f)) break;
    const buf = fs.readFileSync(f);
    if (buf.length < 9000) break; // blank
    out.push(`data:image/jpeg;base64,${buf.toString('base64')}`);
  }
  fs.rmSync(dir, { recursive: true, force: true });
  return out;
}

/** Heading outline of the source page, in order. */
function outline(html) {
  const out = [];
  for (const m of html.matchAll(/<(h[1-4])\b[^<>]*>([\s\S]{0,3000}?)<\/\1>/gi)) {
    const t = htmlToText(m[2]).replace(/\s+/g, ' ').trim();
    if (t && t.length < 200) out.push(`${m[1].toUpperCase()}: ${t}`);
    if (out.length > 60) break;
  }
  return out;
}

/**
 * Reads a page the user wants to clone. Returns { url, title, text, outline, analysis, tiles,
 * desktop_asset, mobile_asset }. `progress(text)` reports steps.
 */
export async function readSource(url, { brandId, progress = () => {} } = {}) {
  progress('Fetching the page');
  let html = '', finalUrl = (await assertPublicUrl(url)).href;
  try { const r = await fetchPage(url); html = r.html; finalUrl = r.url; } catch (e) { progress(`Could not fetch the HTML (${e.message}); using screenshots only`); }
  const m = html ? meta(html) : {};
  progress('Taking desktop and mobile screenshots');
  const [desk, mob] = await Promise.allSettled([
    screenshot(finalUrl, { width: 1280, height: 6000 }),
    screenshot(finalUrl, { width: 390, height: 3200, mobile: true }),
  ]);
  if (desk.status !== 'fulfilled' && !html) throw new Error(`Could not open ${url}: ${desk.reason?.message || 'no response'}`);
  let desktop_asset = null, mobile_asset = null, tileUrls = [];
  if (desk.status === 'fulfilled') {
    desktop_asset = await saveAssetFromFile(desk.value, { brand_id: brandId, role: 'page', title: `Clone source (desktop): ${m.title || url}`, meta: { source_url: finalUrl, view: 'desktop' } });
    tileUrls = await tiles(desk.value);
  }
  if (mob.status === 'fulfilled') mobile_asset = await saveAssetFromFile(mob.value, { brand_id: brandId, role: 'page', title: `Clone source (mobile): ${m.title || url}`, meta: { source_url: finalUrl, view: 'mobile' } });

  const text = html ? htmlToText(html, 14000) : '';
  const heads = html ? outline(html) : [];
  progress('Mapping the sections and persuasion flow');
  let analysis = null;
  try {
    analysis = await completeJson(`You are studying a competitor's landing page so a team can rebuild its STRUCTURE and PERSUASION FLOW for a different product. Look at the screenshots (top of page first) and the extracted text.

Return JSON:
{"kind": one of "advertorial"|"listicle"|"product"|"sales"|"quiz"|"comparison"|"expert"|"bridge",
 "summary": "2 sentences: what this page is and how it sells",
 "awareness": "unaware|problem|solution|product|most aware",
 "sections": [{"name": "short name", "layout": "how it is laid out (columns, image side, cards, table, etc.)", "job": "what this section does in the argument", "devices": "persuasion devices used (e.g. star rating row, before/after, bundle cards, countdown, sticky bar)"}],
 "visual_style": {"background": "...", "palette": ["#hex", ...], "typography": "serif/sans, weights, sizes, case", "density": "airy|balanced|dense", "imagery": "what kind of images and how they are framed", "corners_shadows": "...", "notable": "anything distinctive"},
 "cta_style": "how CTAs look and what they say",
 "mobile_notes": "how the layout adapts on mobile"}

List the sections in page order (aim for 6 to 16). Describe; do not copy long text.

URL: ${finalUrl}
Title: ${m.title || ''}
Headings in order:
${heads.join('\n') || '(none extracted)'}

Page text (truncated):
${text.slice(0, 9000)}`, { images: tileUrls, model: config.visionModel(), maxTokens: 4000 });
  } catch (e) {
    progress(`Layout read failed (${e.message}); continuing from text`);
  }
  return { url: finalUrl, title: m.title || '', site: m.siteName || new URL(finalUrl).hostname, text, outline: heads, analysis, tiles: tileUrls, desktop_asset, mobile_asset };
}
