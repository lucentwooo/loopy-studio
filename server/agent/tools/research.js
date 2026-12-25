// Research tools: web search, page reading, product lookup, angle finding, comment scraping, shortform research.
import { registerTool } from '../registry.js';
import { chat, completeJson } from '../../lib/llm.js';
import { config } from '../../lib/env.js';
import { fetchPage, htmlToText, meta as pageMeta } from '../../lib/web.js';
import { getProduct, productBlock, brandProducts } from '../context.js';
import { safeFetch, readJsonBody } from '../../lib/net.js';

/**
 * One web-grounded LLM call through OpenRouter's web plugin.
 * Returns markdown findings that cite source URLs inline.
 */
export async function webSearch(query, { instructions = '', maxResults = 6, signal, meta, model } = {}) {
  const sys = `You are a research assistant with live web search. Report only what the search results support. For every finding give the source as a markdown link [site](url). Quote people word for word when quoting. If the results do not answer the question, say so plainly. Be concise.${instructions ? `\n\n${instructions}` : ''}`;
  const { content } = await chat({
    model: model || config.fastModel(),
    plugins: [{ id: 'web', max_results: maxResults }],
    messages: [{ role: 'system', content: sys }, { role: 'user', content: query }],
    signal, meta, maxTokens: 3000,
  });
  return content.trim();
}

const urlsIn = (text) => [...new Set((text.match(/https?:\/\/[^\s)\]>"']+/g) || []).map((u) => u.replace(/[.,;]+$/, '')))];

function resolveProduct(ctx, productId) {
  if (productId) {
    const p = getProduct(productId);
    if (p) return p;
    // Accept a name or handle too.
    const list = brandProducts(ctx.brandId);
    const q = String(productId).toLowerCase().replace(/^@/, '');
    return list.find((x) => x.name.toLowerCase() === q || (x.handle || '').toLowerCase() === q) || list.find((x) => x.name.toLowerCase().includes(q)) || null;
  }
  const list = brandProducts(ctx.brandId);
  return list.length === 1 ? list[0] : null;
}

const meta_ = (ctx) => ({ runId: ctx.runId, brandId: ctx.brandId });

// ---------------------------------------------------------------- web_search
registerTool({
  name: 'web_search',
  label: 'Web Search',
  group: 'Research',
  picker: true,
  pickerDescription: 'Search the live web and cite sources',
  description: 'Search the live web for current information (news, competitors, market facts, prices, discussions). Returns findings with source URLs. Use specific queries; call several times in parallel for different angles.',
  parameters: {
    type: 'object',
    properties: {
      query: { type: 'string', description: 'What to search for, phrased as a specific question or query.' },
      focus: { type: 'string', description: 'Optional: what to pull out of the results (e.g. "pricing and offers", "exact customer quotes").' },
    },
    required: ['query'],
  },
  async run({ query, focus }, ctx) {
    if (!query) throw new Error('query is required');
    ctx.progress(`Searching the web for “${query.slice(0, 80)}”`);
    const out = await webSearch(query, { instructions: focus ? `Focus on: ${focus}` : '', signal: ctx.signal, meta: meta_(ctx) });
    const n = urlsIn(out).length;
    return { summary: `${query.slice(0, 90)}${n ? ` · ${n} source${n === 1 ? '' : 's'}` : ''}`, content: out };
  },
});

// ---------------------------------------------------------------- read_url
registerTool({
  name: 'read_url',
  label: 'Read a page',
  description: 'Fetch a web page and return its readable text (title, description, body). Use for any URL the user shares or a source you want to read in full.',
  parameters: { type: 'object', properties: { url: { type: 'string' }, max_chars: { type: 'number', description: 'Default 20000' } }, required: ['url'] },
  async run({ url, max_chars = 20000 }, ctx) {
    if (!/^https?:\/\//i.test(url || '')) url = `https://${url}`;
    ctx.progress(`Reading ${url}`);
    const { url: finalUrl, html } = await fetchPage(url);
    const m = pageMeta(html);
    const text = htmlToText(html, Math.min(Number(max_chars) || 20000, 60000));
    if (text.length < 200) {
      return { summary: `${new URL(finalUrl).hostname} (little readable text)`, content: `Fetched ${finalUrl} but it has almost no server-rendered text (it is probably built with JavaScript or blocks bots).\nTitle: ${m.title || '-'}\nDescription: ${m.description || '-'}\n\n${text}` };
    }
    return { summary: m.title ? `${m.title.slice(0, 80)} · ${new URL(finalUrl).hostname}` : new URL(finalUrl).hostname, content: `URL: ${finalUrl}\nTitle: ${m.title || '-'}\nDescription: ${m.description || '-'}\n\n${text}` };
  },
});

// ---------------------------------------------------------------- read_product
registerTool({
  name: 'read_product',
  label: 'Read a product',
  description: 'Read everything saved about one of the brand\'s products: description, price, facts, benefits, variants and all customer reviews. Call this before writing product-specific copy.',
  parameters: { type: 'object', properties: { product_id: { type: 'string', description: 'Product id (or name/handle)' } }, required: ['product_id'] },
  async run({ product_id }, ctx) {
    const p = resolveProduct(ctx, product_id);
    if (!p) throw new Error(`No product found for "${product_id}". Products: ${brandProducts(ctx.brandId).map((x) => `${x.name} [${x.id}]`).join(', ') || 'none'}`);
    return { summary: p.name, content: productBlock(p, { full: true }), product_id: p.id };
  },
});

// ---------------------------------------------------------------- angle_finder
const SOURCES = {
  reviews: { label: 'Product reviews', web: false },
  reddit: { label: 'Reddit', q: (t) => `Reddit threads where people discuss ${t}: their frustrations, what they tried, what worked, exact quotes. site:reddit.com` },
  amazon: { label: 'Amazon reviews', q: (t) => `Amazon customer reviews of products like ${t}: most common praise and complaints, verbatim review quotes` },
  tiktok_comments: { label: 'TikTok comments', q: (t) => `TikTok videos and comments about ${t}: what viewers say, objections, reactions` },
  youtube_comments: { label: 'YouTube comments', q: (t) => `YouTube reviews and comment sections about ${t}: what commenters say, doubts, experiences` },
  competitor_ads: { label: 'Competitor ads', q: (t) => `Competitor brands selling ${t}: their ad angles, headlines, offers and positioning (Meta Ad Library, landing pages)` },
  forums: { label: 'Forums', q: (t) => `Forum discussions (not Reddit) about ${t}: real user experiences, complaints and desires, verbatim quotes` },
  quora: { label: 'Quora', q: (t) => `Quora questions and answers about ${t}: what people ask and worry about. site:quora.com` },
  web: { label: 'Web', q: (t) => `Articles, studies and expert commentary about ${t}: key facts, statistics, beliefs and controversies` },
};
const DEFAULT_SOURCES = ['reviews', 'reddit', 'amazon', 'youtube_comments', 'competitor_ads'];

async function pool(items, n, fn) {
  const out = new Array(items.length);
  let i = 0;
  await Promise.all(Array.from({ length: Math.min(n, items.length) }, async () => {
    while (i < items.length) { const k = i++; out[k] = await fn(items[k], k); }
  }));
  return out;
}

registerTool({
  name: 'angle_finder',
  label: 'Find Angles',
  group: 'Research',
  picker: true,
  pickerDescription: 'Find ad angles from reviews and real conversations',
  pickerOptions: [
    { key: 'strategy', label: 'Strategy', type: 'select', default: 'direct', choices: [{ value: 'direct', label: 'Direct' }, { value: 'translocate', label: 'Translocate' }] },
    { key: 'sources', label: 'Sources', type: 'multi', default: DEFAULT_SOURCES, choices: Object.entries(SOURCES).map(([value, s]) => ({ value, label: s.label })) },
  ],
  description: 'Find new ad angles for a product by mining customer reviews and real conversations (Reddit, Amazon, TikTok/YouTube comments, competitor ads, forums, Quora, the web). Strategy "direct" mines the product\'s own category; "translocate" borrows proven angles and language from adjacent markets with the same underlying desire. Returns angles with hook, insight and evidence quotes linked to sources.',
  parameters: {
    type: 'object',
    properties: {
      product_id: { type: 'string', description: 'Product id (or name). Optional if the brand has one product or a topic is given.' },
      topic: { type: 'string', description: 'Category / problem to research if there is no product, or to narrow the research (e.g. "sleep aids for shift workers").' },
      strategy: { type: 'string', enum: ['direct', 'translocate'] },
      sources: { type: 'array', items: { type: 'string', enum: Object.keys(SOURCES) } },
      count: { type: 'number', description: 'Number of angles, default 8' },
    },
  },
  async run(args, ctx) {
    const strategy = args.strategy === 'translocate' ? 'translocate' : 'direct';
    const sources = (Array.isArray(args.sources) && args.sources.length ? args.sources : DEFAULT_SOURCES).filter((s) => SOURCES[s]);
    const count = Math.max(3, Math.min(Number(args.count) || 8, 15));
    const product = resolveProduct(ctx, args.product_id);
    if (!product && !args.topic) throw new Error('Give a product_id or a topic.');
    const m = meta_(ctx);

    ctx.progress('Working out what to research');
    // Turn the product into search-friendly topics (and adjacent markets for translocate).
    const brief = product ? `${product.name}. ${product.description || ''} ${(product.benefits || []).join('; ')}`.slice(0, 1200) : args.topic;
    const plan = await completeJson(`Product/category: ${brief}\n${args.topic ? `Focus: ${args.topic}\n` : ''}Reply with JSON {"topic": "<3-8 word plain description of the category and the problem it solves, as a shopper would search>", "adjacent": ["<3 adjacent markets where people share the same underlying desire or pain but buy different products>"]}`, { meta: m, signal: ctx.signal })
      .catch(() => ({ topic: args.topic || product?.name, adjacent: [] }));
    const topic = args.topic || plan.topic || product?.name;
    const adjacent = (plan.adjacent || []).slice(0, 3);

    const evidence = [];
    if (sources.includes('reviews')) {
      const reviews = product?.reviews || [];
      if (reviews.length) evidence.push({ source: 'reviews', label: `Product reviews (${reviews.length} on file)`, text: reviews.slice(0, 80).map((r) => `- "${r.text}"${r.rating ? ` (${r.rating}★)` : ''}${r.source ? ` [${r.source}]` : ''}`).join('\n') });
      else evidence.push({ source: 'reviews', label: 'Product reviews', text: 'No reviews saved for this product.' });
    }
    const webSources = sources.filter((s) => s !== 'reviews');
    const jobs = [];
    for (const s of webSources) {
      if (strategy === 'translocate' && adjacent.length) for (const a of adjacent.slice(0, s === 'web' || s === 'reddit' ? 2 : 1)) jobs.push({ s, t: a, adj: true });
      jobs.push({ s, t: topic, adj: false });
    }
    let done = 0;
    const results = await pool(jobs, 4, async (j) => {
      try {
        const r = await webSearch(SOURCES[j.s].q(j.t), { maxResults: 5, signal: ctx.signal, meta: m, instructions: 'Return 5 to 10 bullet findings. Each bullet: a verbatim quote or concrete observation, then the source link. Prefer emotional, specific language from real people over marketing copy.' });
        return { source: j.s, label: `${SOURCES[j.s].label}${j.adj ? ` (adjacent market: ${j.t})` : ''}`, text: r };
      } catch (e) {
        if (ctx.signal?.aborted) throw e;
        return { source: j.s, label: SOURCES[j.s].label, text: `Search failed: ${e.message}` };
      } finally {
        done++;
        ctx.progress(`Researched ${done} of ${jobs.length} sources`);
      }
    });
    evidence.push(...results);

    ctx.progress('Finding the angles');
    const facts = product ? productBlock(product, { full: false }) : `Topic: ${topic}`;
    const strategyNote = strategy === 'translocate'
      ? `Strategy: TRANSLOCATE. Take angles, beliefs and language that already work in the adjacent markets (${adjacent.join(', ') || 'related categories'}) and transplant them onto this product. Say which market each angle was borrowed from.`
      : 'Strategy: DIRECT. Mine the product\'s own category for unmet desires, frustrations, objections and identity.';
    const { content } = await chat({
      model: config.chatModel(), meta: m, signal: ctx.signal, maxTokens: 10000,
      messages: [
        { role: 'system', content: 'You are a senior direct-response creative strategist. You find ad angles grounded in evidence. Never invent quotes, numbers or sources: every quote must appear in the research below, and every link must be a URL that appears there. Write plainly, no hype, no em dashes.' },
        { role: 'user', content: `${facts}\n\n${strategyNote}\n\n# Research\n${evidence.map((e) => `## ${e.label}\n${e.text}`).join('\n\n')}\n\n# Task\nWrite ${count} distinct ad angles as markdown. Start with a one-paragraph summary of the market's dominant desire and biggest frustration. Then for each angle:\n\n### <n>. <Angle name>\n- **Hook:** a scroll-stopping first line in the customer's words\n- **Insight:** the belief or tension it plays on and why it should work\n- **Evidence:** 1-3 verbatim quotes, each followed by its source link (or "product review")\n- **Format idea:** the ad format that suits it (UGC, static, founder story, comparison...)\n${strategy === 'translocate' ? '- **Borrowed from:** the adjacent market\n' : ''}\nEnd with a short "Test first" list naming the 3 angles to test first and why. Only claim product facts that appear above.` },
      ],
    });
    const nUrls = urlsIn(evidence.map((e) => e.text).join('\n')).length;
    return { summary: `${count} angles${product ? ` for ${product.name}` : ''} · ${strategy} · ${sources.length} sources${nUrls ? `, ${nUrls} links` : ''}`, content: `${content}\n\n(Present these angles to the user in full, keeping the quotes and links.)`, document: { title: `Angles${product ? `: ${product.name}` : ''}`, markdown: content } };
  },
});

// ---------------------------------------------------------------- comment_scraper
async function redditComments(url) {
  const u = new URL(url);
  const jsonUrl = `${u.origin}${u.pathname.replace(/\/$/, '')}.json?limit=300&raw_json=1`;
  const r = await safeFetch(jsonUrl, { headers: { 'User-Agent': 'Loopy Studio/0.1 (local research tool)' } });
  if (!r.ok) throw new Error(`Reddit returned ${r.status}`);
  const j = await readJsonBody(r);
  const post = j?.[0]?.data?.children?.[0]?.data;
  const out = [];
  const walk = (children, depth) => {
    for (const c of children || []) {
      if (c.kind !== 't1') continue;
      const d = c.data;
      if (d.body && d.body !== '[deleted]' && d.body !== '[removed]') out.push({ author: d.author, score: d.score, text: d.body.slice(0, 1200), depth });
      if (d.replies?.data?.children) walk(d.replies.data.children, depth + 1);
    }
  };
  walk(j?.[1]?.data?.children, 0);
  return { title: post?.title, body: post?.selftext?.slice(0, 2000), comments: out };
}

registerTool({
  name: 'comment_scraper',
  label: 'Read Comments',
  group: 'Research',
  picker: true,
  pickerDescription: 'Pull and analyse the comments on a post, video or page',
  description: 'Collect the comments on a post, video or page (Reddit threads work directly; other pages are read for visible comments; TikTok, Instagram, Facebook and YouTube load comments with JavaScript or block scraping, so the tool falls back to web search for discussion about that post). Returns verbatim comments plus themes, objections, desires and hook ideas.',
  parameters: {
    type: 'object',
    properties: {
      url: { type: 'string', description: 'URL of the post, video, thread or page' },
      question: { type: 'string', description: 'Optional: what to look for in the comments' },
    },
    required: ['url'],
  },
  async run({ url, question }, ctx) {
    if (!/^https?:\/\//i.test(url || '')) throw new Error('Give a full URL starting with http');
    const host = new URL(url).hostname.replace(/^www\./, '');
    const m = meta_(ctx);
    let collected = '';
    let method = '';
    const notes = [];
    ctx.progress(`Collecting comments from ${host}`);
    try {
      if (/^([\w-]+\.)*reddit\.com$/.test(host)) {
        const r = await redditComments(url);
        method = `Reddit JSON (${r.comments.length} comments)`;
        collected = `Post: ${r.title || ''}\n${r.body || ''}\n\nComments (score, depth):\n` + r.comments.sort((a, b) => b.score - a.score).slice(0, 200).map((c) => `- [${c.score}] ${'  '.repeat(Math.min(c.depth, 3))}${c.text.replace(/\n+/g, ' ')}`).join('\n');
      } else if (/(tiktok|instagram|facebook|fb)\.com$|youtube\.com$|youtu\.be$|x\.com$|twitter\.com$/.test(host)) {
        notes.push(`${host} loads comments with JavaScript behind a login or API, so they cannot be scraped directly here. The analysis below uses the page's own text plus public discussion found by web search.`);
        try {
          const { html } = await fetchPage(url);
          const pm = pageMeta(html);
          collected += `Page title: ${pm.title || '-'}\nDescription: ${pm.description || '-'}\n\n`;
        } catch (e) { notes.push(`The page itself could not be fetched (${e.message}).`); }
      } else {
        const { html } = await fetchPage(url);
        const text = htmlToText(html, 40000);
        method = 'page text';
        collected = text;
      }
    } catch (e) {
      notes.push(`Direct scraping failed: ${e.message}.`);
    }
    if (!collected || collected.length < 400) {
      ctx.progress('Searching for public discussion instead');
      const found = await webSearch(`Comments and public reactions to this post: ${url}. What are people saying about it? Quote real comments.`, { signal: ctx.signal, meta: m, instructions: 'List verbatim comments or reactions you can find with links. If you cannot find any, say so.' });
      collected += `\n\nWeb search for discussion:\n${found}`;
      method = method ? `${method} + web search` : 'web search';
    }
    ctx.progress('Analysing the comments');
    const { content } = await chat({
      model: config.chatModel(), meta: m, signal: ctx.signal, maxTokens: 8000,
      messages: [
        { role: 'system', content: 'You analyse audience comments for a direct-response marketer. Quote verbatim only from the material given. If there are few or no real comments, say so plainly rather than padding.' },
        { role: 'user', content: `Source: ${url}\nCollected via: ${method || 'nothing'}\n${notes.length ? `Notes: ${notes.join(' ')}\n` : ''}${question ? `The user wants to know: ${question}\n` : ''}\n---\n${collected.slice(0, 50000)}\n---\n\nWrite markdown with: a one-line note on how the comments were collected (and any limits), **Themes** (with counts where possible), **Top verbatim comments** (10-20, quoted), **Objections and doubts**, **Desires and language to steal**, and **Hook ideas** (5) written in the commenters' words.` },
      ],
    });
    return { summary: `${host} · ${method || 'no comments found'}`, content: (notes.length ? `> ${notes.join(' ')}\n\n` : '') + content };
  },
});

// ---------------------------------------------------------------- shortform_research
registerTool({
  name: 'shortform_research',
  label: 'Short Video Research',
  group: 'Research',
  picker: true,
  pickerDescription: 'Trending TikTok and Reels formats and hooks in your niche',
  description: 'Research what is working in short-form video (TikTok, Instagram Reels, YouTube Shorts) for a niche or product right now: trending formats, hooks, sounds/trends, example creators and posts, and how to adapt them for the brand.',
  parameters: {
    type: 'object',
    properties: {
      niche: { type: 'string', description: 'Niche or category, e.g. "dog training treats"' },
      product_id: { type: 'string', description: 'Optional product id to tailor the adaptations' },
      platform: { type: 'string', enum: ['tiktok', 'reels', 'shorts', 'all'] },
    },
  },
  async run({ niche, product_id, platform = 'all' }, ctx) {
    const product = resolveProduct(ctx, product_id);
    const topic = niche || (product ? `${product.name} ${product.description || ''}`.slice(0, 200) : null);
    if (!topic) throw new Error('Give a niche or product_id');
    const m = meta_(ctx);
    const plat = { tiktok: 'TikTok', reels: 'Instagram Reels', shorts: 'YouTube Shorts', all: 'TikTok, Instagram Reels and YouTube Shorts' }[platform] || 'TikTok and Reels';
    const qs = [
      `Trending ${plat} video formats and content trends in the ${topic} niche right now (${new Date().getFullYear()})`,
      `Best performing ${plat} hooks and opening lines for ${topic} ads and organic videos, with examples`,
      `Viral ${plat} videos and creators in the ${topic} space: what made them work, view counts, links`,
    ];
    let done = 0;
    ctx.progress('Researching short-form trends');
    const res = await Promise.all(qs.map((q) => webSearch(q, { signal: ctx.signal, meta: m, maxResults: 6, instructions: 'Give concrete examples with links, numbers when the sources state them, and dates.' }).catch((e) => `Search failed: ${e.message}`).finally(() => ctx.progress(`Searched ${++done} of ${qs.length}`))));
    ctx.progress('Writing the short-form brief');
    const { content } = await chat({
      model: config.chatModel(), meta: m, signal: ctx.signal, maxTokens: 10000,
      messages: [
        { role: 'system', content: 'You are a short-form video strategist for DTC brands. Use only what the research supports; link sources. No hype, no em dashes.' },
        { role: 'user', content: `${product ? productBlock(product) : `Niche: ${topic}`}\nPlatform: ${plat}\n\n# Research\n${res.map((r, i) => `## ${qs[i]}\n${r}`).join('\n\n')}\n\n# Task\nWrite markdown: **What is working now** (5-8 formats, each with how it works, an example link and why it fits), **Hook bank** (12 hooks adapted for ${product ? product.name : 'this niche'}), **Trends to ride** (with timing caveats), and **3 ready-to-shoot concepts** (format, hook, beat-by-beat outline, CTA).` },
      ],
    });
    return { summary: `${plat} · ${topic.slice(0, 60)}`, content };
  },
});

// ---------------------------------------------------------------- find_shortform_creators
registerTool({
  name: 'find_shortform_creators',
  label: 'Find Creators',
  group: 'Research',
  picker: true,
  pickerDescription: 'Find TikTok and Reels creators who fit your product',
  description: 'Find short-form creators (TikTok, Instagram Reels, YouTube Shorts) who fit a product or niche, for UGC, whitelisting or partnerships. Returns a table of creators with handle, platform, audience fit, content style and profile link, from public web sources.',
  parameters: {
    type: 'object',
    properties: {
      product_id: { type: 'string' },
      niche: { type: 'string', description: 'Niche or audience, e.g. "dads over 40 getting fit"' },
      size: { type: 'string', enum: ['nano', 'micro', 'mid', 'macro', 'any'], description: 'Follower tier' },
      count: { type: 'number', description: 'How many creators, default 12' },
    },
  },
  async run({ product_id, niche, size = 'any', count = 12 }, ctx) {
    const product = resolveProduct(ctx, product_id);
    const topic = niche || (product ? `${product.name}: ${product.description || ''}`.slice(0, 200) : null);
    if (!topic) throw new Error('Give a niche or product_id');
    const m = meta_(ctx);
    const tier = size === 'any' ? '' : ` ${size}-influencer`;
    const qs = [
      `TikTok${tier} creators who make content about ${topic}: handles, follower counts, profile links`,
      `Instagram Reels${tier} creators and UGC creators in the ${topic} niche: handles, follower counts, links`,
      `Creators who have done sponsored or UGC videos for brands similar to ${product ? product.name : topic}`,
    ];
    let done = 0;
    ctx.progress('Searching for creators');
    const res = await Promise.all(qs.map((q) => webSearch(q, { signal: ctx.signal, meta: m, maxResults: 8, instructions: 'List each creator with handle, platform, approximate followers if stated, what they post, and the source link. Do not guess handles.' }).catch((e) => `Search failed: ${e.message}`).finally(() => ctx.progress(`Searched ${++done} of ${qs.length}`))));
    ctx.progress('Shortlisting creators');
    const { content } = await chat({
      model: config.chatModel(), meta: m, signal: ctx.signal, maxTokens: 8000,
      messages: [
        { role: 'system', content: 'You shortlist creators for a DTC brand. Only include creators that appear in the research, with the handle and link exactly as found. Never invent handles or follower counts; write "unknown" when not stated.' },
        { role: 'user', content: `${product ? productBlock(product) : `Niche: ${topic}`}\n\n# Research\n${res.map((r, i) => `## ${qs[i]}\n${r}`).join('\n\n')}\n\n# Task\nMarkdown table of up to ${Math.min(Number(count) || 12, 25)} creators: Creator | Platform | Followers | Content style | Why they fit | Link. Then "Outreach angle" (3 bullets) and a short DM template. Note that follower counts should be checked before outreach.` },
      ],
    });
    return { summary: `${topic.slice(0, 60)}${size !== 'any' ? ` · ${size}` : ''}`, content };
  },
});

export { SOURCES as ANGLE_SOURCES };
