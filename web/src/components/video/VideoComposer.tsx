// Bottom composer for /videos: prompt, Add Assets, aspect, duration, style, format, product, settings, Generate.
// Settings holds language, the prompt and sound toggles, the model, resolution and count.
import React, { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowUp, Clapperboard, Paperclip, Crop, Timer, Palette, LayoutTemplate, Package, Settings2, Upload, Images, X, Check, Search, Plus, ChevronRight, ChevronLeft } from 'lucide-react';
import { api, Asset } from '../../lib/api';
import { useStore } from '../../lib/store';
import { Popover, MenuItem, MenuLabel, MenuSep, Switch, Stepper, Spinner, cx, fmtUsd } from '../ui';
import { useVideoOptions, useDebounced, Opt } from './shared';
import { useMissingKeys, MissingKeyHint } from '../keys';
import { firstProduct } from '../media/ImageComposer';

export type VideoSettings = { promptmax: boolean; voices: boolean; better_pacing: boolean };
export type VideoComposerState = {
  prompt: string; refs: Asset[]; aspect_ratio: string; duration: number; auto: boolean; style: string; format: string;
  product_id: string | null; model: string; resolution: string; count: number; language: string; settings: VideoSettings;
  /** Ad cut: a planned ad with shots, a voiceover or song and an end card on the product photo. */
  ad: boolean;
};
export const defaultSettings = (): VideoSettings => ({ promptmax: true, voices: true, better_pacing: false });
export const defaultComposer = (model = 'seedance-2'): VideoComposerState => ({
  prompt: '', refs: [], aspect_ratio: '9:16', duration: 15, auto: false, style: 'None', format: 'None', product_id: null, model, resolution: '720p', count: 1, language: 'English', settings: defaultSettings(), ad: true,
});

const btn = 'h-9 px-3 rounded-full inline-flex items-center gap-1.5 text-[13px] font-medium bg-pill hover:bg-n-250 whitespace-nowrap';
const ASPECTS = ['Adaptive', '9:16', '16:9', '1:1', '4:3', '3:4', '21:9'];

export function VideoComposer({ seed, onSubmit, busy }: { seed?: Partial<VideoComposerState> | null; onSubmit: (s: VideoComposerState) => Promise<void> | void; busy?: boolean }) {
  const { products, catalog } = useStore();
  const opts = useVideoOptions();
  const models = catalog?.video || [];
  const [s, setS] = useState<VideoComposerState>(() => ({ ...defaultComposer(models.find((m) => m.default)?.id), product_id: firstProduct(products)?.id || null }));
  // Picking a product (or None) by hand wins over the default.
  const [touchedProduct, setTouchedProduct] = useState(false);
  const set = (p: Partial<VideoComposerState>) => setS((x) => ({ ...x, ...p }));
  const model = models.find((m) => m.id === s.model) || models[0];
  const min = model?.min ?? 4, max = model?.max ?? 15;
  const ta = useRef<HTMLTextAreaElement>(null);
  const [cost, setCost] = useState<number | null>(null);
  const est = useDebounced(JSON.stringify({ model: s.model, duration: s.duration, auto: s.auto, resolution: s.resolution, count: s.count, prompt: s.auto || s.ad ? s.prompt : '', mode: s.ad ? 'ad' : undefined, product_id: s.ad ? s.product_id : undefined }), 400);

  useEffect(() => { if (seed) { setS((x) => ({ ...x, ...seed, settings: { ...x.settings, ...(seed.settings || {}) } })); if ('product_id' in seed) setTouchedProduct(true); setTimeout(() => ta.current?.focus(), 50); } }, [seed]);
  // Like Images: default to the brand's main product once products load, and again when the brand changes.
  useEffect(() => {
    setS((x) => {
      if (x.product_id && products.some((p) => p.id === x.product_id)) return x;
      if (touchedProduct && !x.product_id) return x;
      return { ...x, product_id: firstProduct(products)?.id || null };
    });
  }, [products]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (s.duration < min || s.duration > max) set({ duration: Math.max(min, Math.min(max, s.duration)) }); }, [min, max]); // eslint-disable-line
  useEffect(() => { api.post<{ usd: number }>('/api/videos/estimate', JSON.parse(est)).then((r) => setCost(r.usd)).catch(() => setCost(null)); }, [est]);
  useEffect(() => { const el = ta.current; if (el) { el.style.height = 'auto'; el.style.height = Math.min(200, el.scrollHeight) + 'px'; } }, [s.prompt]);

  const product = products.find((p) => p.id === s.product_id);
  // Revana or KIE renders; Prompt Boost rewrites the prompt with OpenRouter first.
  const missingKeys = useMissingKeys(s.settings.promptmax ? ['media', 'ai'] : ['media']);
  const canSend = !!s.prompt.trim() && !busy && !missingKeys.length;
  const submit = async () => {
    if (!canSend) return;
    await onSubmit(s);
    set({ prompt: '' });
  };

  return (
    <div className="w-full rounded-[22px] bg-surface shadow-composer border border-ink/[0.05] p-3">
      {s.refs.length > 0 && (
        <div className="flex gap-2 px-1 pb-2">
          {s.refs.map((r) => (
            <div key={r.id} className="group relative h-14 w-14 rounded-[10px] overflow-hidden bg-pill">
              {r.kind === 'image' ? <img src={r.url} className="h-full w-full object-cover" /> : <video src={r.url} className="h-full w-full object-cover" />}
              <button aria-label="Remove reference" onClick={() => set({ refs: s.refs.filter((x) => x.id !== r.id) })} className="absolute right-0.5 top-0.5 hidden group-hover:flex h-5 w-5 rounded-full bg-surface/95 items-center justify-center"><X className="h-3 w-3" /></button>
            </div>
          ))}
        </div>
      )}
      <textarea ref={ta} aria-label="Video prompt" value={s.prompt} onChange={(e) => set({ prompt: e.target.value })} rows={2}
        onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); submit(); } }}
        placeholder={s.ad ? 'Describe the ad: who it is for, what happens, what is said' : 'What should happen in the video?'} className="w-full resize-none bg-transparent px-2 pt-1 pb-2 text-[15px] leading-6 outline-none placeholder:text-n-500" />
      <div className="flex items-center gap-1.5 flex-wrap">
        <AddAssets refs={s.refs} max={model?.refs ?? 9} onChange={(refs) => set({ refs })} />
        <Popover width={200} trigger={({ toggle }) => <button aria-label={`Aspect Ratio: ${s.aspect_ratio}`} className={btn} onClick={toggle}><Crop className="h-4 w-4" />{s.aspect_ratio}</button>}>
          {(close) => <div role="radiogroup" aria-label="Aspect ratio">{(opts?.aspect_ratios || ASPECTS).map((r) => <MenuItem key={r} active={s.aspect_ratio === r} hint={r === 'Adaptive' ? 'Matches your reference' : s.aspect_ratio === r ? <Check className="h-4 w-4" /> : undefined} onClick={() => { set({ aspect_ratio: r }); close(); }}>{r}</MenuItem>)}</div>}
        </Popover>
        <Popover width={290} trigger={({ toggle }) => <button aria-label={`Duration: ${s.auto ? 'Auto' : `${s.duration}s`}`} className={btn} onClick={toggle}><Timer className="h-4 w-4" />{s.auto ? 'Auto' : `${s.duration}s`}</button>}>
          <div className="p-3 space-y-4">
            <div className="flex items-center justify-between"><div><div className="text-sm font-medium">Auto</div><div className="text-[12px] text-mute">Fit the length to your script</div></div><Switch checked={s.auto} onChange={(v) => set({ auto: v })} /></div>
            <div className={cx(s.auto && 'opacity-40 pointer-events-none')}>
              <div className="flex justify-between text-sm"><span className="font-medium">Duration</span><span className="tabular-nums">{s.duration}s</span></div>
              <input aria-label="Duration" type="range" min={min} max={max} step={1} value={s.duration} onChange={(e) => set({ duration: Number(e.target.value) })} className="w-full mt-2 accent-black" />
              <div className="flex justify-between text-[11.5px] text-mute"><span>{min}s</span><span>{model?.label} max {max}s</span></div>
            </div>
          </div>
        </Popover>
        <button aria-pressed={s.ad} onClick={() => set({ ad: !s.ad })} className={s.ad ? btn.replace('bg-pill hover:bg-n-250', 'bg-btn text-on-btn hover:bg-btn-hover') : btn}
          title={s.ad ? 'On: writes a script, makes the shots, adds a voiceover or song and ends on your product photo' : 'Off: one clip from your prompt'}>
          <Clapperboard className="h-4 w-4" />Ad cut
        </button>
        {!s.ad && <RadioMenu icon={<Palette className="h-4 w-4" />} label="Style" value={s.style} options={opts?.styles || []} onPick={(v) => set({ style: v })} />}
        {!s.ad && <RadioMenu icon={<LayoutTemplate className="h-4 w-4" />} label="Format" value={s.format} options={opts?.formats || []} onPick={(v) => set({ format: v })} />}
        <ProductMenu value={s.product_id} onPick={(id) => { setTouchedProduct(true); set({ product_id: id }); }} label={product?.name || 'None'} />
        <SettingsMenu s={s} set={set} />
        <div className="ml-auto flex items-center gap-2 min-w-0">
          <MissingKeyHint missing={missingKeys} compact />
          {cost != null && <span className="text-[12px] text-mute tabular-nums whitespace-nowrap" title="Estimated provider cost">≈ {fmtUsd(cost)}</span>}
          <button aria-label="Generate" disabled={!canSend} onClick={submit} className={cx('h-10 w-10 rounded-full flex items-center justify-center text-on-btn transition-colors', canSend ? 'bg-btn hover:bg-btn-hover' : 'bg-off cursor-not-allowed')}>
            {busy ? <Spinner className="h-4 w-4" /> : <ArrowUp className="h-[18px] w-[18px]" />}
          </button>
        </div>
      </div>
    </div>
  );
}

/** Settings: language, the toggles from /api/videos/options, then model, resolution and count. */
function SettingsMenu({ s, set }: { s: VideoComposerState; set: (p: Partial<VideoComposerState>) => void }) {
  const { catalog } = useStore();
  const opts = useVideoOptions();
  const models = catalog?.video || [];
  const [view, setView] = useState<'main' | 'language'>('main');
  const toggles = opts?.settings || [{ key: 'promptmax', label: 'Prompt boost', default: true, desc: '' }, { key: 'voices', label: 'Speech and sound', default: true, desc: '' }, { key: 'better_pacing', label: 'Faster pacing', default: false, desc: '' }];
  return (
    <Popover width={330} align="end" onOpenChange={(o) => { if (o) setView('main'); }} trigger={({ toggle }) => <button className={btn} onClick={toggle} aria-label="Settings"><Settings2 className="h-4 w-4" />Settings</button>}>
      {view === 'language' ? (
        <div className="p-1.5" role="radiogroup" aria-label="Language">
          <button aria-label="Back" onClick={() => setView('main')} className="flex items-center gap-1 px-1.5 pb-1.5 text-sm font-semibold"><ChevronLeft className="h-4 w-4" />Language</button>
          {(opts?.languages || ['English']).map((l) => <MenuItem key={l} active={s.language === l} hint={s.language === l ? <Check className="h-4 w-4" /> : undefined} onClick={() => { set({ language: l }); setView('main'); }}>{l}</MenuItem>)}
        </div>
      ) : (
        <div className="p-1.5" role="menu" aria-label="Settings">
          <button role="menuitem" onClick={() => setView('language')} className="w-full flex items-center justify-between rounded-[10px] px-2.5 py-2 text-sm hover:bg-n-75"><span className="font-medium">Language</span><span className="flex items-center gap-1 text-mute">{s.language}<ChevronRight className="h-4 w-4" /></span></button>
          <MenuSep />
          <div role="group" aria-label="Settings switches">
            {toggles.map((t) => (
              <div key={t.key} role="menuitemcheckbox" aria-checked={s.settings[t.key as keyof VideoSettings]} className="px-2.5 py-2 flex items-center justify-between gap-3 text-sm">
                <span><span className="font-medium">{t.label}</span>{t.desc && <span className="block text-[12px] text-mute leading-snug">{t.desc}</span>}</span>
                <Switch checked={!!s.settings[t.key as keyof VideoSettings]} onChange={(v) => set({ settings: { ...s.settings, [t.key]: v } })} />
              </div>
            ))}
          </div>
          <MenuSep />
          <MenuLabel>Model</MenuLabel>
          {models.map((m) => (
            <button key={m.id} onClick={() => set({ model: m.id })} className={cx('w-full text-left rounded-[10px] px-2.5 py-2 hover:bg-n-75', s.model === m.id && 'bg-n-100')}>
              <div className="flex items-center justify-between text-sm font-medium">{m.label}{s.model === m.id && <Check className="h-4 w-4" />}</div>
              <div className="text-[12px] text-mute">{m.desc} {m.min}-{m.max}s.</div>
            </button>
          ))}
          <MenuSep />
          <div className="px-2.5 py-2 flex items-center justify-between text-sm"><span className="font-medium">Resolution</span>
            <span className="inline-flex rounded-[9px] bg-pill p-[3px]">{(opts?.resolutions || [{ id: '480p' }, { id: '720p' }, { id: '1080p' }] as any[]).map((r) => <button key={r.id} title={r.hint || ''} onClick={() => set({ resolution: r.id })} className={cx('h-7 px-2.5 rounded-[7px] text-[12.5px] font-medium', s.resolution === r.id ? 'bg-surface shadow-sm' : 'text-n-700')}>{r.id}</button>)}</span>
          </div>
          <div className="px-2.5 py-2 flex items-center justify-between text-sm"><span className="font-medium">Videos</span><Stepper value={s.count} min={1} max={4} onChange={(v) => set({ count: v })} label="Videos" /></div>
        </div>
      )}
    </Popover>
  );
}

/** Style / Format radio menus with the description of each option. */
function RadioMenu({ icon, label, value, options, onPick }: { icon: React.ReactNode; label: string; value: string; options: Opt[]; onPick: (v: string) => void }) {
  const list = options.length ? options : [{ label: 'None', key: 'none', desc: '' }];
  return (
    <Popover width={320} trigger={({ toggle }) => <button aria-label={`${label}: ${value}`} className={btn} onClick={toggle}>{icon}{value === 'None' ? label : value}</button>}>
      {(close) => (
        <div role="radiogroup" aria-label={label} className="max-h-[420px] overflow-y-auto">
          {list.map((o) => (
            <button key={o.key} role="radio" aria-checked={value === o.label} aria-label={o.label} onClick={() => { onPick(o.label); close(); }} className={cx('w-full text-left rounded-[10px] px-2.5 py-2 hover:bg-n-75', value === o.label && 'bg-n-100')}>
              <div className="flex items-center justify-between text-sm font-medium">{o.label}{value === o.label && <Check className="h-4 w-4" />}</div>
              {o.desc && <div className="text-[12px] text-mute leading-snug">{o.desc}</div>}
            </button>
          ))}
        </div>
      )}
    </Popover>
  );
}

export function ProductMenu({ value, onPick, label, prefix = 'Product' }: { value: string | null; onPick: (id: string | null) => void; label: string; prefix?: string }) {
  const { products } = useStore();
  const [q, setQ] = useState('');
  const list = products.filter((p) => p.name.toLowerCase().includes(q.toLowerCase()));
  return (
    <Popover width={260} trigger={({ toggle }) => (
      <button className={btn} onClick={toggle} aria-label={`${prefix}: ${label}`} title={`${prefix}: ${label}`}>
        <Package className="h-4 w-4 shrink-0" /><span className="text-mute font-normal">{prefix}</span><span className="truncate max-w-[140px]">{label}</span>
      </button>
    )}>
      {(close) => (
        <div>
          <div className="relative px-1 pb-1"><Search className="absolute left-3.5 top-2.5 h-4 w-4 text-mute" /><input aria-label="Search" placeholder="Search" value={q} onChange={(e) => setQ(e.target.value)} className="h-9 w-full rounded-[10px] bg-pill pl-9 pr-3 text-sm outline-none" /></div>
          <MenuItem active={!value} onClick={() => { onPick(null); close(); }}>None</MenuItem>
          {list.map((p) => (
            <MenuItem key={p.id} active={value === p.id} onClick={() => { onPick(p.id); close(); }}
              icon={p.hero ? <img src={p.hero.url} className="h-5 w-5 rounded object-cover" /> : <Package className="h-4 w-4" />}>{p.name}</MenuItem>
          ))}
          <MenuSep />
          <Link to="/products" className="flex items-center gap-2.5 rounded-[10px] px-2.5 py-2 text-sm hover:bg-n-75"><Plus className="h-4 w-4 text-n-700" />Add product</Link>
        </div>
      )}
    </Popover>
  );
}

/** "Add Assets": upload images or pick from the library. */
export function AddAssets({ refs, max, onChange, label = 'Add assets', kinds = 'image', trigger }: { refs: Asset[]; max: number; onChange: (r: Asset[]) => void; label?: string; kinds?: 'image' | 'image,video'; trigger?: (toggle: () => void) => React.ReactNode }) {
  const { toast } = useStore();
  const file = useRef<HTMLInputElement>(null);
  const [lib, setLib] = useState<Asset[] | null>(null);
  const [uploading, setUploading] = useState(false);
  const loadLib = () => Promise.all(kinds.split(',').map((k) => api.get<Asset[]>(`/api/assets?kind=${k}&limit=60`))).then((ls) => setLib(ls.flat().filter((a) => a.role !== 'frame').sort((a, b) => b.created_at.localeCompare(a.created_at)).slice(0, 60))).catch(() => setLib([]));
  const add = (a: Asset) => { if (refs.some((r) => r.id === a.id)) onChange(refs.filter((r) => r.id !== a.id)); else if (refs.length < max) onChange([...refs, a]); else toast(`Up to ${max} references for this model`, 'error'); };
  const upload = async (files: FileList | null) => {
    if (!files?.length) return;
    setUploading(true);
    try { const ups = []; for (const f of Array.from(files).slice(0, max - refs.length)) ups.push(await api.upload(f, { role: 'reference' })); onChange([...refs, ...ups]); }
    catch (e: any) { toast(e.message, 'error'); } finally { setUploading(false); }
  };
  return (
    <Popover width={340} onOpenChange={(o) => { if (o && !lib) loadLib(); }} trigger={({ toggle }) => (trigger ? trigger(toggle) : <button className={btn} onClick={toggle}><Paperclip className="h-4 w-4" />{label}{refs.length ? ` · ${refs.length}` : ''}</button>)}>
      <div className="p-1">
        <input ref={file} type="file" accept={kinds === 'image' ? 'image/*' : 'image/*,video/*'} multiple hidden onChange={(e) => upload(e.target.files)} />
        <MenuItem icon={uploading ? <Spinner /> : <Upload className="h-4 w-4" />} onClick={() => file.current?.click()}>Upload from computer</MenuItem>
        <MenuLabel><span className="inline-flex items-center gap-1.5"><Images className="h-3.5 w-3.5" />From library · {refs.length} of {max}</span></MenuLabel>
        {!lib ? <div className="p-4 flex justify-center"><Spinner /></div> : lib.length === 0 ? <div className="px-2.5 pb-3 text-[13px] text-mute">No images yet.</div> : (
          <div className="grid grid-cols-4 gap-1.5 p-1.5">
            {lib.map((a) => {
              const on = refs.some((r) => r.id === a.id);
              return (
                <button key={a.id} onClick={() => add(a)} className={cx('relative aspect-square rounded-[8px] overflow-hidden bg-pill', on && 'ring-2 ring-btn')}>
                  {a.kind === 'image' ? <img src={a.url} loading="lazy" className="h-full w-full object-cover" /> : <video src={`${a.url}#t=0.1`} preload="metadata" className="h-full w-full object-cover" />}
                  {on && <span className="absolute right-1 top-1 h-4 w-4 rounded-full bg-btn text-on-btn flex items-center justify-center"><Check className="h-3 w-3" /></span>}
                </button>
              );
            })}
          </div>
        )}
      </div>
    </Popover>
  );
}
