// Editor timeline: thumbnail strip, kept segments with draggable trim handles, playhead, click to seek.
import React, { useEffect, useRef, useState } from 'react';
import { cx } from '../ui';
import { fmtTime } from './shared';

export type Seg = { start: number; end: number };

export function Timeline({ duration, strip, segments, onChange, selected, onSelect, time, onSeek }: {
  duration: number; strip?: string | null; segments: Seg[]; onChange: (s: Seg[]) => void; selected: number; onSelect: (i: number) => void; time: number; onSeek: (t: number) => void;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(800);
  useEffect(() => {
    const el = ref.current; if (!el) return;
    const ro = new ResizeObserver(() => setWidth(el.clientWidth));
    ro.observe(el); setWidth(el.clientWidth);
    return () => ro.disconnect();
  }, []);
  const pps = duration > 0 ? width / duration : 1;
  const toT = (clientX: number) => { const r = ref.current!.getBoundingClientRect(); return Math.max(0, Math.min(duration, (clientX - r.left) / pps)); };

  const drag = (i: number, edge: 'start' | 'end') => (e: React.PointerEvent) => {
    e.stopPropagation(); e.preventDefault();
    onSelect(i);
    const move = (ev: PointerEvent) => {
      const t = toT(ev.clientX);
      const segs = segments.map((s) => ({ ...s }));
      const s = segs[i];
      if (edge === 'start') s.start = Math.max(i > 0 ? segs[i - 1].end : 0, Math.min(t, s.end - 0.2));
      else s.end = Math.min(i < segs.length - 1 ? segs[i + 1].start : duration, Math.max(t, s.start + 0.2));
      s.start = +s.start.toFixed(2); s.end = +s.end.toFixed(2);
      onChange(segs);
      onSeek(edge === 'start' ? s.start : s.end);
    };
    const up = () => { window.removeEventListener('pointermove', move); window.removeEventListener('pointerup', up); };
    window.addEventListener('pointermove', move); window.addEventListener('pointerup', up);
  };

  const ticks = Math.max(1, Math.ceil(duration / (duration > 60 ? 10 : duration > 20 ? 5 : 1)));
  const step = duration / ticks;
  return (
    <div className="select-none">
      <div className="relative h-5 text-[10.5px] text-mute tabular-nums">
        {Array.from({ length: ticks + 1 }, (_, i) => <span key={i} className="absolute -translate-x-1/2" style={{ left: Math.min(width - 8, Math.max(8, i * step * pps)) }}>{fmtTime(i * step)}</span>)}
      </div>
      <div ref={ref} className="relative h-[84px] rounded-[12px] bg-n-150 overflow-hidden cursor-pointer" onPointerDown={(e) => onSeek(toT(e.clientX))}>
        {strip && <div className="absolute inset-0 opacity-35" style={{ backgroundImage: `url(${strip})`, backgroundSize: '100% 100%' }} />}
        {segments.map((s, i) => (
          <div key={i} onPointerDown={(e) => { e.stopPropagation(); onSelect(i); onSeek(toT(e.clientX)); }}
            className={cx('absolute top-0 bottom-0 overflow-hidden', i === selected ? 'ring-[3px] ring-inset ring-[#f5c400] z-10' : 'ring-2 ring-inset ring-white/80')}
            style={{ left: s.start * pps, width: Math.max(2, (s.end - s.start) * pps), borderRadius: 10 }}>
            {strip && <div className="absolute top-0 bottom-0" style={{ left: -s.start * pps, width, backgroundImage: `url(${strip})`, backgroundSize: '100% 100%' }} />}
            <span className="absolute left-2 bottom-1 text-[10.5px] font-semibold text-white drop-shadow tabular-nums">{(s.end - s.start).toFixed(1)}s</span>
            <span aria-label="Trim start" role="slider" aria-valuenow={s.start} onPointerDown={drag(i, 'start')} className={cx('absolute left-0 top-0 bottom-0 w-3 cursor-ew-resize flex items-center justify-center', i === selected ? 'bg-[#f5c400]' : 'bg-surface/80')}><span className="h-6 w-[2px] rounded bg-black/50" /></span>
            <span aria-label="Trim end" role="slider" aria-valuenow={s.end} onPointerDown={drag(i, 'end')} className={cx('absolute right-0 top-0 bottom-0 w-3 cursor-ew-resize flex items-center justify-center', i === selected ? 'bg-[#f5c400]' : 'bg-surface/80')}><span className="h-6 w-[2px] rounded bg-black/50" /></span>
          </div>
        ))}
        <div className="absolute top-0 bottom-0 w-[2px] bg-[#e5484d] z-20 pointer-events-none" style={{ left: Math.min(width - 2, time * pps) }}><span className="absolute -top-0.5 -left-[4px] h-2.5 w-2.5 rounded-full bg-[#e5484d]" /></div>
      </div>
    </div>
  );
}
