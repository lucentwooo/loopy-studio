// /pages/:pageId: build progress and edit chat on the left, live preview on the right.
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, Monitor, Smartphone, Code2, Download, Globe, Send, MousePointerClick, Type, X, RotateCcw, Copy, ExternalLink, History, Check, Square, ShoppingCart, ChevronRight } from 'lucide-react';
import { api } from '../lib/api';
import { useStore } from '../lib/store';
import { Button, Segmented, Modal, Popover, MenuItem, Spinner, cx, timeAgo } from '../components/ui';
import { FullPage, ProgressSteps, StatusBadge, RoleAvatar } from '../components/build/shared';

type Version = { id: string; note: string; created_at: string; size: number };
type Selection = { html: string; tag: string; text: string };

const DESK = 1280;
const EDITOR_CSS = `.__lb_hover{outline:2px solid #2f5bea!important;outline-offset:2px!important;cursor:pointer!important}[contenteditable=true]:focus{outline:none}`;

/**
 * Two previews. Looking: the page's own scripts run, but the frame has no access to this app (no allow-same-origin).
 * Selecting or editing text: this app reaches into the frame, so the page's scripts are switched off first.
 */
const LOCK = `<!DOCTYPE html><meta id="__lb_lock" http-equiv="Content-Security-Policy" content="script-src 'none'; object-src 'none'; frame-src 'none'; form-action 'none'; base-uri 'none'">`;
const BRIDGE = `<!DOCTYPE html><script id="__lb_bridge">(function(){var s=document.currentScript;s.remove();
addEventListener('click',function(e){var a=e.target.closest&&e.target.closest('a');if(!a)return;var h=a.getAttribute('href')||'';if(h.charAt(0)==='#')return;e.preventDefault();parent.postMessage({lb:'link',href:h},'*')},true);
addEventListener('scroll',function(){parent.postMessage({lb:'scroll',y:scrollY},'*')},{passive:true});
addEventListener('message',function(e){if(e.source===parent&&e.data&&e.data.lb==='to')scrollTo(0,e.data.y)})})()</script>`;

export default function PageEditor() {
  const { pageId = '' } = useParams();
  const nav = useNavigate();
  const { on, toast } = useStore();
  const [page, setPage] = useState<FullPage | null>(null);
  const [err, setErr] = useState('');
  const [partial, setPartial] = useState<string | null>(null);
  const [device, setDevice] = useState<'desktop' | 'mobile'>('desktop');
  const [codeOpen, setCodeOpen] = useState(false);
  const [code, setCode] = useState('');
  const [versions, setVersions] = useState<Version[]>([]);
  const [instruction, setInstruction] = useState('');
  const [selection, setSelection] = useState<Selection | null>(null);
  const [tool, setTool] = useState<'none' | 'select' | 'text'>('none');
  const [editing, setEditing] = useState(false);
  const [publishOpen, setPublishOpen] = useState(false);
  const [title, setTitle] = useState('');
  const [shown, setShown] = useState('');
  const frame = useRef<HTMLIFrameElement>(null);
  // Desktop preview renders at 1280 px and scales down to fit, like a real laptop screen.
  const box = useRef<HTMLDivElement>(null);
  const [boxSize, setBoxSize] = useState({ w: 0, h: 0 });
  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setBoxSize((b) => (b.w === el.clientWidth && b.h === el.clientHeight ? b : { w: el.clientWidth, h: el.clientHeight })));
    ro.observe(el);
    return () => ro.disconnect();
  }, [device, codeOpen, !!shown, !!page]);
  const toolRef = useRef(tool);
  toolRef.current = tool;
  const touching = tool !== 'none';
  const scrollY = useRef(0);

  const load = useCallback(async () => {
    try {
      const p = await api.get<FullPage>(`/api/pages/${pageId}`);
      setPage(p); setTitle(p.title); setErr('');
      if (p.status !== 'building') setPartial(null);
    } catch (e: any) { setErr(e.message); }
    api.get<Version[]>(`/api/pages/${pageId}/versions`).then(setVersions).catch(() => {});
  }, [pageId]);
  useEffect(() => { scrollY.current = 0; setPage(null); setPartial(null); setSelection(null); setTool('none'); load(); }, [load]);
  useEffect(() => { document.title = `${page?.title || 'Page'} | Loopy Studio`; }, [page?.title]);

  // Live build progress (steps + partial HTML while Builder writes).
  useEffect(() => on('page', (d: any) => {
    if (d.id !== pageId) return;
    if (d.deleted) { nav('/pages?mode=pages'); return; }
    if (d.partial_html) setPartial(d.partial_html);
    setPage((p) => (p ? { ...p, status: d.status, progress: d.progress, title: d.title, error: d.error, updated_at: d.updated_at } : p));
    if (d.status !== 'building' && !d.progress?.busy) load();
  }), [on, pageId, load, nav]);

  useEffect(() => on('resume', load), [on, load]);

  const building = page?.status === 'building';
  const busy = building || editing || !!page?.progress?.busy;
  const html = building ? partial || page?.html || '' : page?.html || '';

  // Preview: srcdoc + editor hooks (select an element, edit text, funnel links) attached on load.
  const openLink = useCallback((href: string) => {
    const m = href.match(/^\/p\/([a-z0-9-]+)/);
    const step = m && page?.funnel?.pages.find((s) => s.slug === m[1]);
    if (step) nav(`/pages/${step.id}`);
    else toast(/^https?:/.test(href) ? `This button goes to ${href.slice(0, 200)}` : 'Links work on the published page');
  }, [nav, page?.funnel, toast]);
  useEffect(() => {
    const f = (e: MessageEvent) => {
      if (!frame.current || e.source !== frame.current.contentWindow) return;
      if (e.data?.lb === 'scroll' && Number.isFinite(e.data.y)) scrollY.current = e.data.y;
      if (e.data?.lb === 'link') openLink(String(e.data.href || ''));
    };
    window.addEventListener('message', f);
    return () => window.removeEventListener('message', f);
  }, [openLink]);
  const attach = useCallback(() => {
    if (toolRef.current === 'none') { frame.current?.contentWindow?.postMessage({ lb: 'to', y: scrollY.current }, '*'); return; }
    const doc = frame.current?.contentDocument;
    if (!doc?.body) return;
    const win = frame.current!.contentWindow!;
    win.scrollTo(0, scrollY.current);
    win.addEventListener('scroll', () => { scrollY.current = win.scrollY; }, { passive: true });
    if (!doc.getElementById('__lb_style')) { const st = doc.createElement('style'); st.id = '__lb_style'; st.textContent = EDITOR_CSS; doc.head?.appendChild(st); }
    let hl: Element | null = null;
    const clearHl = () => { hl?.classList.remove('__lb_hover'); if (hl && !hl.getAttribute('class')) hl.removeAttribute('class'); hl = null; };
    doc.addEventListener('mouseover', (e) => {
      if (toolRef.current !== 'select') return;
      clearHl();
      const t = e.target as Element;
      hl = t.closest('section,header,footer,article,aside,nav,figure,blockquote,h1,h2,h3,h4,p,a,button,img,ul,ol,li,table,form') || t;
      hl.classList.add('__lb_hover');
    }, true);
    doc.addEventListener('mouseleave', clearHl);
    doc.addEventListener('click', (e) => {
      const a = (e.target as Element).closest?.('a');
      if (toolRef.current === 'select') {
        e.preventDefault(); e.stopPropagation();
        const el = hl || (e.target as Element);
        clearHl();
        setSelection({ html: el.outerHTML.slice(0, 6000), tag: el.tagName.toLowerCase(), text: ((el as HTMLElement).innerText || (el as HTMLImageElement).alt || '').trim().replace(/\s+/g, ' ').slice(0, 90) });
        setTool('none');
        return;
      }
      if (a) e.preventDefault();
    }, true);
    doc.body.contentEditable = toolRef.current === 'text' ? 'true' : 'false';
  }, []);

  // Throttle srcdoc changes during the build so the preview does not flicker on every chunk.
  useEffect(() => {
    if (!building) { setShown(html); return; }
    const t = setTimeout(() => setShown(html), 400);
    return () => clearTimeout(t);
  }, [html, building]);

  const saveTitle = async () => {
    if (!page || !title.trim() || title === page.title) { setTitle(page?.title || ''); return; }
    try { await api.patch(`/api/pages/${page.id}`, { title }); load(); } catch (e: any) { toast(e.message, 'error'); }
  };

  const sendEdit = async () => {
    if (!page || !instruction.trim() || busy) return;
    setEditing(true);
    try {
      await api.post(`/api/pages/${page.id}/edit`, { instruction: instruction.trim(), selection: selection?.html });
      setInstruction(''); setSelection(null);
      await load();
    } catch (e: any) { toast(e.message, 'error'); }
    setEditing(false);
  };

  const saveText = async () => {
    const doc = frame.current?.contentDocument;
    if (!doc || !page) return;
    const clone = doc.documentElement.cloneNode(true) as HTMLElement;
    clone.querySelectorAll('#__lb_style, #__lb_lock').forEach((n) => n.remove());
    clone.querySelectorAll('[contenteditable]').forEach((n) => n.removeAttribute('contenteditable'));
    clone.querySelectorAll('.__lb_hover').forEach((n) => n.classList.remove('__lb_hover'));
    const out = `<!DOCTYPE html>\n${clone.outerHTML}`;
    try { await api.patch(`/api/pages/${page.id}`, { html: out, note: 'Edited text by hand' }); setTool('none'); toast('Text saved'); load(); } catch (e: any) { toast(e.message, 'error'); }
  };

  const saveCode = async () => {
    if (!page) return;
    try { await api.patch(`/api/pages/${page.id}`, { html: code, note: 'Edited the code' }); toast('Code saved'); load(); } catch (e: any) { toast(e.message, 'error'); }
  };
  useEffect(() => { if (codeOpen) setCode(page?.html || ''); }, [codeOpen, page?.html]);

  const restore = async (v: Version) => {
    if (!page) return;
    try { await api.post(`/api/pages/${page.id}/restore/${v.id}`); toast('Version restored'); load(); } catch (e: any) { toast(e.message, 'error'); }
  };

  if (err) return <div className="h-full flex flex-col items-center justify-center gap-3 text-sm text-mute"><div>{err}</div><Button onClick={() => nav('/pages?mode=pages')}>Back to my pages</Button></div>;
  if (!page) return <div className="h-full flex items-center justify-center text-mute"><Spinner className="h-5 w-5" /></div>;

  const funnel = page.funnel;
  const origin = window.location.origin;

  return (
    <div className="h-full flex flex-col">
      {/* Top bar */}
      <div className="min-h-[60px] shrink-0 flex max-md:flex-wrap items-center gap-2 px-4 max-md:py-2 border-b border-line">
        <button onClick={() => nav('/pages?mode=pages')} className="h-9 w-9 rounded-full hover:bg-pill flex items-center justify-center" aria-label="Back to my pages"><ArrowLeft className="h-4 w-4" /></button>
        <input value={title} onChange={(e) => setTitle(e.target.value)} onBlur={saveTitle} onKeyDown={(e) => { if (e.key === 'Enter') (e.target as HTMLInputElement).blur(); if (e.key === 'Escape') setTitle(page.title); }}
          aria-label="Page title" className="min-w-0 w-[min(340px,30vw)] h-9 rounded-[10px] px-2 text-[15px] font-semibold outline-none hover:bg-n-75 focus:bg-n-75 truncate" />
        <StatusBadge status={page.status} />
        {funnel && (
          <div className="hidden lg:flex items-center gap-1 ml-2 rounded-[10px] bg-pill p-[3px]" aria-label="Funnel steps">
            {funnel.pages.map((s, i) => (
              <span key={s.id} className="flex items-center">
                <button onClick={() => nav(`/pages/${s.id}`)} className={cx('h-7 px-2.5 rounded-[8px] text-[12.5px] font-medium flex items-center gap-1.5 whitespace-nowrap', s.id === page.id ? 'bg-surface shadow-sm' : 'text-n-700 hover:text-ink')}>
                  <span className="h-4 w-4 rounded-full bg-btn text-on-btn text-[10px] flex items-center justify-center">{i + 1}</span>{s.kind_label}
                  {s.status === 'building' && <Spinner className="h-3 w-3" />}
                </button>
                <ChevronRight className="h-3.5 w-3.5 text-n-500" />
              </span>
            ))}
            <span className="h-7 px-2.5 text-[12.5px] text-n-600 flex items-center gap-1.5 whitespace-nowrap"><ShoppingCart className="h-3.5 w-3.5" />Checkout</span>
          </div>
        )}
        <div className="ml-auto flex flex-wrap justify-end items-center gap-2">
          <Segmented size="sm" value={device} onChange={setDevice} options={[{ value: 'desktop', label: <span className="sr-only">Desktop</span>, icon: <Monitor className="h-4 w-4" /> }, { value: 'mobile', label: <span className="sr-only">Mobile</span>, icon: <Smartphone className="h-4 w-4" /> }]} />
          <Button size="sm" variant={codeOpen ? 'primary' : 'grey'} icon={<Code2 className="h-4 w-4" />} onClick={() => setCodeOpen(!codeOpen)} disabled={!page.html}>View code</Button>
          <Button size="sm" icon={<Download className="h-4 w-4" />} disabled={!page.html} onClick={() => { window.location.href = `/api/pages/${page.id}/export`; }}>Export HTML</Button>
          {page.status === 'published' ? (
            <Popover align="end" width={320} trigger={({ toggle }) => <Button size="sm" variant="primary" icon={<Globe className="h-4 w-4" />} onClick={toggle}>Published</Button>}>
              {(close) => (
                <div className="p-2">
                  <div className="text-[12px] text-mute mb-1">Public link</div>
                  <div className="flex items-center gap-1.5 rounded-[10px] bg-pill pl-2.5 pr-1 h-9 text-[13px]"><span className="truncate flex-1">{origin}/p/{page.slug}</span>
                    <button className="h-7 w-7 rounded-[8px] hover:bg-surface flex items-center justify-center" aria-label="Copy link" onClick={() => { navigator.clipboard.writeText(`${origin}/p/${page.slug}`); toast('Link copied'); }}><Copy className="h-3.5 w-3.5" /></button>
                    <a className="h-7 w-7 rounded-[8px] hover:bg-surface flex items-center justify-center" aria-label="Open live page" href={`/p/${page.slug}`} target="_blank" rel="noreferrer"><ExternalLink className="h-3.5 w-3.5" /></a>
                  </div>
                  <div className="mt-2 border-t border-line pt-1.5">
                    <MenuItem onClick={() => { close(); setPublishOpen(true); }}>Change link</MenuItem>
                    <MenuItem onClick={() => { close(); nav('/pages?view=analytics'); }}>View analytics</MenuItem>
                    <MenuItem danger onClick={async () => { close(); await api.post(`/api/pages/${page.id}/unpublish`); toast('Page unpublished'); load(); }}>Unpublish</MenuItem>
                  </div>
                </div>
              )}
            </Popover>
          ) : <Button size="sm" variant="primary" icon={<Globe className="h-4 w-4" />} disabled={!page.html || busy} onClick={() => setPublishOpen(true)}>Publish</Button>}
        </div>
      </div>

      <div className="flex-1 min-h-0 flex max-md:flex-col-reverse">
        {/* Left: build progress, versions, edit box */}
        <aside className="w-full md:w-[380px] shrink-0 max-md:max-h-[45%] max-md:border-t md:border-r border-line flex flex-col min-h-0">
          <div className="flex-1 min-h-0 overflow-y-auto px-5 py-5 space-y-6">
            {page.progress?.steps?.length ? (
              <section>
                <div className="text-[12px] font-semibold text-mute uppercase tracking-[0.06em] mb-3">{building ? 'Building your page' : 'How it was built'}</div>
                <ProgressSteps steps={page.progress.steps} />
                {page.status === 'failed' && <div className="mt-3 rounded-xl bg-[#fde2e2] text-[#a11] text-[13px] p-3">{page.error}</div>}
                {building && <Button size="sm" variant="ghost" className="mt-3" icon={<Square className="h-3.5 w-3.5" />} onClick={() => api.post(`/api/pages/${page.id}/stop`)}>Stop</Button>}
              </section>
            ) : null}
            {page.source_url && <div className="text-[12.5px] text-mute">Cloned from <a className="underline" href={page.source_url} target="_blank" rel="noreferrer">{page.source_url.replace(/^https?:\/\//, '')}</a></div>}
            {!!versions.length && (
              <section>
                <div className="text-[12px] font-semibold text-mute uppercase tracking-[0.06em] mb-2 flex items-center gap-1.5"><History className="h-3.5 w-3.5" />Versions</div>
                <ol className="space-y-1">
                  {versions.map((v, i) => (
                    <li key={v.id} className="group flex items-start gap-2.5 rounded-[12px] px-2.5 py-2 hover:bg-n-50">
                      <RoleAvatar role={/^Edit:/.test(v.note) ? 'Builder' : /Built/.test(v.note) ? 'Checker' : 'Loopy'} className="!h-6 !w-6 text-[11px] mt-0.5" />
                      <div className="min-w-0 flex-1">
                        <div className="text-[13px] leading-snug break-words">{v.note || 'Saved'}</div>
                        <div className="text-[11.5px] text-mute">{timeAgo(v.created_at)}{i === 0 ? ' · current' : ''}</div>
                      </div>
                      {i > 0 && <button onClick={() => restore(v)} disabled={busy} className="opacity-0 group-hover:opacity-100 h-7 px-2 rounded-[8px] bg-surface border border-line text-[12px] flex items-center gap-1 shrink-0" aria-label="Restore this version"><RotateCcw className="h-3 w-3" />Restore</button>}
                    </li>
                  ))}
                </ol>
              </section>
            )}
            {editing && <div className="flex items-center gap-2.5 text-[13px]"><RoleAvatar role="Builder" /><span className="shimmer-text font-medium">Builder is making your change…</span></div>}
          </div>

          <div className="border-t border-line p-3">
            {tool === 'text' ? (
              <div className="rounded-[18px] bg-n-50 p-3 text-[13px]">
                <div className="font-medium mb-1">Editing text</div>
                <div className="text-mute mb-3">Click any text in the preview and type. Save when you are done.</div>
                <div className="flex gap-2"><Button size="sm" variant="primary" icon={<Check className="h-4 w-4" />} onClick={saveText}>Save text</Button><Button size="sm" onClick={() => { setTool('none'); setShown(''); setTimeout(() => setShown(page.html || ''), 0); }}>Cancel</Button></div>
              </div>
            ) : (
              <div className="rounded-[18px] bg-surface shadow-composer border border-ink/[0.04] p-2">
                {selection && (
                  <div className="mx-1 mt-1 mb-1 flex items-center gap-2 rounded-[10px] bg-[#eef2ff] text-[#2f3fa8] px-2.5 h-8 text-[12.5px]">
                    <MousePointerClick className="h-3.5 w-3.5 shrink-0" /><span className="truncate flex-1">&lt;{selection.tag}&gt; {selection.text}</span>
                    <button onClick={() => setSelection(null)} aria-label="Clear selection" className="h-5 w-5 rounded-full hover:bg-surface flex items-center justify-center"><X className="h-3 w-3" /></button>
                  </div>
                )}
                <textarea value={instruction} onChange={(e) => setInstruction(e.target.value)} disabled={building || !page.html} rows={3}
                  onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); sendEdit(); } }}
                  placeholder={building ? 'You can ask for changes once the page is built' : selection ? 'What should change here?' : 'Change the headline to…'} aria-label="Ask for a change"
                  className="w-full resize-none bg-transparent px-2 py-1.5 text-[14px] outline-none placeholder:text-n-500" />
                <div className="flex items-center gap-1.5 px-1">
                  <button onClick={() => setTool(tool === 'select' ? 'none' : 'select')} disabled={!page.html || busy} className={cx('h-8 px-2.5 rounded-full text-[12.5px] font-medium flex items-center gap-1.5 disabled:opacity-40', tool === 'select' ? 'bg-[#2f5bea] text-white' : 'bg-soft hover:bg-n-200')} title="Click a part of the page to change it"><MousePointerClick className="h-3.5 w-3.5" />Select</button>
                  <button onClick={() => setTool('text')} disabled={!page.html || busy} className="h-8 px-2.5 rounded-full text-[12.5px] font-medium flex items-center gap-1.5 bg-soft hover:bg-n-200 disabled:opacity-40" title="Edit the text directly"><Type className="h-3.5 w-3.5" />Edit text</button>
                  <button onClick={sendEdit} disabled={!instruction.trim() || busy} className="ml-auto h-9 w-9 rounded-full bg-btn text-on-btn flex items-center justify-center disabled:bg-off" aria-label="Send">{editing ? <Spinner className="h-4 w-4" /> : <Send className="h-4 w-4" />}</button>
                </div>
              </div>
            )}
            {tool === 'select' && <div className="mt-2 text-center text-[12px] text-[#2f5bea]">Click a section in the preview to select it</div>}
          </div>
        </aside>

        {/* Right: preview or code */}
        <main className="flex-1 min-w-0 min-h-0 bg-n-75 relative">
          {codeOpen ? (
            <div className="absolute inset-0 flex flex-col">
              <div className="flex items-center gap-2 px-4 h-11 border-b border-line bg-surface text-[13px]">
                <span className="font-medium">index.html</span><span className="text-mute">{Math.round(code.length / 1024)} KB</span>
                <div className="ml-auto flex gap-2"><Button size="sm" onClick={() => setCode(page.html || '')} disabled={code === page.html}>Revert</Button><Button size="sm" variant="primary" onClick={saveCode} disabled={code === page.html}>Save</Button></div>
              </div>
              <textarea value={code} onChange={(e) => setCode(e.target.value)} spellCheck={false} aria-label="Page HTML"
                className="flex-1 w-full resize-none bg-n-25 p-4 font-mono text-[12.5px] leading-[1.55] outline-none" />
            </div>
          ) : !shown ? (
            <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 text-mute text-sm">
              {page.status === 'failed' ? <span className="text-red-600">{page.error || 'Build failed'}</span> : <><Spinner className="h-5 w-5" /><span className="shimmer-text font-medium">{page.progress?.steps?.find((s) => s.status === 'running')?.label || 'Starting the build'}</span></>}
            </div>
          ) : (
            <div className={cx('absolute inset-0 overflow-hidden', device === 'mobile' ? 'flex items-center justify-center p-6' : 'p-3')}>
              <div ref={box} className={cx('bg-surface overflow-hidden relative', device === 'mobile' ? 'w-[390px] h-full max-h-[844px] rounded-[38px] border-[10px] border-n-950 shadow-pop' : 'w-full h-full rounded-[12px] shadow-[0_1px_4px_#0000001a]')}>
                <iframe key={`${device}:${touching ? tool : 'look'}`} ref={frame} title="Page preview" srcDoc={(touching ? LOCK : BRIDGE) + shown} onLoad={attach} sandbox={touching ? 'allow-scripts allow-same-origin' : 'allow-scripts allow-forms'} className="border-0 absolute top-0 left-0"
                  style={device === 'desktop' && boxSize.w && boxSize.w < DESK ? { width: DESK, height: boxSize.h / (boxSize.w / DESK), transform: `scale(${boxSize.w / DESK})`, transformOrigin: '0 0' } : { width: '100%', height: '100%' }} />
              </div>
              {building && <div className="absolute top-6 left-1/2 -translate-x-1/2 rounded-full bg-black/80 text-white text-[12px] px-3 h-7 flex items-center gap-2"><Spinner className="h-3 w-3" />Builder is writing this page</div>}
            </div>
          )}
        </main>
      </div>

      <PublishDialog open={publishOpen} onClose={() => setPublishOpen(false)} page={page} onDone={load} />
    </div>
  );
}

function PublishDialog({ open, onClose, page, onDone }: { open: boolean; onClose: () => void; page: FullPage; onDone: () => void }) {
  const { toast } = useStore();
  const [slug, setSlug] = useState(page.slug);
  const [all, setAll] = useState(true);
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState<string | null>(null);
  useEffect(() => { if (open) { setSlug(page.slug); setDone(null); } }, [open, page.slug]);
  const origin = window.location.origin;
  const others = useMemo(() => (page.funnel?.pages || []).filter((p) => p.id !== page.id && p.status !== 'published'), [page]);
  const valid = /^[a-z0-9](?:[a-z0-9-]{0,78}[a-z0-9])?$/.test(slug);
  const publish = async () => {
    setBusy(true);
    try {
      await api.post(`/api/pages/${page.id}/publish`, { slug });
      if (all) for (const o of others) { if (o.status !== 'building') await api.post(`/api/pages/${o.id}/publish`, { slug: o.slug }).catch(() => {}); }
      setDone(`${origin}/p/${slug}`);
      onDone();
    } catch (e: any) { toast(e.message, 'error'); }
    setBusy(false);
  };
  return (
    <Modal open={open} onClose={onClose} title={done ? 'Your page is live' : 'Publish page'}>
      <div className="px-6 pb-6">
        {done ? (
          <>
            <p className="text-sm text-mute mb-3">Anyone who can reach this computer can open it. Views, clicks and checkouts show up in Analytics.</p>
            <div className="flex items-center gap-2 rounded-[12px] bg-pill pl-3 pr-1.5 h-11 text-[14px]">
              <span className="truncate flex-1 font-medium">{done}</span>
              <Button size="sm" variant="outline" icon={<Copy className="h-3.5 w-3.5" />} onClick={() => { navigator.clipboard.writeText(done); toast('Link copied'); }}>Copy</Button>
              <a href={done} target="_blank" rel="noreferrer" className="h-8 px-3 rounded-[10px] bg-btn text-on-btn text-[13px] font-medium flex items-center gap-1.5"><ExternalLink className="h-3.5 w-3.5" />Open</a>
            </div>
            <div className="mt-5 flex justify-end"><Button onClick={onClose}>Done</Button></div>
          </>
        ) : (
          <>
            <label className="block text-[13px] font-medium mb-1.5" htmlFor="pub-slug">Page link</label>
            <div className="flex items-center rounded-[10px] bg-pill h-10 pl-3 text-sm focus-within:ring-2 focus-within:ring-ink/10">
              <span className="text-mute shrink-0">{origin.replace(/^https?:\/\//, '')}/p/</span>
              <input id="pub-slug" value={slug} onChange={(e) => setSlug(e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, '-'))} className="flex-1 min-w-0 bg-transparent outline-none pr-3 font-medium" />
            </div>
            {!valid && <div className="mt-1 text-xs text-red-600">Use lowercase letters, numbers and dashes.</div>}
            {!!others.length && (
              <label className="mt-4 flex items-start gap-2.5 text-[13.5px] cursor-pointer">
                <input type="checkbox" checked={all} onChange={(e) => setAll(e.target.checked)} className="mt-0.5 accent-black" />
                <span>Also publish the other {others.length} step{others.length > 1 ? 's' : ''} of this funnel so its buttons work<span className="block text-mute text-[12.5px]">{others.map((o) => o.kind_label).join(', ')}</span></span>
              </label>
            )}
            {/\[ADD [^\]]*\]/.test(page.html || '') && <div className="mt-4 rounded-[12px] bg-[#fff6dc] text-[#7a5600] text-[13px] p-3">This page still has [ADD …] placeholders. Fill them in with real proof before you send traffic.</div>}
            <div className="mt-5 flex justify-end gap-2"><Button onClick={onClose}>Cancel</Button><Button variant="primary" loading={busy} disabled={!valid} onClick={publish}>Publish</Button></div>
          </>
        )}
      </div>
    </Modal>
  );
}
