// /schedule: recurring chat tasks. Schedules / Runs, suggestions per product, New Schedule dialog, prefill from a chat message.
import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { Plus, X, CalendarClock, MoreHorizontal, Play, Pencil, Trash2, MessageSquare, Repeat, ArrowUpRight } from 'lucide-react';
import { api } from '../lib/api';
import { useStore, useLive } from '../lib/store';
import { Button, Segmented, Switch, Popover, MenuItem, MenuSep, PageHeader, Empty, Spinner, timeAgo, cx } from '../components/ui';
import { SearchBox, Select, StatusPill, fmtDateTime } from '../components/ops/common';
import { ScheduleDialog, ScheduleDraft, blankDraft, browserTz, tzLabel, Frequency } from '../components/ops/ScheduleDialog';

type Schedule = { id: string; title: string; prompt: string; cron: string; timezone: string; enabled: boolean; when: string; where: 'new_chat' | 'one_chat'; chat_id?: string; project_id?: string; files: string[]; frequency?: Frequency; next_run_at?: string; last_run_at?: string; run_count: number };
type Run = { id: string; schedule_id: string; schedule_title: string; chat_id?: string; chat_title?: string; chat_deleted?: boolean; status: string; trigger: string; error?: string; created_at: string; finished_at?: string };
type Suggestion = { key: string; name: string; task: string; frequency: Frequency; project_id?: string | null };

const toDraft = (s: Schedule): ScheduleDraft => ({ id: s.id, name: s.title, task: s.prompt, frequency: s.frequency || { freq: 'custom', hour: 9, minute: 0, weekday: 1, monthday: 1, cron: s.cron }, timezone: s.timezone || browserTz(), where: s.where, project_id: s.project_id || null, chat_id: s.chat_id || null, files: s.files || [] });

export default function SchedulePage() {
  const { brand, allBrands, toast } = useStore();
  const [params, setParams] = useSearchParams();
  const nav = useNavigate();
  const [tab, setTab] = useState<'schedules' | 'runs'>(params.get('tab') === 'runs' ? 'runs' : 'schedules');
  const [q, setQ] = useState('');
  const [sort, setSort] = useState<'next_run' | 'last_run' | 'name' | 'created'>('next_run');
  const [list, setList] = useState<Schedule[] | null>(null);
  const [runs, setRuns] = useState<Run[] | null>(null);
  const [suggestions, setSuggestions] = useState<Suggestion[]>([]);
  const [dialog, setDialog] = useState<ScheduleDraft | null>(null);

  const load = useCallback(() => {
    if (!brand && !allBrands) return;
    api.get<Schedule[]>(`/api/schedules?sort=${sort}&q=${encodeURIComponent(q)}`).then(setList).catch(() => setList([]));
    api.get<Run[]>('/api/schedules/runs').then(setRuns).catch(() => setRuns([]));
    api.get<Suggestion[]>('/api/schedules/suggestions').then(setSuggestions).catch(() => {});
  }, [brand, allBrands, sort, q]);
  useEffect(() => { const t = setTimeout(load, q ? 200 : 0); return () => clearTimeout(t); }, [load, q]);
  useLive(['chat'], load, [load]);
  // Keep run statuses fresh while something is running.
  useEffect(() => {
    if (!runs?.some((r) => r.status === 'running')) return;
    const t = setInterval(load, 4000);
    return () => clearInterval(t);
  }, [runs, load]);

  // ?new=1 opens a blank dialog; ?new=chat&chat=<id>&message=<mid> prefills from a chat message.
  useEffect(() => {
    const n = params.get('new');
    if (!n) return;
    const clear = () => { ['new', 'chat', 'message', 'turn', 'project'].forEach((k) => params.delete(k)); setParams(params, { replace: true }); };
    if (n === 'chat' && params.get('chat')) {
      api.get(`/api/schedules/prefill?chat=${params.get('chat')}&message=${params.get('message') || params.get('turn') || ''}`)
        .then((p: any) => setDialog({ ...blankDraft(), name: p.name, task: p.task, files: p.files || [], project_id: p.project_id, chat_id: p.chat_id }))
        .catch((e) => { toast(e.message, 'error'); setDialog(blankDraft()); })
        .finally(clear);
    } else if (n === 'project' && params.get('project')) {
      // From a project page: new schedule whose runs land in that project.
      setDialog({ ...blankDraft(), project_id: params.get('project') }); clear();
    } else { setDialog(blankDraft()); clear(); }
  }, [params, setParams, toast]);

  const patch = async (s: Schedule, body: any) => {
    setList((xs) => xs?.map((x) => (x.id === s.id ? { ...x, ...('enabled' in body ? { enabled: body.enabled } : {}) } : x)) || xs);
    try { await api.patch(`/api/schedules/${s.id}`, body); load(); } catch (e: any) { toast(e.message, 'error'); load(); }
  };
  const runNow = async (s: Schedule) => {
    try {
      const r = await api.post<Run>(`/api/schedules/${s.id}/run`);
      toast(r.status === 'failed' ? `Run failed: ${r.error}` : `Running “${s.title}”`, r.status === 'failed' ? 'error' : 'info');
      load();
    } catch (e: any) { toast(e.message, 'error'); }
  };
  const remove = async (s: Schedule) => {
    if (!confirm(`Delete “${s.title}”? Past runs stay in their chats.`)) return;
    await api.del(`/api/schedules/${s.id}`); load();
  };
  const review = (sg: Suggestion) => setDialog({ ...blankDraft(), name: sg.name, task: sg.task, project_id: sg.project_id || null, frequency: { ...blankDraft().frequency, ...sg.frequency } });
  const dismiss = async (sg: Suggestion) => { setSuggestions((xs) => xs.filter((x) => x.key !== sg.key)); await api.post(`/api/schedules/suggestions/${encodeURIComponent(sg.key)}/dismiss`).catch(() => {}); };

  const filteredRuns = useMemo(() => (runs || []).filter((r) => !q || `${r.schedule_title} ${r.chat_title || ''}`.toLowerCase().includes(q.toLowerCase())), [runs, q]);

  return (
    <div className="h-full overflow-y-auto">
      <PageHeader title="Schedule" />
      <div className="px-4 md:px-10 pb-16">
        <div className="flex flex-wrap items-center gap-2.5 mb-6">
          <div role="radiogroup" aria-label="Schedules or runs"><Segmented value={tab} onChange={setTab} options={[{ value: 'schedules', label: 'Schedules' }, { value: 'runs', label: 'Runs' }]} /></div>
          <SearchBox value={q} onChange={setQ} placeholder={tab === 'runs' ? 'Search runs' : 'Search schedules'} className="w-[260px]" />
          <div className="ml-auto flex items-center gap-2">
            {tab === 'schedules' && <Select label="Sort" prefix="Sort:" value={sort} onChange={setSort} options={[{ value: 'next_run', label: 'Next run' }, { value: 'last_run', label: 'Last run' }, { value: 'name', label: 'Name' }, { value: 'created', label: 'Newest' }]} />}
            <Button variant="primary" icon={<Plus className="h-4 w-4" />} onClick={() => setDialog(blankDraft())}>New schedule</Button>
          </div>
        </div>

        {tab === 'schedules' && suggestions.length > 0 && !q && (
          <div className="mb-8">
            <div className="text-[13px] font-medium text-mute mb-2.5">Suggested for {brand?.name || 'you'}</div>
            <div className="grid grid-cols-[repeat(auto-fill,minmax(300px,1fr))] gap-3">
              {suggestions.slice(0, 6).map((sg) => (
                <div key={sg.key} className="relative rounded-2xl bg-n-50 p-4 flex flex-col">
                  <div className="flex items-start gap-2">
                    <span className="h-8 w-8 rounded-[9px] bg-surface flex items-center justify-center text-n-750 shrink-0"><Repeat className="h-4 w-4" /></span>
                    <h3 className="flex-1 min-w-0 text-[14.5px] font-semibold leading-tight pt-1.5 truncate"><button className="hover:underline text-left truncate max-w-full" onClick={() => review(sg)}>{sg.name}</button></h3>
                    <button onClick={() => dismiss(sg)} aria-label={`Dismiss ${sg.name}`} className="h-7 w-7 -mr-1 -mt-0.5 rounded-full hover:bg-n-200 flex items-center justify-center text-mute"><X className="h-3.5 w-3.5" /></button>
                  </div>
                  <p className="mt-2.5 text-[13.5px] leading-relaxed text-n-750 line-clamp-4 flex-1">{sg.task}</p>
                  <div className="mt-3">
                    <Button size="sm" variant="outline" aria-label={`Review ${sg.name}`} onClick={() => review(sg)}>Review</Button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {tab === 'schedules' ? (
          !list ? <div className="py-20 flex justify-center"><Spinner className="h-5 w-5 text-mute" /></div>
            : !list.length ? (
              <Empty icon={<CalendarClock className="h-5 w-5" />} title={q ? 'No schedules match' : 'No schedules yet'} action={!q && <Button variant="primary" icon={<Plus className="h-4 w-4" />} onClick={() => setDialog(blankDraft())}>New schedule</Button>}>
                {!q && 'Turn any task into a recurring run. Loopy does it on time and drops the result in a chat.'}
              </Empty>
            ) : (
              <div className="rounded-2xl border border-line divide-y divide-line">
                {list.map((s) => (
                  <div key={s.id} className={cx('flex items-center gap-4 px-5 py-4 hover:bg-n-25 cursor-pointer', !s.enabled && 'opacity-60')} onClick={() => setDialog(toDraft(s))}>
                    <span className="h-9 w-9 rounded-[10px] bg-pill flex items-center justify-center text-n-750 shrink-0"><CalendarClock className="h-4 w-4" /></span>
                    <div className="flex-1 min-w-0">
                      <div className="text-[14.5px] font-semibold truncate">{s.title}</div>
                      <div className="text-[13px] text-mute truncate">{s.when} · {tzLabel(s.timezone)} · {s.where === 'one_chat' ? 'One chat' : 'New chat'}{s.files?.length ? ` · ${s.files.length} file${s.files.length > 1 ? 's' : ''}` : ''}</div>
                    </div>
                    <div className="hidden md:block text-right text-[12.5px] w-[200px] shrink-0">
                      <div className="text-ink">{s.enabled ? <>Next: {fmtDateTime(s.next_run_at)}</> : 'Paused'}</div>
                      <div className="text-mute">{s.last_run_at ? `Last run ${timeAgo(s.last_run_at)}` : 'Never run'}</div>
                    </div>
                    <div onClick={(e) => e.stopPropagation()} className="flex items-center gap-2">
                      <Switch checked={s.enabled} onChange={(v) => patch(s, { enabled: v })} />
                      <Popover align="end" width={190} trigger={({ toggle }) => <button onClick={toggle} aria-label={`More for ${s.title}`} className="h-8 w-8 rounded-full hover:bg-n-150 flex items-center justify-center"><MoreHorizontal className="h-4 w-4" /></button>}>
                        {(close) => <>
                          <MenuItem icon={<Play className="h-4 w-4" />} onClick={() => { close(); runNow(s); }}>Run now</MenuItem>
                          <MenuItem icon={<Pencil className="h-4 w-4" />} onClick={() => { close(); setDialog(toDraft(s)); }}>Edit</MenuItem>
                          {s.chat_id && <MenuItem icon={<MessageSquare className="h-4 w-4" />} onClick={() => { close(); nav(`/chat/${s.chat_id}`); }}>Open chat</MenuItem>}
                          <MenuSep />
                          <MenuItem danger icon={<Trash2 className="h-4 w-4" />} onClick={() => { close(); remove(s); }}>Delete</MenuItem>
                        </>}
                      </Popover>
                    </div>
                  </div>
                ))}
              </div>
            )
        ) : (
          !runs ? <div className="py-20 flex justify-center"><Spinner className="h-5 w-5 text-mute" /></div>
            : !filteredRuns.length ? <Empty icon={<Play className="h-5 w-5" />} title="No runs yet">Runs appear here when a schedule fires or you press Run now.</Empty>
              : (
                <div className="rounded-2xl border border-line divide-y divide-line">
                  {filteredRuns.map((r) => (
                    <div key={r.id} className="flex items-center gap-4 px-5 py-3.5">
                      <div className="flex-1 min-w-0">
                        <div className="text-[14px] font-medium truncate">{r.schedule_title}</div>
                        <div className="text-[12.5px] text-mute truncate">{fmtDateTime(r.created_at)} · {r.trigger === 'manual' ? 'Run now' : 'On schedule'}{r.error ? ` · ${r.error}` : ''}</div>
                      </div>
                      <StatusPill status={r.status} />
                      {r.chat_id && !r.chat_deleted
                        ? <Link to={`/chat/${r.chat_id}`} className="inline-flex items-center gap-1 text-[13px] font-medium hover:underline w-[170px] justify-end truncate">{r.chat_title || 'Open chat'}<ArrowUpRight className="h-3.5 w-3.5 shrink-0" /></Link>
                        : <span className="text-[13px] text-mute w-[170px] text-right">{r.chat_deleted ? 'Chat deleted' : '–'}</span>}
                    </div>
                  ))}
                </div>
              )
        )}
      </div>
      <ScheduleDialog open={!!dialog} initial={dialog} onClose={() => setDialog(null)} onSaved={load} />
    </div>
  );
}
