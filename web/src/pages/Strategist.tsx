// /insights: Meta insights or CSV → KPIs, ads ranked by ROAS vs baseline, winners/losers, LLM analysis, remix the winner.
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { BarChart3, Upload, RefreshCw, Sparkles, TrendingUp, TrendingDown, Wand2, Trash2, Image as ImageIcon } from 'lucide-react';
import { api } from '../lib/api';
import { useStore } from '../lib/store';
import { Button, PageHeader, Spinner, cx, timeAgo } from '../components/ui';
import { Select, fmtMoney, fmtPct, fmtNum } from '../components/ops/common';

type AdRow = { key: string; ad_id?: string; ad_name: string; campaign_name?: string; spend: number; impressions: number; clicks: number; purchases: number; revenue: number; roas: number | null; cpa: number | null; ctr: number | null; thumbstop: number | null; vs_baseline: number | null; asset: { id: string; url: string; kind: string; title?: string } | null; thumbnail_url?: string | null };
type Analysis = { summary?: string; working?: { title: string; detail: string; type?: string }[]; kill?: { ad_name: string; reason: string }[]; winner?: { ad_name: string; why: string }; next_tests?: string[]; remix_prompt?: string; created_at: string };
type Summary = { connected: boolean; account?: any; has_data: boolean; data_range: { from: string | null; to: string | null }; sources: string[]; baseline: { spend: number; roas: number | null; cpa: number | null; ctr: number | null; thumbstop: number | null; purchases: number; revenue: number }; ads: AdRow[]; winners: string[]; losers: string[]; analysis: Analysis | null };

const RANGES = [{ value: 'all', label: 'All data' }, { value: '7', label: 'Last 7 days' }, { value: '14', label: 'Last 14 days' }, { value: '30', label: 'Last 30 days' }, { value: '90', label: 'Last 90 days' }];
const ymd = (d: Date) => d.toISOString().slice(0, 10);

function Thumb({ ad, size = 44 }: { ad: AdRow; size?: number }) {
  const url = ad.asset?.url || ad.thumbnail_url;
  const style = { width: size, height: size };
  if (!url) return <span style={style} className="rounded-lg bg-pill flex items-center justify-center text-mute shrink-0"><ImageIcon className="h-4 w-4" /></span>;
  return ad.asset?.kind === 'video' ? <video src={url} muted preload="metadata" style={style} className="rounded-lg object-cover bg-n-150 shrink-0" /> : <img src={url} alt="" style={style} className="rounded-lg object-cover bg-n-150 shrink-0" />;
}
const Delta = ({ v }: { v: number | null }) => (v === null ? <span className="text-mute">–</span> : <span className={cx('font-medium tabular-nums', v >= 0 ? 'text-emerald-700' : 'text-red-600')}>{v >= 0 ? '+' : ''}{(v * 100).toFixed(0)}%</span>);

export default function StrategistPage() {
  const { brand, toast } = useStore();
  const nav = useNavigate();
  const [range, setRange] = useState('all');
  const [data, setData] = useState<Summary | null>(null);
  const [busy, setBusy] = useState<'' | 'sync' | 'csv' | 'analyze'>('');
  const fileRef = useRef<HTMLInputElement>(null);

  const bounds = useMemo(() => {
    if (range === 'all' || !data?.data_range.to) return { from: '', to: '' };
    const end = new Date(`${data.data_range.to}T00:00:00Z`);
    return { from: ymd(new Date(end.getTime() - (Number(range) - 1) * 864e5)), to: data.data_range.to };
  }, [range, data?.data_range.to]);
  const load = useCallback(() => {
    if (!brand) return;
    api.get<Summary>(`/api/strategist/summary?from=${bounds.from}&to=${bounds.to}`).then(setData).catch((e) => toast(e.message, 'error'));
  }, [brand, bounds.from, bounds.to, toast]);
  useEffect(() => { load(); }, [load]);

  const sync = async () => {
    setBusy('sync');
    try { const r = await api.post('/api/strategist/sync', { from: ymd(new Date(Date.now() - 29 * 864e5)), to: ymd(new Date()) }); toast(`Pulled ${r.rows} rows from Meta`); load(); } catch (e: any) { toast(e.message, 'error'); } finally { setBusy(''); }
  };
  const uploadCsv = async (file: File) => {
    setBusy('csv');
    try {
      const r = await fetch('/api/strategist/csv', { method: 'POST', headers: { 'Content-Type': 'text/csv', ...(brand ? { 'x-brand-id': brand.id } : {}) }, body: file });
      const j = await r.json();
      if (!r.ok) throw new Error(j.error || r.statusText);
      toast(`Imported ${j.rows} rows${j.unmapped?.length ? ` (ignored ${j.unmapped.length} columns)` : ''}`);
      load();
    } catch (e: any) { toast(e.message, 'error'); } finally { setBusy(''); }
  };
  const analyze = async () => {
    setBusy('analyze');
    try { await api.post('/api/strategist/analyze', bounds); load(); } catch (e: any) { toast(e.message, 'error'); } finally { setBusy(''); }
  };
  const clear = async () => { if (!confirm('Delete all imported performance data for this brand?')) return; await api.del('/api/strategist/data'); load(); };
  const remix = (prompt?: string) => {
    const w = data?.ads.find((a) => a.key === data.winners[0]) || data?.ads[0];
    const p = prompt || `Remix the winner into five fresh cuts. Our best ad is "${w?.ad_name}" (ROAS ${w?.roas?.toFixed(2)} vs account ${data?.baseline.roas?.toFixed(2)}). Keep what makes it work and give me five new variations, each with a new hook, first line and visual direction.`;
    nav(`/chat?prompt=${encodeURIComponent(p)}`);
  };

  const fileInput = <input ref={fileRef} type="file" accept=".csv,text/csv,.tsv" hidden onChange={(e) => { const f = e.target.files?.[0]; if (f) uploadCsv(f); e.target.value = ''; }} />;
  if (!data) return <div className="h-full overflow-y-auto"><PageHeader title="Ad Insights" /><div className="py-24 flex justify-center"><Spinner className="h-5 w-5 text-mute" /></div></div>;

  if (!data.has_data) {
    return (
      <div className="h-full overflow-y-auto">
        <PageHeader title="Ad Insights" />
        {fileInput}
        <div className="px-4 md:px-10">
          <div className="rounded-2xl bg-n-50 p-6 flex flex-wrap items-center gap-5">
            <span className="h-12 w-12 rounded-2xl bg-surface flex items-center justify-center text-n-800"><BarChart3 className="h-5 w-5" /></span>
            <div className="flex-1 min-w-[200px]">
              <h2 className="text-[16px] font-semibold">{data.connected ? 'Pull your ad results' : 'Link Meta to see your ad results'}</h2>
              <p className="text-[13.5px] text-n-700 mt-0.5">{data.connected ? `Connected to ${data.account?.name || 'your ad account'}. Pull the last 30 days of ad-level results to rank your creatives.` : 'See which of your running ads work best, and why. Works with Meta.'}</p>
            </div>
            <div className="flex gap-2">
              <Button variant="grey" icon={<Upload className="h-4 w-4" />} loading={busy === 'csv'} onClick={() => fileRef.current?.click()}>Upload CSV</Button>
              {data.connected
                ? <Button variant="primary" icon={<RefreshCw className="h-4 w-4" />} loading={busy === 'sync'} onClick={sync}>Pull last 30 days</Button>
                : <Link to={`/connectors?connect=meta&from=${encodeURIComponent('/insights')}`} className="inline-flex items-center justify-center h-9 px-4 rounded-[10px] text-sm font-medium bg-btn text-on-btn hover:bg-btn-hover">Connect</Link>}
            </div>
          </div>
          <div className="mt-6 text-[13px] text-mute leading-relaxed max-w-[720px]">
            <div className="font-medium text-n-750 mb-1">Using a CSV export</div>
            In Ads Manager, open the Ads tab, set the date range, then Reports → Export table data → .csv. Include Ad name, Amount spent, Impressions, Link clicks, Purchases and Purchases conversion value (add a Day breakdown and 3-second video plays for trends and thumbstop). Nothing is shown here until real results arrive.
          </div>
        </div>
      </div>
    );
  }

  const b = data.baseline;
  const byKey = new Map(data.ads.map((a) => [a.key, a]));
  const winners = data.winners.map((k) => byKey.get(k)!).filter(Boolean);
  const losers = data.losers.map((k) => byKey.get(k)!).filter(Boolean);
  const an = data.analysis;
  const kpis = [['Spend', fmtMoney(b.spend, 0)], ['ROAS', b.roas === null ? '–' : `${b.roas.toFixed(2)}x`], ['CPA', fmtMoney(b.cpa)], ['CTR', fmtPct(b.ctr, 2)], ['Thumbstop', fmtPct(b.thumbstop)]];

  return (
    <div className="h-full overflow-y-auto">
      {fileInput}
      <PageHeader title="Ad Insights" sub={`${data.sources.includes('meta') ? `Meta${data.account?.name ? ` · ${data.account.name}` : ''}` : 'CSV import'} · ${data.data_range.from || '?'} to ${data.data_range.to || '?'}`}>
        <Select label="Date range" value={range} onChange={setRange} options={RANGES} />
        {data.connected && <Button variant="grey" icon={<RefreshCw className="h-4 w-4" />} loading={busy === 'sync'} onClick={sync}>Sync</Button>}
        <Button variant="grey" icon={<Upload className="h-4 w-4" />} loading={busy === 'csv'} onClick={() => fileRef.current?.click()}>Upload CSV</Button>
        <Button variant="primary" icon={<Sparkles className="h-4 w-4" />} loading={busy === 'analyze'} onClick={analyze}>Analyze</Button>
      </PageHeader>
      <div className="px-4 md:px-10 pb-16 space-y-8">
        <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
          {kpis.map(([k, v]) => (
            <div key={k} className="rounded-2xl bg-n-50 px-4 py-3.5">
              <div className="text-[12.5px] text-mute">{k}</div>
              <div className="text-[22px] font-semibold tracking-[-0.02em] tabular-nums mt-0.5">{v}</div>
            </div>
          ))}
        </div>

        {an && (
          <div className="rounded-2xl border border-line p-5">
            <div className="flex items-center gap-2 mb-2"><Sparkles className="h-4 w-4" /><h2 className="text-[15px] font-semibold">Analysis</h2><span className="text-[12px] text-mute">{timeAgo(an.created_at)}</span></div>
            {an.summary && <p className="text-[14px] text-n-800 leading-relaxed">{an.summary}</p>}
            <div className="grid md:grid-cols-2 gap-5 mt-4">
              <div>
                <div className="text-[13px] font-semibold mb-2">What's working</div>
                <ul className="space-y-2">{(an.working || []).map((w, i) => <li key={i} className="text-[13.5px] leading-relaxed"><span className="font-medium">{w.title}</span>{w.type ? <span className="ml-1.5 text-[11px] uppercase tracking-wide text-mute">{w.type}</span> : null}<div className="text-n-700">{w.detail}</div></li>)}</ul>
              </div>
              <div>
                <div className="text-[13px] font-semibold mb-2">What to kill</div>
                <ul className="space-y-2">{(an.kill || []).map((k, i) => <li key={i} className="text-[13.5px] leading-relaxed"><span className="font-medium">{k.ad_name}</span><div className="text-n-700">{k.reason}</div></li>)}</ul>
                {!!an.next_tests?.length && <><div className="text-[13px] font-semibold mt-4 mb-2">Next tests</div><ul className="list-disc pl-5 text-[13.5px] text-n-700 space-y-1">{an.next_tests.map((t, i) => <li key={i}>{t}</li>)}</ul></>}
              </div>
            </div>
            {an.winner && (
              <div className="mt-5 rounded-xl bg-n-50 px-4 py-3 flex flex-wrap items-center gap-3">
                <div className="flex-1 min-w-[200px] text-[13.5px]"><span className="font-semibold">Winner: {an.winner.ad_name}.</span> <span className="text-n-700">{an.winner.why}</span></div>
                <Button variant="primary" icon={<Wand2 className="h-4 w-4" />} onClick={() => remix(an.remix_prompt)}>Remix the winner into five fresh cuts</Button>
              </div>
            )}
          </div>
        )}

        <div className="grid md:grid-cols-2 gap-5">
          {[['Winners', winners, TrendingUp, 'No ad beats the account ROAS by 20% with meaningful spend yet.'], ['Losers', losers, TrendingDown, 'No ad with meaningful spend is far below the account ROAS.']].map(([title, items, Icon, empty]: any) => (
            <div key={title}>
              <div className="flex items-center gap-2 mb-2.5"><Icon className="h-4 w-4" /><h2 className="text-[15px] font-semibold">{title}</h2></div>
              {!items.length ? <div className="text-[13px] text-mute rounded-2xl border border-line px-4 py-6">{empty}</div> : (
                <div className="rounded-2xl border border-line divide-y divide-line">
                  {items.map((a: AdRow) => (
                    <div key={a.key} className="flex items-center gap-3 px-3.5 py-2.5">
                      <Thumb ad={a} size={40} />
                      <div className="flex-1 min-w-0"><div className="text-[13.5px] font-medium truncate" title={a.ad_name}>{a.ad_name}</div><div className="text-[12px] text-mute">{fmtMoney(a.spend, 0)} spent · {fmtNum(a.purchases)} purchases</div></div>
                      <div className="text-right text-[13px]"><div className="font-semibold tabular-nums">{a.roas === null ? '–' : `${a.roas.toFixed(2)}x`}</div><Delta v={a.vs_baseline} /></div>
                    </div>
                  ))}
                </div>
              )}
              {title === 'Winners' && items.length > 0 && !an?.winner && <Button size="sm" variant="outline" className="mt-2.5" icon={<Wand2 className="h-3.5 w-3.5" />} onClick={() => remix()}>Remix the winner into five fresh cuts</Button>}
            </div>
          ))}
        </div>

        <div>
          <div className="flex items-center mb-2.5"><h2 className="text-[15px] font-semibold">All ads <span className="text-mute font-normal">· ranked by ROAS vs account {b.roas === null ? '' : `${b.roas.toFixed(2)}x`}</span></h2>
            <button onClick={clear} className="ml-auto inline-flex items-center gap-1 text-[12.5px] text-mute hover:text-red-600"><Trash2 className="h-3.5 w-3.5" />Clear data</button></div>
          <div className="rounded-2xl border border-line overflow-x-auto">
            <table className="w-full text-[13px]">
              <thead><tr className="text-left text-[12px] text-mute border-b border-line">{['Ad', 'Spend', 'ROAS', 'vs baseline', 'CPA', 'CTR', 'Thumbstop', 'Purchases'].map((h, i) => <th key={h} className={cx('font-medium px-3 py-2.5', i > 0 && 'text-right')}>{h}</th>)}</tr></thead>
              <tbody className="divide-y divide-line">
                {data.ads.map((a) => (
                  <tr key={a.key} className="hover:bg-n-25">
                    <td className="px-3 py-2"><div className="flex items-center gap-2.5 max-w-[360px]"><Thumb ad={a} size={34} /><span className="truncate" title={a.ad_name}>{a.ad_name}</span></div></td>
                    <td className="px-3 py-2 text-right tabular-nums">{fmtMoney(a.spend, 0)}</td>
                    <td className="px-3 py-2 text-right tabular-nums font-medium">{a.roas === null ? '–' : `${a.roas.toFixed(2)}x`}</td>
                    <td className="px-3 py-2 text-right"><Delta v={a.vs_baseline} /></td>
                    <td className="px-3 py-2 text-right tabular-nums">{fmtMoney(a.cpa)}</td>
                    <td className="px-3 py-2 text-right tabular-nums">{fmtPct(a.ctr, 2)}</td>
                    <td className="px-3 py-2 text-right tabular-nums">{fmtPct(a.thumbstop)}</td>
                    <td className="px-3 py-2 text-right tabular-nums">{fmtNum(a.purchases)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}
