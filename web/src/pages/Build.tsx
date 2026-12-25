// /pages: start a page from a template, copy a page's layout, write a brief, or open saved pages.
// Analytics lives on the second segment.
import { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { LayoutTemplate, Copy, FolderOpen, Paperclip, Mic, MicOff, Package, ChevronDown, X, Link2, FileText, Plus, ArrowRight, Check, Sparkles } from 'lucide-react';
import { api, Asset } from '../lib/api';
import { useStore, useLive } from '../lib/store';
import { Button, CircleButton, Popover, MenuItem, MenuLabel, Segmented, cx } from '../components/ui';
import { Template, FunnelTemplate, Kind, PageRow } from '../components/build/shared';
import { TemplatesSection } from '../components/build/Templates';
import { MyPages } from '../components/build/MyPages';
import { Analytics } from '../components/build/Analytics';
import { PickBrandPrompt } from '../components/brand';
import { useMissingKeys, MissingKeyHint } from '../components/keys';
import { DICTATION_ERRORS } from '../components/chat/Composer';

type Mode = 'template' | 'clone' | 'pages' | 'scratch';

export default function Build() {
  const [params, setParams] = useSearchParams();
  const view = params.get('view') === 'analytics' ? 'analytics' : 'build';
  const mode = (['template', 'clone', 'pages', 'scratch'].includes(params.get('mode') || '') ? params.get('mode') : 'template') as Mode;
  const setView = (v: string) => setParams((p) => { const n = new URLSearchParams(p); if (v === 'analytics') n.set('view', 'analytics'); else n.delete('view'); return n; }, { replace: true });
  const setMode = (m: Mode) => setParams((p) => { const n = new URLSearchParams(p); n.set('mode', m); n.delete('view'); return n; }, { replace: true });
  useEffect(() => { document.title = 'Build | Loopy Studio'; }, []);

  return (
    <div className="h-full overflow-y-auto">
      <div className="flex items-center px-4 md:px-10 pt-6 pb-2 min-h-[68px]">
        <Segmented value={view} onChange={setView} options={[{ value: 'build', label: 'Pages' }, { value: 'analytics', label: 'Analytics' }]} />
      </div>
      {view === 'analytics' ? <div className="pt-4"><Analytics onShowPages={() => setMode('pages')} /></div> : <BuildAgents mode={mode} setMode={setMode} />}
    </div>
  );
}

function BuildAgents({ mode, setMode }: { mode: Mode; setMode: (m: Mode) => void }) {
  const { products, toast, allBrands } = useStore();
  const nav = useNavigate();
  const [lib, setLib] = useState<{ kinds: Kind[]; categories?: Kind[]; pages: Template[]; funnels: FunnelTemplate[] } | null>(null);
  const [tab, setTab] = useState<'pages' | 'funnels'>('pages');
  const [template, setTemplate] = useState<string | null>(null);
  const [funnel, setFunnel] = useState<string | null>(null);
  const [steps, setSteps] = useState<string[]>(['listicle', 'product']);
  const [prompt, setPrompt] = useState('');
  const [url, setUrl] = useState('');
  const [productId, setProductId] = useState<string | null>(null);
  const [refs, setRefs] = useState<Asset[]>([]);
  const [uploading, setUploading] = useState(0);
  const [busy, setBusy] = useState(false);
  const [pages, setPages] = useState<PageRow[]>([]);
  const [loadingPages, setLoadingPages] = useState(true);
  const composer = useRef<HTMLDivElement>(null);
  const fileInput = useRef<HTMLInputElement>(null);

  useEffect(() => { api.get('/api/pages/templates').then(setLib).catch(() => {}); }, []);
  const loadPages = useCallback(() => api.get<PageRow[]>('/api/pages').then(setPages).catch(() => {}).finally(() => setLoadingPages(false)), []);
  useEffect(() => { loadPages(); }, [loadPages]);
  useLive(['page'], loadPages, []);
  useEffect(() => { if (!productId && products[0]) setProductId(products[0].id); }, [products, productId]);
  const product = products.find((p) => p.id === productId) || null;

  const pickTemplate = (id: string) => { setTemplate((t) => (t === id ? null : id)); setFunnel(null); composer.current?.scrollIntoView({ behavior: 'smooth', block: 'center' }); };
  const pickFunnel = (id: string) => { setFunnel((f) => (f === id ? null : id)); setTemplate(null); composer.current?.scrollIntoView({ behavior: 'smooth', block: 'center' }); };
  const tpl = lib?.pages.find((t) => t.id === template);
  const fnl = lib?.funnels.find((f) => f.id === funnel);
  const kindLabel = (k: string) => lib?.kinds.find((x) => x.id === k)?.label || k;

  const validUrl = (() => { try { const u = new URL(url.trim()); return /^https?:$/.test(u.protocol); } catch { return false; } })();
  const missingKeys = useMissingKeys(['ai']);
  const canGo = !allBrands && !busy && !uploading && !missingKeys.length && (mode === 'clone' ? validUrl : mode === 'scratch' ? !!prompt.trim() : !!tpl || (!!fnl && (fnl.id !== 'custom' || steps.length > 0)) || !!prompt.trim());

  const generate = async () => {
    if (!canGo) return;
    setBusy(true);
    try {
      const body: any = { prompt: prompt.trim(), product_id: productId, reference_ids: refs.map((r) => r.id) };
      if (mode === 'clone') Object.assign(body, { mode: 'clone', url: url.trim() });
      else if (mode === 'template' && fnl) Object.assign(body, { mode: 'template', funnel: fnl.id, steps: fnl.id === 'custom' ? steps : undefined });
      else if (mode === 'template' && tpl) Object.assign(body, { mode: 'template', template: tpl.id });
      else body.mode = 'scratch';
      const r = await api.post<{ pages: PageRow[] }>('/api/pages/generate', body);
      nav(`/pages/${r.pages[0].id}`);
    } catch (e: any) { toast(e.message, 'error'); setBusy(false); }
  };

  const addFiles = async (files: FileList | null) => {
    if (!files) return;
    for (const f of Array.from(files)) {
      setUploading((n) => n + 1);
      try { const a = await api.upload(f, { role: 'reference', ...(productId ? { product_id: productId } : {}) }); setRefs((r) => [...r, a]); }
      catch (e: any) { toast(e.message, 'error'); }
      finally { setUploading((n) => n - 1); }
    }
  };

  const modes: { id: Mode; icon: React.ReactNode; title: string; desc: string }[] = [
    { id: 'template', icon: <LayoutTemplate className="h-5 w-5" />, title: 'Use a template', desc: 'Choose a proven layout and fill it with your product.' },
    { id: 'clone', icon: <Copy className="h-5 w-5" />, title: 'Copy a layout', desc: 'Share a page link. We rebuild its structure around your product.' },
    { id: 'pages', icon: <FolderOpen className="h-5 w-5" />, title: 'Saved pages', desc: 'Edit, publish or reopen the pages you made.' },
  ];

  const helper = mode === 'clone' ? 'Paste the page you want to clone. Add notes below if you want changes.'
    : mode === 'scratch' ? 'Describe the page. Loopy writes it from your product facts and reviews.'
      : tpl || fnl ? null : 'Pick a template below.';

  return (
    <div className="max-w-[1080px] mx-auto px-6 sm:px-10 pb-20">
      <div className="max-w-[820px] mx-auto">
        <h1 className="mt-6 text-center text-[26px] font-semibold tracking-[-0.6px]">Which page do you need?</h1>
        <p className="mt-1.5 text-center text-[15px] text-mute">Write a brief, pick a template, or copy the layout of a page you like.</p>

        <div className="mt-7 grid lg:grid-cols-3 gap-3">
          {modes.map((m) => {
            const on = mode === m.id;
            return (
              <button key={m.id} aria-pressed={on} onClick={() => setMode(m.id)} className={cx('rounded-[18px] p-4 text-left transition-all border flex flex-col items-start justify-start', on ? 'bg-surface border-ink ring-1 ring-ink shadow-composer' : 'bg-n-50 border-transparent hover:bg-n-100')}>
                <span className={cx('h-9 w-9 rounded-[11px] flex items-center justify-center', on ? 'bg-btn text-on-btn' : 'bg-surface text-n-800')}>{m.icon}</span>
                <div className="mt-3 text-[14.5px] font-semibold">{m.title}</div>
                <div className="mt-0.5 text-[13px] text-mute leading-snug">{m.desc}</div>
              </button>
            );
          })}
        </div>

        <div className="mt-4 text-center text-[13.5px] text-mute">
          Already have a clear idea?{' '}
          <button aria-pressed={mode === 'scratch'} onClick={() => setMode(mode === 'scratch' ? 'template' : 'scratch')} className={cx('ml-1 inline-flex items-center gap-1.5 h-7 px-3 rounded-full font-medium transition-colors', mode === 'scratch' ? 'bg-btn text-on-btn' : 'bg-pill text-ink hover:bg-n-250')}>
            <Sparkles className="h-3.5 w-3.5" />Start from a brief
          </button>
        </div>

        {mode !== 'pages' && (
          <>
            {allBrands && <PickBrandPrompt what="build a page" className="mt-6" />}
            <div ref={composer} className="mt-6 rounded-composer bg-surface shadow-composer border border-ink/[0.04] p-3">
              {helper && <div className="px-2 pt-1 pb-2 text-[13px] text-mute">{helper}</div>}

              {mode === 'template' && tpl && (
                <div className="px-1 pb-2 flex"><SelChip icon={<LayoutTemplate className="h-3.5 w-3.5" />} label="Template" value={`${tpl.name} · ${tpl.kind_label}`} onClear={() => setTemplate(null)} /></div>
              )}
              {mode === 'template' && fnl && (
                <div className="px-1 pb-2 flex flex-wrap items-center gap-2">
                  <SelChip icon={<ArrowRight className="h-3.5 w-3.5" />} label="Funnel" value={fnl.id === 'custom' ? 'Your own funnel' : fnl.tagline} onClear={() => setFunnel(null)} />
                  {fnl.id === 'custom' ? (
                    <div className="flex flex-wrap items-center gap-1.5">
                      {steps.map((k, i) => (
                        <span key={i} className="inline-flex items-center gap-1.5">
                          <span className="inline-flex items-center gap-1 h-7 pl-2.5 pr-1 rounded-full bg-pill text-[12.5px] font-medium">{i + 1}. {kindLabel(k)}<button onClick={() => setSteps((s) => s.filter((_, j) => j !== i))} className="h-5 w-5 rounded-full hover:bg-surface flex items-center justify-center" aria-label={`Remove step ${i + 1}`}><X className="h-3 w-3" /></button></span>
                          <ArrowRight className="h-3.5 w-3.5 text-n-450" />
                        </span>
                      ))}
                      {steps.length < 5 && (
                        <Popover width={200} trigger={({ toggle }) => <button onClick={toggle} className="inline-flex items-center gap-1 h-7 px-2.5 rounded-full border border-dashed border-n-400 text-[12.5px] text-n-700 hover:bg-n-50"><Plus className="h-3.5 w-3.5" />Add step</button>}>
                          {(close) => <>{lib?.kinds.map((k) => <MenuItem key={k.id} onClick={() => { setSteps((s) => [...s, k.id]); close(); }}>{k.label}</MenuItem>)}</>}
                        </Popover>
                      )}
                      <span className="text-[12.5px] text-mute">Shopify Checkout</span>
                    </div>
                  ) : <span className="text-[12.5px] text-mute">{fnl.chain.join(' → ')}</span>}
                </div>
              )}

              {mode === 'clone' && (
                <label className="mx-1 mb-1 flex items-center gap-2.5 rounded-[14px] bg-n-75 px-3 h-12">
                  <Link2 className="h-4 w-4 text-n-600 shrink-0" />
                  <span className="sr-only">Page link</span>
                  <input aria-label="Page link" value={url} onChange={(e) => setUrl(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') generate(); }} placeholder="Paste the link to the page you want to clone" className="flex-1 bg-transparent outline-none text-[15px] placeholder:text-n-500" />
                </label>
              )}

              {!!refs.length && (
                <div className="px-1 pt-1 pb-2 flex flex-wrap gap-2">
                  {refs.map((a) => (
                    <span key={a.id} className="group relative inline-flex items-center gap-2 h-10 pl-1 pr-3 rounded-[12px] bg-pill text-[12.5px]">
                      {a.kind === 'image' ? <img src={a.url} alt="" className="h-8 w-8 rounded-[9px] object-cover bg-surface" /> : <span className="h-8 w-8 rounded-[9px] bg-surface flex items-center justify-center"><FileText className="h-4 w-4" /></span>}
                      <span className="max-w-[140px] truncate">{a.title}</span>
                      <button onClick={() => setRefs((r) => r.filter((x) => x.id !== a.id))} className="absolute -top-1.5 -right-1.5 hidden group-hover:flex h-5 w-5 rounded-full bg-surface shadow items-center justify-center" aria-label="Remove file"><X className="h-3 w-3" /></button>
                    </span>
                  ))}
                </div>
              )}

              <textarea aria-label="Page brief" value={prompt} onChange={(e) => setPrompt(e.target.value)} rows={3}
                onKeyDown={(e) => { if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) generate(); }}
                placeholder={mode === 'clone' ? 'Anything to change? (optional) e.g. lead with the taste, keep it short' : 'What is the page for, and who will read it?'}
                className="w-full resize-none bg-transparent px-2 py-2 text-[15px] outline-none placeholder:text-n-500 min-h-[76px]" />

              <div className="flex flex-wrap items-center gap-2 px-1">
                <input ref={fileInput} type="file" multiple accept="image/*,.html,.htm,.txt,.pdf,.md" className="hidden" onChange={(e) => { addFiles(e.target.files); e.target.value = ''; }} />
                <CircleButton onClick={() => fileInput.current?.click()} aria-label="Attach files" title="Attach files">{uploading ? <span className="h-4 w-4 rounded-full border-2 border-n-500 border-t-transparent animate-spin" /> : <Paperclip className="h-[18px] w-[18px]" />}</CircleButton>
                <ProductPicker value={productId} onChange={setProductId} />
                <Dictation onText={(t) => setPrompt((p) => (p ? `${p.trimEnd()} ${t}` : t))} />
                <div className="ml-auto flex flex-wrap items-center justify-end gap-x-3 gap-y-2">
                  <MissingKeyHint missing={missingKeys} />
                  <Button variant="primary" size="lg" className="rounded-full !h-10 px-5" disabled={!canGo} loading={busy} onClick={generate}>{mode === 'clone' ? 'Copy layout' : 'Generate'}</Button>
                </div>
              </div>
            </div>
            <p className="mt-3 text-center text-[12.5px] text-mute">Loopy plans it, Builder writes it and Checker tests it.{product ? '' : ' Add a product first for the best page.'}</p>
          </>
        )}

        {mode === 'clone' && (
          <div className="mt-8 rounded-[18px] bg-n-50 p-5">
            <div className="text-[14px] font-semibold mb-3">How it works</div>
            <ol className="grid lg:grid-cols-3 gap-3">
              {[['We study the page', 'Screenshots on desktop and phone, its sections and the order it makes its case.'], ['Loopy writes it again', 'The same layout, with new words based on your product facts and reviews.'], ['Your product goes in', 'Your photos, prices and buttons. Nothing of their brand, images or text is kept.']].map(([t, d], i) => (
                <li key={t} className="rounded-[14px] bg-surface p-3.5">
                  <span className="h-6 w-6 rounded-full bg-btn text-on-btn text-[12px] font-semibold flex items-center justify-center">{i + 1}</span>
                  <div className="mt-2 text-[13.5px] font-semibold">{t}</div>
                  <div className="text-[12.5px] text-mute leading-snug mt-0.5">{d}</div>
                </li>
              ))}
            </ol>
          </div>
        )}
      </div>

      {mode === 'template' && lib && (
        <TemplatesSection templates={lib.pages} funnels={lib.funnels} kinds={lib.categories || lib.kinds}
          tab={tab} onTab={setTab} selectedTemplate={template} selectedFunnel={funnel} onPickTemplate={pickTemplate} onPickFunnel={pickFunnel} />
      )}
      {mode === 'pages' && <MyPages pages={pages} loading={loadingPages} reload={loadPages} />}
    </div>
  );
}

function SelChip({ icon, label, value, onClear }: { icon: React.ReactNode; label: string; value: string; onClear: () => void }) {
  return (
    <span className="inline-flex items-center gap-2 h-8 pl-2 pr-1 rounded-full bg-n-150 text-[12.5px]">
      <span className="h-5 w-5 rounded-full bg-surface flex items-center justify-center">{icon}</span>
      <span className="text-mute">{label}</span><span className="font-semibold max-w-[280px] truncate">{value}</span>
      <button onClick={onClear} className="h-6 w-6 rounded-full hover:bg-surface flex items-center justify-center" aria-label={`Clear ${label}`}><X className="h-3.5 w-3.5" /></button>
    </span>
  );
}

function ProductPicker({ value, onChange }: { value: string | null; onChange: (id: string | null) => void }) {
  const { products } = useStore();
  const nav = useNavigate();
  const p = products.find((x) => x.id === value);
  return (
    <Popover width={280} trigger={({ toggle }) => (
      <button onClick={toggle} className="h-10 inline-flex items-center gap-2 rounded-full bg-soft pl-1.5 pr-3 text-[13px] font-medium hover:bg-n-200" aria-label="Product">
        {p?.hero ? <img src={p.hero.url} alt="" className="h-7 w-7 rounded-full object-cover bg-surface" /> : <span className="h-7 w-7 rounded-full bg-surface flex items-center justify-center"><Package className="h-4 w-4 text-n-700" /></span>}
        <span className="max-w-[140px] truncate">{p ? p.name : 'Product'}</span>
        <ChevronDown className="h-3.5 w-3.5 opacity-60" />
      </button>
    )}>
      {(close) => (
        <>
          <MenuLabel>Product</MenuLabel>
          {products.map((x) => (
            <MenuItem key={x.id} active={x.id === value} onClick={() => { onChange(x.id); close(); }} hint={x.id === value ? <Check className="h-3.5 w-3.5" /> : null}
              icon={x.hero ? <img src={x.hero.url} alt="" className="h-5 w-5 rounded object-cover" /> : <Package className="h-4 w-4" />}>{x.name}</MenuItem>
          ))}
          <MenuItem active={!value} onClick={() => { onChange(null); close(); }}>No product</MenuItem>
          {!products.length && <MenuItem icon={<Plus className="h-4 w-4" />} onClick={() => { close(); nav('/products'); }}>Add a product</MenuItem>}
        </>
      )}
    </Popover>
  );
}

function Dictation({ onText }: { onText: (t: string) => void }) {
  const { toast } = useStore();
  const [on, setOn] = useState(false);
  const rec = useRef<any>(null);
  const toggle = () => {
    if (on) { rec.current?.stop(); return; }
    const SR = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!SR) { toast('Dictation is not available in this browser', 'error'); return; }
    const r = new SR();
    r.lang = navigator.language || 'en-US';
    r.interimResults = false;
    r.continuous = true;
    r.onresult = (e: any) => { for (let i = e.resultIndex; i < e.results.length; i++) if (e.results[i].isFinal) onText(e.results[i][0].transcript.trim()); };
    r.onend = () => setOn(false);
    r.onerror = (e: any) => { setOn(false); if (e.error !== 'aborted' && e.error !== 'no-speech') toast(DICTATION_ERRORS[e.error] || `Dictation stopped (${e.error}).`, 'error'); };
    rec.current = r;
    r.start();
    setOn(true);
  };
  return <CircleButton onClick={toggle} active={on} aria-label={on ? 'Stop dictation' : 'Start dictation'} title={on ? 'Stop dictation' : 'Start dictation'}>{on ? <MicOff className="h-[18px] w-[18px]" /> : <Mic className="h-[18px] w-[18px]" />}</CircleButton>;
}
