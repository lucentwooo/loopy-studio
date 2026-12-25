// "Preview as Ad": the video inside a mock Instagram Reels or Feed frame with brand name and copy.
import React, { useState } from 'react';
import { Heart, MessageCircle, Send, Bookmark, MoreHorizontal, Music2, ChevronRight } from 'lucide-react';
import { Segmented, Spinner } from '../ui';

export type AdCopy = { primary_text?: string; headline?: string; description?: string; cta?: string };

export function AdPreview({ src, brand, copy, loading, ratio }: { src: string; brand: string; copy: AdCopy | null; loading?: boolean; ratio: number }) {
  const [mode, setMode] = useState<'reels' | 'feed'>('reels');
  const initial = (brand || 'B').slice(0, 1).toUpperCase();
  const handle = (brand || 'brand').toLowerCase().replace(/[^a-z0-9]+/g, '');
  const text = copy?.primary_text || '';
  const cta = copy?.cta || 'Shop Now';
  return (
    <div className="flex flex-col items-center gap-3">
      <Segmented size="sm" value={mode} onChange={setMode} options={[{ value: 'reels', label: 'Reels' }, { value: 'feed', label: 'Feed' }]} />
      {mode === 'reels' ? (
        <div className="relative w-[300px] aspect-[9/16] rounded-[26px] overflow-hidden bg-black shadow-pop">
          <video src={src} autoPlay loop muted playsInline className="absolute inset-0 h-full w-full object-cover" />
          <div className="absolute inset-x-0 top-0 p-3 flex items-center justify-between text-white text-[15px] font-semibold bg-gradient-to-b from-black/40 to-transparent"><span>Reels</span><MoreHorizontal className="h-5 w-5" /></div>
          <div className="absolute right-2.5 bottom-24 flex flex-col items-center gap-4 text-white text-[11px]">
            <span className="flex flex-col items-center"><Heart className="h-6 w-6" />2.1K</span>
            <span className="flex flex-col items-center"><MessageCircle className="h-6 w-6" />84</span>
            <Send className="h-6 w-6" />
            <MoreHorizontal className="h-6 w-6" />
          </div>
          <div className="absolute inset-x-0 bottom-0 p-3 pr-14 text-white bg-gradient-to-t from-black/70 via-black/30 to-transparent">
            <div className="flex items-center gap-2 text-[13px] font-semibold">
              <span className="h-7 w-7 rounded-full bg-surface text-ink flex items-center justify-center text-[12px] font-bold">{initial}</span>{handle}
              <span className="text-[11px] font-normal opacity-90">Sponsored</span>
            </div>
            <div className="mt-1.5 text-[12px] leading-snug line-clamp-2 whitespace-pre-line">{loading ? 'Writing copy…' : text}</div>
            <div className="mt-1 flex items-center gap-1 text-[11px] opacity-90"><Music2 className="h-3 w-3" />Original audio</div>
            <div className="mt-2 h-8 rounded-[8px] bg-surface/25 backdrop-blur flex items-center justify-between px-3 text-[13px] font-semibold">{cta}<ChevronRight className="h-4 w-4" /></div>
          </div>
        </div>
      ) : (
        <div className="w-[340px] rounded-[14px] overflow-hidden bg-surface border border-line shadow-pop">
          <div className="flex items-center gap-2 p-2.5">
            <span className="h-8 w-8 rounded-full bg-btn text-on-btn flex items-center justify-center text-[13px] font-bold">{initial}</span>
            <div className="leading-tight"><div className="text-[13px] font-semibold">{handle}</div><div className="text-[11px] text-mute">Sponsored</div></div>
            <MoreHorizontal className="ml-auto h-5 w-5" />
          </div>
          <div className="relative bg-black" style={{ aspectRatio: String(Math.max(0.8, Math.min(1.91, ratio))) }}>
            <video src={src} autoPlay loop muted playsInline className="absolute inset-0 h-full w-full object-cover" />
          </div>
          <div className="flex items-center justify-between px-3 py-2.5 bg-n-75">
            <div className="min-w-0"><div className="text-[11px] text-mute truncate">{copy?.description || `${handle}.com`}</div><div className="text-[13px] font-semibold truncate">{copy?.headline || brand}</div></div>
            <span className="shrink-0 h-8 px-3 rounded-[7px] bg-n-200 text-[13px] font-semibold flex items-center">{cta}</span>
          </div>
          <div className="flex items-center gap-3.5 px-3 pt-2.5"><Heart className="h-6 w-6" /><MessageCircle className="h-6 w-6" /><Send className="h-6 w-6" /><Bookmark className="ml-auto h-6 w-6" /></div>
          <div className="px-3 py-2.5 text-[13px] leading-snug whitespace-pre-line"><span className="font-semibold">{handle}</span> {loading ? <Spinner className="inline h-3 w-3" /> : text}</div>
        </div>
      )}
    </div>
  );
}
