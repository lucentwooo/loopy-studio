// /images: static ad generator API (plan → compliance → jobs → gallery), per-image copy, compliance, edit, variations, resize, animate, exports.
import { HttpError, sendFile } from '../lib/http.js';
import {
  generateBatch, planBatch, briefRecord, onImageRecord, listImages, pendingImages, dismissJob, regenerateCopy, recheckCompliance, editImage, variationsOf, resizeImage, animateImage, requireImage, fixLabel, pickStrongest, touchUpStill,
} from '../lib/images-ads.js';
import { adFromPicture, adPoster } from '../lib/ad-layout.js';
import { adKitDocx, fileBase, jpgOf } from '../lib/images-export.js';

export default (r) => {
  r.post('/api/images/generate', async ({ json, brandId }) => {
    const b = await json();
    if (!brandId) throw new HttpError(400, 'No brand selected');
    const { batch_id, jobs, concepts, skipped } = await generateBatch({ ...b, brandId, origin: b.origin === 'agent' ? 'agent' : 'page' });
    return {
      batch_id, jobs,
      concepts: concepts.map((c) => ({ layout: c.layout, headline: c.headline, angle: c.angle, compliance: c.compliance?.status || null })),
      skipped: (skipped || []).map((c) => ({ headline: c.headline, issues: (c.compliance?.issues || []).filter((i) => i.severity === 'fail') })),
    };
  });

  // Brief only (free): plans the batch, writes and checks the copy, returns the exact image prompts.
  r.post('/api/images/plan', async ({ json, brandId }) => {
    const b = await json();
    if (!brandId) throw new HttpError(400, 'No brand selected');
    const plan = await planBatch({ ...b, brandId });
    return { ...plan, ads: plan.ads.map((a) => ({ ...briefRecord(a), on_image: onImageRecord(a), copy: { primary_text: a.primary_text, headline: a.meta_headline, description: a.description }, proof: a.proof, compliance: a.compliance, ratio: a.ratio, prompt: a.prompt, reference_ids: a.reference_ids })) };
  });

  r.get('/api/images', ({ query, brandId }) => ({
    pending: query.saved === '1' || query.archived === '1' ? [] : pendingImages(brandId).filter((j) =>
      (!query.product_id || j.input?.product_id === query.product_id) && (!query.project_id || j.input?.project_id === query.project_id)
      && (!query.ratio || j.input?.aspect_ratio === query.ratio) && (!query.model || j.model === query.model)
      && (!query.owner || (query.owner === 'agent') === (j.input?.meta?.origin === 'agent'))
      && (!query.type || (query.type === 'image') === (j.input?.meta?.type === 'image' || j.input?.meta?.mode === 'anything'))),
    assets: listImages({ brandId, ...query }),
  }));

  r.post('/api/images/jobs/:id/dismiss', ({ params }) => dismissJob(params.id));

  r.post('/api/images/:assetId/copy/regenerate', async ({ params, json }) => {
    const b = await json();
    return regenerateCopy(params.assetId, { field: b.field || null, instruction: b.instruction || '' });
  });
  r.post('/api/images/:assetId/compliance', ({ params }) => recheckCompliance(params.assetId));
  // The real pack's small print on a finished ad, small repairs, and the strongest set out of several. None of them renders anything.
  r.post('/api/images/:assetId/real-label', ({ params }) => fixLabel(params.assetId));
  r.post('/api/images/:assetId/touchup', async ({ params, json }) => touchUpStill(params.assetId, (await json()).fixes));
  r.post('/api/images/:assetId/ad', async ({ params, json }) => adFromPicture(params.assetId, await json()));
  r.post('/api/images/:assetId/poster', async ({ params, json }) => adPoster(params.assetId, await json()));
  r.post('/api/images/pick', async ({ json }) => {
    const body = await json();
    return pickStrongest(body.asset_ids || [], Math.max(1, Number(body.count) || 10));
  });
  r.post('/api/images/:assetId/edit', async ({ params, json, brandId }) => {
    const b = await json();
    return editImage(params.assetId, { instruction: b.instruction, model: b.model, brandId });
  });
  r.post('/api/images/:assetId/variations', async ({ params, json, brandId }) => {
    const b = await json();
    const out = await variationsOf(params.assetId, { n: b.n, brandId });
    return { batch_id: out.batch_id, jobs: out.jobs };
  });
  r.post('/api/images/:assetId/resize', async ({ params, json, brandId }) => {
    const b = await json();
    return resizeImage(params.assetId, { ratio: b.ratio, brandId });
  });
  r.post('/api/images/:assetId/animate', async ({ params, json, brandId }) => {
    const b = await json();
    return animateImage(params.assetId, { prompt: b.prompt, model: b.model, duration: b.duration, brandId });
  });

  r.get('/api/images/:assetId/thumb.jpg', async ({ req, res, params, query }) => {
    const a = requireImage(params.assetId);
    const w = Math.max(200, Math.min(1600, Number(query.w) || 720));
    const file = await jpgOf(a, { max: w, quality: 82 });
    sendFile(req, res, file, { 'Cache-Control': 'private, max-age=86400' });
  });
  r.get('/api/images/:assetId/download.jpg', async ({ req, res, params }) => {
    const a = requireImage(params.assetId);
    const file = await jpgOf(a, { quality: 92 });
    sendFile(req, res, file, { 'Content-Disposition': `attachment; filename="${fileBase(a)}.jpg"` });
  });
  r.get('/api/images/:assetId/adkit.docx', async ({ res, params }) => {
    const a = requireImage(params.assetId);
    const buf = await adKitDocx(a);
    res.writeHead(200, {
      'Content-Type': 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      'Content-Disposition': `attachment; filename="${fileBase(a).replace(/-\d+x\d+$/, '')}-ad-kit.docx"`,
      'Content-Length': buf.length,
    });
    res.end(buf);
  });
};
