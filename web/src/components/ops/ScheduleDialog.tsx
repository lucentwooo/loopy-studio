// New/Edit Schedule dialog: Name, Task (+ Expand Task), When, Where, Files.
import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { X, ChevronUp, ChevronDown, Maximize2, Minimize2, Paperclip, FileText, Folder } from 'lucide-react';
import { api, Asset } from '../../lib/api';
import { useStore } from '../../lib/store';
import { Button, Spinner, cx, FIELD } from '../ui';
import { Select } from './common';

export type Frequency = { freq: 'hourly' | 'daily' | 'weekdays' | 'weekly' | 'monthly' | 'custom'; hour: number; minute: number; weekday: number; monthday: number; cron?: string };
export type ScheduleDraft = { id?: string; name: string; task: string; frequency: Frequency; timezone: string; where: 'new_chat' | 'one_chat'; project_id: string | null; chat_id?: string | null; files: string[] };

export const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
export const browserTz = () => Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
export function tzLabel(tz: string) {
  try { return new Intl.DateTimeFormat('en-US', { timeZone: tz, timeZoneName: 'shortOffset' }).formatToParts(new Date()).find((p) => p.type === 'timeZoneName')?.value || tz; } catch { return tz; }
}
export const blankDraft = (): ScheduleDraft => ({ name: '', task: '', frequency: { freq: 'weekly', hour: 9, minute: 0, weekday: 1, monthday: 1 }, timezone: browserTz(), where: 'new_chat', project_id: null, files: [] });

const pad = (n: number) => String(n).padStart(2, '0');
const clock = (h: number, m: number) => `${((h + 11) % 12) + 1}${m ? `:${pad(m)}` : ''}${h < 12 ? 'am' : 'pm'}`;
export function describe(f: Frequency) {
  const at = `at ${clock(f.hour, f.minute)}`;
  switch (f.freq) {
    case 'hourly': return f.minute ? `Every hour at :${pad(f.minute)}` : 'Every hour';
    case 'daily': return `Every day ${at}`;
    case 'weekdays': return `Every weekday ${at}`;
    case 'weekly': return `Every ${DAYS[f.weekday]} ${at}`;
    case 'monthly': return `Monthly on day ${f.monthday} ${at}`;
    default: return f.cron ? `Cron ${f.cron}` : 'Custom';
  }
}
const cronOk = (c?: string) => !!c && c.trim().split(/\s+/).length === 5 && /^[\d*,\-/a-zA-Z\s]+$/.test(c);

function TimeUnit({ value, onUp, onDown, label }: { value: string; onUp: () => void; onDown: () => void; label: string }) {
  return (
    <div className="flex flex-col items-center">
      <button type="button" onClick={onUp} aria-label={`Increase ${label}`} className="h-5 w-10 flex items-center justify-center text-mute hover:text-ink"><ChevronUp className="h-3.5 w-3.5" /></button>
      <span className="h-8 w-10 rounded-[8px] bg-surface flex items-center justify-center text-[14px] font-semibold tabular-nums" aria-label={label}>{value}</span>
      <button type="button" onClick={onDown} aria-label={`Decrease ${label}`} className="h-5 w-10 flex items-center justify-center text-mute hover:text-ink"><ChevronDown className="h-3.5 w-3.5" /></button>
    </div>
  );
}

export function ScheduleDialog({ open, initial, onClose, onSaved }: { open: boolean; initial: ScheduleDraft | null; onClose: () => void; onSaved: () => void }) {
  const { projects, toast } = useStore();
  const [d, setD] = useState<ScheduleDraft>(initial || blankDraft());
  const [expanded, setExpanded] = useState(false);
  const [files, setFiles] = useState<Asset[]>([]);
  const [uploading, setUploading] = useState(0);
  const [saving, setSaving] = useState(false);
  const [drag, setDrag] = useState(false);
  const fileInput = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!open) return;
    const init = initial || blankDraft();
    setD(init); setExpanded(false);
    Promise.all(init.files.map((id) => api.get<Asset>(`/api/assets/${id}`).catch(() => null))).then((xs) => setFiles(xs.filter(Boolean) as Asset[]));
  }, [open, initial]);
  useEffect(() => {
    if (!open) return;
    const k = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    document.addEventListener('keydown', k);
    return () => document.removeEventListener('keydown', k);
  }, [open, onClose]);

  if (!open) return null;
  const f = d.frequency;
  const setF = (p: Partial<Frequency>) => setD((x) => ({ ...x, frequency: { ...x.frequency, ...p } }));
  const h12 = ((f.hour + 11) % 12) + 1;
  const pm = f.hour >= 12;
  const setHour12 = (h: number, isPm = pm) => setF({ hour: (h % 12) + (isPm ? 12 : 0) });
  const valid = d.name.trim() && d.task.trim() && (f.freq !== 'custom' || cronOk(f.cron)) && !uploading;

  const addFiles = async (list: FileList | File[]) => {
    for (const file of Array.from(list)) {
      setUploading((n) => n + 1);
      try {
        const a = await api.upload(file);
        setFiles((xs) => [...xs, a]);
        setD((x) => ({ ...x, files: [...x.files, a.id] }));
      } catch (e: any) { toast(e.message, 'error'); } finally { setUploading((n) => n - 1); }
    }
  };
  const save = async () => {
    setSaving(true);
    try {
      const body = { name: d.name, task: d.task, frequency: d.frequency, timezone: d.timezone, where: d.where, project_id: d.project_id, files: d.files, ...(d.where === 'one_chat' && d.chat_id ? { chat_id: d.chat_id } : {}) };
      if (d.id) await api.patch(`/api/schedules/${d.id}`, body); else await api.post('/api/schedules', body);
      toast(d.id ? 'Schedule updated' : `Scheduled: ${describe(d.frequency)}`);
      onSaved(); onClose();
    } catch (e: any) { toast(e.message, 'error'); } finally { setSaving(false); }
  };

  const section = 'rounded-2xl bg-n-50 p-4';
  const heading = 'text-[13px] font-semibold mb-2.5';
  return createPortal(
    <div role="dialog" aria-modal="true" aria-label="Schedule" className="fixed inset-0 z-[60] flex items-center justify-center p-4 bg-black/30 backdrop-blur-[2px]" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div role="dialog" aria-label={d.id ? 'Edit schedule' : 'New schedule'} className={cx('relative bg-surface rounded-[22px] shadow-pop max-h-[92vh] flex flex-col', expanded ? 'w-[min(880px,96vw)]' : 'w-[min(600px,94vw)]')}>
        <div className="flex items-center gap-3 px-6 pt-5 pb-3">
          <input autoFocus value={d.name} onChange={(e) => setD({ ...d, name: e.target.value })} placeholder="New schedule" aria-label="Name" className="flex-1 min-w-0 text-[19px] font-semibold tracking-[-0.01em] outline-none placeholder:text-n-450" />
          <button onClick={onClose} aria-label="Close" className="h-8 w-8 rounded-full hover:bg-n-100 flex items-center justify-center shrink-0"><X className="h-4 w-4" /></button>
        </div>
        <div className="px-6 pb-2 overflow-y-auto space-y-3">
          <div className={section}>
            <div className="flex items-center justify-between mb-2">
              <div className="text-[13px] font-semibold">Task</div>
              <button onClick={() => setExpanded(!expanded)} aria-label="Expand task" className="h-7 w-7 rounded-full hover:bg-n-150 flex items-center justify-center text-n-700">{expanded ? <Minimize2 className="h-3.5 w-3.5" /> : <Maximize2 className="h-3.5 w-3.5" />}</button>
            </div>
            <textarea value={d.task} onChange={(e) => setD({ ...d, task: e.target.value })} placeholder="What should each run do?" aria-label="Task" rows={expanded ? 16 : 4} className="w-full resize-none bg-transparent text-[14px] leading-relaxed outline-none placeholder:text-n-500" />
          </div>

          <div className={section}>
            <div className={heading}>When</div>
            <div className="flex flex-wrap items-center gap-2.5">
              <Select label="Frequency" value={f.freq} onChange={(v) => setF({ freq: v, ...(v === 'custom' && !f.cron ? { cron: `${f.minute} ${f.hour} * * ${f.weekday}` } : {}) })} className="bg-surface hover:bg-n-25" width={180}
                options={[{ value: 'hourly', label: 'Hourly' }, { value: 'daily', label: 'Daily' }, { value: 'weekdays', label: 'Weekdays' }, { value: 'weekly', label: 'Weekly' }, { value: 'monthly', label: 'Monthly' }, { value: 'custom', label: 'Custom (cron)' }]} />
              {f.freq === 'weekly' && <Select label="Day" value={f.weekday} onChange={(v) => setF({ weekday: v })} className="bg-surface hover:bg-n-25" width={170} options={DAYS.map((x, i) => ({ value: i, label: x }))} />}
              {f.freq === 'monthly' && <Select label="Day of month" value={f.monthday} prefix="Day" onChange={(v) => setF({ monthday: v })} className="bg-surface hover:bg-n-25" width={140} options={Array.from({ length: 31 }, (_, i) => ({ value: i + 1, label: String(i + 1) }))} />}
              {f.freq !== 'custom' && (
                <div className="flex items-center gap-1 rounded-[12px] bg-n-150 px-1.5">
                  {f.freq !== 'hourly' && <>
                    <TimeUnit label="Hour" value={pad(h12)} onUp={() => setHour12(h12 % 12 + 1)} onDown={() => setHour12(h12 === 1 ? 12 : h12 - 1)} />
                    <span className="font-semibold text-mute">:</span>
                  </>}
                  <TimeUnit label="Minute" value={pad(f.minute)} onUp={() => setF({ minute: (f.minute + 5) % 60 })} onDown={() => setF({ minute: (f.minute + 55) % 60 })} />
                  {f.freq !== 'hourly' && (
                    <button type="button" onClick={() => setHour12(h12, !pm)} aria-label="AM or PM" className="ml-1 h-8 px-2.5 rounded-[8px] bg-surface text-[13px] font-semibold hover:bg-n-25">{pm ? 'PM' : 'AM'}</button>
                  )}
                </div>
              )}
              {f.freq === 'custom' && (
                <input value={f.cron || ''} onChange={(e) => setF({ cron: e.target.value })} placeholder="0 9 * * 3" aria-label="Cron expression" className={cx(FIELD, 'h-9 w-44 px-3 font-mono text-[13px]', f.cron && !cronOk(f.cron) && 'ring-1 ring-red-400')} />
              )}
              <span className="text-[13px] text-mute" title={d.timezone}>{tzLabel(d.timezone)}</span>
            </div>
            <div className="mt-2.5 text-[12.5px] text-mute">{f.freq === 'custom' ? 'minute hour day-of-month month day-of-week, in your time zone' : describe(f)}</div>
          </div>

          <div className={section}>
            <div className={heading}>Where <span className="font-normal text-mute">· Where results go</span></div>
            <div className="flex flex-col gap-2">
              <label className="flex items-center gap-3 text-sm cursor-pointer">
                <input type="radio" name="where" checked={d.where === 'new_chat'} onChange={() => setD({ ...d, where: 'new_chat' })} className="accent-black h-4 w-4" />
                <span className="font-medium">New chat</span>
                <span className="text-mute text-[13px]">each run starts a fresh chat</span>
                {d.where === 'new_chat' && (
                  <span className="ml-auto" onClick={(e) => e.preventDefault()}>
                    <Select label="Project" value={d.project_id || ''} onChange={(v) => setD({ ...d, project_id: v || null })} className="bg-surface hover:bg-n-25 h-8" width={220}
                      options={[{ value: '', label: <span className="inline-flex items-center gap-1.5"><Folder className="h-3.5 w-3.5" />No project</span> }, ...projects.map((p) => ({ value: p.id, label: p.name }))]} />
                  </span>
                )}
              </label>
              <label className="flex items-center gap-3 text-sm cursor-pointer">
                <input type="radio" name="where" checked={d.where === 'one_chat'} onChange={() => setD({ ...d, where: 'one_chat' })} className="accent-black h-4 w-4" />
                <span className="font-medium">One chat</span>
                <span className="text-mute text-[13px]">{d.chat_id ? 'every run posts in the chat this came from' : 'every run posts in the same chat'}</span>
              </label>
            </div>
          </div>

          <div className={section}>
            <div className={heading}>Files</div>
            <div onDragOver={(e) => { e.preventDefault(); setDrag(true); }} onDragLeave={() => setDrag(false)} onDrop={(e) => { e.preventDefault(); setDrag(false); addFiles(e.dataTransfer.files); }}
              className={cx('rounded-xl border border-dashed px-4 py-4 flex items-center justify-between gap-3 transition-colors', drag ? 'border-ink bg-surface' : 'border-n-300')}>
              <span className="text-sm text-mute">{uploading ? <span className="inline-flex items-center gap-2"><Spinner className="h-3.5 w-3.5" />Uploading…</span> : 'Drop files to add'}</span>
              <Button size="sm" variant="outline" icon={<Paperclip className="h-3.5 w-3.5" />} onClick={() => fileInput.current?.click()}>Add files</Button>
              <input ref={fileInput} type="file" multiple hidden onChange={(e) => { if (e.target.files) addFiles(e.target.files); e.target.value = ''; }} />
            </div>
            {files.length > 0 && (
              <div className="mt-2.5 flex flex-wrap gap-2">
                {files.map((a) => (
                  <span key={a.id} className="inline-flex items-center gap-2 h-9 pl-1 pr-2 rounded-[10px] bg-surface text-[13px] max-w-[240px]">
                    {a.kind === 'image' ? <img src={a.url} alt="" className="h-7 w-7 rounded-md object-cover" /> : <span className="h-7 w-7 rounded-md bg-pill flex items-center justify-center"><FileText className="h-3.5 w-3.5" /></span>}
                    <span className="truncate">{a.title || a.id}</span>
                    <button aria-label={`Remove ${a.title || 'file'}`} onClick={() => { setFiles((xs) => xs.filter((x) => x.id !== a.id)); setD((x) => ({ ...x, files: x.files.filter((y) => y !== a.id) })); }} className="text-mute hover:text-ink"><X className="h-3.5 w-3.5" /></button>
                  </span>
                ))}
              </div>
            )}
          </div>
        </div>
        <div className="flex justify-end gap-2 px-6 py-4">
          <Button variant="ghost" onClick={onClose}>Cancel</Button>
          <Button variant="primary" disabled={!valid} loading={saving} onClick={save}>{d.id ? 'Save' : 'Schedule'}</Button>
        </div>
      </div>
    </div>, document.body);
}
