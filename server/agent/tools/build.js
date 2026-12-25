// Agent tool: Build Page. Runs the same Loopy → Builder → Checker pipeline as /pages and
// waits for the page to finish.
import { registerTool } from '../registry.js';
import { config } from '../../lib/env.js';
import { createBuild, getPage } from '../../lib/pages-generator.js';
import { KINDS, getFunnel } from '../../lib/pages-templates.js';

registerTool({
  name: 'build_page',
  label: 'Build Page',
  group: 'Ads and Pages',
  picker: true,
  pickerDescription: 'Build a landing page or funnel from a template, a description or a page to clone',
  description: 'Build a landing page (or a two-step funnel) for a product: Loopy writes the copy plan from the product facts and verbatim reviews, Builder writes a complete responsive HTML page, Checker reviews claims, dashes, CTAs and mobile layout. Use kind for a template page, clone_url to rebuild the structure of an existing page with this product, funnel for a funnel, or just prompt for a page from scratch. Takes 2 to 5 minutes. Returns the page id and a preview link.',
  parameters: {
    type: 'object',
    properties: {
      kind: { type: 'string', enum: KINDS.map((k) => k.id), description: 'Template page kind. Omit for a page from scratch or a clone.' },
      funnel: { type: 'string', enum: ['article-product', 'reasons-product', 'vs-product', 'expert-product'], description: 'Build a funnel instead of one page.' },
      product_id: { type: 'string', description: 'Product id. Defaults to the brand\'s first product.' },
      prompt: { type: 'string', description: 'What the page should do: angle, audience, offer, tone, anything the marketer asked for.' },
      clone_url: { type: 'string', description: 'URL of a page to clone (keeps its layout and flow, swaps in this product).' },
    },
  },
  async run(args, ctx) {
    const body = { product_id: args.product_id, prompt: args.prompt || '' };
    if (args.clone_url) Object.assign(body, { mode: 'clone', url: args.clone_url });
    else if (args.funnel && getFunnel(args.funnel)) Object.assign(body, { mode: 'template', funnel: args.funnel });
    else if (args.kind) Object.assign(body, { mode: 'template', template: args.kind });
    else Object.assign(body, { mode: 'scratch', prompt: args.prompt || 'A high-converting landing page for this product' });
    ctx.progress(args.clone_url ? 'Reading the page to clone' : 'Loopy is writing the copy plan');
    const { pages, done } = await createBuild(ctx.brandId, body);
    // Relay page progress into the chat while it builds.
    let said = '';
    const timer = setInterval(() => {
      const p = getPage(pages[0].id);
      const s = p?.progress?.steps?.find((x) => x.status === 'running');
      const msg = s ? `${s.role}: ${s.label}` : '';
      if (msg && msg !== said) { said = msg; ctx.progress(msg); }
    }, 3000);
    ctx.signal?.addEventListener?.('abort', () => clearInterval(timer));
    try { await done; } finally { clearInterval(timer); }
    const base = `http://127.0.0.1:${config.port}`;
    const built = pages.map((p) => getPage(p.id));
    const failed = built.filter((p) => p.status === 'failed');
    if (failed.length === built.length) throw new Error(failed[0].error || 'The page build failed');
    const lines = built.map((p, i) => {
      const plan = p.spec?.plan || {};
      const check = p.progress?.steps?.find((s) => s.key === 'check');
      const gaps = (p.html?.match(/\[ADD [^\]]*\]/g) || []).length;
      return `${built.length > 1 ? `Step ${i + 1}: ` : ''}**${p.title}** (${p.kind})${p.status === 'failed' ? ` failed: ${p.error}` : ''}
- Editor: ${base}/pages/${p.id}
- Preview: ${base}/p/${p.slug}?preview=1 (publish it from the editor to make /p/${p.slug} public)
- Angle: ${plan.angle || 'n/a'}; awareness: ${plan.awareness || 'n/a'}
- Checker: ${check?.detail || 'n/a'}${gaps ? `\n- ${gaps} [ADD ...] placeholder(s) need real proof before publishing` : ''}`;
    });
    return {
      summary: `Built ${built.length > 1 ? `a ${built.length}-step funnel` : `"${built[0].title}"`}`,
      page_id: built[0].id,
      content: `${lines.join('\n\n')}\n\nTell the user the page is ready and share the editor link. Mention any placeholders that need real proof.`,
    };
  },
});
