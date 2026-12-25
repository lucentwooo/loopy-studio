// /videos/:id/edit: trim/split/delete segments on a timeline, captions, voiceover (TTS + ducked mix), render a new version.
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, Download, Scissors, Trash2, Play, Pause, RotateCcw, Captions, Mic, Wand2, Check, ExternalLink, Clapperboard } from 'lucide-react';
import { api, Job } from '../lib/api';
import { useStore, useLive } from '../lib/store';
import { Button, Switch, Spinner, Popover, MenuItem, Textarea, Empty, cx } from '../components/ui';
import { Timeline, Seg } from '../components/video/Timeline';
import { VideoDetail, useVideoOptions, fmtTime, versionLabel, ratioOf } from '../components/video/shared';

export default function VideoEdit() {
  const { id } = useParams();
  const { catalog, toast } = useStore();
  const opts = useVideoOptions();
  const [v, setV] = useState<VideoDetail | null>(null);
  const [missing, setMissing] = useState(false);
  const [strip, setStrip] = useState<string | null>(null);
  const [segs, setSegs] = useState<Seg[]>([]);
  const [sel, setSel] = useState(0);
  const [time, setTime] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [caps, setCaps] = useState(false);
  const [capStyle, setCapStyle] = useState('bold');
  const [voText, setVoText] = useState('');
  const [voice, setVoice] = useState<string>('');
  const [job, setJob] = useState<Job | null>(null);
  const [rendering, setRendering] = useState(false);
  const video = useRef<HTMLVideoElement>(null);
  const voices = catalog?.tts?.find((m) => m.default)?.voices || catalog?.tts?.[0]?.voices || [];

  // A bad or deleted id shows an empty state instead of spinning forever.
  const load = useCallback(() => { if (id) api.get<VideoDetail>(`/api/videos/${id}`).then((x) => { setV(x); setMissing(false); }).catch(() => setMissing(true)); }, [id]);
  useEffect(() => { load(); }, [load]);
  useEffect(() => { if (v?.duration && !segs.length) setSegs([{ start: 0, end: +v.duration.toFixed(2) }]); }, [v]); // eslint-disable-line
  useEffect(() => { if (id) api.get<{ url: string }>(`/api/videos/${id}/frames?n=20`).then((r) => setStrip(r.url)).catch(() => {}); }, [id]);
  useEffect(() => { if (!voice && voices[0]) setVoice(voices[0].id); }, [voices, voice]);
  useEffect(() => { const n = v?.meta?.n; document.title = `Edit ${n != null ? `Video ${n}` : 'Video'} | Loopy Studio`; }, [v]);
  // Track the render job.
  useLive(['job', 'asset'], () => { if (job) api.get<Job>(`/api/jobs/${job.id}`).then((j) => { setJob(j); if (j.status !== 'running' && j.status !== 'queued') { setRendering(false); load(); if (j.status === 'failed') toast(j.error || 'Render failed', 'error'); } }); }, [job?.id]);

  const duration = v?.duration || 0;
  const kept = useMemo(() => segs.reduce((s, x) => s + x.end - x.start, 0), [segs]);
  const title = v?.meta?.n != null ? `Video ${v.meta.n}` : v?.title || 'Video';

  // Playback skips the removed parts.
  const onTime = () => {
    const el = video.current; if (!el) return;
    const t = el.currentTime;
    setTime(t);
    if (el.paused || !segs.length) return;
    const inSeg = segs.find((s) => t >= s.start - 0.02 && t < s.end);
    if (!inSeg) {
      const next = segs.find((s) => s.start > t);
      if (next) el.currentTime = next.start; else { el.pause(); el.currentTime = segs[0].start; }
    }
  };
  const seek = (t: number) => { if (video.current) video.current.currentTime = t; setTime(t); };
  const toggle = () => { const el = video.current; if (!el) return; if (el.paused) { if (!segs.some((s) => el.currentTime >= s.start && el.currentTime < s.end)) el.currentTime = segs[0]?.start || 0; el.play(); } else el.pause(); };
  const split = () => {
    const i = segs.findIndex((s) => time > s.start + 0.15 && time < s.end - 0.15);
    if (i < 0) { toast('Move the playhead inside a segment to split it'); return; }
    const s = segs[i];
    const t = +time.toFixed(2);
    setSegs([...segs.slice(0, i), { start: s.start, end: t }, { start: t, end: s.end }, ...segs.slice(i + 1)]);
    setSel(i + 1);
  };
  const del = () => { if (segs.length <= 1) { toast('Keep at least one segment'); return; } setSegs(segs.filter((_, k) => k !== sel)); setSel(Math.max(0, sel - 1)); };
  const reset = () => { setSegs([{ start: 0, end: +duration.toFixed(2) }]); setSel(0); };

  const render = async () => {
    if (!v) return;
    setRendering(true);
    try {
      const r = await api.post<{ job?: Job; asset?: any }>(`/api/videos/${v.id}/edit`, { segments: segs, captions: { enabled: caps, style: capStyle }, voiceover: voText.trim() ? { text: voText.trim(), voice } : null });
      if (r.job) setJob(r.job as Job); else { setRendering(false); load(); }
    } catch (e: any) { toast(e.message, 'error'); setRendering(false); }
  };

  const edits = (v?.versions || []).filter((x) => x.meta?.version === 'edit' || x.meta?.version === 'trim').reverse();
  const latest = edits[0];
  const changed = segs.length !== 1 || segs[0]?.start > 0.05 || (segs[0] && duration - segs[0].end > 0.05) || caps || !!voText.trim();

  if (missing && !v) return (
    <div className="h-full flex items-center justify-center">
      <Empty icon={<Clapperboard className="h-5 w-5" />} title="Video not found" action={<Link to="/videos" className="h-9 px-4 rounded-full bg-btn text-on-btn hover:bg-btn-hover inline-flex items-center gap-1.5 text-sm font-medium"><ArrowLeft className="h-4 w-4" />Back to Videos</Link>}>
        It may have been deleted, or the link is wrong.
      </Empty>
    </div>
  );

  return (
    <div className="h-full flex flex-col">
      <div className="flex items-center gap-3 px-4 md:px-10 pt-6 pb-4 min-h-[68px]">
        <Link to={`/videos?open=${id}`} className="h-9 pl-2.5 pr-3 rounded-full bg-pill hover:bg-n-250 inline-flex items-center gap-1.5 text-[13px] font-medium"><ArrowLeft className="h-4 w-4" />Back to {title}</Link>
        <h1 className="text-[17px] font-semibold">Edit {title}</h1>
        <div className="ml-auto flex items-center gap-2">
          {(latest || v) && <a href={`/api/videos/${(latest || v)!.id}/download`} className="h-9 px-3 rounded-full bg-pill hover:bg-n-250 inline-flex items-center gap-1.5 text-[13px] font-medium"><Download className="h-4 w-4" />Download{latest ? ' edit' : ''}</a>}
        </div>
      </div>
      {!v ? <div className="flex-1 flex items-center justify-center"><Spinner className="h-5 w-5" /></div> : (
        <div className="flex-1 min-h-0 flex gap-6 px-4 md:px-10 pb-8">
          <div className="flex-1 min-w-0 flex flex-col gap-4">
            <div className="flex-1 min-h-0 rounded-[18px] bg-black flex items-center justify-center overflow-hidden">
              <video ref={video} src={v.url} className="max-h-full max-w-full" style={{ aspectRatio: String(ratioOf(v)) }} onTimeUpdate={onTime} onPlay={() => setPlaying(true)} onPause={() => setPlaying(false)} onClick={toggle} playsInline />
            </div>
            <div className="flex items-center gap-2">
              <button aria-label={playing ? 'Pause' : 'Play'} onClick={toggle} className="h-10 w-10 rounded-full bg-btn text-on-btn flex items-center justify-center">{playing ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4 fill-white" />}</button>
              <span className="text-[13px] tabular-nums text-mute w-24">{fmtTime(time)} / {fmtTime(duration)}</span>
              <Button size="sm" icon={<Scissors className="h-4 w-4" />} onClick={split}>Split</Button>
              <Button size="sm" icon={<Trash2 className="h-4 w-4" />} onClick={del} disabled={segs.length <= 1}>Delete segment</Button>
              <Button size="sm" variant="ghost" icon={<RotateCcw className="h-4 w-4" />} onClick={reset}>Reset</Button>
              <span className="ml-auto text-[13px] text-mute">Keeping <b className="text-ink">{fmtTime(kept)}</b> in {segs.length} segment{segs.length > 1 ? 's' : ''}</span>
            </div>
            <Timeline duration={duration} strip={strip} segments={segs} onChange={setSegs} selected={sel} onSelect={setSel} time={time} onSeek={seek} />
          </div>
          <aside className="w-[340px] shrink-0 flex flex-col gap-4 overflow-y-auto">
            <section className="rounded-[16px] bg-n-50 p-4 space-y-3">
              <div className="flex items-center justify-between"><div className="flex items-center gap-2 text-sm font-semibold"><Captions className="h-4 w-4" />Captions</div><Switch checked={caps} onChange={setCaps} /></div>
              <div className={cx('grid grid-cols-2 gap-2', !caps && 'opacity-40 pointer-events-none')}>
                {(opts?.caption_styles || [{ id: 'bold', label: 'Bold', desc: '' }]).map((c) => (
                  <button key={c.id} onClick={() => setCapStyle(c.id)} className={cx('rounded-[10px] px-2.5 py-2 text-left border', capStyle === c.id ? 'border-btn bg-surface' : 'border-transparent bg-surface/60 hover:bg-surface')}>
                    <span className="inline-flex rounded-md bg-[#7a8a99] px-1.5 py-1"><CaptionSwatch id={c.id} /></span><div className="mt-1 text-[11.5px] text-mute leading-tight">{c.desc}</div>
                  </button>
                ))}
              </div>
              <div className="text-[12px] text-mute">Word groups from a local Whisper transcript. Fix names in the Dictionary on the Videos page.</div>
            </section>
            <section className="rounded-[16px] bg-n-50 p-4 space-y-3">
              <div className="flex items-center gap-2 text-sm font-semibold"><Mic className="h-4 w-4" />Voiceover</div>
              <Textarea aria-label="Voiceover script" rows={4} value={voText} onChange={(e) => setVoText(e.target.value)} placeholder="Type a script. It is read over the video and the original sound is ducked under it." className="bg-surface" />
<div className="[&>span]:flex [&>span]:w-full">
              <Popover width={280} trigger={({ toggle }) => <button onClick={toggle} className="w-full h-10 rounded-[10px] bg-surface px-3 flex items-center justify-between gap-3 text-sm"><span>Voice: <b>{voices.find((x) => x.id === voice)?.name || '—'}</b></span><span className="text-mute text-[12px]">{voices.find((x) => x.id === voice)?.desc}</span></button>}>
                {(close) => voices.map((x) => <MenuItem key={x.id} active={voice === x.id} hint={x.desc} onClick={() => { setVoice(x.id); close(); }}>{x.name}</MenuItem>)}
              </Popover>
              </div>
              {voText.trim() && <div className="text-[12px] text-mute">Voice costs about ${((voText.length / 1000) * 0.05 + 0.005).toFixed(3)}. Music: none.</div>}
            </section>
            <Button variant="primary" size="lg" icon={rendering ? undefined : <Wand2 className="h-4 w-4" />} loading={rendering} disabled={!changed} onClick={render}>{rendering ? 'Rendering…' : 'Render new version'}</Button>
            {job && rendering && <div className="text-[12.5px] text-mute flex items-center gap-2"><Spinner className="h-3.5 w-3.5" />{job.input?.steps?.map((s: string) => s.replace('_', ' ')).join(' → ')}</div>}
            {edits.length > 0 && (
              <section>
                <div className="text-[12px] font-medium text-mute mb-2">Rendered edits</div>
                <div className="space-y-1.5">
                  {edits.map((e, i) => (
                    <div key={e.id} className="flex items-center gap-2 rounded-[10px] bg-n-50 px-3 py-2 text-[13px]">
                      {i === 0 && <Check className="h-4 w-4 text-green-600" />}
                      <span className="font-medium">{versionLabel(e)}</span>
                      <span className="text-mute tabular-nums">{fmtTime(e.duration)}</span>
                      <span className="ml-auto flex gap-1">
                        <Link to={`/videos?open=${v.id}`} aria-label="Open" className="h-7 w-7 rounded-full hover:bg-surface flex items-center justify-center"><ExternalLink className="h-3.5 w-3.5" /></Link>
                        <a href={`/api/videos/${e.id}/download`} aria-label="Download" className="h-7 w-7 rounded-full hover:bg-surface flex items-center justify-center"><Download className="h-3.5 w-3.5" /></a>
                      </span>
                    </div>
                  ))}
                </div>
              </section>
            )}
          </aside>
        </div>
      )}
    </div>
  );
}

function CaptionSwatch({ id }: { id: string }) {
  const base = 'inline-block text-[13px] font-black tracking-tight px-1 rounded';
  if (id === 'yellow') return <span className={base} style={{ color: '#ffd600', WebkitTextStroke: '1px #000' }}>HIGHLIGHT</span>;
  if (id === 'boxed') return <span className={cx(base, 'bg-btn text-on-btn')}>BOXED</span>;
  if (id === 'minimal') return <span className="inline-block text-[13px] font-semibold text-white" style={{ textShadow: '1px 2px 0 #0008' }}>Minimal</span>;
  return <span className={cx(base, 'text-white')} style={{ WebkitTextStroke: '1px #000' }}>BOLD</span>;
}
