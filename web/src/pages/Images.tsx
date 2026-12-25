// /images: static ad generator. Gallery of generated ads (date groups, justified rows), floating composer,
// the page Agent (small chat with suggestions), filters (Owner, Product, Project, Type, Aspect Ratio), viewer.
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { Image as ImageIcon, LayoutGrid, Heart, Infinity as InfinityIcon, ZoomIn, ZoomOut, ListFilter, Bot, Download, Copy, Archive, Trash2, Rocket, X, Check, ChevronRight } from 'lucide-react';
import { api, Asset, Job, downloadUrl } from '../lib/api';
import { useStore, useLive } from '../lib/store';
import { PageHeader, Segmented, Popover, MenuItem, MenuSep, Empty, Button, Spinner, cx } from '../components/ui';
import { DateSections, aspectOf } from '../components/media/Gallery';
import { MediaTile, PendingTile } from '../components/media/Tile';
import { MediaViewer } from '../components/media/Viewer';
import { ImagePanel, ImageAsset } from '../components/media/ImagePanel';
import { ImageComposer, ComposerSeed, ComposerState, ALL_RATIOS, firstProduct } from '../components/media/ImageComposer';
import { ImagesAgent, AgentRequest } from '../components/media/ImagesAgent';
import { ComplianceBadge } from '../components/media/Compliance';
import { sentenceCase, nameWords } from '../lib/titles';

type Pending = Omit<Job, 'status'> & { status: Job['status'] | 'planning' };
type Item = { key: string; created_at: string; pending?: Pending; asset?: ImageAsset };
type Filters = { owner?: string; product_id?: string; project_id?: string; type?: string; ratio?: string; model?: string };
const ZOOMS = [170, 230, 300, 400];
const toApiRatio = (r: string) => (r === 'Auto' ? 'auto' : r);
const toUiRatio = (r?: string) => (r === 'auto' ? 'Auto' : ALL_RATIOS.includes(r || '') ? (r as string) : '1:1');

export default function Images() {
  const { brand, brands, allBrands, products, projects, catalog, toast } = useStore();
  const nav = useNavigate();
  const [params, setParams] = useSearchParams();
  const [tab, setTab] = useState<'all' | 'saved' | 'meta'>('all');
  const [zoom, setZoom] = useState(() => Math.min(ZOOMS.length - 1, Math.max(0, Number(localStorage.getItem('lb.images.zoom') ?? 1))));
  const [filters, setFilters] = useState<Filters>({});
  const [data, setData] = useState<{ pending: Pending[]; assets: ImageAsset[] } | null>(null);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [agent, setAgent] = useState(false);
  const [agentReq, setAgentReq] = useState<AgentRequest>(null);
  const [seed, setSeed] = useState<ComposerSeed>(null);
  const [single, setSingle] = useState<ImageAsset | null>(null);
  const openId = params.get('open');

  useEffect(() => { localStorage.setItem('lb.images.zoom', String(zoom)); }, [zoom]);

  // Prefill from links like /images?prompt=…&ref=<assetId>&product=<id> (e.g. reusing an image from a product page).
  useEffect(() => {
    const prompt = params.get('prompt');
    const refIds = params.getAll('ref').flatMap((r) => r.split(',')).filter(Boolean);
    const product = params.get('product');
    if (!prompt && !refIds.length && !product) return;
    Promise.all(refIds.map((r) => api.get<Asset>(`/api/assets/${r}`).catch(() => null))).then((refs) => {
      setSeed({ nonce: Date.now(), state: { ...(prompt ? { prompt } : {}), ...(product ? { productId: product } : {}), refs: refs.filter(Boolean) as Asset[] } });
      const next = new URLSearchParams(params);
      ['prompt', 'ref', 'product'].forEach((k) => next.delete(k));
      setParams(next, { replace: true });
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const query = useMemo(() => {
    const q = new URLSearchParams();
    if (tab === 'saved') q.set('saved', '1');
    Object.entries(filters).forEach(([k, v]) => v && q.set(k, v));
    return q.toString();
  }, [tab, filters]);

  const load = useCallback(() => {
    if (!brand && !allBrands) return;
    api.get<{ pending: Pending[]; assets: ImageAsset[] }>(`/api/images?${query}`).then(setData).catch((e) => toast(e.message, 'error'));
  }, [brand, allBrands, query, toast]);
  useEffect(() => { setData(null); load(); }, [load]);
  useLive(['job', 'asset'], load, [load]);
  useEffect(() => { setSelected(new Set()); }, [brand?.id, tab]);

  const assets = data?.assets || [];
  const items: Item[] = useMemo(() => {
    const p = (data?.pending || []).map((j) => ({ key: j.id, created_at: j.created_at, pending: j }));
    const a = assets.map((x) => ({ key: x.id, created_at: x.created_at, asset: x }));
    return [...p, ...a].sort((x, y) => (x.created_at < y.created_at ? 1 : -1));
  }, [data, assets]);

  // Viewer (supports ?open=<assetId>).
  const openIdx = openId ? assets.findIndex((a) => a.id === openId) : -1;
  useEffect(() => {
    if (!openId || openIdx >= 0 || !data) { setSingle(null); return; }
    api.get<ImageAsset>(`/api/assets/${openId}`).then(setSingle).catch(() => setSingle(null));
  }, [openId, openIdx, data]);
  const viewing = openIdx >= 0 ? assets[openIdx] : single?.id === openId ? single : null;
  const setOpen = (id: string | null) => { const p = new URLSearchParams(params); if (id) p.set('open', id); else p.delete('open'); setParams(p, { replace: !!id && !!openId }); };
  const patchLocal = (a: ImageAsset) => setData((d) => (d ? { ...d, assets: d.assets.map((x) => (x.id === a.id ? { ...x, ...a } : x)) } : d));

  const projectName = (id?: string) => projects.find((p) => p.id === id)?.name;
  const toggleSel = (id: string) => setSelected((s) => { const n = new Set(s); if (n.has(id)) n.delete(id); else n.add(id); return n; });

  const reuseAsset = async (a: ImageAsset) => {
    const refIds: string[] = a.meta?.reference_ids || [];
    const refs = (await Promise.all(refIds.map((id) => api.get<Asset>(`/api/assets/${id}`).catch(() => null)))).filter(Boolean) as Asset[];
    setSeed({ nonce: Date.now(), state: { prompt: a.meta?.brief ?? a.prompt ?? '', refs, productId: a.product_id || null, projectId: a.project_id || null, mode: a.meta?.mode === 'anything' || a.meta?.type === 'image' ? 'anything' : 'ads', ratios: [toUiRatio(a.meta?.ratio || a.meta?.aspect_ratio)], model: a.meta?.model, safeZones: !!a.meta?.safe_zones } });
  };
  const reuseJob = async (j: Pending) => {
    const refs = (await Promise.all((j.input?.reference_ids || []).map((id: string) => api.get<Asset>(`/api/assets/${id}`).catch(() => null)))).filter(Boolean) as Asset[];
    setSeed({ nonce: Date.now(), state: { prompt: j.input?.prompt || '', refs, productId: j.input?.product_id || null, projectId: j.input?.project_id || null, ratios: [toUiRatio(j.input?.aspect_ratio)], model: j.model, mode: j.input?.meta?.mode === 'anything' ? 'anything' : 'ads' } });
  };

  const onSubmit = async (s: ComposerState) => {
    const body = {
      prompt: s.prompt.trim(), mode: s.mode, product_id: s.productId, reference_ids: s.refs.map((r) => r.id), ratios: s.ratios.map(toApiRatio),
      variations: s.variations, model: s.model, project_id: s.projectId, safe_zones: s.safeZones, research: s.research,
    };
    if (agent) {
      // The Agent is open: hand the request to it so the user watches Loopy plan and render.
      const content = s.prompt.trim() || `Make ${s.variations} static ads for ${products.find((p) => p.id === s.productId)?.name || 'our product'}.`;
      setAgentReq({
        nonce: Date.now(), text: content, tool: 'static_ad_generator',
        toolOptions: { variations: body.variations, ratios: body.ratios, product_id: body.product_id, project_id: body.project_id, model: body.model, mode: body.mode, safe_zones: body.safe_zones, research: body.research, reference_ids: body.reference_ids },
        attachments: s.refs.map((a) => ({ asset_id: a.id, name: a.title, kind: a.kind, url: a.url })),
      });
      return;
    }
    if (tab !== 'all') setTab('all');
    // Planning runs server-side (the request lasts until planning ends); the gallery shows placeholders through
    // live job events. If it fails, the prompt goes back into the composer unless something new was typed.
    api.post('/api/images/generate', body).then(load).catch((e) => {
      toast(e.message, 'error'); load();
      setSeed({ nonce: Date.now(), state: { prompt: s.prompt }, onlyIfEmpty: true });
    });
    setTimeout(load, 400);
  };

  // Bulk actions.
  const selIds = [...selected];
  const bulk = async (fn: (id: string) => Promise<unknown>, done: string) => {
    try { await Promise.all(selIds.map(fn)); toast(done); setSelected(new Set()); load(); } catch (e: any) { toast(e.message, 'error'); }
  };
  const zipSel = async () => {
    try { await api.download('/api/assets/zip', { ids: selIds, include_copy: true, name: 'loopy-studio-statics' }, 'loopy-studio-statics.zip'); } catch (e: any) { toast(e.message, 'error'); }
  };

  const filterCount = Object.values(filters).filter(Boolean).length;
  const rowH = ZOOMS[zoom];
  // Tile titles read in sentence case; brand and product names keep their capitals.
  const keepWords = nameWords([brand?.name, ...brands.map((b) => b.name), ...products.map((p) => p.name)]);
  const tileTitle = (t?: string | null) => sentenceCase(t, keepWords);

  return (
    <div className="relative h-full flex flex-col">
      <PageHeader icon={<ImageIcon className="h-[18px] w-[18px]" />} title="Images">
        <button aria-pressed={agent} onClick={() => setAgent((a) => !a)} title="Plan and make ads in a chat with Loopy"
          className={cx('h-9 px-3.5 rounded-full inline-flex items-center gap-2 text-[13px] font-medium whitespace-nowrap transition-colors', agent ? 'bg-btn text-on-btn' : 'bg-pill text-ink hover:bg-n-250')}>
          <Bot className="h-4 w-4" />Ask Loopy
        </button>
      </PageHeader>

      <div className="flex flex-wrap items-center gap-2 px-4 md:px-10 pb-3">
        <div role="radiogroup" aria-label="Image generation filters"><Segmented value={tab} onChange={setTab} options={[
          { value: 'all', label: 'All', icon: <LayoutGrid className="h-3.5 w-3.5" /> },
          { value: 'saved', label: 'Saved', icon: <Heart className="h-3.5 w-3.5" /> },
          { value: 'meta', label: 'Meta', icon: <InfinityIcon className="h-3.5 w-3.5" /> },
        ]} /></div>
        <div className="inline-flex items-center rounded-[10px] bg-pill p-[3px]">
          <button aria-label="Zoom out (smaller tiles)" disabled={zoom === 0} onClick={() => setZoom((z) => z - 1)} className="h-8 w-8 rounded-[8px] flex items-center justify-center text-n-750 hover:bg-surface/70 disabled:opacity-35"><ZoomOut className="h-4 w-4" /></button>
          <button aria-label="Zoom in (bigger tiles)" disabled={zoom === ZOOMS.length - 1} onClick={() => setZoom((z) => z + 1)} className="h-8 w-8 rounded-[8px] flex items-center justify-center text-n-750 hover:bg-surface/70 disabled:opacity-35"><ZoomIn className="h-4 w-4" /></button>
        </div>
        <Popover width={280} trigger={({ toggle, open }) => (
          <button aria-label="Filter statics" aria-pressed={open || filterCount > 0} onClick={toggle} className={cx('h-[38px] px-3 rounded-[10px] inline-flex items-center gap-1.5 text-[13px] font-medium', open || filterCount ? 'bg-n-250' : 'bg-pill hover:bg-n-250')}>
            <ListFilter className="h-4 w-4" />Filter{filterCount > 0 && <span className="ml-0.5 h-5 min-w-5 px-1 rounded-full bg-btn text-on-btn text-[11px] flex items-center justify-center">{filterCount}</span>}
          </button>
        )}>
          <FilterMenu filters={filters} setFilters={setFilters} products={products} projects={projects} models={catalog?.image || []} />
        </Popover>
        {filterCount > 0 && <button onClick={() => setFilters({})} className="text-[12.5px] text-mute hover:text-ink">Clear filters</button>}
      </div>

      {selected.size > 0 && (
        <div className="mx-10 mb-3 flex items-center gap-2 rounded-[14px] bg-btn text-on-btn pl-4 pr-2 h-12 shadow-pop">
          <span className="text-[13px] font-medium">{selected.size} selected</span>
          <button onClick={() => setSelected(new Set(assets.map((a) => a.id)))} className="text-[12.5px] text-on-btn/70 hover:text-on-btn ml-1">Select all</button>
          <div className="ml-auto flex items-center gap-1.5">
            <BulkBtn icon={<Download className="h-4 w-4" />} onClick={zipSel}>Download ZIP</BulkBtn>
            <BulkBtn icon={<Heart className="h-4 w-4" />} onClick={() => bulk((id) => api.patch(`/api/assets/${id}`, { saved: 1 }), 'Saved')}>Save</BulkBtn>
            <BulkBtn icon={<Archive className="h-4 w-4" />} onClick={() => bulk((id) => api.patch(`/api/assets/${id}`, { meta: { archived: true } }), 'Archived')}>Archive</BulkBtn>
            <button onClick={() => nav(`/launch?assets=${selIds.join(',')}`)} className="h-9 px-3.5 rounded-full bg-surface text-ink text-[13px] font-medium inline-flex items-center gap-1.5 hover:bg-n-100"><Rocket className="h-4 w-4" />Launch</button>
            <button aria-label="Clear selection" onClick={() => setSelected(new Set())} className="h-9 w-9 rounded-full hover:bg-on-btn/15 flex items-center justify-center"><X className="h-4 w-4" /></button>
          </div>
        </div>
      )}

      <div className="flex-1 min-h-0 overflow-y-auto px-4 md:px-10 pt-1 pb-[300px]">
        {tab === 'meta' ? (
          <Empty icon={<InfinityIcon className="h-5 w-5" />} title="Connect Meta to see your live ads" action={<Link to="/connectors" className="inline-flex items-center justify-center h-9 px-4 rounded-[10px] text-sm font-medium bg-btn text-on-btn hover:bg-btn-hover">Go to Connectors</Link>}>
            Your running Meta ads and their results will show here next to your statics.
          </Empty>
        ) : !data ? (
          <div className="py-24 flex justify-center text-mute"><Spinner className="h-5 w-5" /></div>
        ) : items.length === 0 ? (
          <Empty icon={<ImageIcon className="h-5 w-5" />} title={tab === 'saved' ? 'No saved images yet' : filterCount ? 'Nothing matches these filters' : 'No images yet'}>
            {tab === 'saved' ? 'Tap the heart on an ad to keep it here.' : 'Describe the static ads you want below and press Generate. Loopy plans each concept from your product facts and reviews.'}
          </Empty>
        ) : (
          <DateSections items={items} rowHeight={rowH} itemKey={(i) => i.key}
            aspect={(i) => i.asset ? aspectOf(null, i.asset.width, i.asset.height) : aspectOf(i.pending?.input?.aspect_ratio === 'auto' ? '1:1' : i.pending?.input?.aspect_ratio)}
            renderItem={(i, size) => {
              if (i.pending) {
                const j = i.pending;
                return (
                  <PendingTile size={size} status={j.status} error={j.error} prompt={j.input?.title ? tileTitle(j.input.title) : j.input?.prompt || 'Static ad'}
                    label={j.status === 'planning' ? 'Planning concepts' : j.status === 'queued' ? 'Queued' : 'Generating image'}
                    onRetry={j.status === 'failed' ? () => api.post(`/api/jobs/${j.id}/retry`).then(() => api.post(`/api/images/jobs/${j.id}/dismiss`)).then(load).catch((e) => toast(e.message, 'error')) : undefined}
                    onReuse={j.status === 'failed' ? () => reuseJob(j) : undefined}
                    onDismiss={j.status === 'failed' ? () => api.post(`/api/images/jobs/${j.id}/dismiss`).then(load) : undefined} />
                );
              }
              const a = i.asset!;
              const title = tileTitle(a.title) || 'Untitled';
              const proj = projectName(a.project_id);
              return (
                <MediaTile size={size} src={a.thumb ? `${a.thumb}?w=${Math.min(1600, Math.ceil(size.width * 2 / 200) * 200)}` : a.url} title={title}
                  brandId={a.brand_id}
                  sub={proj ? `Project: ${proj}` : a.meta?.ratio || ''}
                  badge={a.meta?.compliance?.status ? <ComplianceBadge status={a.meta.compliance.status} compact /> : undefined}
                  selected={selected.has(a.id)} selecting={selected.size > 0} saved={!!a.saved}
                  onOpen={() => setOpen(a.id)} onSelect={() => toggleSel(a.id)}
                  onSave={() => api.patch<ImageAsset>(`/api/assets/${a.id}`, { saved: a.saved ? 0 : 1 }).then(patchLocal).catch((e) => toast(e.message, 'error'))}
                  onReuse={() => reuseAsset(a)}
                  menu={(close) => (
                    <>
                      <MenuItem icon={<Download className="h-4 w-4" />} onClick={() => { close(); downloadUrl(`/api/images/${a.id}/download.jpg`, ''); }}>Download</MenuItem>
                      <MenuItem icon={<Copy className="h-4 w-4" />} onClick={() => { close(); navigator.clipboard.writeText(a.prompt || '').then(() => toast('Prompt copied')); }}>Copy prompt</MenuItem>
                      <MenuItem icon={<Archive className="h-4 w-4" />} onClick={() => { close(); api.patch(`/api/assets/${a.id}`, { meta: { archived: true } }).then(() => { toast('Archived'); load(); }); }}>Archive</MenuItem>
                      <MenuSep />
                      <MenuItem danger icon={<Trash2 className="h-4 w-4" />} onClick={() => { close(); if (confirm(`Delete "${title}"? This can't be undone.`)) api.del(`/api/assets/${a.id}`).then(load); }}>Delete</MenuItem>
                    </>
                  )} />
              );
            }} />
        )}
      </div>

      <div className="pointer-events-none absolute inset-x-0 bottom-0 h-40 bg-gradient-to-t from-surface via-surface/80 to-transparent" />
      <div className="absolute inset-x-0 bottom-5 flex justify-center px-3 md:px-6">
        <div className="w-full max-w-[1015px]">
          <ImageComposer seed={seed} onSubmit={onSubmit} agent={agent} />
        </div>
      </div>

      <ImagesAgent open={agent} onClose={() => setAgent(false)} request={agentReq} productId={filters.product_id || firstProduct(products)?.id} />

      {viewing && (
        <MediaViewer src={viewing.url} alt={viewing.title} onClose={() => setOpen(null)}
          onPrev={openIdx > 0 ? () => setOpen(assets[openIdx - 1].id) : undefined}
          onNext={openIdx >= 0 && openIdx < assets.length - 1 ? () => setOpen(assets[openIdx + 1].id) : undefined}
          panel={<ImagePanel asset={viewing} onChange={(a) => { patchLocal(a); if (single?.id === a.id) setSingle(a); }}
            onArchived={() => { const next = assets[openIdx + 1] || assets[openIdx - 1]; setOpen(next && next.id !== viewing.id ? next.id : null); load(); }} />} />
      )}
    </div>
  );
}

function BulkBtn({ icon, children, onClick }: { icon: React.ReactNode; children: React.ReactNode; onClick: () => void }) {
  return <button onClick={onClick} className="h-9 px-3 rounded-full hover:bg-on-btn/15 text-[13px] font-medium inline-flex items-center gap-1.5">{icon}{children}</button>;
}

const FILTER_SECTIONS: { key: keyof Filters; label: string }[] = [
  { key: 'owner', label: 'Owner' }, { key: 'product_id', label: 'Product' }, { key: 'project_id', label: 'Project' },
  { key: 'type', label: 'Type' }, { key: 'ratio', label: 'Aspect ratio' }, { key: 'model', label: 'Model' },
];

function FilterMenu({ filters, setFilters, products, projects, models }: { filters: Filters; setFilters: (f: Filters) => void; products: { id: string; name: string }[]; projects: { id: string; name: string }[]; models: { id: string; label: string }[] }) {
  const [openKey, setOpenKey] = useState<keyof Filters | null>(null);
  const pick = (k: keyof Filters, v?: string) => setFilters({ ...filters, [k]: filters[k] === v ? undefined : v });
  const options: Record<string, { v: string; label: string }[]> = {
    owner: [{ v: 'me', label: 'Me' }, { v: 'agent', label: 'Loopy (agent)' }],
    product_id: products.map((p) => ({ v: p.id, label: p.name })),
    project_id: projects.map((p) => ({ v: p.id, label: p.name })),
    type: [{ v: 'ad', label: 'Ads' }, { v: 'image', label: 'Images' }],
    ratio: ALL_RATIOS.map((r) => ({ v: toApiRatio(r), label: r })),
    model: models.map((m) => ({ v: m.id, label: m.label })),
  };
  const valueLabel = (k: keyof Filters) => options[k].find((o) => o.v === filters[k])?.label;
  return (
    <div role="menu" aria-label="Filter statics">
      {FILTER_SECTIONS.map(({ key, label }) => {
        const open = openKey === key;
        const opts = options[key];
        return (
          <div key={key}>
            <button role="menuitem" aria-expanded={open} onClick={() => setOpenKey(open ? null : key)} className={cx('w-full flex items-center gap-2 rounded-[10px] px-2.5 py-2 text-left text-sm hover:bg-n-75', open && 'bg-n-75')}>
              <span className="flex-1">{label}</span>
              {filters[key] && <span className="max-w-[120px] truncate text-[12px] text-mute">{valueLabel(key)}</span>}
              <ChevronRight className={cx('h-3.5 w-3.5 text-mute transition-transform', open && 'rotate-90')} />
            </button>
            {open && (
              key === 'ratio' ? (
                <div className="flex flex-wrap gap-1 px-2.5 pb-2 pt-1">
                  {opts.map((o) => { const on = filters.ratio === o.v; return <button key={o.v} onClick={() => pick('ratio', o.v)} className={cx('h-7 px-2.5 rounded-full text-[12px] font-medium', on ? 'bg-btn text-on-btn' : 'bg-pill hover:bg-n-250')}>{o.label}</button>; })}
                </div>
              ) : (
                <div className="pl-2 pb-1">
                  {opts.length === 0 && <div className="px-2.5 py-1.5 text-[12.5px] text-mute">None yet</div>}
                  {opts.map((o) => <MenuItem key={o.v} active={filters[key] === o.v} onClick={() => pick(key, o.v)} hint={filters[key] === o.v ? <Check className="h-3.5 w-3.5" /> : undefined}><span className="truncate block">{o.label}</span></MenuItem>)}
                </div>
              )
            )}
          </div>
        );
      })}
      {Object.values(filters).some(Boolean) && <><MenuSep /><MenuItem icon={<X className="h-4 w-4" />} onClick={() => setFilters({})}>Clear filters</MenuItem></>}
    </div>
  );
}
