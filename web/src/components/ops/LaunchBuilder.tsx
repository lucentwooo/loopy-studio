// Launch draft editor: campaign settings, auto-split ad sets, per-ad copy, export ZIP + CSV, publish to Meta (paused).
import { useEffect, useRef, useState } from 'react';
import { Plus, Trash2, Download, Rocket, AlertTriangle, Info, ArrowLeft, ExternalLink, Copy, Video } from 'lucide-react';
import { api } from '../../lib/api';
import { useStore } from '../../lib/store';
import { Button, Input, Textarea, Spinner, cx } from '../ui';
import { Select, StatusPill, AssetPicker } from './common';

export type Ad = { asset_id: string; kind: 'image' | 'video'; aspect: string; thumb?: string | null; title?: string; name: string; primary_text: string; headline: string; description: string; cta: string; url: string };
export type Spec = { campaign: { name: string; objective: string; daily_budget: number; budget_level: 'adset' | 'campaign'; pixel_id?: string }; split: { mode: 'aspect' | 'per_n' | 'single'; n?: number }; targeting: { countries: string[]; age_min: number; age_max: number }; ads: Ad[] };
export type Launch = { id: string; name: string; status: string; spec: Spec; result?: any; updated_at: string; check?: { ok: boolean; errors: string[]; warnings: string[]; adsets: { key: string; ad_indexes: number[]; params: any }[] } };
export type MetaStatus = { connected: boolean; account?: any; ad_account_id?: string; page_id?: string | null };

const CTA_LABEL = (c: string) => c.toLowerCase().split('_').map((w) => w[0].toUpperCase() + w.slice(1)).join(' ');
const label = 'block text-[12px] font-medium text-n-700 mb-1';

export function LaunchBuilder({ id, meta, objectives, ctas, onBack, onOpen }: { id: string; meta: MetaStatus; objectives: { id: string; label: string }[]; ctas: string[]; onBack: () => void; onOpen: (id: string) => void }) {
  const { toast } = useStore();
  const [l, setL] = useState<Launch | null>(null);
  const [saving, setSaving] = useState(false);
  const [picker, setPicker] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [publishing, setPublishing] = useState(false);
  const timer = useRef<any>(null);
  const latest = useRef<Spec | null>(null);

  const load = () => api.get<Launch>(`/api/launches/${id}`).then(setL).catch((e) => toast(e.message, 'error'));
  useEffect(() => { load(); }, [id]); // eslint-disable-line react-hooks/exhaustive-deps
  // Poll while publishing.
  useEffect(() => {
    if (l?.status !== 'publishing') return;
    const t = setInterval(load, 2000);
    return () => clearInterval(t);
  }, [l?.status]); // eslint-disable-line react-hooks/exhaustive-deps

  const flush = async () => {
    clearTimeout(timer.current);
    if (!latest.current) return;
    const spec = latest.current;
    latest.current = null;
    setSaving(true);
    try { const r = await api.patch<Launch>(`/api/launches/${id}`, { spec }); setL((x) => (x ? { ...x, check: r.check, status: r.status, name: r.name } : r)); } catch (e: any) { toast(e.message, 'error'); } finally { setSaving(false); }
  };
  const edit = (fn: (s: Spec) => Spec) => {
    setL((x) => {
      if (!x) return x;
      const spec = fn(structuredClone(x.spec));
      latest.current = spec;
      clearTimeout(timer.current);
      timer.current = setTimeout(flush, 600);
      return { ...x, spec };
    });
  };
  useEffect(() => () => { if (latest.current) flush(); }, []); // eslint-disable-line react-hooks/exhaustive-deps

  if (!l) return <div className="py-24 flex justify-center"><Spinner className="h-5 w-5 text-mute" /></div>;
  const s = l.spec;
  const locked = l.status === 'publishing' || l.status === 'published';
  const setAd = (i: number, p: Partial<Ad>) => edit((x) => { x.ads[i] = { ...x.ads[i], ...p }; return x; });
  const addAssets = async (ids: string[]) => {
    const ads = await api.post<Ad[]>('/api/launch/ads', { asset_ids: ids });
    edit((x) => ({ ...x, ads: [...x.ads, ...ads.filter((a) => !x.ads.some((y) => y.asset_id === a.asset_id))] }));
  };
  const exportZip = async () => {
    await flush();
    setExporting(true);
    try { await api.download(`/api/launches/${id}/export`, {}, `${(s.campaign.name || 'launch').replace(/[^\w-]+/g, '-')}.zip`); load(); } catch (e: any) { toast(e.message, 'error'); } finally { setExporting(false); }
  };
  const publish = async () => {
    await flush();
    if (!confirm(`Create “${s.campaign.name}” in Meta with ${s.ads.length} ads? Everything is created PAUSED; nothing spends until you turn it on in Ads Manager.`)) return;
    setPublishing(true);
    try { const r = await api.post<Launch>(`/api/launches/${id}/publish`); setL((x) => (x ? { ...x, ...r } : r)); } catch (e: any) { toast(e.message, 'error'); } finally { setPublishing(false); }
  };
  const duplicate = async () => { const r = await api.post<Launch>(`/api/launches/${id}/duplicate`); onOpen(r.id); };

  const check = l.check;
  const publishBlock = !meta.connected ? 'Connect your Meta ad account to launch directly. You can still export a ZIP + CSV.'
    : !meta.page_id ? 'Add your Facebook Page id to the Meta connector to publish ads.'
      : check && !check.ok ? 'Fix the issues below first.' : null;
  const actId = (l.result?.ad_account_id || meta.ad_account_id || '').replace('act_', '');

  return (
    <div>
      <div className="flex items-center gap-3 mb-5">
        <button onClick={async () => { await flush(); onBack(); }} className="inline-flex items-center gap-1.5 text-[13px] text-mute hover:text-ink"><ArrowLeft className="h-4 w-4" />All launches</button>
        <StatusPill status={l.status} />
        <span className="text-[12px] text-mute">{saving ? 'Saving…' : 'Saved'}</span>
      </div>

      {l.status === 'publishing' && <div className="mb-5 rounded-2xl bg-blue-50 text-blue-800 px-4 py-3 text-[13.5px] flex items-center gap-2"><Spinner className="h-4 w-4" />Publishing to Meta… {l.result?.progress}</div>}
      {l.status === 'published' && (
        <div className="mb-5 rounded-2xl bg-emerald-50 text-emerald-900 px-4 py-3 text-[13.5px] flex flex-wrap items-center gap-3">
          <span>Created in Meta, paused: campaign {l.result?.campaign_id}, {Object.keys(l.result?.adsets || {}).length} ad sets, {l.result?.ads?.length} ads.</span>
          <a className="inline-flex items-center gap-1 font-medium underline" target="_blank" rel="noreferrer" href={`https://adsmanager.facebook.com/adsmanager/manage/campaigns?act=${actId}`}>Open Ads Manager<ExternalLink className="h-3.5 w-3.5" /></a>
          <Button size="sm" variant="outline" className="ml-auto" icon={<Copy className="h-3.5 w-3.5" />} onClick={duplicate}>Duplicate</Button>
        </div>
      )}
      {l.status === 'failed' && l.result?.error && <div className="mb-5 rounded-2xl bg-red-50 text-red-800 px-4 py-3 text-[13.5px]">Publish failed: {l.result.error}{l.result.partial?.campaign_id ? ` (campaign ${l.result.partial.campaign_id} was created; check Ads Manager before retrying)` : ''}</div>}

      <div className={cx('grid grid-cols-1 lg:grid-cols-[320px_1fr] gap-6', locked && 'pointer-events-none opacity-70')}>
        <div className="space-y-4">
          <div className="rounded-2xl bg-n-50 p-4 space-y-3.5">
            <div className="text-[13px] font-semibold">Campaign</div>
            <div><span className={label}>Campaign name</span><Input value={s.campaign.name} onChange={(e) => edit((x) => { x.campaign.name = e.target.value; return x; })} className="bg-surface" /></div>
            <div><span className={label}>Objective</span><Select label="Objective" value={s.campaign.objective} onChange={(v) => edit((x) => { x.campaign.objective = v; return x; })} className="bg-surface w-full justify-between" options={objectives.map((o) => ({ value: o.id, label: o.label }))} /></div>
            {s.campaign.objective === 'OUTCOME_SALES' && <div><span className={label}>Pixel id <span className="font-normal text-mute">(to optimise for purchases)</span></span><Input value={s.campaign.pixel_id || ''} onChange={(e) => edit((x) => { x.campaign.pixel_id = e.target.value.trim(); return x; })} placeholder="Optional" className="bg-surface" /></div>}
            <div className="grid grid-cols-2 gap-2">
              <div><span className={label}>Daily budget (USD)</span><Input type="number" min={1} value={s.campaign.daily_budget} onChange={(e) => edit((x) => { x.campaign.daily_budget = Number(e.target.value); return x; })} className="bg-surface" /></div>
              <div><span className={label}>Budget on</span><Select label="Budget level" value={s.campaign.budget_level} onChange={(v) => edit((x) => { x.campaign.budget_level = v; return x; })} className="bg-surface w-full justify-between" options={[{ value: 'adset', label: 'Ad sets' }, { value: 'campaign', label: 'Campaign' }]} /></div>
            </div>
            <div className="flex items-center justify-between text-[13px]"><span className="text-n-700">Status</span><span className="inline-flex items-center rounded-full bg-surface px-2.5 py-1 font-medium">Paused</span></div>
          </div>
          <div className="rounded-2xl bg-n-50 p-4 space-y-3.5">
            <div className="text-[13px] font-semibold">Auto-Split Ad Sets</div>
            <Select label="Split" value={s.split.mode} onChange={(v) => edit((x) => { x.split.mode = v; return x; })} className="bg-surface w-full justify-between" width={260}
              options={[{ value: 'aspect', label: 'One ad set per aspect ratio' }, { value: 'per_n', label: 'One ad set per N ads' }, { value: 'single', label: 'One ad set for all ads' }]} />
            {s.split.mode === 'per_n' && <div><span className={label}>Ads per ad set</span><Input type="number" min={1} max={50} value={s.split.n || 3} onChange={(e) => edit((x) => { x.split.n = Number(e.target.value); return x; })} className="bg-surface" /></div>}
            <div className="grid grid-cols-3 gap-2">
              <div className="col-span-3"><span className={label}>Countries</span><Input value={s.targeting.countries.join(', ')} onChange={(e) => edit((x) => { x.targeting.countries = e.target.value.split(/[,\s]+/).filter(Boolean).map((c) => c.toUpperCase()); return x; })} placeholder="US, CA" className="bg-surface" /></div>
              <div><span className={label}>Age min</span><Input type="number" value={s.targeting.age_min} onChange={(e) => edit((x) => { x.targeting.age_min = Number(e.target.value); return x; })} className="bg-surface" /></div>
              <div><span className={label}>Age max</span><Input type="number" value={s.targeting.age_max} onChange={(e) => edit((x) => { x.targeting.age_max = Number(e.target.value); return x; })} className="bg-surface" /></div>
            </div>
            {check && check.adsets.length > 0 && (
              <div className="text-[12.5px] text-n-700 space-y-1 pt-1">
                {check.adsets.map((a) => <div key={a.key} className="flex justify-between gap-2"><span className="truncate">{a.params.name}</span><span className="text-mute shrink-0">{a.ad_indexes.length} ad{a.ad_indexes.length === 1 ? '' : 's'}{a.params.daily_budget ? ` · $${(a.params.daily_budget / 100).toFixed(2)}/day` : ''}</span></div>)}
              </div>
            )}
          </div>
          {check && (check.errors.length > 0 || check.warnings.length > 0) && (
            <div className="rounded-2xl border border-line p-4 space-y-1.5 text-[12.5px]">
              {check.errors.map((e) => <div key={e} className="flex gap-2 text-red-700"><AlertTriangle className="h-3.5 w-3.5 shrink-0 mt-0.5" />{e}</div>)}
              {check.warnings.map((w) => <div key={w} className="flex gap-2 text-n-600"><Info className="h-3.5 w-3.5 shrink-0 mt-0.5" />{w}</div>)}
            </div>
          )}
        </div>

        <div>
          <div className="flex items-center mb-3">
            <div className="text-[13px] font-semibold">Ads <span className="text-mute font-normal">· {s.ads.length}</span></div>
            <Button size="sm" variant="grey" className="ml-auto" icon={<Plus className="h-3.5 w-3.5" />} onClick={() => setPicker(true)}>Add creatives</Button>
          </div>
          {!s.ads.length && <div className="rounded-2xl border border-dashed border-n-300 py-16 text-center text-sm text-mute">No creatives yet. <button className="underline text-ink" onClick={() => setPicker(true)}>Add images or videos</button>.</div>}
          <div className="space-y-3">
            {s.ads.map((a, i) => (
              <div key={a.asset_id} className="rounded-2xl border border-line p-3.5 flex gap-4">
                <div className="w-[120px] shrink-0">
                  <div className="rounded-xl overflow-hidden bg-n-75 aspect-[4/5] flex items-center justify-center">
                    {a.kind === 'video' ? (a.thumb ? <video src={a.thumb} muted preload="metadata" className="h-full w-full object-cover" /> : <Video className="h-6 w-6 text-mute" />) : a.thumb ? <img src={a.thumb} alt="" className="h-full w-full object-cover" /> : null}
                  </div>
                  <div className="mt-1.5 text-[11.5px] text-mute text-center">{a.kind === 'video' ? 'Video' : 'Image'} · {a.aspect === 'other' ? 'other size' : a.aspect}</div>
                </div>
                <div className="flex-1 min-w-0 grid grid-cols-2 gap-2.5">
                  <div className="col-span-2 flex gap-2 items-end">
                    <div className="flex-1"><span className={label}>Ad name</span><Input value={a.name} onChange={(e) => setAd(i, { name: e.target.value })} placeholder={`${s.campaign.name} · Ad ${i + 1}`} /></div>
                    <button aria-label="Remove ad" onClick={() => edit((x) => { x.ads.splice(i, 1); return x; })} className="h-10 w-10 rounded-[10px] hover:bg-red-50 hover:text-red-600 text-mute flex items-center justify-center"><Trash2 className="h-4 w-4" /></button>
                  </div>
                  <div className="col-span-2"><span className={label}>Primary text</span><Textarea rows={3} value={a.primary_text} onChange={(e) => setAd(i, { primary_text: e.target.value })} /></div>
                  <div><span className={label}>Headline</span><Input value={a.headline} onChange={(e) => setAd(i, { headline: e.target.value })} /></div>
                  <div><span className={label}>Description</span><Input value={a.description} onChange={(e) => setAd(i, { description: e.target.value })} /></div>
                  <div><span className={label}>Call to action</span><Select label="Call to action" value={a.cta} onChange={(v) => setAd(i, { cta: v })} className="w-full justify-between" options={ctas.map((c) => ({ value: c, label: CTA_LABEL(c) }))} /></div>
                  <div><span className={label}>Website URL</span><Input value={a.url} onChange={(e) => setAd(i, { url: e.target.value.trim() })} placeholder="https://" className={cx(!a.url && 'ring-1 ring-red-300')} /></div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      <div className="sticky bottom-0 z-20 pt-6 pb-5 flex justify-center pointer-events-none">
        <div className="pointer-events-auto w-fit max-w-[calc(100%-2rem)] rounded-2xl bg-surface shadow-composer border border-ink/5 px-4 py-3 flex flex-wrap items-center gap-3">
          {publishBlock && <span className="text-[12.5px] text-mute max-w-[340px]">{publishBlock}</span>}
          <Button variant="grey" icon={<Download className="h-4 w-4" />} loading={exporting} disabled={!s.ads.length || l.status === 'publishing'} onClick={exportZip}>Export ZIP + CSV</Button>
          <Button variant="primary" icon={<Rocket className="h-4 w-4" />} loading={publishing} disabled={!!publishBlock || locked} onClick={publish} title={publishBlock || undefined}>Launch to Meta (paused)</Button>
        </div>
      </div>
      <AssetPicker open={picker} onClose={() => setPicker(false)} onPick={addAssets} exclude={s.ads.map((a) => a.asset_id)} />
    </div>
  );
}
