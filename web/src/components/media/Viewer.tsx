// Generic media viewer shell: blurred backdrop, close, prev/next (←/→), large media with zoom, and a right panel slot.
import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { ChevronLeft, ChevronRight, X, ZoomIn, ZoomOut } from 'lucide-react';
import { cx } from '../ui';

export function MediaViewer({ src, kind = 'image', alt, onClose, onPrev, onNext, panel, panelWidth = 422 }: {
  src: string; kind?: 'image' | 'video'; alt?: string; onClose: () => void; onPrev?: () => void; onNext?: () => void; panel?: React.ReactNode; panelWidth?: number;
}) {
  const [zoom, setZoom] = useState(false);
  useEffect(() => setZoom(false), [src]);
  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement;
      if (t && (t.tagName === 'TEXTAREA' || t.tagName === 'INPUT' || t.isContentEditable)) { if (e.key === 'Escape') t.blur(); return; }
      if (e.key === 'Escape') onClose();
      else if (e.key === 'ArrowLeft' && onPrev) { e.preventDefault(); onPrev(); }
      else if (e.key === 'ArrowRight' && onNext) { e.preventDefault(); onNext(); }
    };
    document.addEventListener('keydown', k);
    return () => document.removeEventListener('keydown', k);
  }, [onClose, onPrev, onNext]);

  return createPortal(
    <div className="fixed inset-0 z-[60] flex bg-black/45 backdrop-blur-xl" role="dialog" aria-modal="true">
      <div className="relative flex-1 min-w-0 flex items-center justify-center p-6 pl-20 pr-20" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
        <button aria-label="Close" onClick={onClose} className="absolute left-5 top-5 h-10 w-10 rounded-full bg-n-250 hover:bg-surface flex items-center justify-center"><X className="h-5 w-5" /></button>
        {onPrev && <button aria-label="Previous image" onClick={onPrev} className="absolute left-5 top-1/2 -translate-y-1/2 h-11 w-11 rounded-full bg-surface shadow-pop flex items-center justify-center hover:bg-n-50"><ChevronLeft className="h-5 w-5" /></button>}
        {onNext && <button aria-label="Next image" onClick={onNext} className="absolute right-5 top-1/2 -translate-y-1/2 h-11 w-11 rounded-full bg-surface shadow-pop flex items-center justify-center hover:bg-n-50"><ChevronRight className="h-5 w-5" /></button>}
        {kind === 'video' ? (
          <video key={src} src={src} controls autoPlay playsInline className="max-h-full max-w-full rounded-[18px] shadow-pop bg-black" />
        ) : zoom ? (
          <div className="absolute inset-6 left-20 right-20 overflow-auto rounded-[18px] cursor-zoom-out" onClick={() => setZoom(false)}>
            <img src={src} alt={alt} className="max-w-none" />
          </div>
        ) : (
          <img src={src} alt={alt} onClick={() => setZoom(true)} className="max-h-full max-w-full object-contain rounded-[18px] shadow-pop cursor-zoom-in select-none" draggable={false} />
        )}
        {kind === 'image' && (
          <button aria-label={zoom ? 'Zoom out' : 'Zoom in'} aria-pressed={zoom} onClick={() => setZoom((z) => !z)} className="absolute right-5 top-5 h-10 w-10 rounded-full bg-n-250 hover:bg-surface flex items-center justify-center">
            {zoom ? <ZoomOut className="h-[18px] w-[18px]" /> : <ZoomIn className="h-[18px] w-[18px]" />}
          </button>
        )}
      </div>
      {panel && (
        <aside className={cx('shrink-0 m-3 ml-0 rounded-[20px] bg-surface shadow-pop overflow-y-auto')} style={{ width: panelWidth }}>
          {panel}
        </aside>
      )}
    </div>, document.body);
}
