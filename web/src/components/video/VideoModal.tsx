// Video detail modal: prev/next, versions (No Silence / Upscale / Native Sound switches), player,
// prompt, transcript, Edit, Save, Reuse, Preview as Ad and Download (single, zip by version, everything).
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useNavigate } from 'react-router-dom';
import { X, ChevronLeft, ChevronRight, ChevronDown, Pencil, Heart, CornerUpLeft, Download, MoreHorizontal, Check, Copy, FileText, Captions, Sparkles, Trash2, Megaphone, Loader2, Share2 } from 'lucide-react';
import { api, downloadUrl } from '../../lib/api';
import { useStore, useLive } from '../../lib/store';
import { Popover, MenuItem, MenuLabel, MenuSep, Switch, Spinner, cx } from '../ui';
import { VideoAsset, VideoDetail, VideoJob, versionLabel, fmtTime, ratioOf } from './shared';
import { AdPreview, AdCopy } from './AdPreview';
import { displayTitle } from '../../lib/titles';

type Item = { id: string; asset?: VideoAsset; job?: VideoJob };
const chainKey = (v?: VideoAsset | null) => (v?.meta?.chain || []).join('>');
const hasCaptions = (v: VideoAsset) => (v.meta?.chain || []).includes('captions');

export function VideoModal({ items, openId, onNavigate, onClose, onReuse, onChanged }: {
  items: Item[]; openId: string; onNavigate: (id: string) => void; onClose: () => void;
  onReuse: (a: { prompt?: string; meta?: any; input?: any }) => void; onChanged?: () => void;
}) {
  const { brand, toast } = useStore();
  const nav = useNavigate();
  const idx = items.findIndex((i) => i.id === openId);
  const item = items[idx];
  const [detail, setDetail] = useState<VideoDetail | null>(null);
  const [current, setCurrent] = useState<string | null>(null); // selected version id
  const [want, setWant] = useState<{ ns: boolean; up: boolean; sound: boolean } | null>(null);
  const [adMode, setAdMode] = useState(false);
  const [copy, setCopy] = useState<AdCopy | null>(null);
  const [copyLoading, setCopyLoading] = useState(false);
  const [transcript, setTranscript] = useState<string | null>(null);
  const [trLoading, setTrLoading] = useState(false);
  const requested = useRef(new Set<string>());
  const assetId = item?.asset?.id || (item?.job ? (item.job.status === 'succeeded' ? item.job.output?.asset_ids?.[0] : null) : item?.id);

  const load = useCallback(() => {
    if (!assetId) { setDetail(null); return; }
    api.get<VideoDetail>(`/api/videos/${assetId}`).then(setDetail).catch((e) => toast(e.message, 'error'));
  }, [assetId, toast]);
  useEffect(() => { setDetail(null); setCurrent(null); setWant(null); setAdMode(false); setCopy(null); setTranscript(null); requested.current.clear(); load(); }, [load]);
  useLive(['job', 'asset'], load, [load]);

  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement)?.tagName === 'INPUT' || (e.target as HTMLElement)?.tagName === 'TEXTAREA') return;
      if (e.key === 'Escape') onClose();
      if (e.key === 'ArrowLeft' && idx > 0) onNavigate(items[idx - 1].id);
      if (e.key === 'ArrowRight' && idx < items.length - 1) onNavigate(items[idx + 1].id);
    };
    document.addEventListener('keydown', k);
    return () => document.removeEventListener('keydown', k);
  }, [idx, items, onClose, onNavigate]);

  const versions = detail?.versions || [];
  const shown: VideoAsset | null = (current && versions.find((v) => v.id === current)) || detail || null;
  const curChain = shown?.meta?.chain || [];
  const sw = want || { ns: curChain.includes('no_silence'), up: curChain.includes('upscale'), sound: !curChain.includes('mute') };

  // Resolve switch combos to a version: select it if it exists, else render it (once).
  useEffect(() => {
    if (!want || !detail) return;
    const base = [...(want.ns ? ['no_silence'] : []), ...(want.up ? ['upscale'] : [])];
    const target = [...base, ...(want.sound ? [] : ['mute'])].join('>');
    if (!target) { setCurrent(null); return; }
    const plain = versions.filter((v) => !v.meta?.options?.captions);
    const found = plain.find((v) => chainKey(v) === target);
    if (found) { setCurrent(found.id); return; }
    if (requested.current.has(target)) return;
    const baseKey = base.join('>');
    const baseV = baseKey ? plain.find((v) => chainKey(v) === baseKey) : detail;
    // Build the base (no silence / upscale) first, then a muted copy of it if Native Sound is off.
    const [key, body] = baseV ? [target, { type: 'mute', from: baseV.id }] : [baseKey, { type: base.length === 2 ? 'no_silence+upscale' : base[0] }];
    if (requested.current.has(key)) return;
    requested.current.add(key);
    api.post(`/api/videos/${detail.id}/versions`, body).then((r: any) => { if (r.asset) load(); }).catch((e) => { toast(e.message, 'error'); requested.current.delete(key); });
  }, [want, detail]); // eslint-disable-line

  const makeVersion = (type: string) => api.post(`/api/videos/${detail!.id}/versions`, { type }).then((r: any) => { if (r.asset) setCurrent(r.asset.id); else toast(`Rendering ${({ combined: 'Combined', ad_finish: 'Ad finish', packshot: 'Real pack end card' } as Record<string, string>)[type] || 'Captions'} version`); load(); }).catch((e) => toast(e.message, 'error'));

  const toggleAd = async (on: boolean) => {
    setAdMode(on);
    if (on && !copy && detail) {
      setCopyLoading(true);
      try { setCopy(await api.post<AdCopy>(`/api/videos/${detail.id}/copy`, {})); } catch (e: any) { toast(e.message, 'error'); } finally { setCopyLoading(false); }
    }
  };
  const loadTranscript = async () => {
    if (!detail) return;
    if (detail.meta?.transcript?.text) { setTranscript(detail.meta.transcript.text); return; }
    setTrLoading(true);
    try { const t = await api.post<{ text: string }>(`/api/videos/${detail.id}/transcript`, {}); setTranscript(t.text || '(no speech)'); } catch (e: any) { toast(e.message, 'error'); } finally { setTrLoading(false); }
  };

  const n = detail?.meta?.n ?? item?.job?.input?.meta?.n;
  const prompt = detail?.meta?.user_prompt || detail?.prompt || item?.job?.input?.meta?.user_prompt || item?.job?.input?.prompt || '';
  // Same short title as the tile; the full prompt is shown below.
  const title = displayTitle({ title: detail?.title ?? item?.job?.input?.title, prompt, fallback: n != null ? `Video ${n}` : 'Video' });
  const save = () => detail && api.patch(`/api/assets/${detail.id}`, { saved: detail.saved ? 0 : 1 }).then(() => { load(); onChanged?.(); });
  const plainCount = 1 + versions.filter((v) => !hasCaptions(v)).length;
  const capCount = versions.filter(hasCaptions).length;
  const pending = detail?.pending_edits || [];

  if (!item) return null;
  return createPortal(
    <div role="dialog" aria-modal="true" aria-label="Video" className="fixed inset-0 z-[60] bg-black/40 backdrop-blur-[6px] flex" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <button aria-label="Close" onClick={onClose} className="absolute left-5 top-5 h-10 w-10 rounded-full bg-n-250 hover:bg-surface flex items-center justify-center z-10"><X className="h-5 w-5" /></button>
      <button aria-label="Previous video" disabled={idx <= 0} onClick={() => onNavigate(items[idx - 1].id)} className="absolute left-5 top-1/2 -translate-y-1/2 h-10 w-10 rounded-full bg-surface shadow flex items-center justify-center disabled:opacity-30 z-10"><ChevronLeft className="h-5 w-5" /></button>
      <div className="flex-1 min-w-0 flex items-center justify-center p-16 pr-6" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
        {!detail ? (
          <div className="flex flex-col items-center gap-3 text-white">
            {item.job?.status === 'failed' ? <><div className="text-lg font-semibold">Failed</div><div className="max-w-md text-center text-sm opacity-90">{item.job.error}</div></> : <><Spinner className="h-7 w-7" /><div role="progressbar" aria-label="Generating video" className="text-sm font-medium">Generating video</div></>}
          </div>
        ) : adMode ? (
          <AdPreview src={shown!.url} brand={brand?.name || 'Brand'} copy={copy} loading={copyLoading} ratio={ratioOf(shown)} />
        ) : (
          <video key={shown!.id} src={shown!.url} controls autoPlay playsInline className="max-h-[86vh] max-w-full rounded-[16px] bg-black shadow-pop" style={{ aspectRatio: String(ratioOf(shown)) }} />
        )}
      </div>
      <aside className="w-[400px] shrink-0 m-4 ml-0 rounded-[20px] bg-surface shadow-pop flex flex-col overflow-hidden" onMouseDown={(e) => e.stopPropagation()}>
        <div className="flex items-center gap-2 px-5 pt-4 pb-3">
          <h2 className="text-[17px] font-semibold truncate">{title}</h2>
          <div className="ml-auto flex items-center gap-1">
            {detail && <button aria-label="Share" onClick={() => navigator.clipboard.writeText(location.origin + shown!.url).then(() => toast('Link copied'))} className="h-8 w-8 rounded-full hover:bg-n-100 flex items-center justify-center"><Share2 className="h-4 w-4" /></button>}
            {detail && (
              <Popover align="end" width={220} trigger={({ toggle }) => <button aria-label="More" onClick={toggle} className="h-8 w-8 rounded-full hover:bg-n-100 flex items-center justify-center"><MoreHorizontal className="h-4 w-4" /></button>}>
                {(close) => <>
                  <MenuItem icon={<Copy className="h-4 w-4" />} onClick={() => { close(); navigator.clipboard.writeText(detail.prompt || prompt).then(() => toast('Shot prompt copied')); }}>Copy shot prompt</MenuItem>
                  <MenuItem icon={<FileText className="h-4 w-4" />} onClick={() => { close(); window.open(`/api/videos/${shown!.id}/srt`); }}>Captions file (SRT)</MenuItem>
                  <MenuSep />
                  <MenuItem danger icon={<Trash2 className="h-4 w-4" />} onClick={() => { close(); if (confirm('Archive this video?')) api.patch(`/api/assets/${detail.id}`, { meta: { archived: true } }).then(() => { onChanged?.(); onClose(); }); }}>Archive</MenuItem>
                </>}
              </Popover>
            )}
          </div>
        </div>
        <div className="flex-1 overflow-y-auto px-5 pb-5 space-y-4">
          {detail && (
            <>
              <div className="[&>span]:flex [&>span]:w-full">
              <Popover width={330} trigger={({ toggle }) => (
                <button onClick={toggle} className="w-full h-11 rounded-[12px] bg-pill hover:bg-n-200 px-3.5 flex items-center justify-between text-sm font-medium">
                  <span>Version: {versionLabel(shown)}</span>
                  <span className="flex items-center gap-1.5 text-mute">{pending.length > 0 && <Loader2 className="h-4 w-4 animate-spin" />}<ChevronDown className="h-4 w-4" /></span>
                </button>)}>
                {(close) => <>
                  <MenuItem active={!current} hint={`${fmtTime(detail.duration)}`} onClick={() => { setCurrent(null); setWant(null); close(); }}>Original <span className="text-mute text-[12px]">{detail.width}×{detail.height}</span></MenuItem>
                  {versions.map((v) => <MenuItem key={v.id} active={current === v.id} hint={fmtTime(v.duration)} onClick={() => { setCurrent(v.id); setWant(null); close(); }}>{versionLabel(v)} <span className="text-mute text-[12px]">{v.width}×{v.height}</span></MenuItem>)}
                  {pending.map((j) => <MenuItem key={j.id} disabled icon={<Spinner />}>{j.input?.label || j.input?.type} · rendering</MenuItem>)}
                  {(detail.failed_edits || []).slice(0, 1).map((j) => <div key={j.id} className="px-2.5 py-1.5 text-[12px] text-red-600">Last edit failed: {j.error}</div>)}
                  <MenuSep />
                  <MenuLabel>New version</MenuLabel>
                  <MenuItem icon={<Captions className="h-4 w-4" />} onClick={() => { close(); makeVersion('captions'); }}>Captions</MenuItem>
                  <MenuItem icon={<Sparkles className="h-4 w-4" />} onClick={() => { close(); makeVersion('combined'); }} hint="No silence + captions + upscale">Combined</MenuItem>
                  <MenuItem icon={<Sparkles className="h-4 w-4" />} onClick={() => { close(); makeVersion('ad_finish'); }} hint="Real pack end card + captions">Ad finish</MenuItem>
                  <MenuItem icon={<Pencil className="h-4 w-4" />} onClick={() => { close(); nav(`/videos/${detail.id}/edit`); }}>Trim or edit…</MenuItem>
                </>}
              </Popover>
              </div>
              <div className="rounded-[14px] bg-n-50 divide-y divide-line">
                {[['No silence', 'ns', 'Cut pauses longer than 0.35s'], ['Upscale', 'up', 'Sharper 1080p+ render'], ['Native sound', 'sound', 'Keep the model\'s audio']].map(([label, k, hint]) => (
                  <div key={k} className="flex items-center justify-between px-3.5 py-2.5">
                    <div><div className="text-sm font-medium">{label}</div><div className="text-[12px] text-mute">{hint}</div></div>
                    <Switch label={undefined} checked={(sw as any)[k]} onChange={(v) => setWant({ ...sw, [k]: v })} />
                  </div>
                ))}
              </div>
              {want && !versions.some((v) => v.id === current) && pending.length > 0 && <div className="text-[12px] text-mute flex items-center gap-1.5"><Spinner className="h-3.5 w-3.5" />Rendering that version. It plays here when ready.</div>}
            </>
          )}
          <div>
            <div className="text-[12px] font-medium text-mute mb-1">Prompt</div>
            <button onClick={() => navigator.clipboard.writeText(prompt).then(() => toast('Prompt copied'))} className="text-left text-[13.5px] leading-relaxed text-n-900 hover:text-ink" title="Copy prompt">{prompt || '—'}</button>
            {detail?.meta && <div className="mt-2 text-[12px] text-mute">{[detail.meta.model, detail.meta.aspect_ratio, detail.meta.style !== 'None' && detail.meta.style, detail.meta.format !== 'None' && detail.meta.format, fmtTime(detail.duration)].filter(Boolean).join(' · ')}</div>}
          </div>
          {detail && (
            <div>
              {transcript == null ? <button onClick={loadTranscript} className="text-[13px] font-medium inline-flex items-center gap-1.5 hover:underline">{trLoading ? <Spinner className="h-3.5 w-3.5" /> : <FileText className="h-4 w-4" />}Transcript</button>
                : <><div className="text-[12px] font-medium text-mute mb-1">Transcript</div><div className="text-[13px] leading-relaxed text-n-800 max-h-40 overflow-y-auto whitespace-pre-wrap">{transcript}</div></>}
            </div>
          )}
        </div>
        <div className="p-4 pt-0 grid grid-cols-2 gap-2">
          <ActionBtn icon={<Pencil className="h-4 w-4" />} disabled={!detail} onClick={() => detail && nav(`/videos/${detail.id}/edit`)}>Edit</ActionBtn>
          <ActionBtn icon={<Heart className={cx('h-4 w-4', detail?.saved ? 'fill-[#e5484d] text-[#e5484d]' : '')} />} disabled={!detail} onClick={save} pressed={!!detail?.saved}>Save</ActionBtn>
          <ActionBtn icon={<CornerUpLeft className="h-4 w-4" />} onClick={() => { onReuse(detail ? { prompt: detail.prompt, meta: detail.meta } : { input: item.job?.input }); onClose(); }}>Reuse</ActionBtn>
          <ActionBtn icon={<Megaphone className="h-4 w-4" />} disabled={!detail} pressed={adMode} onClick={() => toggleAd(!adMode)}>Preview as ad</ActionBtn>
          {detail && (
            <div className="col-span-2 [&>span]:flex [&>span]:w-full">
              <Popover side="top" width={330} trigger={({ toggle }) => <button onClick={toggle} className="w-full h-11 rounded-[12px] bg-btn text-on-btn text-sm font-medium inline-flex items-center justify-center gap-2 hover:bg-btn-hover"><Download className="h-4 w-4" />Download</button>}>
                {(close) => <>
                  <MenuItem icon={<Download className="h-4 w-4" />} onClick={() => { close(); downloadUrl(`/api/videos/${shown!.id}/download`, ''); }}>{versionLabel(shown)} — {shown!.width}×{shown!.height} MP4</MenuItem>
                  {shown!.id !== detail.id && <MenuItem icon={<Download className="h-4 w-4" />} onClick={() => { close(); downloadUrl(`/api/videos/${detail.id}/download`, ''); }}>Original — {detail.width}×{detail.height} MP4</MenuItem>}
                  <MenuSep />
                  <MenuLabel>ZIP by version</MenuLabel>
                  <MenuItem onClick={() => { close(); downloadUrl(`/api/videos/${detail.id}/zip?set=original`, ''); }} hint={`${plainCount} file${plainCount > 1 ? 's' : ''}`}>Original</MenuItem>
                  <MenuItem disabled={!capCount} onClick={() => { close(); downloadUrl(`/api/videos/${detail.id}/zip?set=captions`, ''); }} hint={`${capCount} file${capCount === 1 ? '' : 's'}`}>Captions</MenuItem>
                  <MenuSep />
                  <MenuItem onClick={() => { close(); downloadUrl(`/api/videos/${detail.id}/zip?set=everything`, ''); }} hint={`${1 + versions.length} files`}><span className="font-semibold">Everything</span></MenuItem>
                </>}
              </Popover>
            </div>
          )}
        </div>
      </aside>
      <button aria-label="Next video" disabled={idx >= items.length - 1} onClick={() => onNavigate(items[idx + 1].id)} className="absolute right-[432px] top-1/2 -translate-y-1/2 h-10 w-10 rounded-full bg-surface shadow flex items-center justify-center disabled:opacity-30 z-10"><ChevronRight className="h-5 w-5" /></button>
    </div>, document.body);
}

function ActionBtn({ icon, children, onClick, disabled, pressed }: { icon: React.ReactNode; children: React.ReactNode; onClick?: () => void; disabled?: boolean; pressed?: boolean }) {
  return (
    <button aria-pressed={pressed} disabled={disabled} onClick={onClick} className={cx('h-11 rounded-[12px] text-sm font-medium inline-flex items-center justify-center gap-2 disabled:opacity-40 transition-colors', pressed ? 'bg-n-250' : 'bg-pill hover:bg-n-200')}>{icon}{children}</button>
  );
}

