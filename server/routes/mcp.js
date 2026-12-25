// MCP endpoint (Streamable HTTP, JSON responses): POST /api/mcp and /api/v1/mcp. Same auth as /api/v1.
// Methods: initialize, notifications/initialized, ping, tools/list, tools/call.
import crypto from 'node:crypto';
import { db } from '../lib/db.js';
import { send } from '../lib/http.js';
import { submitJob, getJob, catalog } from '../lib/jobs.js';
import { requireApiAuth, startRun, waitForRun, jobView, resolveBrand, baseUrl } from './v1.js';

const PROTOCOLS = ['2025-06-18', '2025-03-26', '2024-11-05'];
const SERVER_INFO = { name: 'loopy-studio', title: 'Loopy Studio', version: '0.1.0' };

const TOOLS = [
  {
    name: 'ask_loopy',
    title: 'Ask Loopy',
    description: 'Send a prompt to Loopy, the Loopy Studio marketing agent (research, angles, hooks, ad copy, scripts, images, landing pages). Starts a chat run and waits up to 120 seconds for the final answer. If it is still working, returns the run_id; call get_run later.',
    inputSchema: { type: 'object', properties: { prompt: { type: 'string', description: 'What Loopy should do' }, brand_id: { type: 'string', description: 'Brand id (optional, defaults to the first brand). See list_brands.' }, chat_id: { type: 'string', description: 'Continue an existing chat (optional)' } }, required: ['prompt'] },
  },
  {
    name: 'get_run',
    title: 'Get run',
    description: 'Status and final text of a Loopy run started by ask_loopy. Waits up to wait_seconds (default 30) for it to finish.',
    inputSchema: { type: 'object', properties: { run_id: { type: 'string' }, wait_seconds: { type: 'number' } }, required: ['run_id'] },
  },
  {
    name: 'generate_image',
    title: 'Generate image',
    description: 'Start an image generation job (paid, budget-capped). Returns a job id; poll get_job until status is succeeded to get image URLs.',
    inputSchema: { type: 'object', properties: { prompt: { type: 'string' }, aspect_ratio: { type: 'string', enum: ['1:1', '4:5', '3:4', '9:16', '16:9', '4:3'], default: '1:1' }, model: { type: 'string', description: 'Image model id (optional). Default: the workspace default.' }, resolution: { type: 'string', enum: ['1K', '2K', '4K'], default: '1K' }, brand_id: { type: 'string' }, product_id: { type: 'string', description: 'Use this product hero photo as reference (optional)' } }, required: ['prompt'] },
  },
  {
    name: 'get_job',
    title: 'Get job',
    description: 'Status of an image/video job, with asset URLs when finished.',
    inputSchema: { type: 'object', properties: { job_id: { type: 'string' } }, required: ['job_id'] },
  },
  {
    name: 'list_products',
    title: 'List products',
    description: 'Products saved for a brand (name, @handle, URL, price, description).',
    inputSchema: { type: 'object', properties: { brand_id: { type: 'string' } } },
  },
  {
    name: 'list_brands',
    title: 'List brands',
    description: 'Brands in this Loopy Studio workspace.',
    inputSchema: { type: 'object', properties: {} },
  },
];

const text = (obj, isError = false) => ({ content: [{ type: 'text', text: typeof obj === 'string' ? obj : JSON.stringify(obj, null, 2) }], ...(typeof obj === 'object' && obj && !isError ? { structuredContent: obj } : {}), isError });

async function callTool(name, args = {}, ctxBrand) {
  switch (name) {
    case 'ask_loopy': {
      const started = startRun({ prompt: args.prompt, brand_id: args.brand_id, chat_id: args.chat_id, ctxBrand });
      const v = await waitForRun(started.run_id, 120000);
      if (v.status === 'running' || v.status === 'queued') return text({ status: 'running', run_id: v.id, chat_id: v.chat_id, chat_url: v.chat_url, partial_text: v.text, note: 'Still working. Call get_run with this run_id.' });
      if (v.status !== 'completed') return text({ status: v.status, error: v.error, run_id: v.id, chat_url: v.chat_url, text: v.text }, true);
      return text({ status: 'completed', run_id: v.id, chat_id: v.chat_id, chat_url: v.chat_url, text: v.text, assets: v.assets });
    }
    case 'get_run': {
      const v = await waitForRun(args.run_id, Math.min(Number(args.wait_seconds ?? 30), 120) * 1000);
      if (!v) return text(`Run ${args.run_id} not found`, true);
      return text(v);
    }
    case 'generate_image': {
      if (!args.prompt) return text('prompt is required', true);
      const models = catalog('image');
      const model = args.model || models.find((m) => m.default)?.id || models[0]?.id;
      const brandId = resolveBrand(args.brand_id, ctxBrand);
      const input = { prompt: args.prompt, aspect_ratio: args.aspect_ratio || '1:1', resolution: args.resolution || '1K', ...(args.product_id ? { product_id: args.product_id } : {}), title: args.prompt.slice(0, 60) };
      if (args.product_id) {
        const p = db.prepare('SELECT hero_asset_id FROM products WHERE id=?').get(args.product_id);
        if (p?.hero_asset_id) input.reference_ids = [p.hero_asset_id];
      }
      const j = await submitJob({ kind: 'image', model, input, brand_id: brandId });
      return text({ ...jobView(j), note: 'Poll get_job until status is succeeded.' });
    }
    case 'get_job': {
      const j = getJob(args.job_id);
      return j ? text(jobView(j)) : text(`Job ${args.job_id} not found`, true);
    }
    case 'list_products': {
      const bid = resolveBrand(args.brand_id, ctxBrand);
      return text({ brand_id: bid, products: db.prepare('SELECT id, name, handle, url, price, description FROM products WHERE brand_id=? ORDER BY created_at').all(bid) });
    }
    case 'list_brands':
      return text({ brands: db.prepare('SELECT id, name, website FROM brands ORDER BY created_at').all() });
    default:
      return null;
  }
}

async function handle(msg, ctx, session) {
  const isNotification = msg.id === undefined || msg.id === null;
  const ok = (result) => ({ jsonrpc: '2.0', id: msg.id, result });
  const err = (code, message, data) => ({ jsonrpc: '2.0', id: msg.id ?? null, error: { code, message, ...(data ? { data } : {}) } });
  if (msg.jsonrpc !== '2.0' || typeof msg.method !== 'string') return err(-32600, 'Invalid Request');
  try {
    switch (msg.method) {
      case 'initialize': {
        const asked = msg.params?.protocolVersion;
        session.id = crypto.randomUUID();
        return ok({
          protocolVersion: PROTOCOLS.includes(asked) ? asked : PROTOCOLS[0],
          capabilities: { tools: { listChanged: false } },
          serverInfo: SERVER_INFO,
          instructions: `Loopy Studio is a local marketing workspace. Use ask_loopy for anything a marketer would ask a creative strategist. Open chats at ${baseUrl()}/chat/<chat_id>.`,
        });
      }
      case 'notifications/initialized':
      case 'notifications/cancelled':
        return null;
      case 'ping':
        return ok({});
      case 'tools/list':
        return ok({ tools: TOOLS });
      case 'tools/call': {
        const name = msg.params?.name;
        if (!TOOLS.some((t) => t.name === name)) return err(-32602, `Unknown tool: ${name}`);
        try {
          return ok(await callTool(name, msg.params?.arguments || {}, ctx.brandId));
        } catch (e) {
          return ok(text(`Error: ${e.message}`, true));
        }
      }
      default:
        return isNotification ? null : err(-32601, `Method not found: ${msg.method}`);
    }
  } catch (e) {
    return err(-32603, e.message);
  }
}

export default (r) => {
  const post = async (ctx) => {
    requireApiAuth(ctx);
    let body;
    try { body = await ctx.json(); } catch { return send(ctx.res, 400, { jsonrpc: '2.0', id: null, error: { code: -32700, message: 'Parse error' } }); }
    const session = {};
    const batch = Array.isArray(body);
    const out = (await Promise.all((batch ? body : [body]).map((m) => handle(m || {}, ctx, session)))).filter(Boolean);
    const headers = session.id ? { 'Mcp-Session-Id': session.id } : {};
    if (!out.length) { ctx.res.writeHead(202, headers); ctx.res.end(); return; }
    send(ctx.res, 200, batch ? out : out[0], headers);
  };
  // No server-initiated stream: GET returns 405 per the Streamable HTTP spec.
  const get = (ctx) => { requireApiAuth(ctx); ctx.res.writeHead(405, { Allow: 'POST, DELETE' }); ctx.res.end(); };
  const del = (ctx) => { requireApiAuth(ctx); return { ok: true }; };
  for (const p of ['/api/mcp', '/api/v1/mcp']) { r.post(p, post); r.get(p, get); r.delete(p, del); }
};
