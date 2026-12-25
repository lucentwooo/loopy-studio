// Video gallery tiles: generating placeholders and finished videos (muted autoplay on hover).
import React, { useRef, useState } from 'react';
import { Check, Heart, MoreHorizontal, CornerUpLeft, AlertTriangle, Volume2, VolumeX, Layers, X } from 'lucide-react';
import { Popover, Spinner, cx, byDay } from '../ui';
import { VideoAsset, VideoJob, ratioOf, fmtTime } from './shared';
import { BrandTag } from '../brand';
import { displayTitle } from '../../lib/titles';

export const ZOOM_HEIGHTS = [200, 270, 340, 430];

export function tileWidth(ratio: number, h: number) { return Math.round(Math.max(0.4, Math.min(2, ratio)) * h); }

const stop = (fn?: () => void) => (e: React.MouseEvent) => { e.stopPropagation(); fn?.(); };

export function GeneratingTile({ job, height, onOpen, onDismiss }: { job: VideoJob; height: number; onOpen?: () => void; onDismiss?: () => void }) {
  const failed = job.status === 'failed';
  const w = tileWidth(ratioOf({ input: job.input }), height);
  const n = job.input?.meta?.n ?? job.input?.meta?.director_shot;
  const prompt = job.input?.meta?.user_prompt || job.input?.prompt || '';
  const title = displayTitle({ title: job.input?.title, prompt, fallback: 'New video' });
  return (
    <div className="group shrink-0" style={{ width: w }}>
      <button onClick={onOpen} aria-label={`Open video: ${title}`} className={cx('relative block w-full overflow-hidden rounded-[14px] text-left', failed ? 'bg-[#f6e3e3]' : 'bg-n-300')} style={{ height }}>
        <div className="absolute inset-0 opacity-40" style={{ backgroundImage: 'radial-gradient(#00000022 1px, transparent 1px)', backgroundSize: '12px 12px' }} />
        {n != null && <span className="absolute left-3 top-3 h-6 min-w-6 px-1.5 rounded-full bg-surface/90 text-[12px] font-semibold flex items-center justify-center">{n}</span>}
        <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 px-4 text-center">
          {failed ? <AlertTriangle className="h-5 w-5 text-red-600" /> : <Spinner className="h-5 w-5 text-n-750" />}
          <div role="progressbar" aria-label={failed ? 'Failed' : 'Generating video'} className="text-[12px] font-medium text-n-800">{failed ? 'Failed' : job.status === 'queued' ? 'Queued' : 'Generating video'}</div>
          {failed && job.error && <div className="text-[11px] text-red-700 line-clamp-4">{job.error}</div>}
        </div>
        {failed && onDismiss && <span onClick={stop(onDismiss)} className="absolute right-2 top-2 h-7 w-7 rounded-full bg-surface/90 hover:bg-surface flex items-center justify-center" aria-label="Dismiss"><X className="h-4 w-4" /></span>}
      </button>
      <div className="px-1 pt-1.5 text-[12.5px] font-semibold leading-snug text-n-800 line-clamp-2 break-words" title={prompt || undefined}>{title}</div>
    </div>
  );
}

export function VideoTile({ a, height, selected, selecting, onOpen, onSelect, onSave, onReuse, menu, label }: {
  a: VideoAsset; height: number; selected?: boolean; selecting?: boolean; label?: string;
  onOpen?: () => void; onSelect?: () => void; onSave?: () => void; onReuse?: () => void; menu?: (close: () => void) => React.ReactNode;
}) {
  const ref = useRef<HTMLVideoElement>(null);
  const [muted, setMuted] = useState(true);
  const w = tileWidth(ratioOf(a), height);
  // Short title for the tile; the full prompt shows on hover and in the detail view.
  const prompt = a.meta?.user_prompt || a.prompt || '';
  const title = label || displayTitle({ title: a.title, prompt, fallback: a.meta?.n ? `Video ${a.meta.n}` : 'Video' });
  return (
    <div className="group shrink-0" style={{ width: w }}>
      <div onClick={selecting ? onSelect : onOpen} className={cx('relative overflow-hidden rounded-[14px] bg-n-200 cursor-pointer', selected && 'ring-2 ring-btn ring-offset-2')} style={{ height }}
        onMouseEnter={() => ref.current?.play().catch(() => {})} onMouseLeave={() => { const v = ref.current; if (v) { v.pause(); v.currentTime = 0.1; } }}>
        <video ref={ref} src={`${a.url}#t=0.1`} muted={muted} loop playsInline preload="metadata" className="h-full w-full object-cover" />
        {a.meta?.n != null && <span className="absolute left-3 bottom-3 h-6 min-w-6 px-1.5 rounded-full bg-black/55 text-white text-[12px] font-semibold flex items-center justify-center group-hover:opacity-0">{a.meta.n}</span>}
        <span className="absolute right-3 bottom-3 h-6 px-2 rounded-full bg-black/55 text-white text-[11.5px] font-medium flex items-center group-hover:opacity-0 tabular-nums">{fmtTime(a.duration)}</span>
        <div className={cx('absolute inset-0 transition-opacity', selected || selecting ? 'opacity-100' : 'opacity-0 group-hover:opacity-100')}>
          <div className="absolute inset-x-0 top-0 h-16 bg-gradient-to-b from-black/30 to-transparent pointer-events-none" />
          {onSelect && (
            <button aria-label={`Select ${title}`} aria-pressed={selected} onClick={stop(onSelect)}
              className={cx('absolute left-2 top-2 h-6 w-6 rounded-[7px] flex items-center justify-center border', selected ? 'bg-btn border-btn text-on-btn' : 'bg-surface/90 border-white text-transparent hover:text-n-500')}>
              <Check className="h-3.5 w-3.5" strokeWidth={3} />
            </button>
          )}
          <div className="absolute right-2 top-2 flex gap-1.5">
            <button aria-label={muted ? 'Unmute video preview' : 'Mute video preview'} onClick={stop(() => setMuted(!muted))} className="h-8 w-8 rounded-full bg-surface/90 hover:bg-surface flex items-center justify-center">
              {muted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
            </button>
            {onSave && <button aria-label="Save video" aria-pressed={!!a.saved} onClick={stop(onSave)} className="h-8 w-8 rounded-full bg-surface/90 hover:bg-surface flex items-center justify-center"><Heart className={cx('h-4 w-4', a.saved ? 'fill-[#e5484d] text-[#e5484d]' : '')} /></button>}
          </div>
          {!selecting && (
            <div className="absolute inset-x-2 bottom-2 flex items-center justify-between">
              {onReuse ? <button onClick={stop(onReuse)} className="h-7 px-2.5 rounded-full bg-surface/90 hover:bg-surface text-[12px] font-medium inline-flex items-center gap-1"><CornerUpLeft className="h-3.5 w-3.5" />Reuse</button> : <span />}
              <span className="flex items-center gap-1.5">
                <span className="h-7 px-2 rounded-full bg-black/55 text-white text-[11.5px] font-medium flex items-center tabular-nums">{fmtTime(a.duration)}</span>
                {menu && (
                  <span onClick={(e) => e.stopPropagation()}>
                    <Popover align="end" width={210} trigger={({ toggle }) => <button aria-label={`More for ${title}`} onClick={toggle} className="h-7 w-7 rounded-full bg-surface/90 hover:bg-surface flex items-center justify-center"><MoreHorizontal className="h-4 w-4" /></button>}>
                      {(close) => menu(close)}
                    </Popover>
                  </span>
                )}
              </span>
            </div>
          )}
        </div>
      </div>
      <div className="px-1 pt-1.5 flex items-start gap-1.5 min-w-0">
        <span className="min-w-0 text-[12.5px] font-semibold leading-snug line-clamp-2 break-words" title={prompt && prompt !== title ? prompt : undefined}>{title}</span>
        {!!a.versions && <span className="mt-px text-[11px] text-mute inline-flex items-center gap-0.5 shrink-0"><Layers className="h-3 w-3" />{a.versions + 1}</span>}
      </div>
      <div className="px-1"><BrandTag id={a.brand_id} className="!py-0 !text-[10.5px]" /></div>
      {a.meta?.hook && a.meta.hook !== title && <div className="px-1 text-[12px] text-mute truncate" title={a.meta.hook}>{a.meta.hook}</div>}
    </div>
  );
}

/** Date-grouped wrap of tiles. */
export function DayGroups<T extends { created_at: string }>({ items, render }: { items: T[]; render: (it: T) => React.ReactNode }) {
  return (
    <div className="space-y-6">
      {byDay(items).map((g) => (
        <section key={g.label}>
          <h3 className="mb-2.5 text-[13px] font-semibold text-n-750">{g.label}</h3>
          <div className="flex flex-wrap items-start gap-3">{g.items.map(render)}</div>
        </section>
      ))}
    </div>
  );
}
