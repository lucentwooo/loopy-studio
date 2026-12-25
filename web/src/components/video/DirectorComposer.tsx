// Director composer: References, Product, Clone, Remake, Format, Style, Era and Extras chips, then the
// prompt, aspect, resolution, model, planner version, quantity and Send.
// Option lists come from /api/director/options.
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { Upload, Package, Copy, Footprints, LayoutTemplate, Palette, Hourglass, SlidersHorizontal, ArrowUp, Crop, MonitorPlay, Film, Check, Link2, X, ChevronLeft, ChevronRight, Sparkles, Trophy, Languages, Paperclip, BookOpen, Workflow } from 'lucide-react';
import { api, Asset, ModelInfo } from '../../lib/api';
import { useStore } from '../../lib/store';
import { Popover, MenuItem, Stepper, Spinner, Switch, Segmented, cx, FIELD } from '../ui';
import { Opt, Resolution, Minutes } from './shared';
import { useMissingKeys, MissingKeyHint } from '../keys';

export type DirectorVersion = { id: string; label: string; desc: string; default?: boolean };
export type DirectorOptions = {
  formats: Opt[]; styles: Opt[]; eras: Opt[]; languages: { auto: string; on_camera: string[]; narrated: string[] };
  resolutions: Resolution[]; versions: DirectorVersion[]; aspect_ratios: string[];
  models: ModelInfo[]; voices: { id: string; name: string; desc: string }[]; kit_kinds: Record<string, string>;
  meta_connected?: boolean; skills?: { formats: Record<string, string[]>; styles: Record<string, string[]> }; minutes?: Minutes;
};
export type Modifiers = { hooks: { on: boolean; count: number; notes: string; attachments: string[] }; meta_winners: boolean; language: string };
export type RefSource = { url?: string; asset?: Asset } | null;
export type DirectorState = {
  prompt: string; refs: Asset[]; product_id: string | null; clone: RefSource; trace: RefSource;
  format: string; format_custom: string; styles: string[]; style_custom: string; era: string; modifiers: Modifiers; hook_files: Asset[];
  aspect_ratio: string; resolution: string; model: string; version: string; quantity: number;
};
export const defaultModifiers = (): Modifiers => ({ hooks: { on: false, count: 3, notes: '', attachments: [] }, meta_winners: false, language: 'Auto' });
export const defaultDirector = (): DirectorState => ({
  prompt: '', refs: [], product_id: null, clone: null, trace: null, format: 'Auto', format_custom: '', styles: ['Auto'], style_custom: '', era: 'Auto', modifiers: defaultModifiers(), hook_files: [],
  aspect_ratio: 'Adaptive', resolution: '720p', model: 'seedance-2', version: '2.3', quantity: 1,
});

const pillBtn = 'h-9 px-3 rounded-full inline-flex items-center gap-1.5 text-[13px] font-medium bg-pill hover:bg-n-250 whitespace-nowrap';
const modifiersLabel = (m: Modifiers) => {
  const parts = [m.hooks.on ? `${m.hooks.count} Hooks` : '', m.meta_winners ? 'Top ads' : '', m.language !== 'Auto' ? m.language : ''].filter(Boolean);
  return parts.length ? parts.join(' · ') : 'Off';
};

export function DirectorComposer({ options, onSend, busy }: { options: DirectorOptions | null; onSend: (s: DirectorState) => Promise<void>; busy?: boolean }) {
  const { products } = useStore();
  const [s, setS] = useState<DirectorState>(defaultDirector);
  const set = (p: Partial<DirectorState>) => setS((x) => ({ ...x, ...p }));
  const ta = useRef<HTMLTextAreaElement>(null);
  const product = products.find((p) => p.id === s.product_id);
  const model = options?.models.find((m) => m.id === s.model);
  const version = options?.versions.find((v) => v.id === s.version);
  // The Director plans with OpenRouter and films with Revana or KIE.
  const missingKeys = useMissingKeys(['ai', 'media']);
  const canSend = !!(s.prompt.trim() || s.trace || s.clone) && !busy && !missingKeys.length;
  useEffect(() => { const el = ta.current; if (el) { el.style.height = 'auto'; el.style.height = Math.min(180, el.scrollHeight) + 'px'; } }, [s.prompt]);
  // "@product" in the prompt selects that product.
  useEffect(() => {
    if (s.product_id) return;
    const m = s.prompt.match(/@([\w-]+)/g);
    if (!m) return;
    const hit = products.find((p) => m.some((t) => [p.handle, p.name.replace(/\s+/g, '')].filter(Boolean).some((h) => h!.toLowerCase() === t.slice(1).toLowerCase())));
    if (hit) set({ product_id: hit.id });
  }, [s.prompt]); // eslint-disable-line

  const send = async () => {
    if (!canSend) return;
    await onSend(s);
    setS((x) => ({ ...defaultDirector(), product_id: x.product_id, model: x.model, aspect_ratio: x.aspect_ratio, resolution: x.resolution, version: x.version, format: x.format, styles: x.styles, era: x.era, modifiers: { ...x.modifiers, hooks: { ...x.modifiers.hooks, attachments: [] } } }));
  };
  const styleValue = s.styles.length > 1 ? `${s.styles[0]} +${s.styles.length - 1}` : s.styles[0] || 'Auto';

  return (
    <div className="w-full rounded-[22px] bg-surface shadow-composer border border-ink/[0.05] p-3" role="group" aria-label="Plan a video">
      <div className="px-1.5 pb-2 text-[15px] font-semibold">Which video should we plan?</div>
      <div className="flex flex-wrap gap-2 pb-2 px-0.5 max-md:flex-nowrap max-md:overflow-x-auto max-md:[scrollbar-width:none] max-md:-mx-1 max-md:px-1 [&>*]:shrink-0">
        <ReferencesChip refs={s.refs} onChange={(refs) => set({ refs })} />
        <Popover width={260} trigger={({ toggle }) => <Chip icon={product?.hero ? <img src={product.hero.url} className="h-full w-full object-cover" /> : <Package className="h-4 w-4" />} label="Product" value={product?.name || 'None'} onClick={toggle} onClear={product ? () => set({ product_id: null }) : undefined} />}>
          {(close) => <>
            <MenuItem active={!s.product_id} onClick={() => { set({ product_id: null }); close(); }}>None</MenuItem>
            {products.map((p) => <MenuItem key={p.id} active={s.product_id === p.id} icon={p.hero ? <img src={p.hero.url} className="h-5 w-5 rounded object-cover" /> : <Package className="h-4 w-4" />} onClick={() => { set({ product_id: p.id }); close(); }}>{p.name}</MenuItem>)}
          </>}
        </Popover>
        <RefVideoChip kind="Clone" icon={<Copy className="h-4 w-4" />} value={s.clone} onChange={(clone) => set({ clone, trace: clone ? null : s.trace })}
          blurb="Start from a video you like. Its shots and timing stay; the cast and the product change to yours."
          how={['Keeps the same scenes, camera moves and timing', 'Checks every frame where it stands', 'Recasts it and shows your product']} />
        <RefVideoChip kind="Remake" icon={<Footprints className="h-4 w-4" />} value={s.trace} onChange={(trace) => set({ trace, clone: trace ? null : s.clone })}
          blurb="Use a video as a shot list. Every shot is made again from scratch, for your product."
          how={['Breaks the video into a storyboard', 'Keeps the pace and length of every cut', 'Films it again with new people, places and your product']} />
        <OptionPicker kind="Format" icon={<LayoutTemplate className="h-4 w-4" />} options={options?.formats || []} skills={options?.skills?.formats}
          value={[s.format]} onChange={(v) => set({ format: v[v.length - 1] || 'Auto' })} custom={s.format_custom} onCustom={(format_custom) => set({ format_custom })} />
        <OptionPicker kind="Style" multi icon={<Palette className="h-4 w-4" />} options={options?.styles || []} skills={options?.skills?.styles} chipValue={styleValue}
          value={s.styles} onChange={(styles) => set({ styles })} custom={s.style_custom} onCustom={(style_custom) => set({ style_custom })} />
        <EraChip eras={options?.eras || []} value={s.era} onChange={(era) => set({ era })} />
        <ModifiersChip value={s.modifiers} onChange={(modifiers) => set({ modifiers })} files={s.hook_files} onFiles={(hook_files) => set({ hook_files, modifiers: { ...s.modifiers, hooks: { ...s.modifiers.hooks, attachments: hook_files.map((f) => f.id) } } })}
          languages={options?.languages} metaConnected={!!options?.meta_connected} />
      </div>
      <textarea ref={ta} aria-label="Video prompt" rows={2} value={s.prompt} onChange={(e) => set({ prompt: e.target.value })}
        onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); send(); } }}
        placeholder="Tell us about the video. Type @ to add a product." className="w-full resize-none bg-transparent px-2 pt-1 pb-2 text-[15px] leading-6 outline-none placeholder:text-n-500" />
      <div className="flex items-center gap-1.5 flex-wrap">
        <Popover width={200} trigger={({ toggle }) => <button aria-label={`Aspect Ratio: ${s.aspect_ratio}`} className={pillBtn} onClick={toggle}><Crop className="h-4 w-4" />{s.aspect_ratio}</button>}>
          {(close) => (options?.aspect_ratios || ['Adaptive', '9:16']).map((r) => <MenuItem key={r} active={s.aspect_ratio === r} hint={r === 'Adaptive' ? 'From the first shot' : s.aspect_ratio === r ? <Check className="h-4 w-4" /> : undefined} onClick={() => { set({ aspect_ratio: r }); close(); }}>{r}</MenuItem>)}
        </Popover>
        <Popover width={300} trigger={({ toggle }) => <button aria-label={`Resolution: ${s.resolution}`} className={pillBtn} onClick={toggle}><MonitorPlay className="h-4 w-4" />{s.resolution}</button>}>
          {(close) => (options?.resolutions || [{ id: '720p', label: '720p', minutes_per_minute: 1 }]).map((r) => (
            <button key={r.id} role="menuitemradio" aria-checked={s.resolution === r.id} aria-label={r.hint ? `${r.label}, ${r.hint}` : r.label} onClick={() => { set({ resolution: r.id }); close(); }} className={cx('w-full text-left rounded-[10px] px-2.5 py-2 hover:bg-n-75', s.resolution === r.id && 'bg-n-100')}>
              <div className="flex items-center justify-between text-sm font-medium">{r.label}{s.resolution === r.id && <Check className="h-4 w-4" />}</div>
              {r.hint && <div className="text-[12px] text-mute">{r.hint}</div>}
            </button>
          ))}
        </Popover>
        <Popover width={300} trigger={({ toggle }) => <button aria-label={`Video Model: ${model?.label || s.model}`} className={pillBtn} onClick={toggle}><Film className="h-4 w-4" />{model?.label || 'Seedance 2'}</button>}>
          {(close) => (options?.models || []).map((m) => (
            <button key={m.id} role="menuitemradio" aria-checked={s.model === m.id} onClick={() => { set({ model: m.id }); close(); }} className={cx('w-full text-left rounded-[10px] px-2.5 py-2 hover:bg-n-75', s.model === m.id && 'bg-n-100')}>
              <div className="flex items-center justify-between text-sm font-medium">{m.label}{s.model === m.id && <Check className="h-4 w-4" />}</div>
              <div className="text-[12px] text-mute">{m.desc} {m.min}-{m.max}s per clip.</div>
            </button>
          ))}
        </Popover>
        <Popover width={330} trigger={({ toggle }) => <button aria-label={`Planner: ${version?.label || s.version}`} className={pillBtn} onClick={toggle}><Workflow className="h-4 w-4" />{version?.label || `Director ${s.version}`}</button>}>
          {(close) => (options?.versions || []).map((v) => (
            <button key={v.id} role="menuitemradio" aria-checked={s.version === v.id} onClick={() => { set({ version: v.id }); close(); }} className={cx('w-full text-left rounded-[10px] px-2.5 py-2 hover:bg-n-75', s.version === v.id && 'bg-n-100')}>
              <div className="flex items-center justify-between text-sm font-medium">{v.label}{s.version === v.id && <Check className="h-4 w-4" />}</div>
              <div className="text-[12px] text-mute leading-snug">{v.desc}</div>
            </button>
          ))}
        </Popover>
        <div className="ml-auto flex flex-wrap justify-end items-center gap-2">
          <MissingKeyHint missing={missingKeys} />
          <Stepper value={s.quantity} min={1} max={4} onChange={(v) => set({ quantity: v })} label="Videos" />
          <button aria-label="Send" disabled={!canSend} onClick={send} className={cx('h-10 w-10 rounded-full flex items-center justify-center text-on-btn', canSend ? 'bg-btn hover:bg-btn-hover' : 'bg-off cursor-not-allowed')}>
            {busy ? <Spinner className="h-4 w-4" /> : <ArrowUp className="h-[18px] w-[18px]" />}
          </button>
        </div>
      </div>
    </div>
  );
}

/** Format (single) or Style (multi) picker: list with descriptions, Previous/Next, "New" for a custom description. */
function OptionPicker({ kind, icon, options, value, onChange, multi, custom, onCustom, skills, chipValue }: {
  kind: 'Format' | 'Style'; icon: React.ReactNode; options: Opt[]; value: string[]; onChange: (v: string[]) => void; multi?: boolean;
  custom: string; onCustom: (v: string) => void; skills?: Record<string, string[]>; chipValue?: string;
}) {
  const [focus, setFocus] = useState(value[value.length - 1] || 'Auto');
  const idx = Math.max(0, options.findIndex((o) => o.label === focus));
  const cur = options[idx];
  const pick = (label: string) => {
    setFocus(label);
    if (!multi) return onChange([label]);
    if (label === 'Auto') return onChange(['Auto']);
    const rest = value.filter((x) => x !== 'Auto');
    const next = rest.includes(label) ? rest.filter((x) => x !== label) : [...rest, label];
    onChange(next.length ? next : ['Auto']);
  };
  const move = (d: number) => { const o = options[idx + d]; if (o) { setFocus(o.label); if (!multi) onChange([o.label]); } };
  const playbook = (o: Opt) => skills?.[o.key];
  return (
    <Popover width={460} onOpenChange={(o) => { if (o) setFocus(value[value.length - 1] || 'Auto'); }}
      trigger={({ toggle }) => <Chip icon={icon} label={kind} value={chipValue || value[0] || 'Auto'} onClick={toggle} active={!(value.length === 1 && value[0] === 'Auto')} />}>
      <div className="p-1.5" role="dialog" aria-label={kind}>
        <div className="flex items-center justify-between px-1 pb-2"><h2 className="text-[15px] font-semibold">{kind}</h2>{multi && <span className="text-[12px] text-mute">Pick one or more</span>}</div>
        <div role={multi ? 'group' : 'radiogroup'} aria-label={kind} className="grid grid-cols-2 gap-1 max-h-[300px] overflow-y-auto pr-1">
          {options.map((o) => {
            const on = value.includes(o.label);
            return (
              <button key={o.key} role={multi ? 'checkbox' : 'radio'} aria-checked={on} aria-label={o.label} onMouseEnter={() => setFocus(o.label)} onClick={() => pick(o.label)}
                className={cx('flex items-center gap-2 rounded-[10px] px-2.5 py-2 text-left text-[13px] hover:bg-n-75', on && 'bg-n-100 font-medium')}>
                <span className={cx('h-4 w-4 shrink-0 flex items-center justify-center border', multi ? 'rounded-[4px]' : 'rounded-full', on ? 'bg-btn border-btn text-on-btn' : 'border-n-400 bg-surface')}>{on && <Check className="h-3 w-3" />}</span>
                <span className="flex-1 min-w-0 truncate">{o.label}</span>
                {o.eta && <span className="text-[10.5px] text-mute whitespace-nowrap">{o.eta}</span>}
                {playbook(o) && <BookOpen className="h-3.5 w-3.5 text-[#1f4fa8] shrink-0" aria-label="Brand skill" />}
              </button>
            );
          })}
        </div>
        <div className="mt-2 rounded-[12px] bg-n-50 p-3 min-h-[88px]">
          <div className="flex items-center gap-2">
            <span className="text-[13.5px] font-semibold">{cur?.label}</span>
            <span className="ml-auto inline-flex gap-1">
              <button aria-label="Previous" disabled={idx === 0} onClick={() => move(-1)} className="h-6 w-6 rounded-full bg-surface flex items-center justify-center disabled:opacity-30"><ChevronLeft className="h-3.5 w-3.5" /></button>
              <button aria-label="Next" disabled={idx >= options.length - 1} onClick={() => move(1)} className="h-6 w-6 rounded-full bg-surface flex items-center justify-center disabled:opacity-30"><ChevronRight className="h-3.5 w-3.5" /></button>
            </span>
          </div>
          <p className="mt-1 text-[12.5px] text-n-700 leading-snug">{cur?.desc}</p>
          {cur && playbook(cur) && <p className="mt-1.5 text-[12px] text-[#1f4fa8] flex items-center gap-1"><BookOpen className="h-3.5 w-3.5" />Plans with the brand's skills: {playbook(cur)!.join(' + ')}</p>}
          {cur?.custom && value.includes(cur.label) && (
            <textarea autoFocus value={custom} onChange={(e) => onCustom(e.target.value)} rows={3} placeholder={kind === 'Format' ? 'Describe the format: who is on screen, how it is told, how the product comes in' : 'Describe the look: camera, light, texture, colour'}
              className="mt-2 w-full rounded-[10px] bg-surface p-2 text-[13px] outline-none resize-none" />
          )}
        </div>
      </div>
    </Popover>
  );
}

/** Era: a slider from Auto through the 1960s, plus the era buttons. */
function EraChip({ eras, value, onChange }: { eras: Opt[]; value: string; onChange: (v: string) => void }) {
  const list = eras.length ? eras : [{ label: 'Auto', key: 'auto', desc: '' }];
  const i = Math.max(0, list.findIndex((e) => e.label === value));
  return (
    <Popover width={330} trigger={({ toggle }) => <Chip icon={<Hourglass className="h-4 w-4" />} label="Era" value={value} onClick={toggle} active={value !== 'Auto'} />}>
      <div className="p-2.5 space-y-3" role="dialog" aria-label="Era">
        <div className="flex items-center justify-between">
          <button aria-label="Newer" disabled={i === 0} onClick={() => onChange(list[i - 1].label)} className="h-7 px-2 rounded-full bg-pill text-[12px] font-medium disabled:opacity-30">Newer</button>
          <span className="text-[15px] font-semibold">{value}</span>
          <button aria-label="Older" disabled={i >= list.length - 1} onClick={() => onChange(list[i + 1].label)} className="h-7 px-2 rounded-full bg-pill text-[12px] font-medium disabled:opacity-30">Older</button>
        </div>
        <input aria-label="Era" type="range" min={0} max={list.length - 1} step={1} value={i} onChange={(e) => onChange(list[Number(e.target.value)].label)} className="w-full accent-black" />
        <div className="flex flex-wrap gap-1">
          {list.map((e) => <button key={e.key} aria-pressed={e.label === value} onClick={() => onChange(e.label)} className={cx('h-7 px-2.5 rounded-full text-[12px] font-medium', e.label === value ? 'bg-btn text-on-btn' : 'bg-pill hover:bg-n-250')}>{e.label}</button>)}
        </div>
        <p className="text-[12.5px] text-n-700 leading-snug">{list[i]?.desc}</p>
      </div>
    </Popover>
  );
}

/** Extras: Hooks (switch, count, notes, attach), Top Meta Ads (needs Meta connected), Language (on camera or narrated). */
function ModifiersChip({ value, onChange, files, onFiles, languages, metaConnected }: { value: Modifiers; onChange: (m: Modifiers) => void; files: Asset[]; onFiles: (f: Asset[]) => void; languages?: DirectorOptions['languages']; metaConnected: boolean }) {
  const { toast } = useStore();
  const [view, setView] = useState<'main' | 'hooks' | 'winners' | 'language'>('main');
  const [uploading, setUploading] = useState(false);
  const file = useRef<HTMLInputElement>(null);
  const label = modifiersLabel(value);
  const hooks = value.hooks;
  const setHooks = (h: Partial<Modifiers['hooks']>) => onChange({ ...value, hooks: { ...hooks, ...h } });
  const attach = async (fl: FileList | null) => {
    if (!fl?.length) return;
    setUploading(true);
    try { const ups: Asset[] = []; for (const f of Array.from(fl).slice(0, 6 - files.length)) ups.push(await api.upload(f, { role: 'reference' })); onFiles([...files, ...ups]); }
    catch (e: any) { toast(e.message, 'error'); } finally { setUploading(false); }
  };
  const Row = ({ v, icon, name, state }: { v: typeof view; icon: React.ReactNode; name: string; state: string }) => (
    <button aria-label={`${name}: ${state}`} onClick={() => setView(v)} className="w-full flex items-center gap-2.5 rounded-[10px] px-2.5 py-2.5 text-left text-sm hover:bg-n-75">
      <span className="h-7 w-7 rounded-[8px] bg-pill flex items-center justify-center">{icon}</span>
      <span className="flex-1 font-medium">{name}</span><span className="text-[13px] text-mute">{state}</span><ChevronRight className="h-4 w-4 text-mute" />
    </button>
  );
  const Head = ({ title }: { title: string }) => (
    <div className="flex items-center gap-1 pb-2"><button aria-label="Back" onClick={() => setView('main')} className="h-7 w-7 rounded-full hover:bg-pill flex items-center justify-center"><ChevronLeft className="h-4 w-4" /></button><h2 className="text-[15px] font-semibold">{title}</h2></div>
  );
  return (
    <Popover width={340} onOpenChange={(o) => { if (o) setView('main'); }}
      trigger={({ toggle }) => <Chip icon={<SlidersHorizontal className="h-4 w-4" />} label="Extras" value={label} onClick={toggle} active={label !== 'Off'} onClear={label !== 'Off' ? () => { onChange(defaultModifiers()); onFiles([]); } : undefined} />}>
      <div className="p-1" role="dialog" aria-label={view === 'main' ? 'Extras' : view === 'hooks' ? 'Hooks' : view === 'winners' ? 'Top Meta ads' : 'Language'}>
        {view === 'main' && <>
          <Row v="hooks" icon={<Sparkles className="h-4 w-4" />} name="Hooks" state={hooks.on ? `${hooks.count}` : 'Off'} />
          <Row v="winners" icon={<Trophy className="h-4 w-4" />} name="Top Meta Ads" state={value.meta_winners ? 'On' : 'Off'} />
          <Row v="language" icon={<Languages className="h-4 w-4" />} name="Language" state={value.language} />
        </>}
        {view === 'hooks' && (
          <div className="px-1.5 pb-1.5 space-y-3">
            <Head title="Hooks" />
            <div className="flex items-center justify-between"><span className="text-[13px] text-n-700">Make several openings; each becomes its own ad from the same body.</span><Switch checked={hooks.on} onChange={(on) => setHooks({ on })} /></div>
            <div className={cx('flex items-center justify-between', !hooks.on && 'opacity-40 pointer-events-none')}><span className="text-sm font-medium">Hooks</span><Stepper value={hooks.count} min={1} max={10} onChange={(count) => setHooks({ count })} label="Hooks" /></div>
            <textarea aria-label="Notes for the hooks" disabled={!hooks.on} value={hooks.notes} onChange={(e) => setHooks({ notes: e.target.value })} rows={3} placeholder="Ideas for the openings, e.g. start with a question" className={cx(FIELD, 'w-full p-2.5 text-[13px] resize-none')} />
            <input ref={file} type="file" accept="image/*,video/*" multiple hidden onChange={(e) => { attach(e.target.files); e.target.value = ''; }} />
            <div className="flex items-center gap-2 flex-wrap">
              <button disabled={!hooks.on || uploading} onClick={() => file.current?.click()} className="h-8 px-3 rounded-full bg-pill text-[12.5px] font-medium inline-flex items-center gap-1.5 disabled:opacity-40">{uploading ? <Spinner className="h-3.5 w-3.5" /> : <Paperclip className="h-3.5 w-3.5" />}Attach</button>
              {files.map((f) => <span key={f.id} className="h-8 pl-2.5 pr-1 rounded-full bg-n-100 text-[12px] inline-flex items-center gap-1 max-w-[150px]"><span className="truncate">{f.title || f.kind}</span><button aria-label="Remove attachment" onClick={() => onFiles(files.filter((x) => x.id !== f.id))} className="h-6 w-6 rounded-full hover:bg-surface flex items-center justify-center"><X className="h-3 w-3" /></button></span>)}
            </div>
          </div>
        )}
        {view === 'winners' && (
          <div className="px-1.5 pb-1.5 space-y-3">
            <Head title="Top Meta ads" />
            {metaConnected ? (
              <div className="flex items-center justify-between gap-3"><span className="text-[13px] text-n-700">Use your best Meta ads by purchases (synced in Ad Insights) to shape the angle and the hooks.</span><Switch checked={value.meta_winners} onChange={(meta_winners) => onChange({ ...value, meta_winners })} /></div>
            ) : (
              <div className="rounded-[12px] bg-n-50 p-3">
                <h3 className="text-sm font-semibold">Connect Meta</h3>
                <p className="mt-0.5 text-[12.5px] text-mute">This uses your best ads by purchases. Connect your Meta ad account to turn it on.</p>
                <Link to="/connectors" className="mt-2 inline-flex h-8 px-3 rounded-full bg-btn text-on-btn text-[12.5px] font-medium items-center">Connect</Link>
              </div>
            )}
          </div>
        )}
        {view === 'language' && (
          <div className="px-1.5 pb-1.5">
            <Head title="Language" />
            <div role="radiogroup" aria-label="Language" className="space-y-0.5">
              <LangItem name="Auto" value={value.language} onPick={(language) => onChange({ ...value, language })} />
              <p className="px-2.5 pt-2 pb-1 text-[11.5px] font-medium text-mute">On camera</p>
              {(languages?.on_camera || []).map((l) => <LangItem key={l} name={l} value={value.language} onPick={(language) => onChange({ ...value, language })} />)}
              <p className="px-2.5 pt-2 pb-1 text-[11.5px] font-medium text-mute">Narrated</p>
              {(languages?.narrated || []).map((l) => <LangItem key={l} name={l} value={value.language} onPick={(language) => onChange({ ...value, language })} />)}
            </div>
          </div>
        )}
      </div>
    </Popover>
  );
}

function LangItem({ name, value, onPick }: { name: string; value: string; onPick: (v: string) => void }) {
  return <MenuItem active={value === name} hint={value === name ? <Check className="h-4 w-4" /> : undefined} onClick={() => onPick(name)}><span role="radio" aria-checked={value === name}>{name}</span></MenuItem>;
}

/** References: Uploads (Recent / All / Images / Videos / Audio) or Kit, plus Upload Files. Images attach to every shot. */
function ReferencesChip({ refs, onChange }: { refs: Asset[]; onChange: (r: Asset[]) => void }) {
  const { toast } = useStore();
  const [src, setSrc] = useState<'uploads' | 'kit'>('uploads');
  const [show, setShow] = useState<'recent' | 'all' | 'image' | 'video' | 'audio'>('recent');
  const [lib, setLib] = useState<Asset[] | null>(null);
  const [kit, setKit] = useState<Asset[] | null>(null);
  const [uploading, setUploading] = useState(false);
  const file = useRef<HTMLInputElement>(null);
  const max = 9;
  const load = () => {
    Promise.all(['image', 'video', 'audio'].map((k) => api.get<Asset[]>(`/api/assets?kind=${k}&limit=80`).catch(() => [] as Asset[])))
      .then((ls) => setLib(ls.flat().filter((a) => a.role !== 'frame').sort((a, b) => b.created_at.localeCompare(a.created_at))));
    api.get<{ assets: Asset[] }>('/api/director/kit').then((r) => setKit(r.assets)).catch(() => setKit([]));
  };
  const list = useMemo(() => {
    if (src === 'kit') return kit;
    if (!lib) return null;
    if (show === 'recent') return lib.slice(0, 24);
    if (show === 'all') return lib;
    return lib.filter((a) => a.kind === show);
  }, [src, show, lib, kit]);
  const toggle = (a: Asset) => { if (refs.some((r) => r.id === a.id)) onChange(refs.filter((r) => r.id !== a.id)); else if (refs.length < max) onChange([...refs, a]); else toast(`Up to ${max} references`, 'error'); };
  const upload = async (files: FileList | null) => {
    if (!files?.length) return;
    setUploading(true);
    try { const ups: Asset[] = []; for (const f of Array.from(files).slice(0, max - refs.length)) ups.push(await api.upload(f, { role: 'reference' })); onChange([...refs, ...ups]); setLib((l) => [...ups, ...(l || [])]); }
    catch (e: any) { toast(e.message, 'error'); } finally { setUploading(false); }
  };
  return (
    <Popover width={400} onOpenChange={(o) => { if (o && !lib) load(); }}
      trigger={({ toggle: t }) => <Chip icon={refs[0]?.kind === 'image' ? <img src={refs[0].url} className="h-full w-full object-cover" /> : <Upload className="h-4 w-4" />} label="References" value={refs.length ? `${refs.length} attached` : 'None'} onClick={t} onClear={refs.length ? () => onChange([]) : undefined} active={refs.length > 0} />}>
      <div className="p-1.5 space-y-2" role="dialog" aria-label="References">
        <div className="flex items-center justify-between"><h2 className="text-[15px] font-semibold px-1">References</h2><span className="text-[12px] text-mute">{refs.length} of {max}</span></div>
        <Segmented size="sm" value={src} onChange={setSrc} options={[{ value: 'uploads', label: 'Uploads' }, { value: 'kit', label: 'Kit' }]} />
        {src === 'uploads' && <Segmented size="sm" value={show} onChange={setShow} options={[{ value: 'recent', label: 'Recent' }, { value: 'all', label: 'All' }, { value: 'image', label: 'Images' }, { value: 'video', label: 'Videos' }, { value: 'audio', label: 'Audio' }]} />}
        {!list ? <div className="p-6 flex justify-center"><Spinner /></div> : list.length === 0 ? <div className="px-1 py-4 text-[13px] text-mute">{src === 'kit' ? 'No kit yet. Add people, places and props in the Kit tab.' : 'Nothing here yet.'}</div> : (
          <div className="grid grid-cols-4 gap-1.5 max-h-[260px] overflow-y-auto">
            {list.map((a) => {
              const on = refs.some((r) => r.id === a.id);
              return (
                <button key={a.id} onClick={() => toggle(a)} title={a.title || ''} className={cx('relative aspect-square rounded-[8px] overflow-hidden bg-pill', on && 'ring-2 ring-btn')}>
                  {a.kind === 'image' ? <img src={a.url} loading="lazy" className="h-full w-full object-cover" /> : a.kind === 'video' ? <video src={`${a.url}#t=0.1`} preload="metadata" className="h-full w-full object-cover" /> : <span className="h-full w-full flex items-center justify-center text-[11px] text-mute px-1 text-center">{a.title || 'Audio'}</span>}
                  {on && <span className="absolute right-1 top-1 h-4 w-4 rounded-full bg-btn text-on-btn flex items-center justify-center"><Check className="h-3 w-3" /></span>}
                </button>
              );
            })}
          </div>
        )}
        <input ref={file} type="file" accept="image/*,video/*,audio/*" multiple hidden onChange={(e) => { upload(e.target.files); e.target.value = ''; }} />
        <button onClick={() => file.current?.click()} className="w-full h-9 rounded-[10px] bg-pill hover:bg-n-250 text-[13px] font-medium inline-flex items-center justify-center gap-1.5">{uploading ? <Spinner className="h-4 w-4" /> : <Upload className="h-4 w-4" />}Upload Files</button>
        <p className="text-[11.5px] text-mute px-1">Images are attached to every shot. Videos and audio guide the plan.</p>
      </div>
    </Popover>
  );
}

/** Clone / Remake popover: paste a link or upload a video. */
function RefVideoChip({ kind, icon, value, onChange, blurb, how }: { kind: 'Clone' | 'Remake'; icon: React.ReactNode; value: RefSource; onChange: (v: RefSource) => void; blurb: string; how: string[] }) {
  const { toast } = useStore();
  const [url, setUrl] = useState(value?.url || '');
  const [uploading, setUploading] = useState(false);
  const [drag, setDrag] = useState(false);
  const file = useRef<HTMLInputElement>(null);
  const upload = async (f?: File | null) => {
    if (!f) return;
    if (!f.type.startsWith('video/')) { toast('Choose a video file', 'error'); return; }
    setUploading(true);
    try { const a = await api.upload(f, { role: 'reference' }); onChange({ asset: a }); } catch (e: any) { toast(e.message, 'error'); } finally { setUploading(false); }
  };
  const label = value ? (value.asset ? value.asset.title || 'Uploaded video' : new URL(value.url!).hostname.replace(/^www\./, '')) : 'Off';
  return (
    <Popover width={360} trigger={({ toggle }) => <Chip icon={icon} label={kind} value={label} onClick={toggle} active={!!value} onClear={value ? () => { onChange(null); setUrl(''); } : undefined} />}>
      {(close) => (
        <div className="p-3 space-y-3" role="dialog" aria-label={kind}>
          <div><h2 className="text-[15px] font-semibold">{kind}</h2><p className="text-[13px] text-mute mt-0.5">{blurb}</p></div>
          <div className="flex gap-2">
            <div className="relative flex-1"><Link2 className="absolute left-3 top-3 h-4 w-4 text-mute" /><input value={url} onChange={(e) => setUrl(e.target.value)} placeholder="Paste a link to a video (TikTok, Instagram, Facebook...)" className={cx(FIELD, 'h-10 w-full pl-9 pr-3 text-[13px]')} /></div>
            <button className="h-10 px-3.5 rounded-[10px] bg-btn text-on-btn text-[13px] font-medium disabled:opacity-40" disabled={!/^https?:\/\//.test(url)} onClick={() => { onChange({ url }); close(); }}>Apply</button>
          </div>
          <input ref={file} type="file" accept="video/*" hidden onChange={(e) => upload(e.target.files?.[0]).then(close)} />
          <button onClick={() => file.current?.click()} onDragOver={(e) => { e.preventDefault(); setDrag(true); }} onDragLeave={() => setDrag(false)} onDrop={(e) => { e.preventDefault(); setDrag(false); upload(e.dataTransfer.files?.[0]).then(close); }}
            className={cx('w-full rounded-[12px] border-2 border-dashed py-6 flex flex-col items-center gap-1.5 text-[13px]', drag ? 'border-btn bg-n-50' : 'border-line hover:bg-n-25')}>
            {uploading ? <Spinner className="h-5 w-5" /> : <Upload className="h-5 w-5 text-mute" />}
            <span className="font-medium">Drop a video here, or click to choose one</span>
            {value?.asset && <span className="text-mute text-[12px]">Current: {value.asset.title}</span>}
          </button>
          <section aria-label={`What ${kind} does`} className="rounded-[12px] bg-n-50 p-3">
            <div className="text-[12.5px] font-semibold">What {kind} does</div>
            <ol className="mt-1.5 space-y-1">{how.map((h, i) => <li key={h} className="flex items-center gap-2 text-[12.5px] text-n-700"><span className="h-5 w-5 rounded-full bg-surface text-[11px] font-semibold flex items-center justify-center">{i + 1}</span>{h}</li>)}</ol>
          </section>
        </div>
      )}
    </Popover>
  );
}

/** Compact composer chip: icon square, small label, bold value. */
function Chip({ icon, label, value, onClick, onClear, active }: { icon: React.ReactNode; label: string; value: React.ReactNode; onClick?: () => void; onClear?: () => void; active?: boolean }) {
  return (
    <div role="button" aria-label={`${label}: ${typeof value === 'string' ? value : ''}`} onClick={onClick}
      className={cx('group relative flex items-center gap-2 rounded-[12px] pl-1.5 pr-2.5 h-[46px] cursor-pointer transition-colors', active ? 'bg-n-250' : 'bg-pill hover:bg-n-200')}>
      <span className="h-[30px] w-[30px] rounded-[8px] bg-surface flex items-center justify-center text-n-750 overflow-hidden shrink-0">{icon}</span>
      <span className="min-w-0">
        <span className="block text-[11px] leading-tight text-mute">{label}</span>
        <span className="block text-[12.5px] font-semibold leading-tight truncate max-w-[110px]">{value}</span>
      </span>
      {onClear && <button onClick={(e) => { e.stopPropagation(); onClear(); }} className="absolute -top-1.5 -right-1.5 hidden group-hover:flex h-5 w-5 rounded-full bg-surface shadow items-center justify-center" aria-label={`Clear ${label}`}><X className="h-3 w-3" /></button>}
    </div>
  );
}
