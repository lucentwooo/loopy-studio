// /products/:id/reviews: ratings, every review (add / edit / delete / paste / CSV), and LLM themes:
// "What Customers Repeat" (8+ reviews) and "What Customers Complain About" (3 stars or lower).
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ChevronRight, Plus, Upload, Pencil, Trash2, Sparkles, Search, Quote } from 'lucide-react';
import { api } from '../lib/api';
import { useStore } from '../lib/store';
import { Button, Modal, Textarea, Input, Spinner, Segmented, Popover, MenuItem, cx, timeAgo } from '../components/ui';
import { Histogram, ProductFull, Review, Stars, ThemeResult, reviewStats } from '../components/products/shared';

const MIN = 8;

export default function ProductReviews() {
  const { id } = useParams();
  const { refresh, toast } = useStore();
  const [p, setP] = useState<ProductFull | null>(null);
  const [ins, setIns] = useState<{ repeat?: ThemeResult; complain?: ThemeResult }>({});
  const [busy, setBusy] = useState<'repeat' | 'complain' | null>(null);
  const [adding, setAdding] = useState(false);
  const [editing, setEditing] = useState<number | null>(null);
  const [q, setQ] = useState('');
  const [stars, setStars] = useState<number | null>(null);

  const load = useCallback(async () => {
    const [prod, ex] = await Promise.all([api.get<ProductFull>(`/api/products/${id}`), api.get(`/api/products/${id}/insights`).catch(() => null)]);
    setP(prod); setIns(ex?.review_insights || {});
  }, [id]);
  useEffect(() => { load(); }, [load]);
  useEffect(() => { if (p) document.title = `${p.name} reviews | Loopy Studio`; }, [p?.name]);

  const reviews = (p?.reviews || []) as Review[];
  const stats = reviewStats(reviews);
  const shown = useMemo(() => reviews.map((r, i) => ({ r, i })).filter(({ r }) => (!q || r.text.toLowerCase().includes(q.toLowerCase())) && (!stars || Math.round(r.rating || 0) === stars)), [reviews, q, stars]);
  const save = async (next: Review[]) => { setP((x) => (x ? { ...x, reviews: next as any } : x)); await api.patch(`/api/products/${id}`, { reviews: next }); refresh(['products']); };
  const runThemes = async (kind: 'repeat' | 'complain') => {
    setBusy(kind);
    try { const r = await api.post<ThemeResult>(`/api/products/${id}/reviews/themes`, { kind }); setIns((x) => ({ ...x, [kind]: r })); } catch (e: any) { toast(e.message, 'error'); } finally { setBusy(null); }
  };

  if (!p) return <div className="h-full flex items-center justify-center"><Spinner className="h-5 w-5 text-mute" /></div>;
  const low = reviews.filter((r) => r.rating && r.rating <= 3).length;

  return (
    <div className="h-full overflow-y-auto">
      <div className="flex items-center gap-3 px-4 md:px-10 pt-6 pb-1 min-h-[60px]">
        <nav className="flex items-center gap-1.5 text-[15px] min-w-0" aria-label="Breadcrumbs">
          <Link to="/products" className="text-mute hover:text-ink">Products</Link><ChevronRight className="h-4 w-4 text-n-450" />
          <Link to={`/products/${p.id}`} className="text-mute hover:text-ink truncate">{p.name}</Link><ChevronRight className="h-4 w-4 text-n-450" />
          <span className="font-semibold">Reviews</span>
        </nav>
        <div className="ml-auto flex gap-2"><Button size="sm" variant="primary" icon={<Plus className="h-4 w-4" />} onClick={() => setAdding(true)}>Add reviews</Button></div>
      </div>
      <h1 className="px-4 md:px-10 pb-4 text-[22px] font-semibold tracking-[-0.02em]">{p.name} reviews</h1>

      <div className="px-4 md:px-10 pb-12 grid grid-cols-1 xl:grid-cols-[minmax(0,1fr)_380px] gap-8">
        <div className="min-w-0 space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <div className="rounded-2xl border border-line p-5">
              <div className="text-[13px] font-medium text-mute">Ratings</div>
              <div className="mt-2 flex items-end gap-3"><span className="text-[34px] font-semibold leading-none tracking-[-0.03em]">{stats.avg ? stats.avg.toFixed(1) : '—'}</span><Stars value={stats.avg} size={16} /></div>
              <div className="mt-1.5 text-[13px] text-mute">{stats.avg ? `${stats.rated} rated` : 'No rating'} · {stats.count} review{stats.count === 1 ? '' : 's'}</div>
              <div className="mt-4"><Histogram hist={stats.hist} total={stats.rated} /></div>
            </div>
            <div className="rounded-2xl border border-line p-5 flex flex-col">
              <div className="text-[13px] font-medium text-mute">New reviews</div>
              <p className="mt-2 text-sm text-n-700">Connect a reviews app to see new reviews per month.</p>
              <Link to="/connectors" className="mt-auto pt-3 text-[13px] font-medium underline underline-offset-2 decoration-n-400">Connect a reviews app</Link>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="relative w-[260px]"><Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-n-500" /><Input className="pl-9 h-9" placeholder="Search reviews" value={q} onChange={(e) => setQ(e.target.value)} /></div>
            <Segmented size="sm" value={String(stars || 'all')} onChange={(v) => setStars(v === 'all' ? null : Number(v))} options={[{ value: 'all', label: 'All' }, ...[5, 4, 3, 2, 1].map((s) => ({ value: String(s), label: `${s}★` }))]} />
            <span className="ml-auto text-[13px] text-mute">{shown.length} of {reviews.length}</span>
          </div>

          {reviews.length ? (
            <div className="divide-y divide-line rounded-2xl border border-line">
              {shown.map(({ r, i }) => (
                <div key={i} className="group px-5 py-4">
                  <div className="flex items-center gap-2">
                    {r.rating ? <Stars value={r.rating} size={13} /> : <span className="text-[12px] text-mute">No rating</span>}
                    {r.date && <span className="text-[12px] text-mute">{r.date.length > 10 ? timeAgo(r.date) : r.date}</span>}
                    <div className="ml-auto flex gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                      <button aria-label="Edit review" onClick={() => setEditing(i)} className="h-7 w-7 rounded-full hover:bg-n-100 flex items-center justify-center"><Pencil className="h-3.5 w-3.5" /></button>
                      <button aria-label="Delete review" onClick={() => confirm('Delete this review?') && save(reviews.filter((_, j) => j !== i))} className="h-7 w-7 rounded-full hover:bg-n-100 flex items-center justify-center text-red-600"><Trash2 className="h-3.5 w-3.5" /></button>
                    </div>
                  </div>
                  <p className="mt-1.5 text-[14px] leading-relaxed whitespace-pre-wrap">{r.text}</p>
                  {r.source && <div className="mt-1.5 text-[12px] text-mute truncate">Source: {r.source}</div>}
                </div>
              ))}
              {!shown.length && <div className="px-5 py-8 text-center text-sm text-mute">No reviews match.</div>}
            </div>
          ) : (
            <div className="rounded-2xl border border-dashed border-n-300 p-10 text-center">
              <div className="font-semibold">No reviews yet</div>
              <p className="mt-1 text-sm text-mute">Paste real customer reviews or upload a CSV. Loopy quotes them word for word and never invents one.</p>
              <Button className="mt-4" variant="primary" icon={<Plus className="h-4 w-4" />} onClick={() => setAdding(true)}>Add reviews</Button>
            </div>
          )}
        </div>

        <div className="space-y-4">
          <ThemeCard title="What customers repeat" kind="repeat" result={ins.repeat} busy={busy === 'repeat'} onRun={() => runThemes('repeat')}
            locked={reviews.length < MIN ? `Themes show up once ${MIN} customers have written reviews.` : null} />
          <ThemeCard title="What customers complain about" kind="complain" result={ins.complain} busy={busy === 'complain'} onRun={() => runThemes('complain')}
            locked={!low ? 'Complaints show up once a customer leaves a review of 3 stars or lower.' : null} note={low ? `From ${low} review${low === 1 ? '' : 's'} at 3 stars or lower.` : undefined} />
        </div>
      </div>

      <AddReviews open={adding} productId={p.id} onClose={() => setAdding(false)} onDone={load} />
      <EditReview review={editing !== null ? reviews[editing] : null} onClose={() => setEditing(null)} onSave={(r) => { save(reviews.map((x, j) => (j === editing ? r : x))); setEditing(null); }} />
    </div>
  );
}

function ThemeCard({ title, result, busy, onRun, locked, note }: { title: string; kind: string; result?: ThemeResult; busy: boolean; onRun: () => void; locked: string | null; note?: string }) {
  return (
    <div className="rounded-2xl border border-line p-5">
      <div className="flex items-center gap-2">
        <h2 className="text-[15px] font-semibold">{title}</h2>
        {!locked && <Button size="sm" className="ml-auto" loading={busy} icon={<Sparkles className="h-4 w-4" />} onClick={onRun}>{result?.themes?.length ? 'Refresh' : 'Find themes'}</Button>}
      </div>
      {locked ? <p className="mt-2 text-sm text-mute">{locked}</p> : busy && !result ? <p className="mt-3 text-sm text-mute flex items-center gap-2"><Spinner className="h-4 w-4" />Reading the reviews…</p> : result?.themes?.length ? (
        <ul className="mt-3 space-y-3">
          {result.themes.map((t, i) => (
            <li key={i} className="rounded-xl bg-n-50 p-3">
              <div className="flex items-center gap-2"><span className="font-medium text-[13.5px]">{t.theme}</span><span className="ml-auto text-[12px] text-mute tabular-nums">{t.count} review{t.count === 1 ? '' : 's'}</span></div>
              {t.summary && <p className="mt-1 text-[13px] text-n-700">{t.summary}</p>}
              {t.quote && <p className="mt-1.5 text-[13px] italic flex gap-1.5"><Quote className="h-3.5 w-3.5 shrink-0 mt-0.5 text-n-500" />"{t.quote}"</p>}
            </li>
          ))}
          <li className="text-[12px] text-mute">{note ? `${note} ` : ''}Read {result.n} reviews{result.at ? ` · ${timeAgo(result.at)}` : ''}. Quotes are checked word for word.</li>
        </ul>
      ) : result?.message ? <p className="mt-2 text-sm text-mute">{result.message}</p> : <p className="mt-2 text-sm text-mute">{note ? `${note} ` : ''}Press Find Themes and Loopy groups what customers say, with a real quote for each.</p>}
    </div>
  );
}

function AddReviews({ open, productId, onClose, onDone }: { open: boolean; productId: string; onClose: () => void; onDone: () => void }) {
  const { toast } = useStore();
  const [mode, setMode] = useState<'paste' | 'csv'>('paste');
  const [text, setText] = useState('');
  const [csv, setCsv] = useState<{ name: string; body: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const file = useRef<HTMLInputElement>(null);
  const submit = async () => {
    setBusy(true);
    try {
      const r = await api.post(`/api/products/${productId}/reviews/import`, mode === 'csv' ? { csv: csv?.body, source: csv?.name } : { text });
      toast(`Added ${r.added} review${r.added === 1 ? '' : 's'}${r.skipped ? ` (${r.skipped} already there)` : ''}`);
      setText(''); setCsv(null); onDone(); onClose();
    } catch (e: any) { toast(e.message, 'error'); } finally { setBusy(false); }
  };
  return (
    <Modal open={open} onClose={onClose} title="Add reviews">
      <div className="px-6 pb-6 space-y-4">
        <Segmented value={mode} onChange={setMode} options={[{ value: 'paste', label: 'Paste' }, { value: 'csv', label: 'Upload CSV' }]} />
        {mode === 'paste' ? (
          <div>
            <Textarea autoFocus rows={8} value={text} onChange={(e) => setText(e.target.value)} placeholder={'One review per line, copied word for word.\nAdd a rating first if you have it: 5 | Keeps me full until lunch'} />
            <div className="mt-1 text-xs text-mute">Leave out reviewer names.</div>
          </div>
        ) : (
          <div>
            <button onClick={() => file.current?.click()} className="w-full rounded-xl border border-dashed border-n-300 p-6 text-sm text-mute hover:bg-n-25 flex flex-col items-center gap-2">
              <Upload className="h-5 w-5" />{csv ? csv.name : 'Choose a CSV with a "text" column (and "rating" if you have it)'}
            </button>
            <input ref={file} type="file" accept=".csv,text/csv" hidden onChange={async (e) => { const f = e.target.files?.[0]; if (f) setCsv({ name: f.name, body: await f.text() }); }} />
          </div>
        )}
        <div className="flex justify-end gap-2"><Button variant="ghost" onClick={onClose}>Cancel</Button><Button variant="primary" loading={busy} disabled={mode === 'paste' ? !text.trim() : !csv} onClick={submit}>Add</Button></div>
      </div>
    </Modal>
  );
}

function EditReview({ review, onClose, onSave }: { review: Review | null; onClose: () => void; onSave: (r: Review) => void }) {
  const [text, setText] = useState('');
  const [rating, setRating] = useState<number | null>(null);
  useEffect(() => { if (review) { setText(review.text); setRating(review.rating || null); } }, [review]);
  return (
    <Modal open={!!review} onClose={onClose} title="Edit review">
      <div className="px-6 pb-6 space-y-4">
        <Textarea rows={6} value={text} onChange={(e) => setText(e.target.value)} />
        <div className="flex items-center gap-2 text-sm">
          <span className="text-mute">Rating</span>
          {[1, 2, 3, 4, 5].map((s) => <button key={s} onClick={() => setRating(rating === s ? null : s)} className={cx('h-8 w-8 rounded-[10px] text-[13px] font-medium', rating === s ? 'bg-btn text-on-btn' : 'bg-pill')}>{s}</button>)}
        </div>
        <div className="flex justify-end gap-2"><Button variant="ghost" onClick={onClose}>Cancel</Button><Button variant="primary" disabled={!text.trim()} onClick={() => review && onSave({ ...review, text: text.trim(), rating })}>Save</Button></div>
      </div>
    </Modal>
  );
}
