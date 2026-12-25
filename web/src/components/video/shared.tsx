// Shared bits for the video pages: types, option loading, small pills and helpers.
import React, { useEffect, useState } from 'react';
import { api, Asset, Job } from '../../lib/api';
import { cx } from '../ui';

export type VideoAsset = Asset & { versions?: number };
export type VideoJob = Job;
export type Minutes = { used_seconds: number; used_min: number; budget_min: number; remaining_min: number };
/** One option from the lists in server/lib/video-options.js. */
export type Opt = { label: string; key: string; desc: string; eta?: string; custom?: boolean; ours?: boolean };
export type Resolution = { id: string; label: string; minutes_per_minute: number; hint?: string };
export type VideoSetting = { key: string; label: string; default: boolean; desc: string };
export type VideoOptions = { styles: Opt[]; formats: Opt[]; settings: VideoSetting[]; languages: string[]; caption_styles: { id: string; label: string; desc: string }[]; aspect_ratios: string[]; resolutions: Resolution[] };
export type VideoDetail = VideoAsset & { versions: VideoAsset[]; pending_edits: Job[]; failed_edits: Job[] };

let optionsCache: VideoOptions | null = null;
export function useVideoOptions() {
  const [o, setO] = useState<VideoOptions | null>(optionsCache);
  useEffect(() => { if (!optionsCache) api.get<VideoOptions>('/api/videos/options').then((x) => { optionsCache = x; setO(x); }).catch(() => {}); }, []);
  return o;
}

export const ratioOf = (a?: { width?: number; height?: number; meta?: any; input?: any } | null) => {
  if (a?.width && a?.height) return a.width / a.height;
  const r = a?.meta?.aspect_ratio || a?.input?.aspect_ratio || '9:16';
  const [w, h] = String(r).split(':').map(Number);
  return w && h ? w / h : 9 / 16;
};

export const fmtTime = (s?: number | null) => {
  if (s == null || !isFinite(s)) return '0:00';
  const m = Math.floor(s / 60);
  return `${m}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
};
export const fmtSecs = (s: number) => `${s.toFixed(s < 10 ? 1 : 0)}s`;

export const versionLabel = (v?: VideoAsset | null) => (!v || !v.meta?.version ? 'Original' : v.meta?.label || v.meta.version);

/** Grey toolbar pill button. */
export const Pill = React.forwardRef<HTMLButtonElement, React.ButtonHTMLAttributes<HTMLButtonElement> & { active?: boolean; icon?: React.ReactNode; small?: boolean }>(function Pill({ active, icon, small, className, children, ...rest }, ref) {
  return (
    <button ref={ref} {...rest} className={cx(small ? 'h-8 px-2.5 text-[12.5px]' : 'h-9 px-3 text-[13px]', 'rounded-full inline-flex items-center gap-1.5 font-medium transition-colors whitespace-nowrap disabled:opacity-50', active ? 'bg-btn text-on-btn' : 'bg-pill text-ink hover:bg-n-250', className)}>
      {icon}{children}
    </button>
  );
});

export function useDebounced<T>(v: T, ms = 300) {
  const [d, setD] = useState(v);
  useEffect(() => { const t = setTimeout(() => setD(v), ms); return () => clearTimeout(t); }, [v, ms]);
  return d;
}

/** Fires once per browser (localStorage key) — for coach tips. */
export function useOnce(key: string): [boolean, () => void] {
  const [seen, setSeen] = useState(() => localStorage.getItem(key) === '1');
  return [seen, () => { localStorage.setItem(key, '1'); setSeen(true); }];
}
