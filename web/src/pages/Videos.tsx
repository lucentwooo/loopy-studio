// /videos: quick video generation. Videos (generated) and Library (all video files incl. uploads),
// dictionary, minutes pill, gallery with generating tiles, bottom composer, detail modal (?open=<id>).
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams, useNavigate } from 'react-router-dom';
import { Clapperboard, LayoutGrid, Heart, User, ZoomIn, ZoomOut, ListFilter, BookA, Upload, Download, Archive, X, Pencil, Copy, Check, Lightbulb } from 'lucide-react';
import { api, Asset } from '../lib/api';
import { useStore, useLive } from '../lib/store';
import { PageHeader, Segmented, Popover, MenuItem, MenuLabel, MenuSep, Empty, Spinner, cx } from '../components/ui';
import { VideoAsset, VideoJob, Minutes, Pill, useOnce } from '../components/video/shared';
import { VideoTile, GeneratingTile, DayGroups, ZOOM_HEIGHTS } from '../components/video/VideoTiles';
import { VideoComposer, VideoComposerState } from '../components/video/VideoComposer';
import { VideoModal } from '../components/video/VideoModal';
import { DictionaryModal } from '../components/video/DictionaryModal';

type Data = { pending: VideoJob[]; failed: VideoJob[]; assets: VideoAsset[]; minutes: Minutes };
type Filters = { ratio?: string; model?: string; product_id?: string };
type Row = { id: string; created_at: string; job?: VideoJob; asset?: VideoAsset };

export default function Videos() {
  const { products, catalog, toast } = useStore();
  const nav = useNavigate();
  const [params, setParams] = useSearchParams();
  const [view, setView] = useState<'videos' | 'library'>(params.get('view') === 'library' ? 'library' : 'videos');
  const [show, setShow] = useState<'all' | 'saved' | 'mine'>('all');
  const [zoom, setZoom] = useState(() => Math.min(3, Math.max(0, Number(localStorage.getItem('lb.videos.zoom') ?? 1))));
  const [filters, setFilters] = useState<Filters>({});
  const [data, setData] = useState<Data | null>(null);
  const [busy, setBusy] = useState(false);
  const [seed, setSeed] = useState<Partial<VideoComposerState> | null>(null);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [dict, setDict] = useState(false);
  const [tipSeen, markTip] = useOnce('lb.videos.tip.duration');
  const [tip, setTip] = useState(false);
  const [dismissed, setDismissed] = useState<Set<string>>(new Set());
  const [uploading, setUploading] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  const openId = params.get('open');

  useEffect(() => { document.title = 'Videos | Loopy Studio'; }, []);
  useEffect(() => { localStorage.setItem('lb.videos.zoom', String(zoom)); }, [zoom]);

  const load = useCallback(() => {
    const q = new URLSearchParams({ view, show });
    api.get<Data>(`/api/videos?${q}`).then(setData).catch((e) => toast(e.message, 'error'));
  }, [view, show, toast]);
  useEffect(() => { setData(null); load(); }, [load]);
  useLive(['job', 'asset'], load, [load]);

  const rows: Row[] = useMemo(() => {
    if (!data) return [];
    const pass = (a: { meta?: any; input?: any; product_id?: string }) => {
      const ratio = a.meta?.aspect_ratio || a.input?.aspect_ratio;
      const model = a.meta?.model || (a as any).model;
      if (filters.ratio && ratio !== filters.ratio) return false;
      if (filters.model && model !== filters.model) return false;
      if (filters.product_id && (a.product_id || a.input?.product_id) !== filters.product_id) return false;
      return true;
    };
    const jobs = [...data.pending, ...data.failed.filter((j) => !dismissed.has(j.id))].filter((j) => pass({ input: j.input, ...(j as any) }));
    return [
      ...jobs.map((j) => ({ id: j.id, created_at: j.created_at, job: j })),
      ...data.assets.filter((a) => pass(a)).map((a) => ({ id: a.id, created_at: a.created_at, asset: a })),
    ].sort((a, b) => b.created_at.localeCompare(a.created_at));
  }, [data, filters, dismissed]);

  const generate = async (s: VideoComposerState) => {
    setBusy(true);
    try {
      await api.post('/api/videos/generate', {
        prompt: s.prompt, product_id: s.product_id, reference_ids: s.refs.map((r) => r.id), aspect_ratio: s.aspect_ratio, duration: s.duration, auto: s.auto,
        style: s.style, format: s.format, model: s.model, resolution: s.resolution, count: s.count, language: s.language, settings: s.settings, mode: s.ad ? 'ad' : undefined, request_id: `ui_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
      });
      if (view !== 'videos') setView('videos');
      load();
      if (!tipSeen) setTip(true);
    } catch (e: any) { toast(e.message, 'error'); throw e; } finally { setBusy(false); }
  };

  const reuse = (src: { prompt?: string; meta?: any; input?: any }) => {
    const m = src.meta || src.input?.meta || {};
    const i = src.input || {};
    setSeed({
      prompt: m.user_prompt || src.prompt || i.prompt || '', aspect_ratio: m.aspect_choice || m.aspect_ratio || i.aspect_ratio || '9:16', duration: m.duration || i.duration || 15, auto: !!m.auto,
      ad: m.mode === 'ad', style: m.style || 'None', format: m.format || 'None', model: m.model === 'ad-cut' ? 'seedance-2' : (m.model || i.model || 'seedance-2'), resolution: m.resolution || i.resolution || '720p',
      ...(m.language ? { language: m.language } : {}), ...(m.settings ? { settings: m.settings } : i.sound === false ? { settings: { promptmax: true, voices: false, better_pacing: false } } : {}),
    });
    setView('videos');
  };

  const open = (id: string | null) => { const p = new URLSearchParams(params); if (id) p.set('open', id); else p.delete('open'); setParams(p, { replace: !id }); };
  const toggleSel = (id: string) => setSelected((s) => { const n = new Set(s); if (n.has(id)) n.delete(id); else n.add(id); return n; });
  const saveToggle = (a: VideoAsset) => api.patch(`/api/assets/${a.id}`, { saved: a.saved ? 0 : 1 }).then(load).catch((e) => toast(e.message, 'error'));
  const upload = async (files: FileList | null) => {
    if (!files?.length) return;
    setUploading(true);
    try { for (const f of Array.from(files)) await api.upload(f, { role: 'upload' }); toast(`Uploaded ${files.length} video${files.length > 1 ? 's' : ''}`); load(); }
    catch (e: any) { toast(e.message, 'error'); } finally { setUploading(false); }
  };
  const height = ZOOM_HEIGHTS[zoom];
  const filterCount = Object.values(filters).filter(Boolean).length;
  const models = catalog?.video || [];

  return (
    <div className="relative h-full flex flex-col">
      <PageHeader icon={<Clapperboard className="h-[18px] w-[18px]" />} title="Videos">
        <Pill icon={<BookA className="h-4 w-4" />} onClick={() => setDict(true)}>Dictionary</Pill>
      </PageHeader>

      <div className="flex items-center gap-2 px-4 md:px-10 pb-3 flex-wrap">
        <Segmented value={view} onChange={(v) => { setView(v); setSelected(new Set()); }} options={[{ value: 'videos', label: 'Videos' }, { value: 'library', label: 'Library' }]} />
        <Segmented value={show} onChange={setShow} options={[{ value: 'all', label: 'All', icon: <LayoutGrid className="h-3.5 w-3.5" /> }, { value: 'saved', label: 'Saved', icon: <Heart className="h-3.5 w-3.5" /> }, { value: 'mine', label: 'Mine', icon: <User className="h-3.5 w-3.5" /> }]} />
        <div className="inline-flex items-center rounded-[10px] bg-pill p-[3px]">
          <button aria-label="Zoom out (smaller tiles)" disabled={zoom === 0} onClick={() => setZoom(zoom - 1)} className="h-8 w-8 rounded-[8px] hover:bg-surface/70 flex items-center justify-center disabled:opacity-30"><ZoomOut className="h-4 w-4" /></button>
          <button aria-label="Zoom in (bigger tiles)" disabled={zoom === 3} onClick={() => setZoom(zoom + 1)} className="h-8 w-8 rounded-[8px] hover:bg-surface/70 flex items-center justify-center disabled:opacity-30"><ZoomIn className="h-4 w-4" /></button>
        </div>
        <Popover width={250} trigger={({ toggle }) => <Pill aria-label="Filter videos" onClick={toggle} active={filterCount > 0} icon={<ListFilter className="h-4 w-4" />}>Filter{filterCount ? ` · ${filterCount}` : ''}</Pill>}>
          <MenuLabel>Aspect ratio</MenuLabel>
          <div className="flex flex-wrap gap-1 px-2 pb-1">
            {['9:16', '16:9', '1:1', '4:3', '3:4', '21:9', '4:5'].map((r) => <button key={r} onClick={() => setFilters((f) => ({ ...f, ratio: f.ratio === r ? undefined : r }))} className={cx('h-7 px-2.5 rounded-full text-[12px] font-medium', filters.ratio === r ? 'bg-btn text-on-btn' : 'bg-pill hover:bg-n-250')}>{r}</button>)}
          </div>
          <MenuSep />
          <MenuLabel>Model</MenuLabel>
          {models.map((m) => <MenuItem key={m.id} active={filters.model === m.id} hint={filters.model === m.id ? <Check className="h-4 w-4" /> : undefined} onClick={() => setFilters((f) => ({ ...f, model: f.model === m.id ? undefined : m.id }))}>{m.label}</MenuItem>)}
          {products.length > 0 && <><MenuSep /><MenuLabel>Product</MenuLabel>{products.map((p) => <MenuItem key={p.id} active={filters.product_id === p.id} onClick={() => setFilters((f) => ({ ...f, product_id: f.product_id === p.id ? undefined : p.id }))}>{p.name}</MenuItem>)}</>}
          {filterCount > 0 && <><MenuSep /><MenuItem icon={<X className="h-4 w-4" />} onClick={() => setFilters({})}>Clear filters</MenuItem></>}
        </Popover>
        {view === 'library' && (
          <>
            <input ref={fileRef} type="file" accept="video/*" multiple hidden onChange={(e) => { upload(e.target.files); e.target.value = ''; }} />
            <Pill icon={uploading ? <Spinner /> : <Upload className="h-4 w-4" />} onClick={() => fileRef.current?.click()}>Upload</Pill>
          </>
        )}
        {selected.size > 0 && (
          <div className="ml-auto flex items-center gap-1.5 rounded-full bg-btn text-on-btn pl-3 pr-1 h-9 text-[13px]">
            {selected.size} selected
            <button className="h-7 px-2.5 rounded-full hover:bg-on-btn/15 inline-flex items-center gap-1" onClick={() => api.download('/api/assets/zip', { ids: [...selected], name: 'videos' }, 'videos.zip').catch((e) => toast(e.message, 'error'))}><Download className="h-3.5 w-3.5" />Zip</button>
            <button className="h-7 px-2.5 rounded-full hover:bg-on-btn/15 inline-flex items-center gap-1" onClick={() => Promise.all([...selected].map((id) => api.patch(`/api/assets/${id}`, { meta: { archived: true } }))).then(() => { setSelected(new Set()); load(); })}><Archive className="h-3.5 w-3.5" />Archive</button>
            <button aria-label="Clear selection" className="h-7 w-7 rounded-full hover:bg-on-btn/15 flex items-center justify-center" onClick={() => setSelected(new Set())}><X className="h-4 w-4" /></button>
          </div>
        )}
      </div>

      <div className={cx('flex-1 overflow-y-auto px-4 md:px-10', view === 'videos' ? 'pb-[230px]' : 'pb-16')}>
        {!data ? <div className="py-24 flex justify-center text-mute"><Spinner className="h-5 w-5" /></div>
          : rows.length === 0 ? (
            <Empty icon={<Clapperboard className="h-5 w-5" />} title={view === 'library' ? 'No videos in your library' : show === 'saved' ? 'No saved videos' : 'No videos yet'}>
              {view === 'library' ? 'Upload a video to edit, caption or analyse it.' : 'Describe a video below. Pick a product so it looks exactly right.'}
            </Empty>
          ) : (
            <DayGroups items={rows} render={(r) => r.job ? (
              <GeneratingTile key={r.id} job={r.job} height={height} onOpen={() => open(r.id)} onDismiss={() => { setDismissed((d) => new Set(d).add(r.id)); if (r.job?.status === 'failed') api.post(`/api/videos/jobs/${r.id}/dismiss`, {}).catch(() => {}); }} />
            ) : (
              <VideoTile key={r.id} a={r.asset!} height={height} selected={selected.has(r.id)} selecting={selected.size > 0}
                onOpen={() => open(r.id)} onSelect={() => toggleSel(r.id)} onSave={() => saveToggle(r.asset!)} onReuse={r.asset!.role === 'generated' ? () => reuse(r.asset!) : undefined}
                menu={(close) => <>
                  <MenuItem icon={<Pencil className="h-4 w-4" />} onClick={() => { close(); nav(`/videos/${r.id}/edit`); }}>Edit</MenuItem>
                  <MenuItem icon={<Download className="h-4 w-4" />} onClick={() => { close(); window.location.href = `/api/videos/${r.id}/download`; }}>Download</MenuItem>
                  <MenuItem icon={<Copy className="h-4 w-4" />} onClick={() => { close(); navigator.clipboard.writeText(r.asset!.meta?.user_prompt || r.asset!.prompt || '').then(() => toast('Prompt copied')); }}>Copy prompt</MenuItem>
                  <MenuSep />
                  <MenuItem icon={<Archive className="h-4 w-4" />} onClick={() => { close(); api.patch(`/api/assets/${r.id}`, { meta: { archived: true } }).then(load); }}>Archive</MenuItem>
                </>} />
            )} />
          )}
      </div>

      {view === 'videos' && (
        <div className="absolute inset-x-0 bottom-0 px-4 md:px-10 pb-5 pt-10 bg-gradient-to-t from-surface via-surface/95 to-transparent pointer-events-none">
          <div className="mx-auto max-w-[1015px] pointer-events-auto">
            {tip && (
              <div role="status" className="mb-3 mx-auto max-w-[640px] rounded-[16px] bg-btn text-on-btn shadow-pop px-4 py-3 flex items-center gap-3">
                <Lightbulb className="h-4 w-4 shrink-0" />
                <span className="text-[13.5px] flex-1">Tip: Set Duration to Auto so the voice reads your script at natural speed.</span>
                <button className="h-8 px-3 rounded-full bg-surface text-ink text-[13px] font-medium" onClick={() => { markTip(); setTip(false); }}>Got it</button>
                <button className="h-8 px-3 rounded-full hover:bg-on-btn/15 text-[13px] font-medium" onClick={() => { markTip(); setTip(false); setSeed({ auto: true }); }}>Show me</button>
                <button className="h-8 px-2 rounded-full hover:bg-on-btn/15 text-[13px]" onClick={() => { markTip(); setTip(false); }}>Dismiss</button>
              </div>
            )}
            <VideoComposer seed={seed} onSubmit={generate} busy={busy} />
          </div>
        </div>
      )}

      {openId && rows.some((r) => r.id === openId) && (
        <VideoModal items={rows} openId={openId} onNavigate={(id) => open(id)} onClose={() => open(null)} onReuse={reuse} onChanged={load} />
      )}
      {openId && data && !rows.some((r) => r.id === openId) && <OpenById id={openId} onClose={() => open(null)} onReuse={reuse} onChanged={load} />}
      <DictionaryModal open={dict} onClose={() => setDict(false)} />
    </div>
  );
}

/** ?open=<assetId> for a video that is not in the current list (version, other view). */
function OpenById({ id, onClose, onReuse, onChanged }: { id: string; onClose: () => void; onReuse: (a: any) => void; onChanged: () => void }) {
  const [a, setA] = useState<Asset | null>(null);
  useEffect(() => { api.get<Asset>(`/api/assets/${id}`).then(setA).catch(() => onClose()); }, [id]); // eslint-disable-line
  if (!a) return null;
  return <VideoModal items={[{ id: a.id, asset: a }]} openId={a.id} onNavigate={() => {}} onClose={onClose} onReuse={onReuse} onChanged={onChanged} />;
}
