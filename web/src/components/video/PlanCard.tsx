// A Director project card: planning → editable plan review → per-shot render progress → final video.
import React, { useEffect, useMemo, useState } from 'react';
import { Clapperboard, Trash2, Play, RotateCw, ChevronDown, ChevronUp, Plus, Minus, Mic, AlertTriangle, CheckCircle2, Footprints, Copy as CopyIcon, Captions, BookOpen, ShieldCheck, Sparkles } from 'lucide-react';
import { api } from '../../lib/api';
import { useStore } from '../../lib/store';
import { Button, Spinner, Switch, Popover, MenuItem, cx, fmtUsd, timeAgo } from '../ui';
import { fmtTime } from './shared';
import { DirectorOptions } from './DirectorComposer';
import { BrandTag } from '../brand';

export type Shot = { n: number; duration: number; description: string; prompt: string; kit_refs: string[]; shows_product?: boolean; on_screen_text?: string | null; status?: string; job_id?: string; asset_id?: string; asset?: any; error?: string };
export type Line = { speaker?: string; line: string };
export type Hook = { n: number; opener?: string; visual?: string; lines?: Line[]; on_screen_text?: string | null; source?: string; shots?: Shot[] | null; final_asset_id?: string; final?: any; error?: string | null };
export type Estimate = { usd: number; video_usd: number; image_usd: number; voice_usd: number; clips: number; seconds: number; images: number; video_minutes: number };
export type Strategy = {
  research?: Record<string, any> | null; angle?: { who: string; promise: string; reason: string; not_said: string } | null;
  proof?: { quote: string; source?: string; id?: string | null; use?: string; verified?: boolean; found_in?: string | null }[];
  dials?: Record<string, string> | null; reference_ad?: { name: string; beats: string[] } | null;
  change_map?: { day?: { moment: string; before: string; after: string }[]; steps?: { step: string; change: string; we_see: string }[]; old_belief?: string; new_belief?: string } | null;
  stories?: { title: string; logline: string; beats?: string[]; realism?: string; chosen?: boolean }[]; chosen_why?: string;
  review?: { scorecard: { beat: string; score: string; working: string; fix: string }[]; fixes: { fix: string; before: string; after: string; why: string }[]; dial_check?: string; compliance_flags: { line: string; issue: string }[]; changes?: string[] } | null;
  research_check?: { item: string; status: string; note?: string }[]; realism_check?: { question: string; answer: string; pass: boolean }[];
};
export type Plan = {
  title: string; summary?: string; script: { shot: number | null; line: string }[]; voice?: { voice_id?: string; direction?: string }; shots: Shot[]; captions?: boolean;
  reference?: { asset_id: string; mode: string; hook?: string; frames?: { t: number; url: string }[] };
  step?: string; mode?: 'skills' | 'classic'; version?: string; native_dialogue?: boolean; hooks?: Hook[]; estimate?: Estimate;
  options?: { format: string; styles: string[]; era: string; language: string };
  skills?: { id: string; name: string; source: string; role: string; files: string[] }[]; brand_docs?: string[];
  decisions?: { step: string; choice: string; why: string }[]; strategy?: Strategy; flags?: { level: string; where: string; issue: string }[];
  storyboard?: { characters: { name: string; wardrobe: string; voice_profile: string; sheet_prompt: string; asset_id?: string | null }[]; locations: { name: string; plate_prompt: string; asset_id?: string | null }[]; product_description?: string; pace_check?: string[]; edit_notes?: string[] };
};
export type Project = { id: string; brand_id?: string | null; title: string; status: string; error?: string; input: any; plan: Plan | null; final_asset_id?: string; final?: any; created_at: string; updated_at?: string; saved?: number };

export function PlanCard({ p, options, onChanged, onOpenFinal }: { p: Project; options: DirectorOptions | null; onChanged: () => void; onOpenFinal: (id: string) => void }) {
  const { toast } = useStore();
  const [full, setFull] = useState<Project | null>(null);
  const [plan, setPlan] = useState<Plan | null>(p.plan);
  const [dirty, setDirty] = useState(false);
  const [busy, setBusy] = useState(false);
  const [open, setOpen] = useState<number | null>(null);
  const [rate, setRate] = useState<number | null>(null);

  useEffect(() => { if (!dirty) setPlan(p.plan); }, [p.plan, dirty]);
  // Shot thumbnails while rendering.
  useEffect(() => { if (p.status === 'rendering' || p.status === 'assembling' || p.status === 'failed' || (p.status === 'done' && p.plan?.hooks?.some((h) => h.shots?.length))) api.get<Project>(`/api/director/${p.id}`).then(setFull).catch(() => {}); }, [p]);
  const model = p.input?.model || 'seedance-2';
  useEffect(() => { api.post<{ usd: number }>('/api/videos/estimate', { model, duration: 10, resolution: p.input?.resolution }).then((r) => setRate(r.usd / 10)).catch(() => {}); }, [model, p.input?.resolution]);

  const total = useMemo(() => (plan?.shots || []).reduce((s, x) => s + (Number(x.duration) || 0), 0), [plan]);
  const edit = (fn: (pl: Plan) => Plan) => { setPlan((x) => (x ? fn(structuredClone(x)) : x)); setDirty(true); };
  const save = async () => { if (!plan) return; await api.patch(`/api/director/${p.id}`, { plan }); setDirty(false); };
  const render = async () => {
    setBusy(true);
    try { if (dirty) await save(); await api.post(`/api/director/${p.id}/render`, {}); onChanged(); }
    catch (e: any) { toast(e.message, 'error'); } finally { setBusy(false); }
  };
  const del = () => { if (confirm('Delete this plan?')) api.del(`/api/director/${p.id}`).then(onChanged); };
  const voices = options?.voices || [];
  const m = options?.models.find((x) => x.id === model);

  if (p.status === 'planning' || !plan || !plan.shots) {
    return (
      <Card>
        <div className="flex items-center gap-3">
          {p.status === 'failed' ? <AlertTriangle className="h-5 w-5 text-red-600" /> : <Spinner className="h-5 w-5" />}
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2 min-w-0"><div className="font-semibold truncate">{p.title}</div><BrandTag id={p.brand_id} /></div>
            <div className="text-[13px] text-mute">{p.status === 'failed' ? p.error : p.plan?.step ? `${p.plan.step}…` : p.input?.trace_url || p.input?.trace_asset_id ? 'Breaking down the reference video, then planning shots…' : 'Writing the script and shot list…'}</div>
          </div>
          {p.status === 'failed' && <Button size="sm" variant="ghost" icon={<Trash2 className="h-4 w-4" />} onClick={del}>Delete</Button>}
        </div>
      </Card>
    );
  }

  const rendering = p.status === 'rendering' || p.status === 'assembling';
  const shots = (full?.plan?.shots || plan.shots).map((s, i) => ({ ...plan.shots[i], ...s, ...(dirty ? { prompt: plan.shots[i]?.prompt, duration: plan.shots[i]?.duration, description: plan.shots[i]?.description } : {}) }));
  const editable = p.status === 'planned' || p.status === 'failed' || p.status === 'done';

  return (
    <Card>
      <div className="flex items-start gap-3">
        <span className="h-9 w-9 rounded-[10px] bg-pill flex items-center justify-center shrink-0"><Clapperboard className="h-4 w-4" /></span>
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2">
            <h3 className="font-semibold truncate">{plan.title}</h3>
            <StatusBadge status={p.status} />
            <BrandTag id={p.brand_id} />
            {plan.reference && <span className="text-[11.5px] rounded-full bg-pill px-2 py-0.5 inline-flex items-center gap-1">{plan.reference.mode === 'trace' ? <Footprints className="h-3 w-3" /> : <CopyIcon className="h-3 w-3" />}{plan.reference.mode === 'trace' ? 'Remade' : 'Cloned'}</span>}
          </div>
          <div className="text-[13px] text-mute line-clamp-2">{plan.summary || p.input?.prompt} · {plan.shots.length} shots · {fmtTime(total)} · {m?.label || model} · {timeAgo(p.created_at)}</div>
          {plan.options && <div className="mt-1 flex flex-wrap gap-1 text-[11.5px]">
            {[plan.options.format, ...(plan.options.styles || []).filter((x) => x !== 'Auto'), plan.options.era !== 'Auto' ? plan.options.era : '', plan.options.language !== 'Auto' ? plan.options.language : '', plan.version ? `Director ${plan.version}` : ''].filter(Boolean).map((t) => <span key={t} className="rounded-full bg-pill px-2 py-0.5">{t}</span>)}
            {(plan.skills || []).map((k) => <span key={k.id} className="rounded-full bg-[#e6f0ff] text-[#1f4fa8] px-2 py-0.5 inline-flex items-center gap-1"><BookOpen className="h-3 w-3" />{k.name}</span>)}
          </div>}
        </div>
        {!rendering && <Button size="sm" variant="ghost" icon={<Trash2 className="h-4 w-4" />} onClick={del} aria-label="Delete plan" />}
      </div>

      {p.status === 'failed' && p.error && <div className="mt-3 rounded-[10px] bg-[#fdeeee] text-red-700 text-[13px] px-3 py-2">{p.error}</div>}

      {plan.reference?.frames?.length ? (
        <div className="mt-3 flex gap-1.5 overflow-x-auto">{plan.reference.frames.map((f) => <img key={f.t} src={f.url} title={`${f.t}s`} className="h-20 rounded-[8px]" />)}</div>
      ) : null}

      {(plan.flags?.length || plan.strategy || plan.hooks?.length) ? <PlanStrategy plan={plan} /> : null}

      <div className="mt-4 grid grid-cols-[minmax(0,1fr)_300px] gap-5">
        <div>
          <div className="text-[12px] font-medium text-mute mb-1.5">Shots</div>
          <ol className="space-y-2">
            {shots.map((s, i) => (
              <li key={i} className="rounded-[12px] bg-n-50 p-2.5">
                <div className="flex items-start gap-2.5">
                  <ShotThumb s={s} />
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 text-[13px]">
                      <span className="font-semibold">Shot {i + 1}</span>
                      {editable ? (
                        <span className="inline-flex items-center rounded-full bg-surface h-6 text-[12px]">
                          <button aria-label="Shorter" className="h-6 w-6 rounded-full hover:bg-pill flex items-center justify-center" onClick={() => edit((pl) => { pl.shots[i].duration = Math.max(m?.min || 4, pl.shots[i].duration - 1); return pl; })}><Minus className="h-3 w-3" /></button>
                          <span className="tabular-nums w-7 text-center">{s.duration}s</span>
                          <button aria-label="Longer" className="h-6 w-6 rounded-full hover:bg-pill flex items-center justify-center" onClick={() => edit((pl) => { pl.shots[i].duration = Math.min(m?.max || 15, pl.shots[i].duration + 1); return pl; })}><Plus className="h-3 w-3" /></button>
                        </span>
                      ) : <span className="text-mute tabular-nums">{s.duration}s</span>}
                      {s.on_screen_text && <span className="truncate text-[12px] text-mute">“{s.on_screen_text}”</span>}
                      <button className="ml-auto h-6 w-6 rounded-full hover:bg-surface flex items-center justify-center" aria-label="Show prompt" onClick={() => setOpen(open === i ? null : i)}>{open === i ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}</button>
                    </div>
                    {editable ? <input aria-label={`Shot ${i + 1} description`} value={s.description} onChange={(e) => edit((pl) => { pl.shots[i].description = e.target.value; return pl; })} className="mt-1 w-full bg-transparent text-[13px] outline-none focus:bg-surface rounded px-1 -mx-1" />
                      : <div className="mt-1 text-[13px]">{s.description}</div>}
                    {s.error && <div className="mt-1 text-[12px] text-red-600">{s.error}</div>}
                    {open === i && (
                      <textarea aria-label={`Shot ${i + 1} prompt`} readOnly={!editable} value={s.prompt} rows={6} onChange={(e) => edit((pl) => { pl.shots[i].prompt = e.target.value; return pl; })} className="mt-2 w-full rounded-[10px] bg-surface p-2.5 text-[12.5px] leading-relaxed outline-none resize-y" />
                    )}
                  </div>
                </div>
              </li>
            ))}
          </ol>
        </div>
        <div className="space-y-3">
          <div>
            <div className="text-[12px] font-medium text-mute mb-1.5">{plan.native_dialogue ? 'Dialogue (spoken on camera)' : 'Voiceover script'}</div>
            <div className="rounded-[12px] bg-n-50 p-2.5 space-y-1.5">
              {plan.script.length === 0 && <div className="text-[13px] text-mute">No voiceover.</div>}
              {plan.script.map((l, i) => (
                editable ? <textarea key={i} aria-label={`Line ${i + 1}`} rows={Math.max(2, Math.ceil(l.line.length / 38))} value={l.line} onChange={(e) => edit((pl) => { pl.script[i].line = e.target.value; return pl; })} className="w-full bg-surface rounded-[8px] p-2 text-[13px] leading-snug outline-none resize-none" />
                  : <p key={i} className="text-[13px] leading-snug">{l.line}</p>
              ))}
            </div>
          </div>
          {!plan.native_dialogue && <div className="flex items-center justify-between rounded-[12px] bg-n-50 px-3 py-2">
            <span className="flex items-center gap-2 text-[13px]"><Mic className="h-4 w-4" />Voice</span>
            <Popover width={260} align="end" trigger={({ toggle }) => <button disabled={!editable} onClick={toggle} className="text-[13px] font-semibold">{voices.find((v) => v.id === plan.voice?.voice_id)?.name || 'Default'}</button>}>
              {(close) => voices.map((v) => <MenuItem key={v.id} active={plan.voice?.voice_id === v.id} hint={v.desc} onClick={() => { edit((pl) => { pl.voice = { ...(pl.voice || {}), voice_id: v.id }; return pl; }); close(); }}>{v.name}</MenuItem>)}
            </Popover>
          </div>}
          <div className="flex items-center justify-between rounded-[12px] bg-n-50 px-3 py-2">
            <span className="flex items-center gap-2 text-[13px]"><Captions className="h-4 w-4" />Captions</span>
            <Switch checked={plan.captions !== false} disabled={!editable} onChange={(v) => edit((pl) => { pl.captions = v; return pl; })} />
          </div>
          {p.status === 'done' && p.final ? (
            <button onClick={() => onOpenFinal(p.final.id)} className="relative w-full overflow-hidden rounded-[14px] bg-black" style={{ aspectRatio: `${p.final.width || 9}/${p.final.height || 16}`, maxHeight: 360 }}>
              <video src={`${p.final.url}#t=0.1`} muted preload="metadata" className="h-full w-full object-contain" />
              <span className="absolute inset-0 flex items-center justify-center"><span className="h-12 w-12 rounded-full bg-surface/90 flex items-center justify-center"><Play className="h-5 w-5 fill-ink" /></span></span>
            </button>
          ) : null}
          {(full?.plan?.hooks || []).filter((h) => h.final || h.error).map((h) => (
            <div key={h.n} className="rounded-[12px] bg-n-50 px-3 py-2 text-[12.5px] flex items-center gap-2">
              <Sparkles className="h-3.5 w-3.5" />Hook {h.n}{h.final ? <button className="ml-auto font-semibold" onClick={() => onOpenFinal(h.final.id)}>Open</button> : <span className="ml-auto text-red-600 truncate">{h.error}</span>}
            </div>
          ))}
          {editable && (
            <div className="space-y-1.5">
              <Button variant="primary" className="w-full" size="lg" loading={busy} icon={p.status === 'planned' ? <Play className="h-4 w-4" /> : <RotateCw className="h-4 w-4" />} onClick={render}>
                {p.status === 'planned' ? 'Render' : p.status === 'done' ? 'Re-render changed shots' : 'Retry render'}
              </Button>
              <div className="text-center text-[12px] text-mute">{plan.estimate && !dirty
                ? `About ${fmtUsd(plan.estimate.usd)}: ${plan.estimate.clips} clips (${fmtUsd(plan.estimate.video_usd)})${plan.estimate.images ? `, ${plan.estimate.images} sheets and plates (${fmtUsd(plan.estimate.image_usd)})` : ''}${plan.estimate.voice_usd ? ', voiceover' : ''}. ${plan.estimate.video_minutes} video minutes.`
                : `${rate != null ? `About ${fmtUsd(rate * total)} for ${plan.shots.length} clips` : ''}${plan.script.length && !plan.native_dialogue ? ' + voiceover' : ''}.`} Shots that already rendered are reused.</div>
              {dirty && <button className="w-full text-[12.5px] text-mute hover:text-ink" onClick={save}>Save edits without rendering</button>}
            </div>
          )}
          {rendering && <div className="rounded-[12px] bg-n-50 px-3 py-2.5 text-[13px] flex items-center gap-2"><Spinner className="h-4 w-4" />{p.status === 'assembling' ? 'Assembling: joining shots, laying the voiceover, captions' : `Rendering ${shots.filter((s) => s.status === 'done').length} of ${shots.length} shots`}</div>}
        </div>
      </div>
    </Card>
  );
}

function ShotThumb({ s }: { s: Shot }) {
  const cls = 'h-14 w-10 rounded-[8px] shrink-0 overflow-hidden flex items-center justify-center';
  if (s.asset?.url) return <video src={`${s.asset.url}#t=0.5`} muted preload="metadata" className={cx(cls, 'object-cover bg-black')} />;
  if (s.status === 'rendering') return <span className={cx(cls, 'bg-n-200')}><Spinner className="h-4 w-4" /></span>;
  if (s.status === 'failed') return <span className={cx(cls, 'bg-[#fdeeee]')}><AlertTriangle className="h-4 w-4 text-red-600" /></span>;
  if (s.status === 'done') return <span className={cx(cls, 'bg-n-200')}><CheckCircle2 className="h-4 w-4" /></span>;
  return <span className={cx(cls, 'bg-n-200 text-[12px] font-semibold text-mute')}>{s.n}</span>;
}

function StatusBadge({ status }: { status: string }) {
  const map: Record<string, [string, string]> = { planned: ['Review plan', 'bg-[#fff4d6] text-[#8a5a00]'], rendering: ['Rendering', 'bg-[#e6f0ff] text-[#1f4fa8]'], assembling: ['Assembling', 'bg-[#e6f0ff] text-[#1f4fa8]'], done: ['Ready', 'bg-[#e3f6e8] text-[#17663a]'], failed: ['Failed', 'bg-[#fdeeee] text-red-700'] };
  const [label, cls] = map[status] || [status, 'bg-pill'];
  return <span className={cx('text-[11.5px] font-medium rounded-full px-2 py-0.5 shrink-0', cls)}>{label}</span>;
}

function Card({ children }: { children: React.ReactNode }) {
  return <div className="rounded-[18px] border border-line bg-surface p-4 shadow-[0_1px_2px_#0000000a]">{children}</div>;
}

const SCORE: Record<string, string> = { green: '🟢', yellow: '🟡', red: '🔴' };

/** Collapsible strategy panel: skills, angle, proof, stories, hooks, review, checks, decisions. */
function PlanStrategy({ plan }: { plan: Plan }) {
  const st = plan.strategy || {};
  const errors = (plan.flags || []).filter((f) => f.level === 'error').length;
  const unverified = (st.proof || []).filter((q) => !q.verified).length;
  return (
    <details className="mt-3 rounded-[12px] bg-n-50 px-3 py-2 group">
      <summary className="cursor-pointer text-[13px] font-semibold flex items-center gap-2 list-none">
        <ChevronDown className="h-3.5 w-3.5 transition-transform group-open:rotate-180" />
        {plan.mode === 'skills' ? 'How this was planned: skills, angle, proof, hooks, review' : 'Plan notes'}
        {(plan.flags || []).length > 0 && <span className={cx('ml-auto text-[11.5px] rounded-full px-2 py-0.5 font-medium', errors ? 'bg-[#fdeeee] text-red-700' : 'bg-[#fff4d6] text-[#8a5a00]')}>{plan.flags!.length} check{plan.flags!.length > 1 ? 's' : ''} to review</span>}
        {!(plan.flags || []).length && plan.mode === 'skills' && <span className="ml-auto text-[11.5px] rounded-full px-2 py-0.5 bg-[#e3f6e8] text-[#17663a] inline-flex items-center gap-1"><ShieldCheck className="h-3 w-3" />Checks passed</span>}
      </summary>
      <div className="mt-2 space-y-3 text-[12.5px] leading-snug">
        {plan.skills?.length ? <Sec title="Skills used">{plan.skills.map((k) => <div key={k.id}><b>{k.name}</b> <span className="text-mute">({k.source}, {k.role}): {k.files.join(', ')}</span></div>)}{plan.brand_docs?.length ? <div className="text-mute mt-0.5">Brand docs: {plan.brand_docs.join(', ')}</div> : null}</Sec> : null}
        {(plan.flags || []).length > 0 && <Sec title="Checks">{plan.flags!.map((f, i) => <div key={i} className={f.level === 'error' ? 'text-red-700' : 'text-[#8a5a00]'}>{f.where}: {f.issue}</div>)}</Sec>}
        {st.angle && <Sec title="Angle"><KV k="Who" v={st.angle.who} /><KV k="Promise" v={st.angle.promise} /><KV k="Reason" v={st.angle.reason} /><KV k="Not said" v={st.angle.not_said} /></Sec>}
        {st.proof?.length ? <Sec title={`Proof${unverified ? ` (${unverified} not found word for word)` : ''}`}>{st.proof.map((q, i) => (
          <div key={i} className="flex gap-1.5"><span className={q.verified ? 'text-[#17663a]' : 'text-red-600'} title={q.verified ? `Found in ${q.found_in}` : 'Not found word for word in the proof files or reviews'}>{q.verified ? '✓' : '⚠'}</span>
            <span>“{q.quote}” <span className="text-mute">{[q.source, q.id].filter(Boolean).join(' · ')}{q.use ? `. ${q.use}` : ''}</span></span></div>
        ))}</Sec> : null}
        {st.stories?.length ? <Sec title="Stories">{st.stories.map((x, i) => <div key={i} className={x.chosen ? 'font-medium' : 'text-n-700'}>{x.chosen ? '★ ' : '· '}{x.title}: {x.logline}</div>)}{st.chosen_why && <div className="text-mute mt-0.5">Why: {st.chosen_why}</div>}</Sec> : null}
        {st.change_map?.old_belief && <Sec title="Belief"><KV k="Old" v={st.change_map.old_belief} /><KV k="New" v={st.change_map.new_belief || ''} /></Sec>}
        {plan.hooks?.length ? <Sec title={`Hooks (${plan.hooks.length})`}>{plan.hooks.map((h) => (
          <div key={h.n}><b>{h.n}.</b> {h.opener && <span className="text-mute">{h.opener}: </span>}{(h.lines || []).map((l) => `${l.speaker ? `${l.speaker}: ` : ''}“${l.line}”`).join(' ')}{h.on_screen_text ? <span className="text-mute"> [text: {h.on_screen_text}]</span> : null}{h.shots?.length ? <span className="text-mute"> · {h.shots.length} clip{h.shots.length > 1 ? 's' : ''}</span> : null}</div>
        ))}</Sec> : null}
        {st.review && <Sec title="Review">
          {st.review.scorecard?.map((r, i) => <div key={i}>{SCORE[r.score] || r.score} <b>{r.beat}</b>: {r.fix || r.working}</div>)}
          {st.review.fixes?.length ? <div className="mt-1.5 space-y-1">{st.review.fixes.map((f, i) => <div key={i}><b>Fix {i + 1}.</b> {f.fix} <span className="text-mute">Before: “{f.before}” After: “{f.after}”. {f.why}</span></div>)}</div> : null}
          {st.review.compliance_flags?.length ? <div className="mt-1.5 text-[#8a5a00]">{st.review.compliance_flags.map((c, i) => <div key={i}>Compliance: “{c.line}” {c.issue}</div>)}</div> : null}
          {st.review.changes?.length ? <div className="mt-1.5 text-mute">Applied in the revised script: {st.review.changes.join('; ')}</div> : null}
        </Sec>}
        {st.realism_check?.length ? <Sec title="Realism check">{st.realism_check.map((r, i) => <div key={i}>{r.pass ? '✓' : '✗'} {r.question} <span className="text-mute">{r.answer}</span></div>)}</Sec> : null}
        {st.research_check?.length ? <Sec title="Research check">{st.research_check.map((r, i) => <div key={i}><b>{r.status}</b>: {r.item}{r.note ? <span className="text-mute"> ({r.note})</span> : null}</div>)}</Sec> : null}
        {plan.storyboard?.characters?.length ? <Sec title="Cast and places">{plan.storyboard.characters.map((c) => <div key={c.name}><b>{c.name}</b>: {c.wardrobe} <span className="text-mute">Voice: {c.voice_profile}</span></div>)}{plan.storyboard.locations.map((l) => <div key={l.name} className="text-n-700">Place: {l.name}</div>)}</Sec> : null}
        {plan.decisions?.length ? <Sec title="Decisions (auto mode)">{plan.decisions.map((d, i) => <div key={i}><b>{d.step}</b>: {d.choice} <span className="text-mute">{d.why}</span></div>)}</Sec> : null}
      </div>
    </details>
  );
}

function Sec({ title, children }: { title: string; children: React.ReactNode }) {
  return <section><div className="text-[11.5px] font-semibold uppercase tracking-wide text-mute mb-0.5">{title}</div>{children}</section>;
}
const KV = ({ k, v }: { k: string; v: string }) => <div><span className="text-mute">{k}:</span> {v}</div>;
