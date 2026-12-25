// Product page helpers: types, review stats, coach tip, KPI "connect" card, stars.
import { Link } from 'react-router-dom';
import { Star } from 'lucide-react';
import { Asset, Product } from '../../lib/api';
import { cx } from '../ui';

export type Review = { text: string; rating?: number | null; source?: string; date?: string | null; seed?: boolean };
export type Fact = { label: string; value: string; summary?: string; lines?: string[]; source?: string };
export type ProductFull = Product & { images: Asset[]; made: Asset[]; shared?: number; review_insights?: any; url?: string };
export type Theme = { theme: string; summary?: string; count: number; quote?: string | null; quote_source?: string | null };
export type ThemeResult = { themes: Theme[]; n: number; message?: string; at?: string };

export const sourceOf = (p: { url?: string }) => { if (!p.url) return 'Manual'; try { return new URL(p.url).hostname.replace(/^www\./, ''); } catch { return 'Manual'; } };

export function reviewStats(reviews: Review[] = []) {
  const rated = reviews.filter((r) => r.rating && r.rating >= 1 && r.rating <= 5);
  const hist = [5, 4, 3, 2, 1].map((s) => ({ stars: s, n: rated.filter((r) => Math.round(r.rating!) === s).length }));
  const avg = rated.length ? rated.reduce((a, r) => a + (r.rating || 0), 0) / rated.length : null;
  return { count: reviews.length, rated: rated.length, avg, hist };
}

/** Normalises a fact: summary + detail lines, keeping `value` (what the agent reads) in sync. */
export function factParts(f: Fact) { return { summary: f.summary ?? f.value ?? '', lines: f.lines ?? [] }; }
export function makeFact(label: string, summary: string, lines: string[], source?: string): Fact {
  const ls = lines.map((l) => l.trim()).filter(Boolean);
  return { label, summary: summary.trim(), lines: ls, value: [summary.trim(), ...ls].filter(Boolean).join('; '), ...(source ? { source } : {}) };
}

export function Stars({ value, size = 14 }: { value: number | null; size?: number }) {
  return (
    <span className="inline-flex items-center gap-0.5" aria-label={value ? `${value.toFixed(1)} stars` : 'No rating'}>
      {[1, 2, 3, 4, 5].map((i) => <Star key={i} style={{ width: size, height: size }} className={cx(value && value >= i - 0.25 ? 'fill-n-950 text-n-950' : 'text-n-400')} />)}
    </span>
  );
}

export function Histogram({ hist, total }: { hist: { stars: number; n: number }[]; total: number }) {
  return (
    <div className="space-y-1.5">
      {hist.map((h) => (
        <div key={h.stars} className="flex items-center gap-2 text-[12.5px]" aria-label={`${h.stars} stars: ${h.n}`}>
          <span className="w-12 text-mute">{h.stars} stars</span>
          <div className="flex-1 h-2 rounded-full bg-n-100 overflow-hidden"><div className="h-full bg-ink rounded-full" style={{ width: total ? `${(h.n / total) * 100}%` : 0 }} /></div>
          <span className="w-7 text-right tabular-nums text-mute">{h.n}</span>
        </div>
      ))}
    </div>
  );
}

/** One-time coach tip: the same dialog everywhere (see ops/common). */
export { CoachTip } from '../ops/common';

export function ConnectCard({ title, cta, to, children, className, value, sub }: { title: string; cta: string; to: string; children?: React.ReactNode; className?: string; value?: React.ReactNode; sub?: React.ReactNode }) {
  const connected = value !== undefined && value !== null;
  return (
    <div className={cx('rounded-2xl border border-line bg-surface p-5 min-h-[124px] flex flex-col', className)}>
      <div className="text-[13px] font-medium text-mute">{title}</div>
      <div className="mt-1 text-[22px] font-semibold tracking-[-0.02em] tabular-nums">{connected ? value : '—'}</div>
      {sub && <div className="text-[12.5px] text-mute">{sub}</div>}
      {children}
      {!connected && <Link to={to} aria-label={cta} className="mt-auto pt-3 text-[13px] font-medium underline underline-offset-2 decoration-n-400 hover:decoration-ink">Connect</Link>}
    </div>
  );
}

export type Sales = { connected: boolean; days?: number; currency?: string | null; revenue?: number; orders?: number; refunds?: number; top?: { title: string; revenue: number; units: number; product_id: string | null }[] };
export const fmtCurrency = (n: number | undefined, cur?: string | null) => {
  try { return new Intl.NumberFormat(undefined, { style: 'currency', currency: cur || 'USD', maximumFractionDigits: 0 }).format(n || 0); } catch { return `$${Math.round(n || 0).toLocaleString()}`; }
};
