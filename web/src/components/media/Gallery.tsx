// Reusable justified gallery: date sections + rows of mixed-aspect tiles that fill the width exactly.
// Works for any item that knows its aspect ratio (images, videos, pending jobs).
import React, { useLayoutEffect, useRef, useState } from 'react';
import { byDay } from '../ui';

export const TILE_PAD = 6; // card padding around the media (each side)
export const CAPTION_H = 44; // caption block under the media

/** Parses "9:16" / "auto" / width+height into width / height. */
export function aspectOf(ratio?: string | null, w?: number | null, h?: number | null) {
  if (w && h) return w / h;
  const m = String(ratio || '').match(/^(\d+(?:\.\d+)?):(\d+(?:\.\d+)?)$/);
  return m ? Number(m[1]) / Number(m[2]) : 1;
}

type Row = { idx: number[]; h: number };
export function layoutRows(aspects: number[], width: number, target: number, gap: number, pad = TILE_PAD): Row[] {
  const rows: Row[] = [];
  let cur: number[] = [];
  let sum = 0;
  const extra = (n: number) => n * pad * 2 + gap * (n - 1);
  aspects.forEach((a, i) => {
    cur.push(i); sum += a;
    if (sum * target + extra(cur.length) >= width) {
      const h = Math.min(target * 1.5, (width - extra(cur.length)) / sum);
      rows.push({ idx: cur, h });
      cur = []; sum = 0;
    }
  });
  if (cur.length) rows.push({ idx: cur, h: target });
  return rows;
}

export function useWidth<T extends HTMLElement>() {
  const ref = useRef<T>(null);
  const [w, setW] = useState(0);
  useLayoutEffect(() => {
    if (!ref.current) return;
    const ro = new ResizeObserver(([e]) => setW(Math.floor(e.contentRect.width)));
    ro.observe(ref.current);
    setW(Math.floor(ref.current.getBoundingClientRect().width));
    return () => ro.disconnect();
  }, []);
  return [ref, w] as const;
}

/** Lays out items in justified rows. renderItem gets the media box size (without card padding/caption). */
export function JustifiedRows<T>({ items, aspect, rowHeight, gap = 8, renderItem, itemKey }: {
  items: T[]; aspect: (t: T) => number; rowHeight: number; gap?: number;
  renderItem: (t: T, size: { width: number; height: number }) => React.ReactNode; itemKey: (t: T) => string;
}) {
  const [ref, width] = useWidth<HTMLDivElement>();
  const aspects = items.map((t) => Math.max(0.3, Math.min(3.5, aspect(t) || 1)));
  const rows = width ? layoutRows(aspects, width, rowHeight, gap) : [];
  return (
    <div ref={ref} className="w-full">
      {rows.map((r, ri) => (
        <div key={ri} className="flex" style={{ gap, marginBottom: gap }}>
          {r.idx.map((i) => (
            <React.Fragment key={itemKey(items[i])}>{renderItem(items[i], { width: Math.floor(aspects[i] * r.h), height: Math.floor(r.h) })}</React.Fragment>
          ))}
        </div>
      ))}
    </div>
  );
}

/** Date-grouped sections ("Today", "Yesterday", …), each a justified block. */
export function DateSections<T extends { created_at: string }>({ items, ...rest }: { items: T[] } & Omit<React.ComponentProps<typeof JustifiedRows<T>>, 'items'>) {
  const groups = byDay(items);
  return (
    <div className="space-y-6">
      {groups.map((g) => (
        <section key={g.label}>
          <h2 className="mb-3 text-[13px] font-semibold text-n-800">{g.label}</h2>
          <JustifiedRows items={g.items} {...rest} />
        </section>
      ))}
    </div>
  );
}
