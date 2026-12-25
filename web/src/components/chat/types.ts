// Chat thread types and the live-run reducer (rebuilds a reply from sequenced run events).
import type { Asset } from '../../lib/api';

export type Mention = { type: 'product' | 'project'; id: string; name: string };
export type Attachment = { asset_id?: string; url?: string };
export type ToolStep = {
  id: string; name: string; label: string; status: 'running' | 'done' | 'error';
  args?: any; summary?: string; error?: string; asset_ids?: string[]; page_id?: string;
  document?: { title?: string; markdown: string } | null; progress?: string;
  started_at?: string; finished_at?: string;
  /** Set while the step waits for the user's yes or no. */
  ask?: string | null; answer?: 'yes' | 'no';
};
export type Message = {
  id: string; chat_id: string; role: 'user' | 'assistant'; content: string; run_id?: string; rating?: number | null; created_at: string;
  parts?: { attachments?: Attachment[]; tool?: string | null; tool_options?: any; mentions?: Mention[]; tools?: ToolStep[]; artifacts?: string[]; finished_at?: string; steers?: { message_id: string; offset: number }[] } | null;
};
export type ChatRow = { id: string; brand_id?: string | null; project_id?: string | null; title?: string | null; pinned?: number; created_at: string; updated_at: string };
export type ChatData = { chat: ChatRow; messages: Message[]; active_run: string | null; assets: Record<string, Asset> };

export type Live = {
  runId: string; messageId: string | null; text: string; tools: ToolStep[]; artifacts: string[];
  status: 'preparing' | 'running' | 'done'; startedAt: number; lastSeq: number; steerUsed: string[]; steered: string[]; steers: { message_id: string; offset: number }[];
};

export const newLive = (runId: string, startedAt = Date.now()): Live => ({ runId, messageId: null, text: '', tools: [], artifacts: [], status: 'preparing', startedAt, lastSeq: 0, steerUsed: [], steered: [], steers: [] });

/** Applies one run event to the live state (pure). */
export function applyEvent(s: Live, type: string, d: any, seq?: number): Live {
  if (seq !== undefined) { if (seq <= s.lastSeq) return s; s = { ...s, lastSeq: seq }; }
  switch (type) {
    case 'status': return { ...s, status: d.status === 'running' ? 'running' : s.status };
    case 'message': return { ...s, messageId: d.message_id, status: 'running' };
    case 'text': return { ...s, text: s.text + (d.delta || '') };
    case 'text_replace': return { ...s, text: s.text.slice(0, d.from ?? s.text.length) + (d.text || '') };
    case 'tool_start': return { ...s, tools: [...s.tools.filter((t) => t.id !== d.call_id), { id: d.call_id, name: d.name, label: d.label || d.name, args: d.args, status: 'running', started_at: new Date().toISOString() }] };
    case 'tool_progress': return { ...s, tools: s.tools.map((t) => (t.id === d.call_id ? { ...t, progress: d.message } : t)) };
    case 'tool_ask': return { ...s, tools: s.tools.map((t) => (t.id === d.call_id ? { ...t, ask: d.ask } : t)) };
    case 'tool_answer': return { ...s, tools: s.tools.map((t) => (t.id === d.call_id ? { ...t, ask: null, answer: d.answer } : t)) };
    case 'tool_end': return { ...s, tools: s.tools.map((t) => (t.id === d.call_id ? { ...t, ask: null, status: d.status === 'error' ? 'error' : 'done', summary: d.summary, error: d.error, asset_ids: d.asset_ids, page_id: d.page_id, document: d.document, progress: undefined } : t)) };
    case 'artifact': return s.artifacts.includes(d.asset_id) ? s : { ...s, artifacts: [...s.artifacts, d.asset_id] };
    case 'steer': return { ...s, steered: [...s.steered, d.message_id] };
    case 'steer_used': return { ...s, steerUsed: [...s.steerUsed, d.message_id], steers: [...s.steers, { message_id: d.message_id, offset: d.offset ?? s.text.length }] };
    case 'done': return { ...s, status: 'done', messageId: d.message_id || s.messageId };
    default: return s;
  }
}

/**
 * Subscribes to a run's SSE events from `after`, reconnecting while the run is still active.
 * Calls onEnd once the run has finished.
 */
export function subscribeRun(runId: string, after: number, onEvent: (type: string, data: any, seq?: number) => void, onEnd: () => void) {
  let es: EventSource | null = null;
  let last = after;
  let stopped = false;
  let retry: any = null;
  let fails = 0;
  const types = ['status', 'message', 'text', 'text_replace', 'tool_start', 'tool_progress', 'tool_ask', 'tool_answer', 'tool_end', 'artifact', 'steer', 'steer_used', 'done'];
  const open = () => {
    if (stopped) return;
    es = new EventSource(`/api/runs/${runId}/events?after=${last}`);
    for (const t of types) es.addEventListener(t, (e: MessageEvent) => {
      const seq = e.lastEventId ? Number(e.lastEventId) : undefined;
      if (seq !== undefined) { if (seq <= last) return; last = seq; }
      try { onEvent(t, JSON.parse(e.data), seq); } catch { /* bad event */ }
    });
    es.onopen = () => { fails = 0; };
    es.addEventListener('end', () => { stop(); onEnd(); });
    es.onerror = () => {
      // The browser retries on its own while CONNECTING; if it gave up, check the run and reconnect.
      if (!es || es.readyState !== EventSource.CLOSED || stopped) return;
      es.close();
      if (++fails > 20) { stop(); onEnd(); return; }
      retry = setTimeout(open, 1500); // replays from the last seq; a finished run replays its tail then 'end'
    };
  };
  // Give the connection back when the page is left, and pick up from the last event if the visitor comes back to it.
  const leave = () => { clearTimeout(retry); es?.close(); };
  const back = (e: PageTransitionEvent) => { if (e.persisted) open(); };
  window.addEventListener('pagehide', leave);
  window.addEventListener('pageshow', back);
  const stop = () => { stopped = true; leave(); window.removeEventListener('pagehide', leave); window.removeEventListener('pageshow', back); };
  open();
  return stop;
}

export const fmtWorked = (ms: number) => {
  const s = Math.max(0, Math.round(ms / 1000));
  if (s < 60) return `${s}s`;
  const m = Math.floor(s / 60);
  return `${m}m ${s % 60}s`;
};

const PAST: Record<string, string> = {
  web_search: 'Searched the web', read_url: 'Read a page', read_product: 'Read a product', angle_finder: 'Found angles', comment_scraper: 'Scraped comments',
  shortform_research: 'Researched short-form', find_shortform_creators: 'Found creators', cro_funnel_review: 'Reviewed the funnel', remember: 'Saved a memory', recall_memories: 'Checked memory',
};
const PRESENT: Record<string, string> = {
  web_search: 'Searching the web', read_url: 'Reading a page', read_product: 'Reading a product', angle_finder: 'Finding angles', comment_scraper: 'Scraping comments',
  shortform_research: 'Researching short-form', find_shortform_creators: 'Finding creators', cro_funnel_review: 'Reviewing the funnel', remember: 'Saving a memory', recall_memories: 'Checking memory',
};
export const stepLabel = (t: ToolStep) => (t.status === 'running' ? PRESENT[t.name] : PAST[t.name]) || t.label || t.name.replace(/_/g, ' ');
