// /director: Director. Plan a multi-shot video (optionally Remake/Clone a reference),
// review and edit the shot plan, render shots + voiceover, assemble. Kit view for people/places/props.
import { useCallback, useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Clapperboard, LayoutGrid, Heart, User, Users, ZoomIn, ZoomOut, Check, ArrowDownUp } from 'lucide-react';
import { api } from '../lib/api';
import { useStore, useLive } from '../lib/store';
import { PageHeader, Segmented, Popover, MenuItem, Empty, Spinner, cx } from '../components/ui';
import { Minutes, Pill } from '../components/video/shared';
import { DirectorComposer, DirectorOptions, DirectorState } from '../components/video/DirectorComposer';
import { PlanCard, Project } from '../components/video/PlanCard';
import { VideoTile, ZOOM_HEIGHTS, DayGroups } from '../components/video/VideoTiles';
import { VideoModal } from '../components/video/VideoModal';
import { KitView } from '../components/video/KitView';

type F = { product?: string; style?: string; format?: string; duration?: string; ratio?: string };
const DURATIONS: Record<string, [number, number]> = { 'Under 15s': [0, 15], '15–30s': [15, 30], '30–60s': [30, 60], 'Over 60s': [60, 1e9] };

export default function Director() {
  const { products, toast, on } = useStore();
  const [params, setParams] = useSearchParams();
  const view = params.get('view') === 'library' ? 'kit' : 'director';
  const [show, setShow] = useState<'all' | 'saved'>('all');
  const [zoom, setZoom] = useState(1);
  const [sort, setSort] = useState<'newest' | 'oldest'>('newest');
  const [f, setF] = useState<F>({});
  const [options, setOptions] = useState<DirectorOptions & { minutes?: Minutes } | null>(null);
  const [projects, setProjects] = useState<Project[] | null>(null);
  const [minutes, setMinutes] = useState<Minutes | null>(null);
  const [busy, setBusy] = useState(false);
  const [openFinal, setOpenFinal] = useState<string | null>(null);

  useEffect(() => { document.title = 'Director | Loopy Studio'; }, []);
  useEffect(() => { api.get('/api/director/options').then((o) => { setOptions(o); setMinutes(o.minutes); }).catch(() => {}); }, []);
  const load = useCallback(() => api.get<{ projects: Project[]; minutes: Minutes }>(`/api/director/projects?show=${show}`).then((r) => { setProjects(r.projects); setMinutes(r.minutes); }).catch((e) => toast(e.message, 'error')), [show, toast]);
  useEffect(() => { load(); }, [load]);
  useLive(['job'], load, [load]);
  useEffect(() => on('notify', (d) => { if (d?.type === 'director') load(); }), [on, load]);

  const send = async (s: DirectorState) => {
    setBusy(true);
    try {
      await api.post('/api/director/plan', {
        prompt: s.prompt, product_id: s.product_id, references: s.refs.map((r) => r.id),
        trace_url: s.trace?.url, trace_asset_id: s.trace?.asset?.id, clone_url: s.clone?.url, clone_asset_id: s.clone?.asset?.id,
        format: s.format, format_custom: s.format === 'New' ? s.format_custom : undefined, styles: s.styles, style_custom: s.styles.includes('New') ? s.style_custom : undefined,
        era: s.era, modifiers: s.modifiers, language: s.modifiers.language, aspect_ratio: s.aspect_ratio, resolution: s.resolution, model: s.model, version: s.version, quantity: s.quantity,
      });
      load();
    } catch (e: any) { toast(e.message, 'error'); throw e; } finally { setBusy(false); }
  };

  const inProgress = (projects || []).filter((p) => p.status !== 'done');
  const done = useMemo(() => {
    let list = (projects || []).filter((p) => p.status === 'done' && p.final);
    if (show === 'saved') list = list.filter((p) => p.final?.saved || p.saved);
    if (f.product) list = list.filter((p) => p.input?.product_id === f.product);
    if (f.style) { const st = f.style; list = list.filter((p) => (p.input?.styles || [p.input?.style]).includes(st) || !!p.plan?.options?.styles?.includes(st)); }
    if (f.format) list = list.filter((p) => p.input?.format === f.format || p.plan?.options?.format === f.format);
    if (f.ratio) list = list.filter((p) => (p.input?.aspect_ratio || 'Adaptive') === f.ratio);
    if (f.duration) { const [a, b] = DURATIONS[f.duration]; list = list.filter((p) => (p.final?.duration || 0) >= a && (p.final?.duration || 0) < b); }
    list = list.map((p) => ({ ...p, created_at: p.updated_at || p.created_at }));
    return sort === 'oldest' ? list.reverse() : list;
  }, [projects, show, f, sort]);
  const finals = done.map((p) => ({ id: p.final.id, created_at: p.created_at, asset: { ...p.final, title: p.title } }));

  const FilterPop = ({ k, label, values }: { k: keyof F; label: string; values: { v: string; l: string }[] }) => (
    <Popover width={220} trigger={({ toggle }) => <Pill aria-label={`${label} Filters`} onClick={toggle} active={!!f[k]} small>{f[k] ? values.find((x) => x.v === f[k])?.l || f[k] : label}</Pill>}>
      {(close) => <>
        <MenuItem active={!f[k]} onClick={() => { setF({ ...f, [k]: undefined }); close(); }}>Any {label.toLowerCase()}</MenuItem>
        {values.map((x) => <MenuItem key={x.v} active={f[k] === x.v} hint={f[k] === x.v ? <Check className="h-4 w-4" /> : undefined} onClick={() => { setF({ ...f, [k]: x.v }); close(); }}>{x.l}</MenuItem>)}
      </>}
    </Popover>
  );

  return (
    <div className="relative h-full flex flex-col">
      <PageHeader icon={<Clapperboard className="h-[18px] w-[18px]" />} title="Director" />
      <div className="flex items-center gap-2 px-4 md:px-10 pb-3 flex-wrap">
        <Segmented value={view} onChange={(v) => setParams(v === 'kit' ? { view: 'library' } : {})} options={[{ value: 'director', label: 'Plans' }, { value: 'kit', label: 'Kit' }]} />
        {view === 'director' && (
          <>
            <Segmented value={show} onChange={setShow} options={[{ value: 'all', label: 'All', icon: <LayoutGrid className="h-3.5 w-3.5" /> }, { value: 'saved', label: 'Saved', icon: <Heart className="h-3.5 w-3.5" /> }]} />
            <FilterPop k="product" label="Product" values={products.map((p) => ({ v: p.id, l: p.name }))} />
            <FilterPop k="style" label="Style" values={(options?.styles || []).filter((s) => s.key !== 'new').map((s) => ({ v: s.label, l: s.label }))} />
            <FilterPop k="format" label="Format" values={(options?.formats || []).filter((s) => s.key !== 'new').map((s) => ({ v: s.label, l: s.label }))} />
            <FilterPop k="duration" label="Duration" values={Object.keys(DURATIONS).map((s) => ({ v: s, l: s }))} />
            <FilterPop k="ratio" label="Aspect ratio" values={(options?.aspect_ratios || []).map((s) => ({ v: s, l: s }))} />
            <Popover width={180} trigger={({ toggle }) => <Pill aria-label={`Sort: ${sort === 'newest' ? 'Newest' : 'Oldest'}`} onClick={toggle} small icon={<ArrowDownUp className="h-3.5 w-3.5" />}>{sort === 'newest' ? 'Newest' : 'Oldest'}</Pill>}>
              {(close) => <><MenuItem active={sort === 'newest'} onClick={() => { setSort('newest'); close(); }}>Newest</MenuItem><MenuItem active={sort === 'oldest'} onClick={() => { setSort('oldest'); close(); }}>Oldest</MenuItem></>}
            </Popover>
            <div className="inline-flex items-center rounded-[10px] bg-pill p-[3px]" role="group" aria-label="Tile zoom">
              <button aria-label="Zoom out (smaller tiles)" disabled={zoom === 0} onClick={() => setZoom(zoom - 1)} className="h-8 w-8 rounded-[8px] hover:bg-surface/70 flex items-center justify-center disabled:opacity-30"><ZoomOut className="h-4 w-4" /></button>
              <button aria-label="Zoom in (bigger tiles)" disabled={zoom === 3} onClick={() => setZoom(zoom + 1)} className="h-8 w-8 rounded-[8px] hover:bg-surface/70 flex items-center justify-center disabled:opacity-30"><ZoomIn className="h-4 w-4" /></button>
            </div>
          </>
        )}
      </div>

      {view === 'kit' ? (
        <div className="flex-1 overflow-y-auto px-4 md:px-10 pb-16"><KitView /></div>
      ) : (
        <>
          <div className="flex-1 overflow-y-auto px-4 md:px-10 pb-[260px]">
            {!projects ? <div className="py-24 flex justify-center"><Spinner className="h-5 w-5" /></div> : (
              <>
                {inProgress.length > 0 && (
                  <section className="mb-8 space-y-3 max-w-[1015px]">
                    {inProgress.map((p) => <PlanCard key={p.id} p={p} options={options} onChanged={load} onOpenFinal={setOpenFinal} />)}
                  </section>
                )}
                {finals.length === 0 && inProgress.length === 0 ? (
                  <Empty icon={<Clapperboard className="h-5 w-5" />} title="No videos yet">Describe a video below, or remake one you like. You check the script and shots before anything renders.</Empty>
                ) : finals.length > 0 && (
                  <DayGroups items={finals} render={(it) => (
                    <VideoTile key={it.id} a={it.asset} height={ZOOM_HEIGHTS[zoom]} label={it.asset.title} onOpen={() => setOpenFinal(it.id)}
                      onSave={() => api.patch(`/api/assets/${it.id}`, { saved: it.asset.saved ? 0 : 1 }).then(load)} />
                  )} />
                )}
                {done.length > 0 && (
                  <details className="mt-8 max-w-[1015px]">
                    <summary className="cursor-pointer text-[13px] font-semibold text-n-750">Plans for finished videos ({done.length})</summary>
                    <div className="mt-3 space-y-3">{done.map((p) => <PlanCard key={p.id} p={p} options={options} onChanged={load} onOpenFinal={setOpenFinal} />)}</div>
                  </details>
                )}
              </>
            )}
          </div>
          <div className="absolute inset-x-0 bottom-0 px-4 md:px-10 pb-5 pt-10 bg-gradient-to-t from-surface via-surface/95 to-transparent pointer-events-none">
            <div className={cx('mx-auto max-w-[1015px] pointer-events-auto')}>
              <DirectorComposer options={options} onSend={send} busy={busy} />
            </div>
          </div>
        </>
      )}
      {openFinal && <VideoModal items={finals.length && finals.some((x) => x.id === openFinal) ? finals : [{ id: openFinal }]} openId={openFinal} onNavigate={setOpenFinal} onClose={() => setOpenFinal(null)} onReuse={() => {}} onChanged={load} />}
    </div>
  );
}
