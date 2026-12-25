// /products: KPI cards, product table (import status, source, reviews, owner, options).
import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Package, Plus, Search, FileSearch, SlidersHorizontal, ArrowUpDown, Columns3, MoreHorizontal, RefreshCw, Trash2, Calendar, Check, Link2, PenLine, AlertCircle, Download, X } from 'lucide-react';
import { api, Product } from '../lib/api';
import { useStore } from '../lib/store';
import { Button, Popover, MenuItem, MenuLabel, MenuSep, Modal, PageHeader, Empty, Input, Field, Spinner, cx } from '../components/ui';
import { CoachTip, ConnectCard, Sales, fmtCurrency, sourceOf } from '../components/products/shared';
import { BrandTag } from '../components/brand';

type P = Product;
const SORTS = [['added-desc', 'Added, newest first'], ['added-asc', 'Added, oldest first'], ['name', 'Name, A to Z'], ['reviews', 'Most reviews']] as const;
const COLS = ['Source', 'Reviews', 'Owner'] as const;
const RANGES: [string, number][] = [['Last 7 days', 7], ['Last 30 days', 30], ['Last 90 days', 90], ['Last 365 days', 365]];

export default function Products() {
  const { products, refresh, toast } = useStore();
  const nav = useNavigate();
  const [q, setQ] = useState('');
  const [sort, setSort] = useState<(typeof SORTS)[number][0]>('added-desc');
  const [status, setStatus] = useState<'all' | 'ready' | 'importing' | 'failed'>('all');
  const [source, setSource] = useState<'all' | 'link' | 'manual'>('all');
  const [cols, setCols] = useState<Record<string, boolean>>(() => { try { return JSON.parse(localStorage.getItem('lb.products.cols') || '') ; } catch { return { Source: true, Reviews: true, Owner: true }; } });
  const [range, setRange] = useState('Last 30 days');
  const [adding, setAdding] = useState(false);
  const [sales, setSales] = useState<Sales | null>(null);
  const days = RANGES.find((r) => r[0] === range)?.[1] || 30;
  useEffect(() => { setSales(null); api.get<Sales>(`/api/products/sales?days=${days}`).then(setSales).catch((e) => { setSales({ connected: false }); toast(e.message, 'error'); }); }, [days]); // eslint-disable-line react-hooks/exhaustive-deps

  const list = useMemo(() => {
    let l = (products as P[]).filter((p) => !q || p.name.toLowerCase().includes(q.toLowerCase()) || (p.url || '').toLowerCase().includes(q.toLowerCase()));
    if (status !== 'all') l = l.filter((p) => p.status === status);
    if (source !== 'all') l = l.filter((p) => (source === 'manual' ? !p.url : !!p.url));
    const by = { 'added-desc': (a: P, b: P) => b.created_at.localeCompare(a.created_at), 'added-asc': (a: P, b: P) => a.created_at.localeCompare(b.created_at), name: (a: P, b: P) => a.name.localeCompare(b.name), reviews: (a: P, b: P) => (b.reviews?.length || 0) - (a.reviews?.length || 0) }[sort];
    return [...l].sort(by);
  }, [products, q, sort, status, source]);

  const setCol = (c: string, v: boolean) => { const n = { ...cols, [c]: v }; setCols(n); localStorage.setItem('lb.products.cols', JSON.stringify(n)); };
  const refreshOne = async (p: P) => { if (!p.url) return toast('Manual products have no link to refresh from'); await api.post(`/api/products/${p.id}/refresh`); refresh(['products']); };
  const del = async (p: P) => { if (!confirm(`Delete ${p.name}?`)) return; await api.del(`/api/products/${p.id}`); refresh(['products']); };
  const filtered = status !== 'all' || source !== 'all';

  return (
    <div className="h-full overflow-y-auto">
      <CoachTip id="products" title="Add your products" body="Add a product's link, then @ it in chat so Loopy uses its facts." />
      <PageHeader title="Products">
        <Popover align="end" trigger={({ toggle }) => <Button size="sm" icon={<Calendar className="h-4 w-4" />} onClick={toggle} aria-label={`Date range: ${range}`}>{range}</Button>}>
          {(close) => RANGES.map(([r]) => <MenuItem key={r} active={r === range} onClick={() => { setRange(r); close(); }}>{r}</MenuItem>)}
        </Popover>
        <Button size="sm" icon={<FileSearch className="h-4 w-4" />} onClick={() => nav('/research')}>Brand research</Button>
        <Button size="sm" variant="primary" icon={<Plus className="h-4 w-4" />} onClick={() => setAdding(true)}>Add product</Button>
      </PageHeader>

      <div className="px-4 md:px-10 pb-10">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          <ConnectCard title="Revenue" cta="Connect Shopify" to="/connectors?connect=shopify" value={sales?.connected ? fmtCurrency(sales.revenue, sales.currency) : undefined} sub={sales?.connected ? `${sales.orders} orders${sales.refunds ? ` · ${fmtCurrency(sales.refunds, sales.currency)} refunded` : ''}` : undefined} />
          <ConnectCard title="Top sellers" cta="Connect Shopify" to="/connectors?connect=shopify" value={sales?.connected ? (sales.top?.length ? '' : 'No sales') : undefined}>
            {sales?.connected && !!sales.top?.length && (
              <ol className="-mt-6 space-y-1 text-[13px]">
                {sales.top.slice(0, 3).map((t, i) => (
                  <li key={t.title} className="flex items-center gap-2 min-w-0"><span className="text-mute w-3">{i + 1}</span>{t.product_id ? <Link to={`/products/${t.product_id}`} className="truncate hover:underline">{t.title}</Link> : <span className="truncate">{t.title}</span>}<span className="ml-auto tabular-nums text-mute">{fmtCurrency(t.revenue, sales.currency)}</span></li>
                ))}
              </ol>
            )}
          </ConnectCard>
          {products[0] && <ConnectCard title="Where buyers found you" cta="Add a survey after checkout" to={`/products/${products[0].id}`} />}
        </div>

        <Discovered onImported={() => refresh(['products'])} />

        <div className="mt-6 flex flex-wrap items-center gap-2">
          <div className="relative w-[280px]">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-n-500" />
            <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search products" className="pl-9 h-9" aria-label="Search products" />
          </div>
          <Popover trigger={({ toggle }) => <Button size="sm" variant={filtered ? 'primary' : 'grey'} icon={<SlidersHorizontal className="h-4 w-4" />} onClick={toggle} aria-label="Filter products">Filter</Button>} width={220}>
            <MenuLabel>Status</MenuLabel>
            {(['all', 'ready', 'importing', 'failed'] as const).map((s) => <MenuItem key={s} active={status === s} onClick={() => setStatus(s)}>{s === 'all' ? 'All' : s[0].toUpperCase() + s.slice(1)}</MenuItem>)}
            <MenuSep />
            <MenuLabel>Source</MenuLabel>
            {([['all', 'All'], ['link', 'From a link'], ['manual', 'Manual']] as const).map(([v, l]) => <MenuItem key={v} active={source === v} onClick={() => setSource(v)}>{l}</MenuItem>)}
          </Popover>
          <Popover trigger={({ toggle }) => <Button size="sm" icon={<ArrowUpDown className="h-4 w-4" />} onClick={toggle}>Sort: {SORTS.find((s) => s[0] === sort)![1]}</Button>} width={230}>
            {(close) => SORTS.map(([v, l]) => <MenuItem key={v} active={sort === v} onClick={() => { setSort(v); close(); }}>{l}</MenuItem>)}
          </Popover>
          <Popover trigger={({ toggle }) => <Button size="sm" icon={<Columns3 className="h-4 w-4" />} onClick={toggle}>Columns</Button>} width={200}>
            {COLS.map((c) => <MenuItem key={c} icon={cols[c] !== false ? <Check className="h-4 w-4" /> : <span />} onClick={() => setCol(c, cols[c] === false)}>{c}</MenuItem>)}
          </Popover>
          <span className="ml-auto text-[13px] text-mute">{list.length} product{list.length === 1 ? '' : 's'}</span>
        </div>

        {!products.length ? (
          <Empty icon={<Package className="h-5 w-5" />} title="No products yet" action={<Button variant="primary" icon={<Plus className="h-4 w-4" />} onClick={() => setAdding(true)}>Add product</Button>}>
            Paste a product page link and Loopy pulls the name, photos, facts and reviews.
          </Empty>
        ) : (
          <div className="mt-4 overflow-x-auto"><table className="w-full min-w-[560px] text-sm [&_td]:whitespace-nowrap [&_th]:whitespace-nowrap" aria-label="Products">
            <thead>
              <tr className="text-left text-[12.5px] text-mute border-b border-line">
                <th className="py-2.5 font-medium">Product</th>
                {cols.Source !== false && <th className="py-2.5 font-medium w-[200px]">Source</th>}
                {cols.Reviews !== false && <th className="py-2.5 font-medium w-[110px]">Reviews</th>}
                {cols.Owner !== false && <th className="py-2.5 font-medium w-[90px]">Owner</th>}
                <th className="py-2.5 w-[48px]"><span className="sr-only">Product options</span></th>
              </tr>
            </thead>
            <tbody>
              {list.map((p) => (
                <tr key={p.id} className="border-b border-line/70 hover:bg-n-25 group">
                  <td className="py-2.5 pr-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <Link to={`/products/${p.id}`} aria-label={`Open ${p.name}`} className="h-10 w-10 rounded-[10px] bg-pill overflow-hidden shrink-0 flex items-center justify-center">
                        {p.hero ? <img src={p.hero.url} alt="" className="h-full w-full object-cover" /> : p.status === 'importing' ? <Spinner className="h-4 w-4 text-mute" /> : <Package className="h-4 w-4 text-n-550" />}
                      </Link>
                      <div className="min-w-0">
                        <div className="flex items-center gap-2 min-w-0"><Link to={`/products/${p.id}`} className="font-medium hover:underline truncate block">{p.name}</Link><BrandTag id={p.brand_id} /></div>
                        {p.status === 'importing' && <div className="text-[12px] text-mute flex items-center gap-1"><Spinner className="h-3 w-3" />Importing…</div>}
                        {p.status === 'failed' && (
                          <div className="text-[12px] text-red-600 flex items-center gap-1.5 min-w-0">
                            <AlertCircle className="h-3.5 w-3.5 shrink-0" /><span className="truncate max-w-[380px]">{p.error || 'Import failed'}</span>
                            <button className="underline font-medium shrink-0" onClick={() => refreshOne(p)}>Retry</button>
                          </div>
                        )}
                      </div>
                    </div>
                  </td>
                  {cols.Source !== false && <td className="text-n-700 truncate max-w-[200px]">{p.url ? <a href={p.url} target="_blank" rel="noreferrer" aria-label={`Open ${p.name}'s page in a new tab`} className="hover:underline">{sourceOf(p)}</a> : 'Manual'}</td>}
                  {cols.Reviews !== false && <td className="tabular-nums"><Link to={`/products/${p.id}/reviews`} className="hover:underline">{p.reviews?.length || 0} review{(p.reviews?.length || 0) === 1 ? '' : 's'}</Link></td>}
                  {cols.Owner !== false && <td className="text-n-700">You</td>}
                  <td>
                    <Popover align="end" width={180} trigger={({ toggle }) => <button onClick={toggle} aria-label={`More for ${p.name}`} className="h-8 w-8 rounded-full hover:bg-n-150 flex items-center justify-center"><MoreHorizontal className="h-4 w-4" /></button>}>
                      {(close) => <>
                        <MenuItem icon={<Package className="h-4 w-4" />} onClick={() => { close(); nav(`/products/${p.id}`); }}>Open</MenuItem>
                        <MenuItem icon={<RefreshCw className="h-4 w-4" />} disabled={!p.url} onClick={() => { close(); refreshOne(p); }}>Refresh</MenuItem>
                        <MenuItem icon={<PenLine className="h-4 w-4" />} onClick={() => { close(); nav(`/chat?prompt=${encodeURIComponent(`@${p.handle || p.name} `)}`); }}>Use in chat</MenuItem>
                        {p.url && <MenuItem icon={<Link2 className="h-4 w-4" />} onClick={() => { close(); navigator.clipboard.writeText(p.url!).then(() => toast('Link copied')); }}>Copy link</MenuItem>}
                        <MenuSep />
                        <MenuItem danger icon={<Trash2 className="h-4 w-4" />} onClick={() => { close(); del(p); }}>Delete</MenuItem>
                      </>}
                    </Popover>
                  </td>
                </tr>
              ))}
              {!list.length && <tr><td colSpan={5} className="py-10 text-center text-mute">No products match.</td></tr>}
            </tbody>
          </table></div>
        )}
      </div>
      <AddProductModal open={adding} onClose={() => setAdding(false)} onAdded={(p) => { refresh(['products']); if (!p.url) nav(`/products/${p.id}`); }} />
    </div>
  );
}

function AddProductModal({ open, onClose, onAdded }: { open: boolean; onClose: () => void; onAdded: (p: Product) => void }) {
  const { toast } = useStore();
  const [mode, setMode] = useState<'link' | 'manual'>('link');
  const [url, setUrl] = useState('');
  const [name, setName] = useState('');
  const [busy, setBusy] = useState(false);
  const submit = async () => {
    setBusy(true);
    try {
      const body = mode === 'link' ? { url: url.trim() } : { name: name.trim() };
      if (mode === 'link' && !/^https?:\/\//.test(body.url!)) throw new Error('Paste a full link starting with https://');
      const p = await api.post<Product>('/api/products', body);
      onAdded(p); setUrl(''); setName(''); onClose();
      if (mode === 'link') toast('Importing the product. It shows up when it is ready.');
    } catch (e: any) { toast(e.message, 'error'); } finally { setBusy(false); }
  };
  return (
    <Modal open={open} onClose={onClose} title="Add product">
      <div className="px-6 pb-6 space-y-4">
        {mode === 'link' ? (
          <Field label="Product link" hint="Loopy reads the page: name, photos, price, facts and any reviews on it.">
            <div className="relative"><Link2 className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-n-500" /><Input autoFocus className="pl-9" placeholder="https://yourstore.com/products/…" value={url} onChange={(e) => setUrl(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && url && submit()} /></div>
          </Field>
        ) : (
          <Field label="Product name"><Input autoFocus placeholder="e.g. Classic Tote Bag" value={name} onChange={(e) => setName(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && name && submit()} /></Field>
        )}
        <div className="flex items-center justify-between">
          <button className="text-[13px] font-medium text-n-750 hover:underline inline-flex items-center gap-1.5" onClick={() => setMode(mode === 'link' ? 'manual' : 'link')}>
            {mode === 'link' ? <><PenLine className="h-3.5 w-3.5" />Add manually</> : <><Link2 className="h-3.5 w-3.5" />Paste a link instead</>}
          </button>
          <div className="flex gap-2">
            <Button variant="ghost" onClick={onClose}>Cancel</Button>
            <Button variant="primary" loading={busy} disabled={mode === 'link' ? !url.trim() : !name.trim()} onClick={submit}>Add product</Button>
          </div>
        </div>
      </div>
    </Modal>
  );
}

type Found = { handle: string; title: string; url: string; image?: string | null; price?: string | null; type?: string | null };

/** "Import Products": the rest of the store's catalog that is not imported yet. */
function Discovered({ onImported }: { onImported: () => void }) {
  const { brand, products, toast } = useStore();
  const [data, setData] = useState<{ origin: string | null; items: Found[]; reason?: string } | null>(null);
  const [review, setReview] = useState(false);
  const [sel, setSel] = useState<Set<string>>(new Set());
  const [busy, setBusy] = useState(false);
  const urls = products.map((p) => p.url).join('|');
  const load = useCallback(() => { api.get('/api/products/discover').then(setData).catch(() => setData(null)); }, []);
  useEffect(() => { load(); }, [load, brand?.id, urls]);
  if (!data || !data.items.length) return null;
  const items = data.items;
  const importUrls = async (list: Found[]) => {
    if (!list.length) return;
    setBusy(true);
    try {
      const r = await api.post('/api/products/import-many', { urls: list.map((i) => i.url), names: Object.fromEntries(list.map((i) => [i.url, i.title])) });
      toast(`Importing ${r.queued} product${r.queued === 1 ? '' : 's'}. They show up as each one is ready.`);
      setReview(false); onImported(); load();
    } catch (e: any) { toast(e.message, 'error'); } finally { setBusy(false); }
  };
  const dismiss = async (list: Found[]) => { await api.post('/api/products/discover/dismiss', { handles: list.map((i) => i.handle) }).catch(() => {}); load(); };
  const shown = items.slice(0, 6);
  return (
    <section aria-label="Discovered products" className="mt-3 rounded-2xl border border-line bg-surface p-4 flex flex-wrap items-center gap-4">
      <div className="min-w-[160px]">
        <div className="text-[14px] font-semibold">Import products</div>
        <div className="text-[12.5px] text-mute">{items.length} more on {data.origin?.replace(/^https?:\/\//, '')}</div>
      </div>
      <ul className="flex items-center gap-2" aria-label="Suggested products">
        {shown.map((i) => (
          <li key={i.handle} title={i.title} className="h-11 w-11 rounded-[10px] bg-pill overflow-hidden flex items-center justify-center">
            {i.image ? <img src={i.image} alt={i.title} className="h-full w-full object-cover" loading="lazy" /> : <Package className="h-4 w-4 text-n-550" />}
          </li>
        ))}
        {items.length > shown.length && <li><button onClick={() => { setSel(new Set(items.map((i) => i.handle))); setReview(true); }} aria-label={`Review ${items.length - shown.length} more products`} className="h-11 w-11 rounded-[10px] bg-pill text-[13px] font-medium hover:bg-n-250">+{items.length - shown.length}</button></li>}
      </ul>
      <div className="ml-auto flex gap-2">
        <Button size="sm" onClick={() => { setSel(new Set(items.map((i) => i.handle))); setReview(true); }}>Review</Button>
        <Button size="sm" variant="primary" icon={<Download className="h-4 w-4" />} loading={busy} onClick={() => { if (confirm(`Import all ${items.length} products? Loopy reads each product page (uses chat model credits, no image generation).`)) importUrls(items); }}>Import all</Button>
      </div>
      <Modal open={review} onClose={() => setReview(false)} title="Import products">
        <div className="px-6 pb-6">
          <div className="flex items-center text-[13px] text-mute mb-2">
            <span>{sel.size} of {items.length} selected</span>
            <button className="ml-auto underline" onClick={() => setSel(sel.size === items.length ? new Set() : new Set(items.map((i) => i.handle)))}>{sel.size === items.length ? 'Select none' : 'Select all'}</button>
          </div>
          <div className="max-h-[52vh] overflow-y-auto divide-y divide-line rounded-xl border border-line">
            {items.map((i) => (
              <label key={i.handle} className="flex items-center gap-3 px-3 py-2 cursor-pointer hover:bg-n-25">
                <input type="checkbox" checked={sel.has(i.handle)} onChange={(e) => { const n = new Set(sel); if (e.target.checked) n.add(i.handle); else n.delete(i.handle); setSel(n); }} />
                <span className="h-9 w-9 rounded-lg bg-pill overflow-hidden shrink-0">{i.image && <img src={i.image} alt="" className="h-full w-full object-cover" loading="lazy" />}</span>
                <span className="flex-1 min-w-0"><span className="block text-sm font-medium truncate">{i.title}</span><span className="block text-[12px] text-mute truncate">{[i.type, i.price && `$${i.price}`].filter(Boolean).join(' · ') || i.handle}</span></span>
                <a href={i.url} target="_blank" rel="noreferrer" onClick={(e) => e.stopPropagation()} className="text-[12px] text-mute hover:underline shrink-0">View</a>
              </label>
            ))}
          </div>
          <div className="mt-4 flex items-center gap-2">
            <Button variant="ghost" icon={<X className="h-4 w-4" />} disabled={!sel.size} onClick={() => { dismiss(items.filter((i) => sel.has(i.handle))); setReview(false); }}>Hide selected</Button>
            <div className="ml-auto flex gap-2">
              <Button variant="ghost" onClick={() => setReview(false)}>Cancel</Button>
              <Button variant="primary" loading={busy} disabled={!sel.size} onClick={() => importUrls(items.filter((i) => sel.has(i.handle)))}>Import {sel.size || ''}</Button>
            </div>
          </div>
        </div>
      </Modal>
    </section>
  );
}
