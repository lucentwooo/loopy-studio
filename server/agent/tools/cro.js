// Page Conversion Check: screenshots a page (mobile + desktop) with headless Chrome, reads its copy, and grades it.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { registerTool } from '../registry.js';
import { chat } from '../../lib/llm.js';
import { config } from '../../lib/env.js';
import { fetchPage, htmlToText, meta as pageMeta } from '../../lib/web.js';
import { saveAssetFromFile } from '../../lib/storage.js';
import { toJpeg } from '../../lib/image-convert.js';
import { screenshot } from '../../lib/pages-cloner.js';
import { brandProducts, productBlock, getProduct } from '../context.js';

/** Downscaled JPEG data URL for the vision model. */
async function visionCopy(file, maxDim) {
  const jpg = file.replace(/\.png$/, '.v.jpg');
  try {
    await toJpeg(file, jpg, { max: maxDim, quality: 70, timeout: 30000 });
    return `data:image/jpeg;base64,${fs.readFileSync(jpg).toString('base64')}`;
  } catch {
    return `data:image/png;base64,${fs.readFileSync(file).toString('base64')}`;
  }
}

registerTool({
  name: 'cro_funnel_review',
  label: 'Page Conversion Check',
  group: 'Ads and Pages',
  picker: true,
  pickerDescription: 'Mobile-first conversion review of a landing page',
  description: 'Run a mobile-first conversion-rate (CRO) review of a landing page, product page or funnel step. Screenshots the page on mobile and desktop, reads the copy, and returns an overall grade, strengths, issues by section and a prioritized A/B test roadmap (do now, do next, do later). Takes about a minute. Tell the user you have started the review before calling it.',
  parameters: {
    type: 'object',
    properties: {
      url: { type: 'string', description: 'Page URL to review' },
      goal: { type: 'string', description: 'Optional: the conversion goal or traffic source (e.g. "cold Meta traffic, first purchase")' },
      product_id: { type: 'string', description: 'Optional product id the page sells' },
    },
    required: ['url'],
  },
  async run({ url, goal, product_id }, ctx) {
    if (!/^https?:\/\//i.test(url || '')) url = `https://${String(url || '').trim()}`;
    let host;
    try { host = new URL(url).hostname.replace(/^www\./, ''); } catch { throw new Error(`Not a valid URL: ${url}`); }
    ctx.progress('Reviewing the funnel');
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'lb-cro-'));
    const meta = { runId: ctx.runId, brandId: ctx.brandId };
    try {
      // Screenshots and page text in parallel.
      const [mob, desk, page] = await Promise.allSettled([
        screenshot(url, { width: 390, height: 2400, mobile: true, out: path.join(dir, 'mobile.png') }),
        screenshot(url, { width: 1440, height: 2600, out: path.join(dir, 'desktop.png') }),
        fetchPage(url),
      ]);
      if (ctx.signal?.aborted) throw new Error('cancelled');
      if (mob.status === 'rejected' && desk.status === 'rejected') throw new Error(`Could not screenshot ${url}: ${mob.reason?.message || mob.reason}`);

      ctx.progress('Saving screenshots');
      const assets = [];
      const images = [];
      const add = async (res, label, maxDim) => {
        if (res.status !== 'fulfilled') return;
        const a = await saveAssetFromFile(res.value, { brand_id: ctx.brandId, role: 'frame', title: `${host} · ${label}`, meta: { source_url: url, tool: 'cro_funnel_review', view: label.toLowerCase() } });
        assets.push(a);
        images.push({ label, data: await visionCopy(res.value, maxDim) });
      };
      await add(mob, 'Mobile', 2400);
      await add(desk, 'Desktop', 1800);

      let text = '';
      let title = '';
      if (page.status === 'fulfilled') {
        const m = pageMeta(page.value.html);
        title = m.title || '';
        text = htmlToText(page.value.html, 18000);
      }
      const product = product_id ? getProduct(product_id) : null;
      const products = product ? [product] : brandProducts(ctx.brandId).slice(0, 3);

      ctx.progress('Reviewing the funnel');
      const prompt = `Review this page for conversion: ${url}${title ? ` ("${title}")` : ''}.
${goal ? `Goal / traffic: ${goal}\n` : ''}${ctx.brand ? `Brand: ${ctx.brand.name}\n` : ''}${products.length ? `\nKnown product facts (for checking claims and offer clarity):\n${products.map((p) => productBlock(p)).join('\n\n')}\n` : ''}
The images are full-height screenshots: ${images.map((i) => i.label).join(' and ')} (mobile is 390px wide, iPhone user agent). Judge mobile first; most paid traffic is mobile.

Page text (server-rendered, may miss JavaScript content):
---
${text || '(could not fetch page text)'}
---

Write the review in markdown with exactly these parts:
# Overall Grade: <A+ to F>
One short paragraph: the verdict and the single biggest lever.

## What's Working
4-6 bullets, specific.

## Issues by Section
For each section of the page in order (Above the fold, Offer & pricing, Product proof, Social proof, Objection handling, CTA & checkout path, Mobile UX, Trust & compliance; skip ones that don't apply): an ### heading, then bullets "**Issue:** … **Why it costs conversions:** … **Fix:** …". Refer to what you actually see in the screenshots (quote the headline/CTA text).

## Prioritized A/B Test Roadmap
### Do now: quick wins
### Do next: bigger changes worth the work
### Do later: polish
Each test as a numbered item: **Test name**: hypothesis (If we…, then…, because…), control vs variant, primary metric, effort (S/M/L).

## Quick Wins (under an hour)
3-5 bullets.

Be concrete and honest. Do not invent data, reviews or metrics you cannot see.`;
      const { content } = await chat({
        model: config.chatModel(), meta, signal: ctx.signal, maxTokens: 10000,
        messages: [
          { role: 'system', content: 'You are a senior CRO strategist who has audited hundreds of DTC landing pages. You write sharp, specific, evidence-based reviews. No hype, no em dashes.' },
          { role: 'user', content: [{ type: 'text', text: prompt }, ...images.flatMap((i) => [{ type: 'text', text: `${i.label} screenshot:` }, { type: 'image_url', image_url: { url: i.data } }])] },
        ],
      });
      const grade = content.match(/Overall Grade:\s*([A-F][+-]?)/i)?.[1];
      return {
        summary: `${host}${grade ? ` · Grade ${grade}` : ''}`,
        content: `${content}\n\n(Mobile and desktop screenshots are already shown to the user. Present this review to the user in full, keeping its headings.)`,
        document: { title: `Page Conversion Check: ${host}`, markdown: content },
        assets,
      };
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  },
});
