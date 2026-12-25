// Gallery tiles: a finished media tile (image or video) with hover controls, and a pending/failed job tile.
import React from 'react';
import { Check, Heart, MoreHorizontal, CornerUpLeft, AlertTriangle, RotateCw, X, Play } from 'lucide-react';
import { Popover, Spinner, cx } from '../ui';
import { CAPTION_H, TILE_PAD } from './Gallery';
import { BrandTag } from '../brand';

type Size = { width: number; height: number };

function Card({ size, children, selected, onClick, className, label }: { size: Size; children: React.ReactNode; selected?: boolean; onClick?: () => void; className?: string; label?: string }) {
  return (
    <div onClick={onClick} aria-label={label} role={onClick ? 'button' : undefined} tabIndex={onClick ? 0 : undefined}
      onKeyDown={onClick ? (e) => { if ((e.key === 'Enter' || e.key === ' ') && e.target === e.currentTarget) { e.preventDefault(); onClick(); } } : undefined} style={{ width: size.width + TILE_PAD * 2, padding: TILE_PAD }}
      className={cx('group relative shrink-0 rounded-[16px] bg-n-75 transition-shadow', onClick && 'cursor-pointer', selected && 'ring-2 ring-btn', className)}>
      {children}
    </div>
  );
}

function Caption({ title, sub, brandId }: { title: React.ReactNode; sub?: React.ReactNode; brandId?: string | null }) {
  return (
    <div className="px-1 pt-2 min-w-0" style={{ height: CAPTION_H }}>
      <div className="truncate text-[13px] font-semibold leading-tight">{title}</div>
      {(sub || brandId) && <div className="flex items-center gap-1.5 min-w-0 mt-0.5"><BrandTag id={brandId} className="!py-0 !text-[10.5px]" />{sub && <div className="truncate text-[12px] leading-tight text-mute">{sub}</div>}</div>}
    </div>
  );
}

export type TileMenu = (close: () => void) => React.ReactNode;

/** A finished asset tile. `kind` switches between <img> and a muted <video> preview. */
export function MediaTile({ size, src, kind = 'image', title, sub, brandId, badge, selected, saved, selecting, onOpen, onSelect, onSave, onReuse, menu }: {
  size: Size; src: string; kind?: 'image' | 'video'; title: string; sub?: React.ReactNode; brandId?: string | null; badge?: React.ReactNode; selected?: boolean; saved?: boolean; selecting?: boolean;
  onOpen?: () => void; onSelect?: () => void; onSave?: () => void; onReuse?: () => void; menu?: TileMenu;
}) {
  const stop = (fn?: () => void) => (e: React.MouseEvent) => { e.stopPropagation(); fn?.(); };
  return (
    <Card size={size} selected={selected} onClick={selecting ? onSelect : onOpen} label={`Open ${title}`}>
      <div className="relative overflow-hidden rounded-[11px] bg-n-200" style={{ width: size.width, height: size.height }}>
        {kind === 'video'
          ? <video src={src} muted loop playsInline preload="metadata" className="h-full w-full object-cover" onMouseEnter={(e) => e.currentTarget.play().catch(() => {})} onMouseLeave={(e) => e.currentTarget.pause()} />
          : <img src={src} alt={title} loading="lazy" draggable={false} className="h-full w-full object-cover" />}
        {badge && <span className={cx('absolute bottom-2 left-2 transition-opacity', !selecting && 'group-hover:opacity-0')}>{badge}</span>}
        {kind === 'video' && <span className="absolute bottom-2 left-2 h-6 w-6 rounded-full bg-black/50 text-white flex items-center justify-center group-hover:hidden"><Play className="h-3 w-3 fill-white" /></span>}
        <div className={cx('absolute inset-0 transition-opacity', selected || selecting ? 'opacity-100' : 'opacity-0 group-hover:opacity-100')}>
          <div className="absolute inset-x-0 top-0 h-16 bg-gradient-to-b from-black/25 to-transparent pointer-events-none" />
          {onSelect && (
            <button role="checkbox" aria-label={`Select ${title}`} aria-checked={!!selected} onClick={stop(onSelect)}
              className={cx('absolute left-2 top-2 h-6 w-6 rounded-[7px] flex items-center justify-center border transition-colors', selected ? 'bg-btn border-btn text-on-btn' : 'bg-surface/90 border-white text-transparent hover:text-n-500')}>
              <Check className="h-3.5 w-3.5" strokeWidth={3} />
            </button>
          )}
          {onSave && (
            <button aria-label={`Save ${title}`} aria-pressed={saved} onClick={stop(onSave)} className="absolute right-2 top-2 h-8 w-8 rounded-full bg-surface/90 hover:bg-surface flex items-center justify-center">
              <Heart className={cx('h-4 w-4', saved ? 'fill-[#e5484d] text-[#e5484d]' : 'text-n-800')} />
            </button>
          )}
          {!selecting && (
            <div className="absolute inset-x-2 bottom-2 flex items-center justify-between">
              {onReuse ? <button onClick={stop(onReuse)} className="h-7 px-2.5 rounded-full bg-surface/90 hover:bg-surface text-[12px] font-medium inline-flex items-center gap-1"><CornerUpLeft className="h-3.5 w-3.5" />Reuse</button> : <span />}
              {menu && (
                <span onClick={(e) => e.stopPropagation()}>
                  <Popover align="end" width={200} trigger={({ toggle }) => <button aria-label={`More for ${title}`} onClick={toggle} className="h-7 w-7 rounded-full bg-surface/90 hover:bg-surface flex items-center justify-center"><MoreHorizontal className="h-4 w-4" /></button>}>
                    {(close) => menu(close)}
                  </Popover>
                </span>
              )}
            </div>
          )}
        </div>
      </div>
      <Caption title={title} sub={sub} brandId={brandId} />
    </Card>
  );
}

/** Placeholder for a queued/running/planning job, or a failed one with retry. */
export function PendingTile({ size, prompt, status, error, label, onRetry, onReuse, onDismiss }: {
  size: Size; prompt: string; status: string; error?: string; label?: string; onRetry?: () => void; onReuse?: () => void; onDismiss?: () => void;
}) {
  const failed = status === 'failed';
  return (
    <Card size={size}>
      <div className={cx('relative overflow-hidden rounded-[11px] flex items-center justify-center', failed ? 'bg-n-150' : 'dotgrid')} style={{ width: size.width, height: size.height }}
        role="progressbar" aria-label={failed ? 'Generation failed' : label || 'Generating image'}>
        {failed ? (
          <div className="px-3 text-center">
            <AlertTriangle className="mx-auto h-5 w-5 text-[#b45309]" />
            <div className="mt-1.5 text-[12px] text-n-700 line-clamp-3" title={error}>{error || 'Generation failed'}</div>
            <div className="mt-2 flex flex-wrap justify-center gap-1.5">
              {onRetry && <button onClick={onRetry} className="h-7 px-2.5 rounded-full bg-surface text-[12px] font-medium inline-flex items-center gap-1 hover:bg-n-25"><RotateCw className="h-3 w-3" />Try again</button>}
              {onReuse && <button onClick={onReuse} className="h-7 px-2.5 rounded-full bg-surface text-[12px] font-medium hover:bg-n-25">Reuse prompt</button>}
            </div>
          </div>
        ) : (
          <div className="h-10 w-10 rounded-full bg-surface/80 flex items-center justify-center shadow-sm"><Spinner className="h-5 w-5 text-n-750" /></div>
        )}
        {failed && onDismiss && <button aria-label="Dismiss" onClick={onDismiss} className="absolute right-2 top-2 h-6 w-6 rounded-full bg-surface/90 flex items-center justify-center"><X className="h-3.5 w-3.5" /></button>}
      </div>
      <Caption title={<span className={failed ? '' : 'shimmer-text'}>{prompt || 'Generating'}</span>} sub={failed ? 'Failed' : label || 'Generating image'} />
    </Card>
  );
}
