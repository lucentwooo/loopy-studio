// Build area: shared types and small components (scaled previews, status badges, build progress).
import { useEffect, useRef, useState } from 'react';
import { Check, X, Circle } from 'lucide-react';
import { cx, Spinner } from '../ui';

export type BuildStep = { key: string; role: 'Loopy' | 'Builder' | 'Checker'; label: string; status: 'waiting' | 'running' | 'done' | 'error'; detail?: string };
export type PageRow = {
  id: string; brand_id: string; product_id?: string; kind: string; kind_label: string; title: string; slug: string; status: 'building' | 'draft' | 'published' | 'failed';
  source_url?: string; funnel_id?: string; funnel_name?: string; step?: number; template?: string; prompt?: string; error?: string; published_at?: string;
  progress?: { busy?: string | null; detail?: string; steps: BuildStep[] }; visitors?: number; created_at: string; updated_at: string; has_html?: boolean;
};
export type FunnelInfo = { id: string; name: string; template?: string; steps: string[]; pages: { id: string; title: string; kind: string; kind_label: string; slug: string; status: string; step: number }[] };
export type FullPage = PageRow & { html?: string; spec?: any; funnel?: FunnelInfo | null; versions: number; busy: boolean };
export type Template = { id: string; kind: string; kind_label: string; category?: string; category_label?: string; kind_default?: boolean; name: string; description: string; outline: string[] };
export type FunnelTemplate = { id: string; name: string; tagline: string; steps: string[]; checkout: boolean; chain: string[] };
export type Kind = { id: string; label: string };

/** An iframe rendered at `frameWidth` CSS px and scaled down to fill its box. */
export function ScaledFrame({ src, srcDoc, frameWidth = 1280, className, title }: { src?: string; srcDoc?: string; frameWidth?: number; className?: string; title?: string }) {
  const box = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState({ w: 0, h: 0 });
  const [visible, setVisible] = useState(false);
  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setSize({ w: el.clientWidth, h: el.clientHeight }));
    ro.observe(el);
    const io = new IntersectionObserver((es) => { if (es.some((e) => e.isIntersecting)) { setVisible(true); io.disconnect(); } }, { rootMargin: '300px' });
    io.observe(el);
    return () => { ro.disconnect(); io.disconnect(); };
  }, []);
  const scale = size.w ? size.w / frameWidth : 0;
  return (
    <div ref={box} className={cx('relative overflow-hidden bg-surface', className)}>
      {visible && scale > 0 && (
        <iframe title={title || 'Preview'} src={src} srcDoc={srcDoc} tabIndex={-1} aria-hidden scrolling="no" sandbox="allow-scripts"
          style={{ width: frameWidth, height: size.h / scale, transform: `scale(${scale})`, transformOrigin: '0 0', border: 0, pointerEvents: 'none' }} />
      )}
    </div>
  );
}

const STATUS: Record<string, { label: string; cls: string }> = {
  building: { label: 'Building', cls: 'bg-[#fff4d6] text-[#8a5a00]' },
  draft: { label: 'Draft', cls: 'bg-pill text-n-750' },
  published: { label: 'Published', cls: 'bg-[#dff5e6] text-[#17663a]' },
  failed: { label: 'Failed', cls: 'bg-[#fde2e2] text-[#a11]' },
};
export function StatusBadge({ status, className }: { status: string; className?: string }) {
  const s = STATUS[status] || STATUS.draft;
  return <span className={cx('inline-flex items-center gap-1 rounded-full px-2 h-[22px] text-[11.5px] font-semibold', s.cls, className)}>{status === 'building' && <Spinner className="h-3 w-3" />}{s.label}</span>;
}

const ROLE_STYLE: Record<string, string> = { Loopy: 'bg-btn text-on-btn', Builder: 'bg-[#2f5bea] text-white', Checker: 'bg-[#17803d] text-white' };
export function RoleAvatar({ role, className }: { role: string; className?: string }) {
  return <span className={cx('h-7 w-7 shrink-0 rounded-full flex items-center justify-center text-[12px] font-semibold', ROLE_STYLE[role] || 'bg-pill', className)} title={role}>{role[0]}</span>;
}

export function ProgressSteps({ steps, compact }: { steps: BuildStep[]; compact?: boolean }) {
  return (
    <ol className="space-y-3">
      {steps.map((s) => (
        <li key={s.key} className="flex gap-3">
          <RoleAvatar role={s.role} />
          <div className="min-w-0 flex-1">
            <div className="flex items-start gap-2 text-[13.5px] leading-snug pt-1">
              <span><span className="font-semibold mr-1.5">{s.role}</span><span className={s.status === 'running' ? 'shimmer-text' : 'text-n-750'}>{s.label}</span></span>
              <span className="ml-auto shrink-0 pt-0.5">
                {s.status === 'running' && <Spinner className="h-3.5 w-3.5 text-n-500" />}
                {s.status === 'done' && <Check className="h-4 w-4 text-[#17803d]" />}
                {s.status === 'error' && <X className="h-4 w-4 text-red-600" />}
                {s.status === 'waiting' && <Circle className="h-3 w-3 text-n-400" />}
              </span>
            </div>
            {s.detail && !compact && <Detail text={s.detail} error={s.status === 'error'} />}
          </div>
        </li>
      ))}
    </ol>
  );
}

function Detail({ text, error }: { text: string; error?: boolean }) {
  const [open, setOpen] = useState(false);
  const long = text.length > 220;
  return (
    <div className={cx('mt-0.5 text-[12.5px] leading-snug', error ? 'text-red-600' : 'text-mute', long && !open && 'line-clamp-4', long && 'cursor-pointer')} onClick={() => long && setOpen(!open)} title={long && !open ? 'Show all' : undefined}>
      {text}
    </div>
  );
}

export const pct = (n: number | null | undefined, digits = 2) => (n == null ? '—' : `${(n * 100).toFixed(digits)}%`);
