// /products/:id: images, facts, description/benefits/variants, revenue cards, reviews summary,
// "Where Buyers Found You", and "Made With This Product".
import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { RefreshCw, Share2, MoreHorizontal, Trash2, Plus, ChevronRight, Pencil, Heart, RotateCcw, Package, AlertCircle, ExternalLink, Copy, Check, FileText } from 'lucide-react';
import { api, Asset } from '../lib/api';
import { useStore, useLive } from '../lib/store';
import { Button, Popover, MenuItem, MenuSep, Spinner, Textarea, Empty, cx } from '../components/ui';
import { ImageCarousel } from '../components/products/ImageCarousel';
import { FactDialog } from '../components/products/FactDialog';
import { FilesDialog, useProductFiles } from '../components/products/Files';
import { ConnectCard, Fact, Histogram, ProductFull, Sales, Stars, factParts, fmtCurrency, reviewStats } from '../components/products/shared';

export default function ProductDetail() {
  const { id } = useParams();
  const nav = useNavigate();
  const { refresh, toast } = useStore();
  const [p, setP] = useState<ProductFull | null>(null);
  const [missing, setMissing] = useState(false);
  const [extra, setExtra] = useState<{ pending_improvements: any[]; failed_improvements: any[] }>({ pending_improvements: [], failed_improvements: [] });
  const [fact, setFact] = useState<{ i: number | null } | null>(null);
  const [copied, setCopied] = useState(false);
  const [filesOpen, setFilesOpen] = useState(false);
  const [sales, setSales] = useState<Sales | null>(null);
  useEffect(() => { if (id) api.get<Sales>(`/api/products/sales?days=30&product_id=${id}`).then(setSales).catch(() => setSales({ connected: false })); }, [id]);
  const { files, load: loadFiles } = useProductFiles(id || '');

  const load = useCallback(async () => {
    if (!id) return;
    try {
      const [prod, ex] = await Promise.all([api.get<ProductFull>(`/api/products/${id}`), api.get(`/api/products/${id}/insights`).catch(() => null)]);
      setP(prod); if (ex) setExtra(ex);
    } catch { setMissing(true); }
  }, [id]);
  useEffect(() => { load(); }, [load]);
  useLive(['notify', 'job', 'asset'], load, [load]);
  useEffect(() => { if (p) document.title = `${p.name} | Loopy Studio`; }, [p?.name]);
  // Poll while importing (the notify event also refreshes).
  useEffect(() => { if (p?.status !== 'importing') return; const t = setInterval(load, 3000); return () => clearInterval(t); }, [p?.status, load]);

  const patch = async (body: Partial<ProductFull>) => { setP((x) => (x ? { ...x, ...body } : x)); await api.patch(`/api/products/${id}`, body); refresh(['products']); };
  const saveFact = (i: number | null, f: Fact) => { const facts = [...(p!.facts || [])] as Fact[]; if (i === null) facts.push(f); else facts[i] = f; patch({ facts }); };
  const delFact = (i: number) => patch({ facts: (p!.facts || []).filter((_, j) => j !== i) });

  if (missing) return <Empty title="Product not found" action={<Button onClick={() => nav('/products')}>Back to products</Button>} />;
  if (!p) return <div className="h-full flex items-center justify-center"><Spinner className="h-5 w-5 text-mute" /></div>;

  const stats = reviewStats(p.reviews as any);
  const facts = (p.facts || []) as Fact[];
  const share = async () => { await navigator.clipboard.writeText(location.href).catch(() => {}); setCopied(true); setTimeout(() => setCopied(false), 1500); };

  return (
    <div className="h-full overflow-y-auto">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2 px-4 md:px-10 pt-6 pb-4 min-h-[68px]">
        <nav className="flex items-center gap-1.5 text-[15px] min-w-0 max-w-full" aria-label="Breadcrumbs">
          <Link to="/products" className="shrink-0 text-mute hover:text-ink">Products</Link>
          <ChevronRight className="h-4 w-4 shrink-0 text-n-500" />
          <h1 className="font-semibold truncate">{p.name}</h1>
        </nav>
        <div className="ml-auto flex items-center gap-2">
          <Button size="sm" icon={<RefreshCw className={cx('h-4 w-4', p.status === 'importing' && 'animate-spin')} />} disabled={!p.url || p.status === 'importing'} onClick={async () => { await api.post(`/api/products/${id}/refresh`); load(); }}>Refresh</Button>
          <Popover align="end" width={260} trigger={({ toggle }) => <Button size="sm" icon={<Share2 className="h-4 w-4" />} onClick={toggle}>Share</Button>}>
            <div className="p-2.5 text-sm">
              <div className="text-[13px] text-mute mb-2">Anyone on this computer with the link can open it.</div>
              <Button size="sm" variant="primary" className="w-full" icon={copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />} onClick={share}>{copied ? 'Copied' : 'Copy link'}</Button>
            </div>
          </Popover>
          <Popover align="end" width={200} trigger={({ toggle }) => <button aria-label={`More for ${p.name}`} onClick={toggle} className="h-8 w-8 rounded-[10px] bg-pill hover:bg-n-250 flex items-center justify-center"><MoreHorizontal className="h-4 w-4" /></button>}>
            {(close) => <>
              {p.url && <MenuItem icon={<ExternalLink className="h-4 w-4" />} onClick={() => { close(); window.open(p.url, '_blank'); }}>Open product page</MenuItem>}
              <MenuItem icon={<Plus className="h-4 w-4" />} onClick={() => { close(); nav(`/chat?prompt=${encodeURIComponent(`@${p.handle || p.name} `)}`); }}>Use in chat</MenuItem>
              <MenuSep />
              <MenuItem danger icon={<Trash2 className="h-4 w-4" />} onClick={async () => { close(); if (!confirm(`Delete ${p.name}?`)) return; await api.del(`/api/products/${id}`); refresh(['products']); nav('/products'); }}>Delete</MenuItem>
            </>}
          </Popover>
        </div>
      </div>

      {p.status === 'importing' && <div className="mx-10 mb-4 rounded-xl bg-n-75 px-4 py-3 text-sm flex items-center gap-2"><Spinner className="h-4 w-4" />Importing… Loopy is reading the product page.</div>}
      {p.status === 'failed' && <div className="mx-10 mb-4 rounded-xl bg-red-50 text-red-700 px-4 py-3 text-sm flex items-center gap-2"><AlertCircle className="h-4 w-4" />{p.error || 'Import failed'}<button className="ml-auto underline font-medium" onClick={async () => { await api.post(`/api/products/${id}/refresh`); load(); }}>Retry</button></div>}

      <div className="px-4 md:px-10 pb-12 grid grid-cols-1 xl:grid-cols-[minmax(0,440px)_minmax(0,1fr)] gap-10">
        <div>
          <ImageCarousel productId={p.id} name={p.name} images={p.images || []} heroId={p.hero_asset_id} pending={extra.pending_improvements} failed={extra.failed_improvements} onChange={() => { load(); refresh(['products']); }} />
        </div>

        <div className="min-w-0 space-y-8">
          <Section title="Facts" action={<div className="flex gap-2"><Button size="sm" icon={<FileText className="h-4 w-4" />} onClick={() => setFilesOpen(true)}>Files{files?.length ? ` · ${files.length}` : ''}</Button><Button size="sm" icon={<Plus className="h-4 w-4" />} onClick={() => setFact({ i: null })}>Add fact</Button></div>}>
            {facts.length ? (
              <div className="divide-y divide-line rounded-2xl border border-line">
                {facts.map((f, i) => {
                  const { summary, lines } = factParts(f);
                  return (
                    <button key={i} onClick={() => setFact({ i })} aria-label={`${f.label}: ${summary}. Open details`} className="w-full flex items-center gap-3 px-4 py-3 text-left hover:bg-n-25 first:rounded-t-2xl last:rounded-b-2xl">
                      <span className="w-[150px] shrink-0 text-[13px] font-medium">{f.label}</span>
                      <span className="flex-1 min-w-0 text-[13.5px] text-n-750 truncate">{summary}</span>
                      {lines.length > 0 && <span className="text-[12px] text-mute shrink-0">{lines.length} line{lines.length === 1 ? '' : 's'}</span>}
                      <ChevronRight className="h-4 w-4 text-n-450 shrink-0" />
                    </button>
                  );
                })}
              </div>
            ) : <p className="text-sm text-mute">No facts yet. Add the claims Loopy may use: materials, sizes, guarantees, offers.</p>}
          </Section>

          <EditableText title="Description" value={p.description || ''} onSave={(description) => patch({ description })} placeholder="What it is, in two or three plain sentences." />
          <EditableList title="Benefits" items={p.benefits || []} onSave={(benefits) => patch({ benefits })} />
          <EditableList title="Variants" items={(p.variants || []).map((v: any) => (typeof v === 'string' ? v : v.name))} onSave={(variants) => patch({ variants })} hint="Flavours, sizes and bundles. One per line." />
          {p.price !== undefined && <EditableText title="Price" value={p.price || ''} onSave={(price) => patch({ price })} placeholder="e.g. $54.95" single />}

          <div className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,170px),1fr))] gap-3">
            {(['Revenue', 'Orders', 'Refunds'] as const).map((t) => (
              <ConnectCard key={t} title={t} cta="Connect Shopify" to="/connectors?connect=shopify" sub={sales?.connected ? 'Last 30 days' : undefined}
                value={sales?.connected ? (t === 'Orders' ? String(sales.orders ?? 0) : fmtCurrency(t === 'Revenue' ? sales.revenue : sales.refunds, sales.currency)) : undefined} />
            ))}
          </div>

          <Section title="Reviews" action={<Link to={`/products/${p.id}/reviews`} aria-label="See all reviews" className="text-[13px] font-medium underline underline-offset-2 decoration-n-400 hover:decoration-ink">See all</Link>}>
            <div className="rounded-2xl border border-line p-5 grid grid-cols-[repeat(auto-fit,minmax(min(100%,170px),1fr))] gap-6">
              <div>
                <div className="text-[34px] font-semibold tracking-[-0.03em] leading-none">{stats.avg ? stats.avg.toFixed(1) : '—'}</div>
                <div className="mt-2"><Stars value={stats.avg} /></div>
                <div className="mt-1.5 text-[13px] text-mute">{stats.avg ? `${stats.rated} rated` : 'No rating'} · {stats.count} review{stats.count === 1 ? '' : 's'}</div>
              </div>
              <Histogram hist={stats.hist} total={stats.rated} />
            </div>
          </Section>

          <HeardOfYou productId={p.id} />

          <MadeFor product={p} onChange={load} />
        </div>
      </div>

      <FilesDialog open={filesOpen} onClose={() => setFilesOpen(false)} productId={p.id} name={p.name} files={files} onChange={loadFiles} />
      <FactDialog open={!!fact} fact={fact && fact.i !== null ? facts[fact.i] : null} onClose={() => setFact(null)} onSave={(f) => saveFact(fact?.i ?? null, f)} onDelete={fact && fact.i !== null ? () => delFact(fact.i!) : undefined} />
    </div>
  );
}

function Section({ title, action, children }: { title: string; action?: React.ReactNode; children: React.ReactNode }) {
  return (
    <section>
      <div className="flex flex-wrap items-center gap-2 mb-3"><h2 className="text-[15px] font-semibold">{title}</h2><div className="ml-auto">{action}</div></div>
      {children}
    </section>
  );
}

function EditableText({ title, value, onSave, placeholder, single }: { title: string; value: string; onSave: (v: string) => void; placeholder?: string; single?: boolean }) {
  const [edit, setEdit] = useState(false);
  const [v, setV] = useState(value);
  useEffect(() => setV(value), [value]);
  return (
    <Section title={title} action={!edit && <button aria-label={`Edit ${title}`} onClick={() => setEdit(true)} className="h-8 w-8 rounded-full hover:bg-n-100 flex items-center justify-center"><Pencil className="h-3.5 w-3.5" /></button>}>
      {edit ? (
        <div>
          <Textarea autoFocus rows={single ? 1 : 4} value={v} onChange={(e) => setV(e.target.value)} placeholder={placeholder} />
          <div className="mt-2 flex gap-2 justify-end"><Button size="sm" variant="ghost" onClick={() => { setV(value); setEdit(false); }}>Cancel</Button><Button size="sm" variant="primary" onClick={() => { onSave(v.trim()); setEdit(false); }}>Save</Button></div>
        </div>
      ) : <p className={cx('text-[14px] leading-relaxed whitespace-pre-wrap', !value && 'text-mute')}>{value || placeholder}</p>}
    </Section>
  );
}

function EditableList({ title, items, onSave, hint }: { title: string; items: string[]; onSave: (v: string[]) => void; hint?: string }) {
  const [edit, setEdit] = useState(false);
  const [v, setV] = useState(items.join('\n'));
  useEffect(() => setV(items.join('\n')), [items.join('\n')]);
  return (
    <Section title={title} action={!edit && <button aria-label={`Edit ${title}`} onClick={() => setEdit(true)} className="h-8 w-8 rounded-full hover:bg-n-100 flex items-center justify-center"><Pencil className="h-3.5 w-3.5" /></button>}>
      {edit ? (
        <div>
          <Textarea autoFocus rows={Math.min(12, Math.max(4, items.length + 1))} value={v} onChange={(e) => setV(e.target.value)} placeholder="One per line" />
          {hint && <div className="mt-1 text-xs text-mute">{hint}</div>}
          <div className="mt-2 flex gap-2 justify-end"><Button size="sm" variant="ghost" onClick={() => { setV(items.join('\n')); setEdit(false); }}>Cancel</Button><Button size="sm" variant="primary" onClick={() => { onSave(v.split('\n').map((x) => x.trim()).filter(Boolean)); setEdit(false); }}>Save</Button></div>
        </div>
      ) : items.length ? (
        <div className="flex flex-wrap gap-1.5">{items.map((b, i) => <span key={i} className="rounded-full bg-pill px-3 py-1 text-[13px]">{b}</span>)}</div>
      ) : <p className="text-sm text-mute">None yet.</p>}
    </Section>
  );
}

function MadeFor({ product, onChange }: { product: ProductFull; onChange: () => void }) {
  const nav = useNavigate();
  const { projects } = useStore();
  const made = product.made || [];
  const projectName = (pid?: string) => projects.find((x) => x.id === pid)?.name;
  const toggleSave = async (a: Asset) => { await api.patch(`/api/assets/${a.id}`, { saved: a.saved ? 0 : 1 }); onChange(); };
  const reuse = (a: Asset) => {
    if (a.kind === 'video') return nav(`/videos?prompt=${encodeURIComponent(a.prompt || '')}&product=${product.id}`);
    nav(`/images?${new URLSearchParams({ prompt: a.prompt || '', ref: a.id, product: product.id })}`);
  };
  return (
    <Section title="Made with this product" action={made.length > 0 && (
      <span className="flex gap-3 text-[13px] font-medium">
        {made.some((a) => a.kind === 'image') && <Link to={`/images?product=${product.id}`} aria-label="See all in Images" className="underline underline-offset-2 decoration-n-400 hover:decoration-ink">See all images</Link>}
        {made.some((a) => a.kind === 'video') && <Link to="/videos" aria-label="See all in Videos" className="underline underline-offset-2 decoration-n-400 hover:decoration-ink">See all videos</Link>}
      </span>
    )}>
      <p className="-mt-1.5 mb-3 text-[13px] text-mute">Ads, videos and pages made with this product attached show up here.</p>
      {made.length ? (
        <div className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-4 gap-3">
          {made.map((a) => (
            <div key={a.id} className="group rounded-2xl border border-line overflow-hidden bg-surface">
              <div className="relative aspect-square bg-n-75">
                {a.kind === 'video' ? <video src={a.url} muted className="h-full w-full object-cover" onMouseEnter={(e) => e.currentTarget.play()} onMouseLeave={(e) => e.currentTarget.pause()} /> : <img src={a.url} alt={a.title || ''} className="h-full w-full object-cover" loading="lazy" />}
                <button aria-label={`Save ${a.title || 'asset'}`} onClick={() => toggleSave(a)} className="absolute top-2 right-2 h-8 w-8 rounded-full bg-surface/95 shadow flex items-center justify-center"><Heart className={cx('h-4 w-4', a.saved ? 'fill-red-500 text-red-500' : '')} /></button>
              </div>
              <div className="p-2.5">
                <div className="text-[13px] font-medium truncate">{a.title || a.prompt?.slice(0, 50) || 'Untitled'}</div>
                <div className="text-[12px] text-mute truncate">{projectName(a.project_id) ? `Project: ${projectName(a.project_id)}` : new Date(a.created_at).toLocaleDateString()}</div>
                <button onClick={() => reuse(a)} className="mt-2 inline-flex items-center gap-1.5 text-[12.5px] font-medium hover:underline"><RotateCcw className="h-3.5 w-3.5" />Reuse</button>
              </div>
            </div>
          ))}
        </div>
      ) : (
        <div className="rounded-2xl border border-dashed border-n-300 p-6 text-center text-sm text-mute">
          <Package className="h-5 w-5 mx-auto mb-2" />Nothing made yet. <Link className="underline text-ink" to={`/images?product=${product.id}`}>Make a static ad</Link>
        </div>
      )}
    </Section>
  );
}

type SurveySummary = { total: number; channels: { answer: string; count: number; share: number }[]; other_answers: string[]; link: string };

/** "Where Buyers Found You": answers from the built-in post-purchase survey or an imported survey export. */
function HeardOfYou({ productId }: { productId: string }) {
  const { toast } = useStore();
  const [s, setS] = useState<SurveySummary | null>(null);
  const [copied, setCopied] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  const load = useCallback(() => { api.get<SurveySummary>(`/api/survey?product_id=${encodeURIComponent(productId)}`).then(setS).catch(() => setS(null)); }, [productId]);
  useEffect(load, [load]);
  const url = s ? `${location.origin}${s.link}?product=${encodeURIComponent(productId)}` : '';
  const copy = async () => { await navigator.clipboard.writeText(url); setCopied(true); setTimeout(() => setCopied(false), 1500); };
  const onFile = async (f?: File) => {
    if (!f) return;
    try {
      const r = await api.post<{ added: number; skipped: number }>('/api/survey/import', { csv: await f.text(), product_id: productId });
      toast(`Imported ${r.added} answer${r.added === 1 ? '' : 's'}${r.skipped ? `, skipped ${r.skipped}` : ''}`);
      load();
    } catch (e) { toast((e as Error).message, 'error'); }
    if (fileRef.current) fileRef.current.value = '';
  };
  const actions = (
    <div className="flex items-center gap-3 text-[13px] font-medium">
      <button onClick={() => fileRef.current?.click()} className="underline underline-offset-2 decoration-n-400 hover:decoration-ink" aria-label="Import survey answers from a CSV export">Import CSV</button>
      <input ref={fileRef} type="file" accept=".csv,text/csv" className="hidden" onChange={(e) => onFile(e.target.files?.[0])} />
    </div>
  );
  return (
    <Section title="Where buyers found you" action={actions}>
      {s && s.total > 0 ? (
        <div className="rounded-2xl border border-line p-5 space-y-2.5">
          {s.channels.map((c) => (
            <div key={c.answer} className="flex items-center gap-3 text-[13.5px]">
              <span className="w-44 shrink-0 truncate">{c.answer}</span>
              <div className="flex-1 h-2.5 rounded-full bg-n-100 overflow-hidden"><div className="h-full rounded-full bg-ink" style={{ width: `${Math.max(2, c.share * 100)}%` }} /></div>
              <span className="w-16 text-right tabular-nums text-mute">{Math.round(c.share * 100)}% · {c.count}</span>
            </div>
          ))}
          <div className="pt-2 text-[12.5px] text-mute flex items-center gap-2">
            <span>{s.total} answer{s.total === 1 ? '' : 's'}.</span>
            <button onClick={copy} className="underline underline-offset-2">{copied ? 'Link copied' : 'Copy survey link'}</button>
          </div>
          {s.other_answers.length > 0 && <div className="text-[12.5px] text-mute">Other: {s.other_answers.slice(0, 6).join(' · ')}</div>}
        </div>
      ) : (
        <div className="rounded-2xl border border-line p-5 text-sm text-mute space-y-3">
          <p>Ask buyers after checkout and their answers show up here. Put this one-question survey on your order confirmation page (add <code className="text-[12px]">&amp;order=</code> plus the order number to count each order once), import a CSV from Fairing, KnoCommerce or Zigpoll, or connect one of them.</p>
          {s && (
            <div className="flex items-center gap-2">
              <code className="flex-1 truncate rounded-lg bg-n-100 px-3 py-2 text-[12px] text-ink">{url}</code>
              <Button onClick={copy}>{copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}{copied ? 'Copied' : 'Copy link'}</Button>
              <a href={url} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-ink font-medium underline underline-offset-2 decoration-n-400 shrink-0">Preview <ExternalLink className="h-3.5 w-3.5" /></a>
            </div>
          )}
        </div>
      )}
    </Section>
  );
}
