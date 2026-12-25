// Small pieces shared by the ops pages (Schedule, Connectors, Launch, Strategist, Settings).
import React, { useEffect, useState } from 'react';
import { Search, ChevronDown, Check, Image as ImageIcon, Video, X } from 'lucide-react';
import { api, Asset } from '../../lib/api';
import { Button, Modal, Popover, MenuItem, Segmented, Spinner, cx } from '../ui';

export function SearchBox({ value, onChange, placeholder, className }: { value: string; onChange: (v: string) => void; placeholder: string; className?: string }) {
  return (
    <label className={cx('flex items-center gap-2 h-9 rounded-[10px] border border-field bg-surface px-3 text-sm transition-colors hover:border-n-600 focus-within:border-ink focus-within:ring-2 focus-within:ring-ink/10', className)}>
      <Search className="h-4 w-4 text-mute shrink-0" />
      <input value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder} aria-label={placeholder} className="flex-1 min-w-0 bg-transparent outline-none placeholder:text-n-550" />
      {value && <button onClick={() => onChange('')} aria-label="Clear search" className="text-mute hover:text-ink"><X className="h-3.5 w-3.5" /></button>}
    </label>
  );
}

/** Grey pill that opens a menu of options. */
export function Select<T extends string | number>({ value, options, onChange, label, prefix, className, width = 220 }: { value: T; options: { value: T; label: React.ReactNode; hint?: React.ReactNode }[]; onChange: (v: T) => void; label?: string; prefix?: string; className?: string; width?: number }) {
  const cur = options.find((o) => o.value === value);
  return (
    <Popover width={width} trigger={({ toggle }) => (
      <button type="button" onClick={toggle} aria-label={label} className={cx('inline-flex items-center gap-1.5 h-9 rounded-[10px] bg-pill px-3 text-[13px] font-medium hover:bg-n-250 whitespace-nowrap', className)}>
        {prefix && <span className="text-mute font-normal">{prefix}</span>}{cur?.label ?? 'Select'}<ChevronDown className="h-3.5 w-3.5 text-mute" />
      </button>
    )}>
      {(close) => options.map((o) => (
        <MenuItem key={String(o.value)} active={o.value === value} hint={o.hint} onClick={() => { onChange(o.value); close(); }} icon={o.value === value ? <Check className="h-4 w-4" /> : <span />}>{o.label}</MenuItem>
      ))}
    </Popover>
  );
}

export function StatusPill({ status }: { status: string }) {
  const map: Record<string, string> = {
    succeeded: 'bg-emerald-50 text-emerald-700', completed: 'bg-emerald-50 text-emerald-700', published: 'bg-emerald-50 text-emerald-700', connected: 'bg-emerald-50 text-emerald-700',
    running: 'bg-blue-50 text-blue-700', publishing: 'bg-blue-50 text-blue-700', queued: 'bg-blue-50 text-blue-700',
    failed: 'bg-red-50 text-red-700', cancelled: 'bg-n-100 text-mute', draft: 'bg-n-100 text-n-750', exported: 'bg-amber-50 text-amber-800', paused: 'bg-n-100 text-n-750',
  };
  return <span className={cx('inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11.5px] font-medium capitalize', map[status] || 'bg-n-100 text-n-750')}>{status === 'running' || status === 'publishing' ? <Spinner className="h-3 w-3" /> : null}{status}</span>;
}

/** One-time tip, shown as a small card in the corner (never blocks the page). Remembered in localStorage. */
export function CoachTip({ id, title, body }: { id: string; title: string; body: string }) {
  const key = `lb.tip.${id}`;
  const [open, setOpen] = useState(() => !localStorage.getItem(key));
  const close = () => { localStorage.setItem(key, '1'); setOpen(false); };
  if (!open) return null;
  return (
    <div role="region" aria-label={title} className="fixed z-40 bottom-4 right-4 max-sm:left-4 sm:w-[340px] rounded-[16px] bg-surface border border-ink/[0.06] shadow-composer p-4">
      <div className="flex items-start justify-between gap-3">
        <h2 className="text-[14px] font-semibold">{title}</h2>
        <button onClick={close} aria-label="Close tip" className="h-7 w-7 -mt-1 -mr-1 rounded-full hover:bg-n-100 flex items-center justify-center"><X className="h-4 w-4" /></button>
      </div>
      <p className="mt-1 text-[13px] text-n-750 leading-snug">{body}</p>
      <div className="mt-3 flex justify-end"><Button size="sm" variant="primary" onClick={close}>Got it</Button></div>
    </div>
  );
}

export const fmtMoney = (n: number | null | undefined, digits = 2) => (n === null || n === undefined ? '–' : `$${Number(n).toLocaleString('en-US', { minimumFractionDigits: digits, maximumFractionDigits: digits })}`);
export const fmtPct = (n: number | null | undefined, digits = 1) => (n === null || n === undefined ? '–' : `${(n * 100).toFixed(digits)}%`);
export const fmtNum = (n: number | null | undefined) => (n === null || n === undefined ? '–' : Number(n).toLocaleString('en-US', { maximumFractionDigits: 0 }));
export const fmtDateTime = (iso?: string | null, tz?: string) => (iso ? new Date(iso).toLocaleString('en-US', { weekday: 'short', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit', ...(tz ? { timeZone: tz } : {}) }) : '–');

/** Picker of generated images and videos for Launch. */
export function AssetPicker({ open, onClose, onPick, exclude = [] }: { open: boolean; onClose: () => void; onPick: (ids: string[]) => void; exclude?: string[] }) {
  const [kind, setKind] = useState<'image' | 'video'>('image');
  const [items, setItems] = useState<Asset[] | null>(null);
  const [sel, setSel] = useState<string[]>([]);
  useEffect(() => {
    if (!open) return;
    setItems(null);
    api.get<Asset[]>(`/api/assets?kind=${kind}&role=generated,upload&limit=300`).then(setItems).catch(() => setItems([]));
  }, [open, kind]);
  useEffect(() => { if (!open) setSel([]); }, [open]);
  const list = (items || []).filter((a) => !exclude.includes(a.id));
  return (
    <Modal open={open} onClose={onClose} title="Add creatives" wide>
      <div className="px-6 pb-3 flex items-center gap-3">
        <Segmented value={kind} onChange={setKind} options={[{ value: 'image', label: 'Images', icon: <ImageIcon className="h-3.5 w-3.5" /> }, { value: 'video', label: 'Videos', icon: <Video className="h-3.5 w-3.5" /> }]} />
        <span className="text-sm text-mute">{sel.length ? `${sel.length} selected` : 'Click to select'}</span>
      </div>
      <div className="px-6 pb-4 min-h-[300px] max-h-[60vh] overflow-y-auto">
        {!items ? <div className="py-20 flex justify-center"><Spinner className="h-5 w-5 text-mute" /></div>
          : !list.length ? <div className="py-20 text-center text-sm text-mute">No {kind === 'image' ? 'images' : 'videos'} yet. Make some in {kind === 'image' ? 'Images' : 'Videos'} first.</div>
            : (
              <div className="grid grid-cols-[repeat(auto-fill,minmax(140px,1fr))] gap-3">
                {list.map((a) => {
                  const on = sel.includes(a.id);
                  return (
                    <button key={a.id} onClick={() => setSel((s) => (on ? s.filter((x) => x !== a.id) : [...s, a.id]))} className={cx('relative rounded-xl overflow-hidden bg-n-75 aspect-square ring-offset-2', on ? 'ring-2 ring-ink' : 'hover:opacity-90')} title={a.title || ''}>
                      {a.kind === 'video' ? <video src={a.url} className="h-full w-full object-cover" muted preload="metadata" /> : <img src={a.url} alt={a.title || ''} className="h-full w-full object-cover" loading="lazy" />}
                      {on && <span className="absolute top-2 right-2 h-6 w-6 rounded-full bg-btn text-on-btn flex items-center justify-center"><Check className="h-3.5 w-3.5" /></span>}
                    </button>
                  );
                })}
              </div>
            )}
      </div>
      <div className="px-6 py-4 border-t border-line flex justify-end gap-2">
        <Button variant="ghost" onClick={onClose}>Cancel</Button>
        <Button variant="primary" disabled={!sel.length} onClick={() => { onPick(sel); onClose(); }}>Add {sel.length || ''}</Button>
      </div>
    </Modal>
  );
}

/** Coloured initial badge used as a connector logo. */
export function ProviderLogo({ id, name, size = 40 }: { id: string; name: string; size?: number }) {
  const colors: Record<string, [string, string]> = {
    meta: ['#0866FF', '∞'], shopify: ['#5E8E3E', 'S'],
  };
  const [bg, label] = colors[id] || ['#6b6b6b', (name || '?').slice(0, 2).toUpperCase()];
  return (
    <span style={{ width: size, height: size, background: bg, fontSize: label.length > 1 ? size * 0.34 : size * 0.46 }} className="shrink-0 rounded-[12px] text-white font-semibold flex items-center justify-center select-none" aria-hidden>
      {label}
    </span>
  );
}
