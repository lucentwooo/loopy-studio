// Build → Analytics: visitors, CTR, checkout and sign-ups across published pages, plus traffic over time.
import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { CalendarDays, ChevronDown, AppWindow, Check, BarChart3 } from 'lucide-react';
import { api } from '../../lib/api';
import { useLive } from '../../lib/store';
import { Popover, MenuItem, MenuLabel, Empty, Button, cx, Spinner } from '../ui';
import { StatusBadge, pct } from './shared';

type Stats = { visitors: number; views: number; clicks: number; clickers: number; ctr: number | null; checkout: number; checkout_rate: number; signups: number };
type Data = { days: number; totals: Stats; series: { day: string; visitors: number; views: number; clicks: number; checkouts: number }[]; pages: (Stats & { id: string; title: string; slug: string; status: string; kind: string })[]; published: number; all_pages: { id: string; title: string; status: string }[] };

const RANGES = [{ d: 1, label: 'Today' }, { d: 7, label: 'Last 7 days' }, { d: 14, label: 'Last 14 days' }, { d: 30, label: 'Last 30 days' }, { d: 90, label: 'Last 90 days' }];

export function Analytics({ onShowPages }: { onShowPages: () => void }) {
  const [days, setDays] = useState(7);
  const [pageId, setPageId] = useState<string>('');
  const [data, setData] = useState<Data | null>(null);
  const nav = useNavigate();
  const load = () => api.get<Data>(`/api/pages/analytics?days=${days}${pageId ? `&page_id=${pageId}` : ''}`).then(setData).catch(() => {});
  useEffect(() => { load(); const t = setInterval(load, 15000); return () => clearInterval(t); /* eslint-disable-next-line */ }, [days, pageId]);
  useLive(['page'], load, [days, pageId]);

  const range = RANGES.find((r) => r.d === days)?.label || `Last ${days} days`;
  const pageName = pageId ? data?.all_pages.find((p) => p.id === pageId)?.title || 'Page' : 'All pages';
  const t = data?.totals;
  const empty = data && data.published === 0 && !t?.visitors;

  return (
    <div className="max-w-[1080px] mx-auto px-6 sm:px-10 pb-16">
      <div className="flex flex-wrap items-center gap-2 mb-5">
        <Popover trigger={({ toggle }) => <Button size="sm" onClick={toggle} icon={<CalendarDays className="h-4 w-4" />} aria-label={`Date range: ${range}`}>Date range: {range}<ChevronDown className="h-3.5 w-3.5 opacity-60" /></Button>} width={200}>
          {(close) => RANGES.map((r) => <MenuItem key={r.d} active={r.d === days} onClick={() => { setDays(r.d); close(); }} hint={r.d === days ? <Check className="h-3.5 w-3.5" /> : null}>{r.label}</MenuItem>)}
        </Popover>
        <Popover trigger={({ toggle }) => <Button size="sm" onClick={toggle} icon={<AppWindow className="h-4 w-4" />}><span className="max-w-[220px] truncate">{pageName}</span><ChevronDown className="h-3.5 w-3.5 opacity-60" /></Button>} width={300}>
          {(close) => (
            <>
              <MenuItem active={!pageId} onClick={() => { setPageId(''); close(); }}>All pages</MenuItem>
              {!!data?.all_pages.length && <MenuLabel>Pages</MenuLabel>}
              {data?.all_pages.map((p) => <MenuItem key={p.id} active={p.id === pageId} onClick={() => { setPageId(p.id); close(); }} hint={p.status === 'published' ? 'Live' : ''}>{p.title}</MenuItem>)}
            </>
          )}
        </Popover>
      </div>

      {!data ? <div className="py-20 flex justify-center text-mute"><Spinner className="h-5 w-5" /></div> : (
        <>
          <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
            <Tile label="Unique visitors" value={String(t!.visitors)} />
            <Tile label="CTR" value={t!.ctr == null ? '—' : pct(t!.ctr, 1)} sub={t!.visitors ? `${t!.clickers} clicked` : undefined} />
            <Tile label="Went to checkout" value={String(t!.checkout)} />
            <Tile label="Checkout rate" value={pct(t!.checkout_rate)} />
            <Tile label="Sign-Ups" value={String(t!.signups)} />
          </div>

          <div className="mt-4 rounded-2xl border border-line p-5">
            <div className="flex items-center justify-between mb-3">
              <div className="text-[15px] font-semibold">Traffic over time</div>
              <div className="flex items-center gap-4 text-[12px] text-mute">
                <span className="flex items-center gap-1.5"><i className="h-2.5 w-2.5 rounded-sm bg-ink" />Visitors</span>
                <span className="flex items-center gap-1.5"><i className="h-[3px] w-3 rounded bg-[#2f5bea]" />Clicks</span>
              </div>
            </div>
            {empty ? (
              <Empty icon={<BarChart3 className="h-5 w-5" />} title="Publish a page to start seeing visitors" action={<Button variant="primary" size="sm" onClick={onShowPages}>Open saved pages</Button>}>
                Publish a page from its editor. Views, clicks, checkouts and sign-ups are tracked automatically.
              </Empty>
            ) : <TrafficChart series={data.series} />}
          </div>

          {!empty && (
            <div className="mt-4 rounded-2xl border border-line overflow-hidden">
              <table className="w-full text-[13.5px]">
                <thead className="bg-n-25 text-mute text-[12px]">
                  <tr>{['Page', 'Visitors', 'CTR', 'Checkout', 'Checkout rate', 'Sign-Ups'].map((h, i) => <th key={h} className={cx('font-medium px-4 py-2.5', i ? 'text-right' : 'text-left')}>{h}</th>)}</tr>
                </thead>
                <tbody>
                  {data.pages.map((p) => (
                    <tr key={p.id} className="border-t border-line hover:bg-n-25 cursor-pointer" onClick={() => nav(`/pages/${p.id}`)}>
                      <td className="px-4 py-3"><div className="flex items-center gap-2"><span className="font-medium truncate max-w-[360px]">{p.title}</span><StatusBadge status={p.status} /></div><div className="text-[12px] text-mute">/p/{p.slug}</div></td>
                      <td className="px-4 py-3 text-right tabular-nums">{p.visitors}</td>
                      <td className="px-4 py-3 text-right tabular-nums">{p.ctr == null ? '—' : pct(p.ctr, 1)}</td>
                      <td className="px-4 py-3 text-right tabular-nums">{p.checkout}</td>
                      <td className="px-4 py-3 text-right tabular-nums">{pct(p.checkout_rate)}</td>
                      <td className="px-4 py-3 text-right tabular-nums">{p.signups}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </>
      )}
    </div>
  );
}

function Tile({ label, value, sub }: { label: string; value: string; sub?: string }) {
  return (
    <div className="rounded-2xl bg-n-50 px-4 py-3.5">
      <div className="text-[12.5px] text-mute">{label}</div>
      <div className="mt-1 text-[24px] font-semibold tracking-[-0.02em] tabular-nums">{value}</div>
      {sub && <div className="text-[11.5px] text-mute">{sub}</div>}
    </div>
  );
}

/** Bars for daily visitors with a line for clicks. Plain SVG. */
export function TrafficChart({ series }: { series: Data['series'] }) {
  const W = 900, H = 220, L = 34, B = 26, T = 10;
  const max = useMemo(() => Math.max(4, ...series.map((s) => Math.max(s.visitors, s.clicks))), [series]);
  const nice = Math.ceil(max / 4) * 4;
  const n = series.length;
  const bw = (W - L) / n;
  const y = (v: number) => T + (H - T - B) * (1 - v / nice);
  const [hover, setHover] = useState<number | null>(null);
  const label = (d: string) => new Date(d + 'T00:00:00').toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
  const every = Math.ceil(n / 10);
  const line = series.map((s, i) => `${i ? 'L' : 'M'}${L + bw * i + bw / 2},${y(s.clicks)}`).join(' ');
  return (
    <div className="relative">
      <svg viewBox={`0 0 ${W} ${H}`} className="w-full h-auto" role="img" aria-label="Traffic over time">
        {[0, 0.25, 0.5, 0.75, 1].map((f) => (
          <g key={f}>
            <line x1={L} x2={W} y1={y(nice * f)} y2={y(nice * f)} stroke="rgb(var(--c-n150))" />
            <text x={L - 8} y={y(nice * f) + 4} textAnchor="end" fontSize="11" fill="rgb(var(--c-n450))">{Math.round(nice * f)}</text>
          </g>
        ))}
        {series.map((s, i) => (
          <g key={s.day} onMouseEnter={() => setHover(i)} onMouseLeave={() => setHover(null)}>
            <rect x={L + bw * i} y={T} width={bw} height={H - T - B} fill={hover === i ? 'rgb(var(--c-n50))' : 'transparent'} />
            <rect x={L + bw * i + bw * 0.22} y={y(s.visitors)} width={bw * 0.56} height={Math.max(0, H - B - y(s.visitors))} rx={Math.min(6, bw * 0.15)} fill="rgb(var(--c-ink))" />
            {i % every === 0 && <text x={L + bw * i + bw / 2} y={H - 8} textAnchor="middle" fontSize="11" fill="rgb(var(--c-n450))">{label(s.day)}</text>}
          </g>
        ))}
        <path d={line} fill="none" stroke="#2f5bea" strokeWidth="2.5" strokeLinejoin="round" pointerEvents="none" />
        {series.map((s, i) => <circle key={s.day} cx={L + bw * i + bw / 2} cy={y(s.clicks)} r="3.5" fill="rgb(var(--c-surface))" stroke="#2f5bea" strokeWidth="2" pointerEvents="none" />)}
      </svg>
      {hover !== null && (
        <div className="absolute top-0 pointer-events-none rounded-xl bg-surface shadow-pop border border-ink/5 px-3 py-2 text-[12px]" style={{ left: `${((L + bw * hover + bw / 2) / W) * 100}%`, transform: 'translateX(-50%)' }}>
          <div className="font-semibold mb-0.5">{label(series[hover].day)}</div>
          <div>{series[hover].visitors} visitors · {series[hover].views} views</div>
          <div>{series[hover].clicks} clicks · {series[hover].checkouts} to checkout</div>
        </div>
      )}
    </div>
  );
}
