// Shared UI kit: grey pills, black primary buttons, soft popovers.
import React, { useEffect, useId, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { X, Loader2 } from 'lucide-react';

export const cx = (...c: (string | false | null | undefined)[]) => c.filter(Boolean).join(' ');

/** Shared look for text fields, textareas and selects: white field, a border with 3:1 contrast, ink focus ring. */
export const FIELD = 'rounded-[10px] border border-field bg-surface text-sm text-ink outline-none transition-colors placeholder:text-n-550 hover:border-n-600 focus:border-ink focus:ring-2 focus:ring-ink/10 disabled:cursor-not-allowed disabled:opacity-50';
/** Inline text link: same weight and underline everywhere. */
export const LINK = 'font-medium text-ink underline underline-offset-2 decoration-n-400 hover:decoration-ink';

type BtnProps = React.ButtonHTMLAttributes<HTMLButtonElement> & { variant?: 'primary' | 'grey' | 'ghost' | 'outline' | 'danger'; size?: 'sm' | 'md' | 'lg'; icon?: React.ReactNode; loading?: boolean };
export function Button({ variant = 'grey', size = 'md', icon, loading, className, children, disabled, ...rest }: BtnProps) {
  const v = { primary: 'bg-btn text-on-btn hover:bg-btn-hover disabled:bg-off', grey: 'bg-pill text-ink hover:bg-n-250 disabled:opacity-50', ghost: 'text-ink hover:bg-hover disabled:opacity-40', outline: 'border border-line bg-surface hover:bg-n-25 disabled:opacity-50', danger: 'bg-red-600 text-white hover:bg-red-700 disabled:opacity-50' }[variant];
  const s = { sm: 'h-8 px-3 text-[13px] gap-1.5', md: 'h-9 px-4 text-sm gap-2', lg: 'h-11 px-5 text-[15px] gap-2' }[size];
  return (
    <button {...rest} disabled={disabled || loading} className={cx('inline-flex items-center justify-center rounded-[10px] font-medium transition-colors whitespace-nowrap disabled:cursor-not-allowed', v, s, className)}>
      {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : icon}
      {children}
    </button>
  );
}

export function CircleButton({ className, active, children, ...rest }: React.ButtonHTMLAttributes<HTMLButtonElement> & { active?: boolean }) {
  return <button {...rest} className={cx('h-10 w-10 shrink-0 rounded-full flex items-center justify-center transition-colors disabled:opacity-40', active ? 'bg-btn text-on-btn' : 'bg-soft text-n-750 hover:bg-n-200', className)}>{children}</button>;
}

export function Spinner({ className }: { className?: string }) { return <Loader2 className={cx('animate-spin', className || 'h-4 w-4')} />; }

export function Segmented<T extends string>({ value, onChange, options, className, size = 'md' }: { value: T; onChange: (v: T) => void; options: { value: T; label: React.ReactNode; icon?: React.ReactNode }[]; className?: string; size?: 'sm' | 'md' }) {
  return (
    <div className={cx('inline-flex items-center rounded-[10px] bg-pill p-[3px]', className)}>
      {options.map((o) => (
        <button key={o.value} type="button" aria-pressed={value === o.value} onClick={() => onChange(o.value)} className={cx('inline-flex items-center gap-1.5 rounded-[8px] font-medium transition-all', size === 'sm' ? 'h-7 px-2.5 text-[12.5px]' : 'h-8 px-3 text-[13px]', value === o.value ? 'bg-surface shadow-sm text-ink' : 'text-n-700 hover:text-ink')}>
          {o.icon}{o.label}
        </button>
      ))}
    </div>
  );
}

/** labelledBy / describedBy: ids of a visible title and description elsewhere (a settings row), instead of a repeated label. */
export function Switch({ checked, onChange, label, disabled, labelledBy, describedBy }: { checked: boolean; onChange: (v: boolean) => void; label?: React.ReactNode; disabled?: boolean; labelledBy?: string; describedBy?: string }) {
  return (
    <label className={cx('inline-flex items-center gap-2.5 select-none', disabled ? 'opacity-50' : 'cursor-pointer')}>
      <button type="button" disabled={disabled} role="switch" aria-checked={checked} aria-labelledby={labelledBy} aria-describedby={describedBy} onClick={() => onChange(!checked)} className={cx('relative h-[22px] w-[38px] shrink-0 rounded-full transition-colors', checked ? 'bg-btn' : 'bg-field')}>
        <span className={cx('absolute top-[3px] h-4 w-4 rounded-full shadow transition-all', checked ? 'bg-on-btn' : 'bg-white', checked ? 'left-[19px]' : 'left-[3px]')} />
      </button>
      {label && <span className="text-sm">{label}</span>}
    </label>
  );
}

export function Stepper({ value, onChange, min = 1, max = 10, label }: { value: number; onChange: (v: number) => void; min?: number; max?: number; label?: string }) {
  return (
    <div className="inline-flex items-center h-10 rounded-full bg-soft px-1 text-sm font-medium" aria-label={label}>
      <button className="h-8 w-8 rounded-full hover:bg-n-200 disabled:opacity-30" disabled={value <= min} onClick={() => onChange(value - 1)} aria-label={`Fewer ${label || ''}`}>−</button>
      <span className="w-6 text-center tabular-nums">{value}</span>
      <button className="h-8 w-8 rounded-full hover:bg-n-200 disabled:opacity-30" disabled={value >= max} onClick={() => onChange(value + 1)} aria-label={`More ${label || ''}`}>+</button>
    </div>
  );
}

/** Click-to-open popover anchored to its trigger, rendered in a portal. */
export function Popover({ trigger, children, align = 'start', side = 'bottom', className, open: openProp, onOpenChange, width }: { trigger: (p: { open: boolean; toggle: () => void }) => React.ReactNode; children: React.ReactNode | ((close: () => void) => React.ReactNode); align?: 'start' | 'end' | 'center'; side?: 'bottom' | 'top'; className?: string; open?: boolean; onOpenChange?: (o: boolean) => void; width?: number }) {
  const [openState, setOpenState] = useState(false);
  const open = openProp ?? openState;
  const setOpen = (o: boolean) => { setOpenState(o); onOpenChange?.(o); };
  const ref = useRef<HTMLSpanElement>(null);
  const pop = useRef<HTMLDivElement>(null);
  const [pos, setPos] = useState<{ top: number; left: number } | null>(null);
  useLayoutEffect(() => {
    if (!open || !ref.current) return;
    const place = () => {
      const r = ref.current!.getBoundingClientRect();
      const pw = pop.current?.offsetWidth || width || 240;
      const ph = pop.current?.offsetHeight || 200;
      let left = align === 'end' ? r.right - pw : align === 'center' ? r.left + r.width / 2 - pw / 2 : r.left;
      left = Math.max(8, Math.min(left, window.innerWidth - pw - 8));
      let top = side === 'top' || r.bottom + ph + 8 > window.innerHeight ? r.top - ph - 6 : r.bottom + 6;
      top = Math.max(8, top);
      setPos({ top, left });
    };
    place();
    const raf = requestAnimationFrame(place);
    window.addEventListener('resize', place);
    return () => { cancelAnimationFrame(raf); window.removeEventListener('resize', place); };
  }, [open, align, side, width]);
  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => { if (!pop.current?.contains(e.target as Node) && !ref.current?.contains(e.target as Node)) setOpen(false); };
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false); };
    document.addEventListener('mousedown', onDown); document.addEventListener('keydown', onKey);
    return () => { document.removeEventListener('mousedown', onDown); document.removeEventListener('keydown', onKey); };
  });
  return (
    <>
      <span ref={ref} className="inline-flex">{trigger({ open, toggle: () => setOpen(!open) })}</span>
      {open && createPortal(
        <div ref={pop} style={{ top: pos?.top ?? -9999, left: pos?.left ?? -9999, width }} className={cx('fixed z-[70] rounded-2xl bg-raised shadow-pop border border-ink/5 p-1.5 max-h-[70vh] overflow-y-auto', className)}>
          {typeof children === 'function' ? children(() => setOpen(false)) : children}
        </div>, document.body)}
    </>
  );
}

export function MenuItem({ icon, children, onClick, active, danger, hint, disabled }: { icon?: React.ReactNode; children: React.ReactNode; onClick?: () => void; active?: boolean; danger?: boolean; hint?: React.ReactNode; disabled?: boolean }) {
  return (
    <button disabled={disabled} onClick={onClick} className={cx('w-full flex items-center gap-2.5 rounded-[10px] px-2.5 py-2 text-left text-sm hover:bg-n-75 dark:hover:bg-white/[0.07] disabled:opacity-40', active && 'bg-n-100 dark:bg-white/[0.08] font-medium', danger && 'text-red-600')}>
      {icon && <span className="w-4 h-4 flex items-center justify-center text-n-700 shrink-0">{icon}</span>}
      <span className="flex-1 min-w-0">{children}</span>
      {hint && <span className="text-xs text-mute">{hint}</span>}
    </button>
  );
}
export const MenuLabel = ({ children }: { children: React.ReactNode }) => <div className="px-2.5 pt-2 pb-1 text-[11.5px] font-medium text-mute">{children}</div>;
export const MenuSep = () => <div className="my-1 h-px bg-line" />;

const FOCUSABLE = 'a[href], button:not([disabled]), input:not([disabled]):not([type=hidden]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

export function Modal({ open, onClose, children, className, title, wide, label }: { open: boolean; onClose: () => void; children: React.ReactNode; className?: string; title?: React.ReactNode; wide?: boolean; /** Accessible name when there is no visible title. */ label?: string }) {
  const titleId = useId();
  const box = useRef<HTMLDivElement>(null);
  const close = useRef(onClose); close.current = onClose;
  useEffect(() => {
    if (!open) return;
    const before = document.activeElement as HTMLElement | null;
    // Focus the first field (or anything focusable) unless a child already took focus with autoFocus.
    const t = setTimeout(() => {
      const el = box.current;
      if (el && !el.contains(document.activeElement)) (el.querySelector<HTMLElement>('input, textarea, select') || el.querySelector<HTMLElement>(FOCUSABLE) || el).focus();
    }, 0);
    const k = (e: KeyboardEvent) => {
      if (e.key === 'Escape') { close.current(); return; }
      if (e.key !== 'Tab' || !box.current) return;
      // Focus trap: Tab and Shift+Tab cycle inside the dialog.
      const items = [...box.current.querySelectorAll<HTMLElement>(FOCUSABLE)].filter((x) => x.offsetParent !== null);
      if (!items.length) { e.preventDefault(); return; }
      const first = items[0], last = items[items.length - 1];
      if (e.shiftKey && (document.activeElement === first || !box.current.contains(document.activeElement))) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    };
    document.addEventListener('keydown', k);
    return () => { clearTimeout(t); document.removeEventListener('keydown', k); if (before && document.contains(before)) before.focus(); };
  }, [open]);
  if (!open) return null;
  return createPortal(
    <div className="fixed inset-0 z-[60] flex items-center justify-center p-4 bg-black/30 backdrop-blur-[2px]" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div ref={box} role="dialog" aria-modal="true" aria-labelledby={title !== undefined ? titleId : undefined} aria-label={title === undefined ? label : undefined} tabIndex={-1}
        className={cx('relative bg-raised rounded-[20px] shadow-pop max-h-[92vh] overflow-y-auto outline-none', wide ? 'w-[min(1100px,96vw)]' : 'w-[min(520px,94vw)]', className)}>
        {title !== undefined && (
          <div className="flex items-center justify-between px-6 pt-5 pb-2">
            <h2 id={titleId} className="text-[17px] font-semibold">{title}</h2>
            <button onClick={onClose} className="h-8 w-8 rounded-full hover:bg-n-100 flex items-center justify-center" aria-label="Close"><X className="h-4 w-4" /></button>
          </div>
        )}
        {children}
      </div>
    </div>, document.body);
}

export function PageHeader({ icon, title, children, sub }: { icon?: React.ReactNode; title: React.ReactNode; children?: React.ReactNode; sub?: React.ReactNode }) {
  return (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-2 px-4 md:px-10 pt-6 pb-4 min-h-[68px]">
      <div className="flex items-center gap-3 min-w-0 max-w-full">
        {icon && <span className="text-n-800 shrink-0">{icon}</span>}
        <div className="min-w-0">
          <h1 className="text-[17px] font-semibold tracking-[-0.01em] truncate">{title}</h1>
          {sub && <div className="text-sm text-mute">{sub}</div>}
        </div>
      </div>
      {children && <div className="ml-auto flex flex-wrap items-center justify-end gap-2">{children}</div>}
    </div>
  );
}

export function Empty({ icon, title, children, action }: { icon?: React.ReactNode; title: React.ReactNode; children?: React.ReactNode; action?: React.ReactNode }) {
  return (
    <div className="flex flex-col items-center justify-center text-center py-20 px-6">
      {icon && <div className="mb-4 h-12 w-12 rounded-2xl bg-pill flex items-center justify-center text-n-750">{icon}</div>}
      <div className="text-[17px] font-semibold">{title}</div>
      {children && <div className="mt-1.5 text-sm text-mute max-w-md">{children}</div>}
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}

export function Card({ className, children, ...rest }: React.HTMLAttributes<HTMLDivElement>) {
  return <div {...rest} className={cx('rounded-2xl border border-line bg-surface', className)}>{children}</div>;
}

export function Input(props: React.InputHTMLAttributes<HTMLInputElement>) {
  return <input {...props} className={cx(FIELD, 'h-10 w-full px-3', props.className)} />;
}
export function Textarea(props: React.TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return <textarea {...props} className={cx(FIELD, 'w-full px-3 py-2.5 resize-y', props.className)} />;
}
export function Field({ label, children, hint }: { label: React.ReactNode; children: React.ReactNode; hint?: React.ReactNode }) {
  return <label className="block"><div className="mb-1.5 text-[13px] font-medium">{label}</div>{children}{hint && <div className="mt-1 text-xs text-mute">{hint}</div>}</label>;
}

/** Grey chip used in composers: icon square + small label + bold value. */
export function Chip({ icon, label, value, onClick, onClear, active, pressed }: { icon: React.ReactNode; label: string; value: React.ReactNode; onClick?: () => void; onClear?: () => void; active?: boolean; /** On/off chips: exposes the state as aria-pressed. */ pressed?: boolean }) {
  return (
    <div className={cx('group relative flex items-center gap-2.5 rounded-[14px] pl-2 pr-3 h-[52px] min-w-[120px] text-left cursor-pointer transition-colors', active ? 'bg-n-250' : 'bg-pill hover:bg-n-200')} onClick={onClick} role="button" tabIndex={0} aria-pressed={pressed}
      onKeyDown={(e) => { if (e.target === e.currentTarget && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); onClick?.(); } }} aria-label={`${label}: ${typeof value === 'string' ? value : ''}`}>
      <span className="h-8 w-8 rounded-[9px] bg-surface flex items-center justify-center text-n-750 overflow-hidden shrink-0">{icon}</span>
      <span className="min-w-0">
        <span className="block text-[11.5px] leading-tight text-mute">{label}</span>
        <span className="block text-[13px] font-semibold leading-tight truncate max-w-[130px]">{value}</span>
      </span>
      {onClear && <button onClick={(e) => { e.stopPropagation(); onClear(); }} className="absolute -top-1.5 -right-1.5 hidden group-hover:flex h-5 w-5 rounded-full bg-surface shadow items-center justify-center" aria-label={`Clear ${label}`}><X className="h-3 w-3" /></button>}
    </div>
  );
}

export function Toasts({ toasts }: { toasts: { id: number; msg: string; kind: string }[] }) {
  // Two live regions that always exist, so screen readers announce toasts added later: polite for info, assertive for errors.
  const box = 'fixed bottom-5 right-5 max-sm:left-5 z-[80] flex flex-col items-end gap-2 pointer-events-none';
  const item = (t: { id: number; msg: string; kind: string }) => <div key={t.id} className={cx('pointer-events-auto rounded-xl px-4 py-3 text-sm shadow-pop max-w-sm', t.kind === 'error' ? 'bg-red-600 text-white' : 'bg-btn text-on-btn')}>{t.msg}</div>;
  return createPortal(
    <div className={box}>
      <div role="status" aria-live="polite" className="flex flex-col items-end gap-2">{toasts.filter((t) => t.kind !== 'error').map(item)}</div>
      <div role="alert" aria-live="assertive" className="flex flex-col items-end gap-2">{toasts.filter((t) => t.kind === 'error').map(item)}</div>
    </div>, document.body);
}

export function timeAgo(iso?: string) {
  if (!iso) return '';
  const s = (Date.now() - Date.parse(iso)) / 1000;
  if (s < 60) return 'just now';
  if (s < 3600) return `${Math.floor(s / 60)}m ago`;
  if (s < 86400) return `${Math.floor(s / 3600)}h ago`;
  if (s < 7 * 86400) return `${Math.floor(s / 86400)}d ago`;
  return new Date(iso).toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
}
export function dayGroup(iso: string) {
  const d = new Date(iso); const t = new Date();
  const days = Math.floor((new Date(t.toDateString()).getTime() - new Date(d.toDateString()).getTime()) / 86400000);
  if (days === 0) return 'Today';
  if (days === 1) return 'Yesterday';
  if (days < 7) return d.toLocaleDateString(undefined, { weekday: 'long' });
  return d.toLocaleDateString(undefined, { month: 'long', day: 'numeric', year: d.getFullYear() !== t.getFullYear() ? 'numeric' : undefined });
}
/** Groups items by day label, preserving order. */
export function byDay<T extends { created_at: string }>(items: T[]) {
  const out: { label: string; items: T[] }[] = [];
  for (const it of items) { const l = dayGroup(it.created_at); const g = out[out.length - 1]; if (g?.label === l) g.items.push(it); else out.push({ label: l, items: [it] }); }
  return out;
}
export const fmtUsd = (n: number) => `$${(n || 0).toFixed(n < 1 ? 3 : 2)}`;
export const fmtDur = (s?: number) => (s ? `${Math.floor(s / 60)}:${String(Math.round(s % 60)).padStart(2, '0')}` : '');
