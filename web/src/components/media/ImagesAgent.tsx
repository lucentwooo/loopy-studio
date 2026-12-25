// Images page Agent: a small floating chat (greeting, 3 suggestion chips, composer) that talks to Loopy
// through the normal chat API. Creation requests preselect the Static Ads; "set up" plans a
// batch for free (brief only) and offers to render that exact plan here.
import React, { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { X, ArrowUp, Paperclip, Mic, Sparkles, Check, AlertTriangle, ExternalLink, Image as ImageIcon } from 'lucide-react';
import { api, Asset } from '../../lib/api';
import { useStore } from '../../lib/store';
import { Spinner, cx } from '../ui';
import { AskCard, Markdown } from '../chat/Messages';
import { Live, ToolStep, applyEvent, newLive, subscribeRun, stepLabel } from '../chat/types';

export type AgentRequest = { nonce: number; text: string; tool?: string | null; toolOptions?: any; attachments?: { asset_id: string; name?: string; kind?: string; url?: string }[] } | null;
type Turn = { id: string; role: 'user' | 'assistant'; text: string; live?: Live; done?: boolean };

const PAGE_CONTEXT = '[Images page] I am on the Images page: a gallery of static ads with tabs All (every image), Saved (hearted ones) and Meta (live Meta ads once Meta is connected), zoom, a Filter menu (Owner: me or Loopy; Product; Project; Type: ads or plain images; Aspect Ratio) and tiles with Select, Save, Reuse (loads that prompt and settings back into the composer) and More (download, copy prompt, archive, delete). Opening an ad shows its copy, why it was made, the buyer proof and the compliance result. Answer briefly.';
const CREATE = /\b(make|create|generate|render|design|plan|set up|setup|batch|remix|statics?|ads?)\b/i;

export const SUGGESTIONS = [
  { label: 'Plan a set of static ads', sub: 'Pick the prompt and settings for a product.' },
  { label: 'How do the tabs work?', sub: 'All, Saved and Meta, in plain words.' },
  { label: 'Build on a Meta ad', sub: 'Use a strong ad as the start for fresh ideas.' },
];

export function ImagesAgent({ open, onClose, productId, request }: { open: boolean; onClose: () => void; productId?: string | null; request?: AgentRequest }) {
  const { products, toast } = useStore();
  const [turns, setTurns] = useState<Turn[]>([]);
  const [chatId, setChatId] = useState<string | null>(null);
  const [text, setText] = useState('');
  const [files, setFiles] = useState<Asset[]>([]);
  const [busy, setBusy] = useState(false);
  const [listening, setListening] = useState(false);
  const [rendered, setRendered] = useState<Record<string, boolean>>({});
  const stops = useRef<(() => void)[]>([]);
  const scroller = useRef<HTMLDivElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const taRef = useRef<HTMLTextAreaElement>(null);
  const lastNonce = useRef<number>(0);
  const product = products.find((p) => p.id === productId) || products.find((p) => p.hero_asset_id) || products[0];

  useEffect(() => () => stops.current.forEach((s) => s()), []);
  useEffect(() => { scroller.current?.scrollTo({ top: scroller.current.scrollHeight }); }, [turns]);
  useEffect(() => { if (open) setTimeout(() => taRef.current?.focus(), 50); }, [open]);
  useEffect(() => {
    if (!open) return;
    const k = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    document.addEventListener('keydown', k);
    return () => document.removeEventListener('keydown', k);
  }, [open, onClose]);
  // Requests from the page (the composer's Generate while the agent is open).
  useEffect(() => {
    if (!request || request.nonce === lastNonce.current) return;
    lastNonce.current = request.nonce;
    send(request.text, { tool: request.tool, toolOptions: request.toolOptions, attachments: request.attachments });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [request]);

  const patch = (id: string, fn: (t: Turn) => Turn) => setTurns((ts) => ts.map((t) => (t.id === id ? fn(t) : t)));

  async function send(raw: string, opts: { tool?: string | null; toolOptions?: any; attachments?: any[]; display?: string } = {}) {
    const shown = (opts.display ?? raw).trim();
    if (!raw.trim() || busy) return;
    const attachments = [...(opts.attachments || []), ...files.map((a) => ({ asset_id: a.id, name: a.title, kind: a.kind, url: a.url }))];
    const tool = opts.tool !== undefined ? opts.tool : CREATE.test(raw) && !/\?\s*$/.test(raw.trim()) ? 'static_ad_generator' : null;
    const toolOptions = tool ? { product_id: product?.id, ...(opts.toolOptions || {}) } : null;
    const uid = `u${Date.now()}`;
    const aid = `a${Date.now()}`;
    setTurns((ts) => [...ts, { id: uid, role: 'user', text: shown }, { id: aid, role: 'assistant', text: '' }]);
    setText(''); setFiles([]); setBusy(true);
    try {
      const content = chatId ? raw : `${raw}\n\n${PAGE_CONTEXT}`;
      const body = { content, tool, tool_options: toolOptions, attachments };
      const r: { chat?: { id: string }; run_id: string } = chatId
        ? await api.post(`/api/chats/${chatId}/messages`, body)
        : await api.post('/api/chats', body);
      if (r.chat) setChatId(r.chat.id);
      let live = newLive(r.run_id);
      patch(aid, (t) => ({ ...t, live }));
      const stop = subscribeRun(r.run_id, 0, (type, data, seq) => { live = applyEvent(live, type, data, seq); patch(aid, (t) => ({ ...t, live })); }, () => { patch(aid, (t) => ({ ...t, done: true })); setBusy(false); });
      stops.current.push(stop);
    } catch (e: any) {
      patch(aid, (t) => ({ ...t, text: `Something went wrong: ${e.message}`, done: true }));
      setBusy(false);
    }
  }

  const chip = (i: number) => {
    const name = product?.name || 'my product';
    if (i === 0) send(`Plan a set of image ads for ${name}. Choose the angles, find proof in the reviews, then write and check the copy. Show me the plan first and don't make any images yet.`, { tool: 'static_ad_generator', toolOptions: { brief_only: true, variations: 4, ratios: ['1:1', '9:16'] }, display: SUGGESTIONS[0].label });
    else if (i === 1) send('Explain the grid filters: what do All, Saved and Meta mean, and what can I filter by?', { tool: null, display: SUGGESTIONS[1].label });
    else send('Remix a Meta ad: help me turn a winning ad into new static concepts. Ask me which ad if you need to.', { tool: null, display: SUGGESTIONS[2].label });
  };

  const renderPlan = async (planId: string) => {
    try {
      setRendered((r) => ({ ...r, [planId]: true }));
      await api.post('/api/images/generate', { plan_id: planId, origin: 'agent' });
      toast('Rendering started. The ads appear in the grid as they finish.');
    } catch (e: any) { setRendered((r) => ({ ...r, [planId]: false })); toast(e.message, 'error'); }
  };

  const upload = async (list: FileList | null) => {
    if (!list) return;
    for (const f of Array.from(list).slice(0, 6)) {
      try { const a = await api.upload(f); setFiles((x) => [...x, a]); } catch (e: any) { toast(e.message, 'error'); }
    }
  };

  const dictate = () => {
    const SR = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!SR) { toast('Dictation is not supported in this browser', 'error'); return; }
    const rec = new SR();
    rec.lang = 'en-AU'; rec.interimResults = false;
    rec.onresult = (e: any) => setText((t) => `${t}${t ? ' ' : ''}${e.results[0][0].transcript}`);
    rec.onend = () => setListening(false);
    setListening(true); rec.start();
  };

  if (!open) return null;
  return (
    <>
      <div role="dialog" aria-label="Ask Loopy" className="fixed right-6 bottom-[212px] z-50 flex w-[400px] max-w-[calc(100vw-32px)] max-h-[min(600px,calc(100vh-300px))] flex-col rounded-[22px] bg-surface shadow-pop ring-1 ring-ink/5">
        <div className="flex items-center gap-2 px-4 pt-3.5 pb-2">
          <span className="h-7 w-7 rounded-full bg-btn text-on-btn flex items-center justify-center"><Sparkles className="h-3.5 w-3.5" /></span>
          <h2 className="text-[15px] font-semibold">Ask Loopy</h2>
          {chatId && <Link to={`/chat/${chatId}`} className="ml-auto text-[12px] text-mute hover:text-ink inline-flex items-center gap-1">Open in chat<ExternalLink className="h-3 w-3" /></Link>}
          <button aria-label="Close Ask Loopy" onClick={onClose} className={cx('h-8 w-8 rounded-full hover:bg-n-100 flex items-center justify-center', !chatId && 'ml-auto')}><X className="h-4 w-4" /></button>
        </div>

        <div ref={scroller} className="flex-1 min-h-[120px] overflow-y-auto px-4 pb-2">
          <p className="text-[13.5px] leading-[1.5] text-n-800">Hello. I can answer questions about this page, or set up new ads here while you watch.</p>
          {turns.length === 0 && (
            <div className="mt-3 space-y-1.5">
              {SUGGESTIONS.map((s, i) => (
                <button key={s.label} aria-label={`${s.label}. ${s.sub}`} onClick={() => chip(i)} className="w-full rounded-[14px] bg-n-75 hover:bg-n-150 px-3 py-2 text-left">
                  <div className="text-[13px] font-medium">{s.label}</div>
                  <div className="text-[12px] text-mute">{s.sub}</div>
                </button>
              ))}
            </div>
          )}
          <div className="mt-3 space-y-3">
            {turns.map((t) => t.role === 'user'
              ? <div key={t.id} className="flex justify-end"><div className="max-w-[85%] rounded-[16px] bg-btn text-on-btn px-3 py-2 text-[13px] whitespace-pre-wrap">{t.text}</div></div>
              : <AssistantTurn key={t.id} t={t} rendered={rendered} onRender={renderPlan} />)}
          </div>
        </div>

        <form className="m-3 mt-1 rounded-[16px] bg-n-75 p-2" onSubmit={(e) => { e.preventDefault(); send(text); }}>
          {files.length > 0 && (
            <div className="mb-1.5 flex flex-wrap gap-1.5">
              {files.map((f) => (
                <span key={f.id} className="inline-flex items-center gap-1 rounded-full bg-surface pl-2 pr-1 h-6 text-[11.5px]">
                  <ImageIcon className="h-3 w-3" /><span className="max-w-[120px] truncate">{f.title || 'file'}</span>
                  <button type="button" aria-label={`Remove ${f.title || 'file'}`} onClick={() => setFiles((x) => x.filter((y) => y.id !== f.id))} className="h-4 w-4 rounded-full hover:bg-black/5 flex items-center justify-center"><X className="h-3 w-3" /></button>
                </span>
              ))}
            </div>
          )}
          <textarea ref={taRef} aria-label="Agent message" value={text} rows={2} placeholder="Ask a question or give me a task" onChange={(e) => setText(e.target.value)}
            onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); send(text); } }}
            className="block w-full resize-none bg-transparent px-1.5 py-1 text-[13.5px] outline-none placeholder:text-n-500" />
          <div className="flex items-center gap-1">
            <input ref={fileRef} type="file" accept="image/*,video/*" multiple hidden onChange={(e) => { upload(e.target.files); e.target.value = ''; }} />
            <button type="button" aria-label="Add files or photos" onClick={() => fileRef.current?.click()} className="h-8 w-8 rounded-full hover:bg-black/5 flex items-center justify-center text-n-700"><Paperclip className="h-4 w-4" /></button>
            <button type="button" aria-label="Start dictation" aria-pressed={listening} onClick={dictate} className={cx('h-8 w-8 rounded-full flex items-center justify-center', listening ? 'bg-btn text-on-btn' : 'hover:bg-black/5 text-n-700')}><Mic className="h-4 w-4" /></button>
            <button aria-label="Send chat message" disabled={!text.trim() || busy} className="ml-auto h-8 w-8 rounded-full bg-btn text-on-btn flex items-center justify-center disabled:bg-off">{busy ? <Spinner className="h-3.5 w-3.5" /> : <ArrowUp className="h-4 w-4" />}</button>
          </div>
        </form>
      </div>
    </>
  );
}

function AssistantTurn({ t, rendered, onRender }: { t: Turn; rendered: Record<string, boolean>; onRender: (planId: string) => void }) {
  const live = t.live;
  const text = t.text || live?.text || '';
  const tools: ToolStep[] = live?.tools || [];
  const working = !t.done;
  return (
    <div className="text-[13px] leading-[1.55] text-n-900">
      {tools.map((s) => {
        const doc: any = s.document;
        return (
          <div key={s.id} className="mb-2 rounded-[12px] bg-n-50 px-3 py-2">
            <div className="flex items-center gap-2 text-[12.5px] font-medium">
              {s.ask ? null : s.status === 'running' ? <Spinner className="h-3.5 w-3.5" /> : s.status === 'error' ? <AlertTriangle className="h-3.5 w-3.5 text-[#b45309]" /> : <Check className="h-3.5 w-3.5 text-[#16a34a]" />}
              <span className="truncate">{stepLabel(s)}</span>
            </div>
            {s.status === 'running' && s.progress && <div className="mt-0.5 text-[12px] text-mute">{s.progress}</div>}
            {s.summary && s.status !== 'running' && <div className="mt-0.5 text-[12px] text-mute">{s.summary}</div>}
            {s.error && <div className="mt-0.5 text-[12px] text-[#b45309]">{s.error}</div>}
            {working && s.ask && live && <AskCard runId={live.runId} step={s} />}
            {doc?.plan_id && (
              <div className="mt-2">
                <details className="rounded-[10px] bg-surface px-2.5 py-1.5">
                  <summary className="cursor-pointer text-[12.5px] font-medium">{doc.title || 'Brief'}</summary>
                  <div className="prose-sm mt-1 max-h-[260px] overflow-y-auto text-[12.5px] [&_h3]:mt-3 [&_h3]:font-semibold [&_blockquote]:border-l-2 [&_blockquote]:pl-2 [&_blockquote]:text-mute">
                    <Markdown>{doc.markdown || ''}</Markdown>
                  </div>
                </details>
                {doc.renderable > 0 && (
                  <button onClick={() => onRender(doc.plan_id)} disabled={rendered[doc.plan_id]} className="mt-2 h-8 px-3.5 rounded-full bg-btn text-on-btn text-[12.5px] font-medium disabled:bg-off">
                    {rendered[doc.plan_id] ? 'Rendering…' : `Render ${doc.renderable} ad${doc.renderable === 1 ? '' : 's'}`}
                  </button>
                )}
              </div>
            )}
          </div>
        );
      })}
      {text ? (
        <div className="[&_p]:my-1.5 [&_ul]:list-disc [&_ul]:pl-4 [&_ol]:list-decimal [&_ol]:pl-4 [&_strong]:font-semibold [&_a]:underline">
          <Markdown>{text}</Markdown>
        </div>
      ) : working && !tools.length ? <div className="flex items-center gap-2 text-mute"><Spinner className="h-3.5 w-3.5" />Thinking</div> : null}
      {(live?.artifacts?.length || 0) > 0 && <div className="mt-1 text-[12px] text-mute">{live!.artifacts.length} image{live!.artifacts.length === 1 ? '' : 's'} added to the grid.</div>}
    </div>
  );
}
