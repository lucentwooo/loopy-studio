// /launch (Launch): connect card, past launches, launch builder. ?assets=a,b starts a draft; ?launch=<id> opens one.
import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Plus, Rocket, Trash2, Download } from 'lucide-react';
import { api } from '../lib/api';
import { useStore, useLive } from '../lib/store';
import { Button, PageHeader, Spinner, Empty, timeAgo } from '../components/ui';
import { StatusPill } from '../components/ops/common';
import { LaunchBuilder, Launch, MetaStatus } from '../components/ops/LaunchBuilder';

type Status = { meta: MetaStatus; objectives: { id: string; label: string }[]; ctas: string[] };
type LaunchRow = Launch & { ad_count: number; thumbs: string[] };

export default function LaunchPage() {
  const { brand, toast } = useStore();
  const [params, setParams] = useSearchParams();
  const [status, setStatus] = useState<Status | null>(null);
  const [list, setList] = useState<LaunchRow[] | null>(null);
  const creating = useRef(false);
  const openId = params.get('launch');

  const load = useCallback(() => {
    if (!brand) return;
    api.get<Status>('/api/launch/status').then(setStatus).catch(() => {});
    api.get<LaunchRow[]>('/api/launches').then(setList).catch(() => setList([]));
  }, [brand]);
  useEffect(() => { load(); }, [load]);
  useLive(['notify'], load, [load]);

  const open = (id: string | null) => { const p = new URLSearchParams(); if (id) p.set('launch', id); setParams(p); };
  const create = async (assetIds: string[] = []) => {
    try { const l = await api.post<Launch>('/api/launches', { asset_ids: assetIds }); open(l.id); load(); } catch (e: any) { toast(e.message, 'error'); }
  };
  // ?assets=a,b from Images / Videos "Launch" buttons.
  useEffect(() => {
    const a = params.get('assets');
    if (!a || !brand || creating.current) return;
    creating.current = true;
    create(a.split(',').filter(Boolean)).finally(() => { creating.current = false; });
  }, [params, brand]); // eslint-disable-line react-hooks/exhaustive-deps

  const remove = async (l: LaunchRow) => { if (!confirm(`Delete the draft “${l.name}”? Anything already in Meta stays there.`)) return; await api.del(`/api/launches/${l.id}`); load(); };

  const connectCard = status && !status.meta.connected && (
    <div className="rounded-2xl bg-n-50 p-6 mb-8 flex flex-wrap items-center gap-5">
      <span className="h-12 w-12 rounded-2xl bg-surface flex items-center justify-center text-n-800"><Rocket className="h-5 w-5" /></span>
      <div className="flex-1 min-w-[200px]">
        <h2 className="text-[16px] font-semibold">Link your Meta ad account</h2>
        <p className="text-[13.5px] text-n-700 mt-0.5">Send many ads to Meta at once. Until you link an account, you can download a ZIP and a CSV and upload them yourself.</p>
      </div>
      <Link to={`/connectors?connect=meta&from=${encodeURIComponent('/launch')}`} className="inline-flex items-center justify-center h-9 px-4 rounded-[10px] text-sm font-medium bg-btn text-on-btn hover:bg-btn-hover">Connect</Link>
    </div>
  );

  return (
    <div className="h-full overflow-y-auto">
      <PageHeader title="Launch">
        {!openId && <Button variant="primary" icon={<Plus className="h-4 w-4" />} onClick={() => create([])}>New launch</Button>}
      </PageHeader>
      <div className="px-4 md:px-10">
        {connectCard}
        {openId && status ? (
          <LaunchBuilder key={openId} id={openId} meta={status.meta} objectives={status.objectives} ctas={status.ctas} onBack={() => { open(null); load(); }} onOpen={open} />
        ) : !list ? <div className="py-24 flex justify-center"><Spinner className="h-5 w-5 text-mute" /></div>
          : !list.length ? (
            <Empty icon={<Rocket className="h-5 w-5" />} title="No launches yet" action={<Button variant="primary" icon={<Plus className="h-4 w-4" />} onClick={() => create([])}>New launch</Button>}>
              Pick creatives, review the copy for each ad, then export a ZIP + Meta bulk CSV or publish straight to Meta. Campaigns are always created paused.
            </Empty>
          ) : (
            <div className="pb-16">
              <h2 className="text-[15px] font-semibold mb-3">Launches</h2>
              <div className="rounded-2xl border border-line divide-y divide-line">
                {list.map((l) => (
                  <div key={l.id} className="flex items-center gap-4 px-4 py-3 hover:bg-n-25 cursor-pointer" onClick={() => open(l.id)}>
                    <div className="flex -space-x-3 w-[104px] shrink-0">
                      {l.thumbs.length ? l.thumbs.slice(0, 3).map((t, i) => (/\.(mp4|mov|webm)$/i.test(t) ? <video key={i} src={t} muted preload="metadata" className="h-11 w-11 rounded-lg object-cover ring-2 ring-white bg-n-150" /> : <img key={i} src={t} alt="" className="h-11 w-11 rounded-lg object-cover ring-2 ring-white bg-n-150" />))
                        : <span className="h-11 w-11 rounded-lg bg-pill" />}
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="text-[14.5px] font-semibold truncate">{l.name}</div>
                      <div className="text-[12.5px] text-mute">{l.ad_count} ad{l.ad_count === 1 ? '' : 's'} · updated {timeAgo(l.updated_at)}{l.status === 'published' && l.result?.campaign_id ? ` · campaign ${l.result.campaign_id}` : ''}</div>
                    </div>
                    <StatusPill status={l.status} />
                    <div onClick={(e) => e.stopPropagation()} className="flex gap-1">
                      {l.ad_count > 0 && <button aria-label={`Export ${l.name}`} title="Export ZIP + CSV" onClick={() => api.download(`/api/launches/${l.id}/export`, {}, `${l.name.replace(/[^\w-]+/g, '-')}.zip`).then(load).catch((e) => toast(e.message, 'error'))} className="h-8 w-8 rounded-full hover:bg-n-150 flex items-center justify-center text-n-700"><Download className="h-4 w-4" /></button>}
                      <button aria-label={`Delete ${l.name}`} onClick={() => remove(l)} className="h-8 w-8 rounded-full hover:bg-red-50 hover:text-red-600 flex items-center justify-center text-mute"><Trash2 className="h-4 w-4" /></button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
      </div>
    </div>
  );
}
