// Agent tools for static ads: static_ad_generator (picker) and edit_image (follow-ups like "change the headline on that one").
import { registerTool } from '../registry.js';
import { waitForJob } from '../../lib/jobs.js';
import { getAsset } from '../../lib/storage.js';
import { generateBatch, planBatch, editImage, RATIOS, defaultImageModel, FORMAT_LABEL, imageCost, getPlan } from '../../lib/images-ads.js';
import { pickProduct } from '../../lib/static-brief.js';

async function collect(jobs, ctx, label) {
  const assets = [];
  const failed = [];
  let done = 0;
  await Promise.all(jobs.map(async (j) => {
    const f = await waitForJob(j.id);
    done++;
    if (f.status === 'succeeded') for (const aid of f.output?.asset_ids || []) { const a = getAsset(aid); if (a) assets.push(a); }
    else failed.push({ title: j.input?.title, error: f.error || f.status });
    ctx.progress?.(`${label}: ${done} of ${jobs.length} done`);
  }));
  // Keep the planned order.
  const order = new Map(jobs.map((j, i) => [j.id, i]));
  assets.sort((a, b) => (order.get(a.job_id) ?? 0) - (order.get(b.job_id) ?? 0));
  return { assets, failed };
}

const STATUS = { pass: 'Compliance passed', review: 'Compliance: needs sign-off', fail: 'Compliance failed (not rendered)' };

/** Markdown brief for one planned ad: why, proof, copy, compliance. */
function adBrief(a, i) {
  const L = [`### ${i + 1}. ${a.headline || 'Untitled'} (${FORMAT_LABEL[a.layout] || a.layout}, ${a.ratio})`];
  L.push(`**Why this ad:** ${a.why || a.angle || ''}`);
  L.push(`**Angle:** ${a.angle || ''} **Who:** ${a.who || ''} **Cause:** ${a.cause || ''} **Awareness:** ${a.awareness || ''}`);
  if (a.subhead) L.push(`**Subhead:** ${a.subhead}`);
  const extras = [...(a.badges || []), ...(a.items || []), ...(a.panels || []).map((p) => [p.label, p.caption].filter(Boolean).join(': ')), a.footer].filter(Boolean);
  if (extras.length) L.push(`**On image:** ${extras.join(' · ')}`);
  if (a.proof_count) L.push(`**Count:** ${a.proof_count}`);
  for (const q of (a.proof || []).slice(0, 3)) L.push(`> "${q.text.replace(/\s+/g, ' ').slice(0, 220)}" (${q.id})`);
  L.push(`**Primary text:** ${(a.primary_text || '').replace(/\n+/g, ' ')}`);
  L.push(`**Meta headline:** ${a.meta_headline || ''} · **Description:** ${a.description || ''}`);
  const c = a.compliance || {};
  const fails = (c.issues || []).filter((x) => x.severity !== 'warn');
  L.push(`**${STATUS[c.status] || 'Compliance: not checked'}**${fails.length ? `: ${fails.map((x) => `${x.field} ${x.rule}`).join(', ')}` : ''}${c.rewrites?.length ? ` (${c.rewrites.length} line${c.rewrites.length === 1 ? '' : 's'} rewritten)` : ''}`);
  return L.join('\n');
}

const fmtUsd = (n) => `$${Number(n || 0).toFixed(2)}`;
const batchSize = (args) => {
  const ratios = args.ratios?.length ? args.ratios : ['1:1', '9:16'];
  return { ratios, variations: Math.min(10, Math.max(ratios.length, Number(args.variations) || 2)) };
};
/** The question shown before images are made. Scheduled runs were agreed to when the schedule was saved. */
const askImages = (n, model, ctx, what) => (ctx.unattended ? null : `${what || `Make ${n} image${n === 1 ? '' : 's'}`}? About ${fmtUsd(imageCost(n, model))}.`);

async function runStatic(args, ctx) {
  const { ratios, variations } = batchSize(args);
  const mode = args.mode || 'ads';
  let productId = args.product_id;
  if (!productId && mode === 'ads') productId = pickProduct(ctx.brandId, args.prompt)?.id;

  // Brief only: plan, write and check the copy, return the briefs and a plan id. Free.
  if (args.brief_only && mode === 'ads') {
    const plan = await planBatch({
      brandId: ctx.brandId, prompt: args.prompt, product_id: productId || null, ratios, variations,
      reference_ids: args.reference_ids || [], safe_zones: !!args.safe_zones, research: !!args.research,
    }, { onProgress: (t) => ctx.progress?.(t), signal: ctx.signal });
    const counts = plan.ads.reduce((m, a) => ({ ...m, [a.compliance?.status || 'none']: (m[a.compliance?.status || 'none'] || 0) + 1 }), {});
    const markdown = `**${plan.ads.length} static ads planned for ${plan.product_name || 'the brand'}.** ${counts.pass || 0} passed compliance, ${counts.review || 0} need sign-off, ${counts.fail || 0} failed. Nothing rendered yet.\n\n${plan.ads.map(adBrief).join('\n\n')}`;
    return {
      summary: `Planned ${plan.ads.length} ads (plan ${plan.plan_id})`,
      document: { title: `Static ad brief: ${plan.product_name || 'batch'}`, markdown, plan_id: plan.plan_id, renderable: plan.ads.filter((a) => a.compliance?.status !== 'fail').length },
      content: `${markdown}\n\nPlan id: ${plan.plan_id}. To render these exact ads, call static_ad_generator again with plan_id "${plan.plan_id}" (images cost money: confirm with the user first). Ads that failed compliance are never rendered.`,
    };
  }

  const { jobs, concepts, skipped } = await generateBatch({
    brandId: ctx.brandId, prompt: args.prompt, mode, product_id: productId || null, project_id: args.project_id || null, plan_id: args.plan_id || null,
    reference_ids: args.reference_ids || [], ratios, variations, model: args.model || defaultImageModel(), safe_zones: !!args.safe_zones, research: !!args.research, origin: 'agent',
  }, { onProgress: (t) => ctx.progress?.(t), signal: ctx.signal });
  ctx.progress?.(`Rendering ${jobs.length} ad${jobs.length === 1 ? '' : 's'}`);
  const { assets, failed } = await collect(jobs, ctx, 'Rendering');
  const lines = assets.map((a, i) => {
    const c = a.meta?.copy || {};
    const comp = a.meta?.compliance?.status;
    return `${i + 1}. **${a.title || 'Untitled'}** (${a.meta?.ratio || ''}, ${FORMAT_LABEL[a.meta?.concept?.format] || a.meta?.concept?.format || a.meta?.type || ''}${comp ? `, ${STATUS[comp]}` : ''}) [asset ${a.id}]${a.meta?.static_brief?.why ? `\n   Why: ${a.meta.static_brief.why}` : ''}${c.primary_text ? `\n   Primary text: ${c.primary_text.replace(/\n+/g, ' ')}` : ''}${c.headline ? `\n   Meta headline: ${c.headline}` : ''}`;
  });
  if (failed.length) lines.push(`\n${failed.length} failed to render: ${failed.map((f) => `${f.title || 'ad'} (${f.error})`).join('; ')}`);
  if (skipped?.length) lines.push(`\n${skipped.length} not rendered because they still broke a compliance rule after two rewrites: ${skipped.map((c) => `"${c.headline}" (${(c.compliance?.issues || []).filter((x) => x.severity === 'fail').map((x) => x.rule).join(', ')})`).join('; ')}`);
  const summary = `${assets.length} static ad${assets.length === 1 ? '' : 's'}: ${assets.map((a) => a.title).filter(Boolean).join(' · ')}`.slice(0, 200);
  return {
    summary,
    assets,
    content: `Made ${assets.length} of ${concepts.length || jobs.length} ads.${concepts.length ? ` Layouts: ${[...new Set(concepts.map((c) => FORMAT_LABEL[c.layout] || c.layout))].join(', ')}.` : ''}\n\n${lines.join('\n')}\n\nThey are also in the Images gallery (/images), where the user can see why each ad was made, its proof and compliance result, edit copy, resize, animate or download an ad kit.`,
  };
}

const STATIC_PARAMS = {
  type: 'object',
  properties: {
    prompt: { type: 'string', description: 'The brief: angle, audience, offer, style or anything the user asked for. Pass the user\'s words.' },
    variations: { type: 'integer', minimum: 1, maximum: 10, description: 'Number of ads (default 2, at least the number of ratios).' },
    ratios: { type: 'array', items: { type: 'string', enum: RATIOS }, description: 'Aspect ratios, assigned round-robin. Default ["1:1","9:16"].' },
    product_id: { type: 'string', description: 'Product id. Defaults to the product the prompt names, else the brand\'s main product.' },
    project_id: { type: 'string' },
    reference_ids: { type: 'array', items: { type: 'string' }, description: 'Extra style reference asset ids (from attachments).' },
    mode: { type: 'string', enum: ['ads', 'anything'], description: '"ads" (default) plans ad concepts; "anything" renders the prompt as a plain image.' },
    model: { type: 'string', description: 'Image model id (default gpt-image-2.6).' },
    safe_zones: { type: 'boolean', description: 'Keep text out of the 9:16 top 14% and bottom 20%.' },
    research: { type: 'boolean', description: 'Run quick web research on customer language first.' },
    brief_only: { type: 'boolean', description: 'Plan only (free): write the briefs, copy and compliance check and return a plan_id. Use when the user wants to review before paying for images, or asks to "set up" a batch.' },
    plan_id: { type: 'string', description: 'Render a plan made earlier with brief_only, exactly as planned.' },
  },
  required: ['prompt'],
};

registerTool({
  name: 'static_ad_generator',
  label: 'Static Ads',
  group: 'Ads and Pages',
  picker: true,
  pickerDescription: 'Make finished static ads from your product facts and reviews',
  description: 'Static Ads. Runs a brief step (angle, proof from verbatim buyer quotes, layout), writes the on-image copy and Meta copy (primary text, headline, description) with the static-ad brief and headline skills, runs a compliance gate (automatic checks plus a review that rewrites failing lines), then renders each passing ad as a finished image with the real product pack, in layouts like bold headline, macro spec grid, us vs them, quote card, problem/solution, checklist, candid photo and offer stack. Images cost money: make only as many as asked (default 2). Use brief_only to plan for free first; render a plan later with plan_id. Results appear in the Images gallery too.',
  parameters: STATIC_PARAMS,
  ask: (args, ctx) => (args.brief_only && (args.mode || 'ads') === 'ads' ? null : askImages(args.plan_id ? getPlan(args.plan_id)?.ads.length || 1 : batchSize(args).variations, args.model, ctx)),
  run: runStatic,
});

registerTool({
  name: 'edit_image',
  label: 'Edit Image',
  group: 'Ads and Pages',
  picker: false,
  description: 'Edits an existing generated image or static ad: change the headline or any on-image text, swap the background, adjust colours or layout. Keeps everything else identical. Needs the asset id of the image (from an earlier tool result or the user\'s attachment).',
  parameters: {
    type: 'object',
    properties: {
      asset_id: { type: 'string', description: 'The image asset id to edit.' },
      instruction: { type: 'string', description: 'What to change, with any new text quoted exactly.' },
      model: { type: 'string', description: 'Optional image model id.' },
    },
    required: ['asset_id', 'instruction'],
  },
  ask: (args, ctx) => askImages(1, args.model, ctx, 'Make an edited copy of this image'),
  async run(args, ctx) {
    ctx.progress?.('Editing the image');
    const job = await editImage(args.asset_id, { instruction: args.instruction, model: args.model, brandId: ctx.brandId });
    const { assets, failed } = await collect([job], ctx, 'Editing');
    if (!assets.length) return { summary: 'Edit failed', content: `The edit failed: ${failed[0]?.error || 'unknown error'}` };
    const a = assets[0];
    return { summary: `Edited: ${a.title || 'image'}`, assets, content: `Edited image ready: **${a.title || 'Untitled'}** [asset ${a.id}] (edit of ${args.asset_id}).` };
  },
});
