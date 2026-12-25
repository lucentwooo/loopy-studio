// Thread messages: user bubbles, assistant markdown with live step list, inline artifacts, lightbox, Open as document.
import React, { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { Copy, Check, SquareSlash, Pencil, RotateCcw, CalendarClock, FileText, ThumbsUp, ThumbsDown, ChevronDown, ChevronRight, Loader2, AlertCircle, Download, X, ChevronLeft, AppWindow, Package, Search, Globe, Wrench, Play, ExternalLink } from 'lucide-react';
import { api, Asset, downloadUrl, slug } from '../../lib/api';
import { useStore } from '../../lib/store';
import { usePrefs } from '../../lib/prefs';
import { Modal, cx, Button } from '../ui';
import { Message, Live, ToolStep, fmtWorked, stepLabel } from './types';

export const fmtTime = (iso: string) => new Date(iso).toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' });

/** Only pictures kept in this app load by themselves. A picture from another site becomes a link, so a reply can't send anything out by loading one. */
function MdImage({ src, alt }: { src?: string; alt?: string }) {
  if (!src) return null;
  if (/^\/media\/[^\\%]*$/.test(src) && !src.includes('..')) return <img src={src} alt={alt || ''} loading="lazy" />;
  return <a href={src} target="_blank" rel="noreferrer">{alt || 'Open picture'}</a>;
}

export function Markdown({ children, className }: { children: string; className?: string }) {
  return (
    <div className={cx('prose-chat', className)}>
      <ReactMarkdown remarkPlugins={[remarkGfm]} components={{ a: ({ node, ...p }) => <a {...p} target={p.href?.startsWith('/') ? undefined : '_blank'} rel="noreferrer" />, img: MdImage }}>{children}</ReactMarkdown>
    </div>
  );
}

function ActionBtn({ label, onClick, children, active, to }: { label: string; onClick?: () => void; children: React.ReactNode; active?: boolean; to?: string }) {
  const cls = cx('h-8 w-8 rounded-lg flex items-center justify-center text-n-600 hover:bg-n-100 hover:text-ink transition-colors', active && 'text-ink bg-n-100');
  if (to) return <Link to={to} aria-label={label} title={label} className={cls}>{children}</Link>;
  return <button aria-label={label} title={label} onClick={onClick} className={cls}>{children}</button>;
}

function useCopied() {
  const [copied, setCopied] = useState(false);
  return { copied, copy: (s: string) => { navigator.clipboard.writeText(s).then(() => { setCopied(true); setTimeout(() => setCopied(false), 1500); }); } };
}

// ------------------------------------------------------------------ user message
export function UserMessage({ m, chatId, assets, waiting, busy, onRerun }: { m: Message; chatId: string; assets: Record<string, Asset>; waiting?: boolean; busy?: boolean; onRerun: (mid: string, content?: string) => void }) {
  const { toast } = useStore();
  const { copied, copy } = useCopied();
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(m.content);
  const atts = (m.parts?.attachments || []).map((a) => (a.asset_id ? assets[a.asset_id] : null)).filter(Boolean) as Asset[];
  const [box, setBox] = useState<number | null>(null);
  const saveSnippet = async () => {
    try { await api.post('/api/snippets', { title: m.content.replace(/\s+/g, ' ').slice(0, 48), body: m.content }); toast('Saved as snippet'); } catch (e: any) { toast(e.message, 'error'); }
  };
  return (
    <div className="group/user flex flex-col items-end" data-message-id={m.id}>
      {atts.length > 0 && (
        <div className="flex flex-wrap justify-end gap-2 mb-2 max-w-[80%]">
          {atts.map((a, i) => <Thumb key={a.id} a={a} size="h-24 w-24" onClick={() => setBox(i)} />)}
        </div>
      )}
      {editing ? (
        <div className="w-full max-w-[80%] rounded-[20px] bg-n-75 p-3">
          <textarea autoFocus value={draft} onChange={(e) => setDraft(e.target.value)} rows={Math.min(10, Math.max(2, draft.split('\n').length))} className="w-full bg-transparent outline-none resize-none text-[15px] leading-relaxed"
            onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); setEditing(false); onRerun(m.id, draft.trim()); } if (e.key === 'Escape') { e.stopPropagation(); setEditing(false); setDraft(m.content); } }} />
          <div className="flex justify-end gap-2 mt-1">
            <Button size="sm" variant="ghost" onClick={() => { setEditing(false); setDraft(m.content); }}>Cancel</Button>
            <Button size="sm" variant="primary" disabled={!draft.trim()} onClick={() => { setEditing(false); onRerun(m.id, draft.trim()); }}>Send</Button>
          </div>
        </div>
      ) : m.content ? (
        <div className={cx('max-w-[80%] rounded-[20px] bg-n-100 px-4 py-2.5 text-[15px] leading-relaxed whitespace-pre-wrap break-words', waiting && 'opacity-60')}>
          <MentionText text={m.content} names={(m.parts?.mentions || []).map((x) => x.name)} />
          {m.parts?.tool && <span className="ml-2 inline-flex items-center gap-1 rounded-full bg-surface/80 px-2 py-0.5 text-[11.5px] font-medium text-n-700 align-middle"><Wrench className="h-3 w-3" />{m.parts.tool === 'use_skill' && m.parts.tool_options?.name ? `Skill: ${m.parts.tool_options.name}` : toolLabel(m.parts.tool)}</span>}
        </div>
      ) : null}
      <div className="flex items-center gap-0.5 mt-1 h-8 text-[12px] text-mute opacity-0 group-hover/user:opacity-100 focus-within:opacity-100 transition-opacity">
        {waiting ? <span className="mr-1">Waiting</span> : <span className="mr-1">{fmtTime(m.created_at)}</span>}
        <ActionBtn label="Copy message" onClick={() => copy(m.content)}>{copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}</ActionBtn>
        <ActionBtn label="Save as snippet" onClick={saveSnippet}><SquareSlash className="h-4 w-4" /></ActionBtn>
        {!busy && <ActionBtn label="Edit message and resend" onClick={() => { setDraft(m.content); setEditing(true); }}><Pencil className="h-4 w-4" /></ActionBtn>}
        {!busy && <ActionBtn label="Try this turn again" onClick={() => onRerun(m.id)}><RotateCcw className="h-4 w-4" /></ActionBtn>}
        <ActionBtn label="Run this on a schedule" to={`/schedule?new=chat&chat=${chatId}&turn=${m.id}&message=${m.id}`}><CalendarClock className="h-4 w-4" /></ActionBtn>
      </div>
      {box !== null && <Lightbox items={atts} index={box} onClose={() => setBox(null)} onIndex={setBox} />}
    </div>
  );
}

let toolLabels: Record<string, string> = {};
export const setToolLabels = (m: Record<string, string>) => { toolLabels = m; };
const toolLabel = (n: string) => toolLabels[n] || n.replace(/_/g, ' ');

function MentionText({ text, names }: { text: string; names: string[] }) {
  if (!names.length) return <>{text}</>;
  const rx = new RegExp(`(${names.map((n) => `@${n}`.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).sort((a, b) => b.length - a.length).join('|')})`, 'g');
  return <>{text.split(rx).map((s, i) => (i % 2 ? <span key={i} className="rounded-md bg-chip px-1 py-px">{s}</span> : s))}</>;
}

// ------------------------------------------------------------------ assistant message
export function AssistantMessage({ m, live, assets, onAsset, inserts = [] }: { m?: Message; live?: Live | null; assets: Record<string, Asset>; onAsset: (id: string) => void; inserts?: { offset: number; node: React.ReactNode }[] }) {
  const { copied, copy } = useCopied();
  const prefs = usePrefs();
  const [rating, setRating] = useState<number | null>(m?.rating ?? null);
  const [doc, setDoc] = useState<{ title: string; markdown: string } | null>(null);
  const [box, setBox] = useState<number | null>(null);
  const isLive = !!live && live.status !== 'done';
  const text = live ? live.text : m?.content || '';
  const tools: ToolStep[] = live ? live.tools : m?.parts?.tools || [];
  const artifactIds: string[] = live ? live.artifacts : m?.parts?.artifacts || [];
  useEffect(() => { setRating(m?.rating ?? null); }, [m?.rating]);
  useEffect(() => { for (const a of artifactIds) if (!assets[a]) onAsset(a); }, [artifactIds.join(','), assets]); // eslint-disable-line react-hooks/exhaustive-deps
  const media = artifactIds.map((a) => assets[a]).filter(Boolean) as Asset[];
  const pages = tools.filter((t) => t.page_id);
  const docs = tools.filter((t) => t.document?.markdown);

  const rate = async (v: number) => {
    if (!m) return;
    const next = rating === v ? null : v;
    setRating(next);
    try { await api.patch(`/api/messages/${m.id}`, { rating: next }); } catch { setRating(rating); }
  };
  const startedAt = live ? live.startedAt : m ? Date.parse(m.created_at) : 0;
  const finishedAt = m?.parts?.finished_at ? Date.parse(m.parts.finished_at) : (tools.length ? Math.max(...tools.map((t) => (t.finished_at ? Date.parse(t.finished_at) : 0))) : 0);

  return (
    <div className="group/asst" data-message-id={m?.id || live?.messageId || 'live'}>
      <WorkStatus live={live} tools={tools} startedAt={startedAt} finishedAt={finishedAt} onDoc={setDoc} />
      {text && inserts.length ? <Segments text={text} inserts={inserts} /> : text ? <Markdown className="text-ink">{text}</Markdown> : isLive && live!.status !== 'preparing' && !tools.some((t) => t.status === 'running') ? <div className="h-6 flex items-center"><span className="h-2 w-2 rounded-full bg-ink animate-pulse" /></div> : null}
      {isLive && tools.filter((t) => t.ask).map((t) => <AskCard key={t.id} runId={live!.runId} step={t} />)}
      {media.length > 0 && (
        <div className={cx('mt-3 grid gap-2', media.length === 1 ? 'grid-cols-1 max-w-[360px]' : media.length === 2 ? 'grid-cols-2 max-w-[560px]' : 'grid-cols-3')}>
          {media.map((a, i) => <Thumb key={a.id} a={a} size="w-full aspect-square" onClick={() => setBox(i)} contain={media.length === 1} />)}
        </div>
      )}
      {artifactIds.length > media.length && <div className="mt-2 text-xs text-mute flex items-center gap-1.5"><Loader2 className="h-3 w-3 animate-spin" />Loading outputs…</div>}
      {pages.map((t) => (
        <Link key={t.id} to={`/pages/${t.page_id}`} className="mt-3 flex items-center gap-3 rounded-2xl border border-line px-4 py-3 hover:bg-n-25 max-w-[420px]">
          <span className="h-9 w-9 rounded-xl bg-pill flex items-center justify-center"><AppWindow className="h-4 w-4" /></span>
          <span className="min-w-0 flex-1"><span className="block text-sm font-medium truncate">{t.summary || 'Page'}</span><span className="block text-xs text-mute">Open in Build</span></span>
          <ExternalLink className="h-4 w-4 text-mute" />
        </Link>
      ))}
      {!isLive && m && (
        <div className="flex items-center gap-0.5 mt-1.5 h-8 text-[12px] text-mute opacity-0 group-hover/asst:opacity-100 focus-within:opacity-100 transition-opacity">
          <span className="mr-1">{fmtTime(m.created_at)}</span>
          <ActionBtn label="Copy message" onClick={() => copy(text)}>{copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}</ActionBtn>
          <ActionBtn label="Open as document" onClick={() => setDoc({ title: docTitle(text), markdown: text || docs[0]?.document?.markdown || '' })}><FileText className="h-4 w-4" /></ActionBtn>
          {prefs.file_downloads && text && <ActionBtn label="Download" onClick={() => { const u = URL.createObjectURL(new Blob([text], { type: 'text/markdown' })); downloadUrl(u, `${slug(docTitle(text))}.md`); setTimeout(() => URL.revokeObjectURL(u), 4000); }}><Download className="h-4 w-4" /></ActionBtn>}
          <ActionBtn label="Good response" active={rating === 1} onClick={() => rate(1)}><ThumbsUp className={cx('h-4 w-4', rating === 1 && 'fill-current')} /></ActionBtn>
          <ActionBtn label="Bad response" active={rating === -1} onClick={() => rate(-1)}><ThumbsDown className={cx('h-4 w-4', rating === -1 && 'fill-current')} /></ActionBtn>
        </div>
      )}
      {doc && <DocModal doc={doc} onClose={() => setDoc(null)} />}
      {box !== null && <Lightbox items={media} index={box} onClose={() => setBox(null)} onIndex={setBox} />}
    </div>
  );
}

/** A step that costs money or saves something lasting waits here for a yes. */
export function AskCard({ runId, step }: { runId: string; step: ToolStep }) {
  const { toast } = useStore();
  const [sent, setSent] = useState<boolean | null>(null);
  const answer = async (yes: boolean) => {
    setSent(yes);
    try { await api.post(`/api/runs/${runId}/answer`, { call_id: step.id, yes }); } catch (e: any) { toast(e.message, 'error'); setSent(null); }
  };
  return (
    <div role="group" aria-label="Needs your answer" className="mt-3 max-w-[520px] rounded-2xl border border-line bg-surface p-4">
      <div className="text-[14.5px] leading-relaxed whitespace-pre-wrap break-words">{step.ask}</div>
      <div className="mt-3 flex gap-2">
        <Button size="sm" variant="primary" loading={sent === true} disabled={sent !== null} onClick={() => answer(true)}>Yes, go ahead</Button>
        <Button size="sm" disabled={sent !== null} onClick={() => answer(false)}>No</Button>
      </div>
    </div>
  );
}

/** Reply text with steering messages shown where they landed. */
function Segments({ text, inserts }: { text: string; inserts: { offset: number; node: React.ReactNode }[] }) {
  const sorted = inserts.slice().sort((a, b) => a.offset - b.offset);
  const out: React.ReactNode[] = [];
  let last = 0;
  sorted.forEach((ins, i) => {
    const seg = text.slice(last, ins.offset);
    if (seg.trim()) out.push(<Markdown key={`t${i}`} className="text-ink">{seg}</Markdown>);
    out.push(<div key={`u${i}`} className="my-5">{ins.node}</div>);
    last = Math.max(last, ins.offset);
  });
  const tail = text.slice(last);
  if (tail.trim()) out.push(<Markdown key="tail" className="text-ink">{tail}</Markdown>);
  return <>{out}</>;
}

const docTitle = (md: string) => (md.match(/^#{1,3}\s+(.+)$/m)?.[1] || md.split('\n').find((l) => l.trim())?.replace(/[#*_`>]/g, '').trim() || 'Document').slice(0, 80);

const STEP_ICON: Record<string, any> = { web_search: Globe, read_url: Globe, read_product: Package, angle_finder: Search, comment_scraper: Search, shortform_research: Play, find_shortform_creators: Search };

function WorkStatus({ live, tools, startedAt, finishedAt, onDoc }: { live?: Live | null; tools: ToolStep[]; startedAt: number; finishedAt: number; onDoc: (d: { title: string; markdown: string }) => void }) {
  const [open, setOpen] = useState(false);
  const [, tick] = useState(0);
  const isLive = !!live && live.status !== 'done';
  useEffect(() => { if (!isLive) return; const t = setInterval(() => tick((x) => x + 1), 1000); return () => clearInterval(t); }, [isLive]);
  if (live && live.status === 'preparing') return <div className="mb-2 text-[14px] shimmer-text font-medium">Preparing the agent…</div>;
  const steps = tools.length;
  const stepTxt = steps ? ` · ${steps} step${steps === 1 ? '' : 's'}` : '';
  let label: string;
  if (isLive) label = `Working for ${fmtWorked(Date.now() - startedAt)}${stepTxt}`;
  else if (finishedAt && finishedAt >= startedAt) label = `Worked for ${fmtWorked(finishedAt - startedAt)}${stepTxt}`;
  else if (steps) label = `${steps} step${steps === 1 ? '' : 's'}`;
  else return null;
  const running = tools.find((t) => t.status === 'running');
  return (
    <div className="mb-2">
      <button onClick={() => setOpen(!open)} className="inline-flex items-center gap-1.5 text-[14px] text-mute hover:text-ink" aria-expanded={open}>
        <span className={isLive ? 'shimmer-text font-medium' : ''}>{label}</span>
        {(steps > 0) && (open ? <ChevronDown className="h-4 w-4" /> : <ChevronRight className="h-4 w-4" />)}
      </button>
      {isLive && running && !running.ask && !open && <div className="mt-1 text-[13px] text-mute flex items-center gap-2"><Loader2 className="h-3.5 w-3.5 animate-spin" />{running.progress || stepLabel(running)}</div>}
      {open && steps > 0 && (
        <div className="mt-2 ml-1 border-l border-guide pl-4 space-y-2.5">
          {tools.map((t) => {
            const Icon = STEP_ICON[t.name] || Wrench;
            const productId = t.name === 'read_product' ? t.args?.product_id : null;
            return (
              <div key={t.id} className="text-[13.5px]">
                <div className="flex items-center gap-2 min-w-0">
                  {t.status === 'running' ? <Loader2 className="h-3.5 w-3.5 animate-spin text-mute" /> : t.status === 'error' ? <AlertCircle className="h-3.5 w-3.5 text-red-600" /> : <Icon className="h-3.5 w-3.5 text-mute" />}
                  <span className="font-medium whitespace-nowrap shrink-0">{stepLabel(t)}</span>
                  {productId && <Link to={`/products/${productId}`} className="text-mute underline underline-offset-2 truncate">{t.summary || 'product'}</Link>}
                  {!productId && t.summary && <span className="text-mute truncate min-w-0">{t.summary}</span>}
                  {t.document?.markdown && <button onClick={() => onDoc({ title: t.document!.title || t.label, markdown: t.document!.markdown })} className="ml-1 text-[12.5px] underline underline-offset-2 text-ink shrink-0">Open</button>}
                  {t.page_id && <Link to={`/pages/${t.page_id}`} className="ml-1 text-[12.5px] underline underline-offset-2 shrink-0">Open page</Link>}
                </div>
                {t.status === 'running' && t.progress && t.progress !== stepLabel(t) && <div className="pl-[22px] text-[12.5px] text-mute">{t.progress}</div>}
                {t.status === 'error' && t.error && <div className="pl-[22px] text-[12.5px] text-red-600 break-words">{t.error}</div>}
                {t.args && Object.keys(t.args).length > 0 && t.name !== 'read_product' && <div className="pl-[22px] text-[12px] text-mute truncate">{Object.entries(t.args).map(([k, v]) => `${k}: ${typeof v === 'string' ? v : JSON.stringify(v)}`).join(' · ')}</div>}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

// ------------------------------------------------------------------ media
export function Thumb({ a, size, onClick, contain }: { a: Asset; size: string; onClick?: () => void; contain?: boolean }) {
  return (
    <button onClick={onClick} className={cx('relative rounded-xl overflow-hidden bg-pill block', size)} title={a.title || ''}>
      {a.kind === 'image' ? <img src={a.url} alt={a.title || ''} loading="lazy" className={cx('h-full w-full', contain ? 'object-contain max-h-[480px]' : 'object-cover object-top')} />
        : a.kind === 'video' ? <><video src={a.url} muted preload="metadata" className="h-full w-full object-cover" /><span className="absolute inset-0 flex items-center justify-center"><span className="h-9 w-9 rounded-full bg-black/60 flex items-center justify-center"><Play className="h-4 w-4 text-white fill-white" /></span></span></>
        : <span className="h-full w-full flex flex-col items-center justify-center gap-1 p-2"><FileText className="h-6 w-6 text-n-700" /><span className="text-[11px] text-mute truncate max-w-full">{a.title || a.kind}</span></span>}
    </button>
  );
}

export function Lightbox({ items, index, onClose, onIndex }: { items: Asset[]; index: number; onClose: () => void; onIndex: (i: number) => void }) {
  const a = items[index];
  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      if (e.key === 'ArrowRight') onIndex(Math.min(items.length - 1, index + 1));
      if (e.key === 'ArrowLeft') onIndex(Math.max(0, index - 1));
    };
    window.addEventListener('keydown', k);
    return () => window.removeEventListener('keydown', k);
  }, [index, items.length, onIndex]);
  if (!a) return null;
  const ext = a.path?.split('.').pop() || (a.kind === 'video' ? 'mp4' : 'png');
  return (
    <Modal open onClose={onClose} wide label={a.title || "Preview"} className="!bg-transparent !shadow-none !overflow-visible">
      <div className="relative flex flex-col items-center">
        <div className="absolute -top-2 right-0 flex gap-2 z-10">
          <button onClick={() => downloadUrl(a.url, `${slug(a.title || a.id)}.${ext}`)} className="h-9 px-3 rounded-full bg-surface shadow flex items-center gap-1.5 text-sm font-medium" aria-label="Download"><Download className="h-4 w-4" />Download</button>
          <button onClick={onClose} className="h-9 w-9 rounded-full bg-surface shadow flex items-center justify-center" aria-label="Close"><X className="h-4 w-4" /></button>
        </div>
        <div className="mt-10 flex items-center gap-3 w-full justify-center">
          {items.length > 1 && <button disabled={index === 0} onClick={() => onIndex(index - 1)} className="h-10 w-10 rounded-full bg-surface shadow flex items-center justify-center disabled:opacity-30" aria-label="Previous"><ChevronLeft className="h-5 w-5" /></button>}
          {a.kind === 'video' ? <video src={a.url} controls autoPlay className="max-h-[80vh] max-w-[85vw] rounded-2xl bg-black" />
            : a.kind === 'image' ? <img src={a.url} alt={a.title || ''} className="max-h-[80vh] max-w-[85vw] rounded-2xl object-contain bg-surface" />
            : <a href={a.url} target="_blank" rel="noreferrer" className="rounded-2xl bg-surface p-10 text-sm underline">{a.title || 'Open file'}</a>}
          {items.length > 1 && <button disabled={index === items.length - 1} onClick={() => onIndex(index + 1)} className="h-10 w-10 rounded-full bg-surface shadow flex items-center justify-center disabled:opacity-30" aria-label="Next"><ChevronRight className="h-5 w-5" /></button>}
        </div>
        {a.title && <div className="mt-3 text-sm text-white/90 bg-black/40 rounded-full px-3 py-1">{a.title}</div>}
      </div>
    </Modal>
  );
}

export function DocModal({ doc, onClose }: { doc: { title: string; markdown: string }; onClose: () => void }) {
  const { copied, copy } = useCopied();
  const download = () => {
    const blob = new Blob([doc.markdown], { type: 'text/markdown' });
    const url = URL.createObjectURL(blob);
    downloadUrl(url, `${slug(doc.title)}.md`);
    setTimeout(() => URL.revokeObjectURL(url), 4000);
  };
  return (
    <Modal open onClose={onClose} wide label={doc.title}>
      <div className="sticky top-0 z-10 bg-surface/95 backdrop-blur flex items-center gap-2 px-8 pt-5 pb-3 border-b border-line">
        <FileText className="h-5 w-5 text-n-700" />
        <h2 className="text-[17px] font-semibold truncate flex-1">{doc.title}</h2>
        <Button size="sm" icon={copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />} onClick={() => copy(doc.markdown)}>Copy</Button>
        <Button size="sm" icon={<Download className="h-4 w-4" />} onClick={download}>Download .md</Button>
        <button onClick={onClose} className="h-8 w-8 rounded-full hover:bg-n-100 flex items-center justify-center" aria-label="Close"><X className="h-4 w-4" /></button>
      </div>
      <div className="px-4 md:px-10 py-6 max-w-[860px] mx-auto"><Markdown>{doc.markdown}</Markdown></div>
    </Modal>
  );
}

export const useAssetCache = (initial: Record<string, Asset>) => {
  const [extra, setExtra] = useState<Record<string, Asset>>({});
  const all = useMemo(() => ({ ...initial, ...extra }), [initial, extra]);
  const pending = useMemo(() => new Set<string>(), []);
  const fetchAsset = (id: string) => {
    if (all[id] || pending.has(id)) return;
    pending.add(id);
    api.get<Asset>(`/api/assets/${id}`).then((a) => setExtra((x) => ({ ...x, [id]: a }))).catch(() => {}).finally(() => pending.delete(id));
  };
  return { assets: all, fetchAsset };
};
