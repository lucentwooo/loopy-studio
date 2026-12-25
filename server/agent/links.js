// Stops a web page from using the agent to carry your data out: a page can tell the model to open an address with
// something from the chat packed into it. An address the model may open without asking is one that already appears,
// exactly, in what the user wrote or in what a tool returned, or one on the brand's own website. Anything else is an
// address the model made up, and needs a yes. A tool argument that will be opened has a name ending in "url".

/** Reads an address the way the tools do. Null when it is not one. */
function parse(value) {
  const v = String(value).trim();
  try { return new URL(/^https?:\/\//i.test(v) ? v : `https://${v}`); } catch { return null; }
}
const hostOf = (u) => u.hostname.toLowerCase().replace(/\.$/, '').replace(/^www\./, '');
const same = (u) => `${hostOf(u)}${u.port ? `:${u.port}` : ''}${u.pathname.replace(/\/+$/, '')}${u.search}${u.hash}`;

/** Every argument that will be opened as an address. */
export function linksIn(value, key = '') {
  if (typeof value === 'string') return /url$/i.test(key) && value.trim() ? [value.trim()] : [];
  if (Array.isArray(value)) return value.flatMap((v) => linksIn(v, key.replace(/s$/i, '')));
  if (value && typeof value === 'object') return Object.entries(value).flatMap(([k, v]) => linksIn(v, k));
  return [];
}

/** All addresses written in a text, in the form `same` gives. */
function linksWritten(text) {
  const out = new Set();
  const found = [...text.matchAll(/https?:\/\/[^\s"'<>\\`]+/gi), ...text.matchAll(/(?<![\w@/.-])[a-z0-9-]+(?:\.[a-z0-9-]+)+(?:[/?#][^\s"'<>\\`]*)?/gi)].map((m) => m[0].replace(/&amp;/g, '&'));
  // Punctuation and brackets around an address belong to the sentence, except when they don't: accept both readings.
  for (const f of found) for (const v of [f, f.replace(/[)\]}.,;:!?*_]+$/, ''), f.split(/[)\]}|]/)[0]]) { const u = parse(v); if (u && !u.username && !u.password) out.add(same(u)); }
  return out;
}
const textOf = (content) => (typeof content === 'string' ? content : (content || []).map((p) => p.text || '').join('\n'));

const strings = (v) => (typeof v === 'string' ? [v] : v && typeof v === 'object' ? Object.entries(v).flatMap(([k, x]) => [k, ...strings(x)]) : []);

/**
 * Addresses the user wrote or a tool found. One the model put into a tool call itself (in any argument, or as the
 * tool's name) stays the model's own, also when a result repeats it, cuts it short, or reads it back later.
 */
function linksSeen(messages) {
  const seen = new Set(); const own = [];
  for (const m of messages) {
    if (m.role === 'assistant') {
      for (const c of m.tool_calls || []) {
        let args = c.function?.arguments || ''; try { args = JSON.parse(args); } catch { /* read it as text */ }
        for (const l of linksWritten([c.function?.name || '', ...strings(args)].join('\n'))) if (!seen.has(l)) own.push(l.toLowerCase());
      }
      continue;
    }
    for (const l of linksWritten(textOf(m.content))) if (m.role === 'user' || !own.some((o) => o.startsWith(l.toLowerCase()))) seen.add(l);
  }
  return seen;
}

/** The addresses in `args` that the model made up. `messages` is the conversation as sent to the model. */
export function composedLinks(args, messages, brand) {
  const links = [...new Set(linksIn(args))];
  if (!links.length) return [];
  const seen = linksSeen(messages);
  const site = brand?.website ? parse(brand.website) : null;
  // The brand's website may be a page on a site it shares with others, such as a social profile: only what is under it.
  const under = site ? site.pathname.replace(/\/+$/, '') : '';
  const onSite = (u) => site && hostOf(u) === hostOf(site) && (u.pathname === under || u.pathname.startsWith(`${under}/`));
  return links.filter((l) => {
    const u = parse(l);
    if (!u || u.username || u.password) return true;
    return !onSite(u) && !seen.has(same(u));
  });
}
