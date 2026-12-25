// Floating static-ad composer: chips (References, Product, Type, Safe Zones, Research, Project, Model),
// prompt, aspect ratio multi-select, variations stepper, cost estimate and Generate.
import { useEffect, useRef, useState } from 'react';
import { Upload, Package, Megaphone, ShieldCheck, PenLine, Folder, Settings2, Crop, ArrowUp, Check, X, Plus, Sparkles } from 'lucide-react';
import { api, Asset, Product } from '../../lib/api';
import { useStore } from '../../lib/store';
import { Chip, Popover, MenuItem, MenuLabel, MenuSep, Stepper, Spinner, cx } from '../ui';
import { useMissingKeys, MissingKeyHint } from '../keys';

export const ALL_RATIOS = ['Auto', '1:1', '3:4', '4:5', '9:16', '4:3', '16:9'];
export const MAX_REFS = 9;

export type ComposerState = {
  prompt: string; refs: Asset[]; productId: string | null; mode: 'ads' | 'anything'; safeZones: boolean; research: boolean;
  projectId: string | null; model: string; ratios: string[]; variations: number;
};
/** onlyIfEmpty: put the prompt back only when the box is empty (a failed generate), never over new typing. */
export type ComposerSeed = { nonce: number; state: Partial<ComposerState>; onlyIfEmpty?: boolean } | null;

/** The brand's main product, which is what the composer defaults to. */
export const firstProduct = (products: Product[]) => {
  const ok = products.filter((p) => p.status !== 'failed');
  // The main product has a hero photo and the most reviews; ties go to the oldest (the list is newest first).
  const withHero = ok.filter((p) => p.hero_asset_id);
  const pool = withHero.length ? withHero : ok;
  return pool.reduce<Product | null>((best, p) => (!best || (p.reviews?.length || 0) >= (best.reviews?.length || 0) ? p : best), null);
};

export function defaultComposer(products: Product[], defaultModel: string): ComposerState {
  return { prompt: '', refs: [], productId: firstProduct(products)?.id || null, mode: 'ads', safeZones: false, research: false, projectId: null, model: defaultModel, ratios: ['1:1', '9:16'], variations: 2 };
}

export function ImageComposer({ seed, onSubmit, agent }: { seed: ComposerSeed; onSubmit: (s: ComposerState) => Promise<void>; agent: boolean }) {
  const { products, projects, catalog, toast } = useStore();
  const models = catalog?.image || [];
  const defaultModel = (models.find((m) => m.default) || models[0])?.id || 'gpt-image-2.6';
  const [s, setS] = useState<ComposerState>(() => defaultComposer(products, defaultModel));
  const [touchedProduct, setTouchedProduct] = useState(false);
  const [uploading, setUploading] = useState(0);
  const [busy, setBusy] = useState(false);
  const [estimate, setEstimate] = useState<number | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const taRef = useRef<HTMLTextAreaElement>(null);
  const set = (p: Partial<ComposerState>) => setS((x) => ({ ...x, ...p }));

  // Defaults arrive after the store loads.
  useEffect(() => { if (!touchedProduct && !s.productId && products.length) set({ productId: firstProduct(products)?.id || null }); }, [products]); // eslint-disable-line
  useEffect(() => { if (!models.find((m) => m.id === s.model) && defaultModel) set({ model: defaultModel }); }, [catalog]); // eslint-disable-line
  // Reuse: load a previous prompt + settings into the composer.
  useEffect(() => {
    if (!seed) return;
    if (seed.onlyIfEmpty) { setS((x) => (x.prompt.trim() ? x : { ...x, prompt: seed.state.prompt || '' })); return; }
    setS((x) => {
      const n = { ...x, ...seed.state };
      n.variations = Math.max(n.ratios.length, n.variations);
      return n;
    });
    if ('productId' in seed.state) setTouchedProduct(true);
    setTimeout(() => taRef.current?.focus(), 50);
  }, [seed?.nonce]); // eslint-disable-line

  // Variations can never be fewer than the number of ratios.
  useEffect(() => { if (s.variations < s.ratios.length) set({ variations: s.ratios.length }); }, [s.ratios.length]); // eslint-disable-line

  // Cost estimate: one image job × variations.
  useEffect(() => {
    if (!s.model) return;
    const t = setTimeout(() => {
      api.post<{ usd: number }>('/api/jobs/estimate', { kind: 'image', model: s.model, input: { resolution: '2K' }, count: s.variations })
        .then((r) => setEstimate(r.usd)).catch(() => setEstimate(null));
    }, 200);
    return () => clearTimeout(t);
  }, [s.model, s.variations]);

  const product = products.find((p) => p.id === s.productId) || null;
  const project = projects.find((p) => p.id === s.projectId) || null;
  const model = models.find((m) => m.id === s.model);

  const addFiles = async (files: FileList | File[]) => {
    const list = [...files].filter((f) => f.type.startsWith('image/')).slice(0, MAX_REFS - s.refs.length);
    if (!list.length) { if (s.refs.length >= MAX_REFS) toast(`Up to ${MAX_REFS} references`, 'error'); return; }
    setUploading((u) => u + list.length);
    for (const f of list) {
      try { const a = await api.upload(f, { role: 'reference' }); setS((x) => ({ ...x, refs: [...x.refs, a].slice(0, MAX_REFS) })); }
      catch (e: any) { toast(e.message, 'error'); }
      finally { setUploading((u) => u - 1); }
    }
  };

  const toggleRatio = (r: string) => {
    const has = s.ratios.includes(r);
    if (has && s.ratios.length === 1) return;
    const ratios = has ? s.ratios.filter((x) => x !== r) : ALL_RATIOS.filter((x) => x === r || s.ratios.includes(x));
    set({ ratios, variations: Math.max(ratios.length, s.variations) });
  };

  // Revana or KIE renders the images; ads (and the Agent) are planned with OpenRouter first.
  const missingKeys = useMissingKeys(s.mode === 'ads' || agent ? ['media', 'ai'] : ['media']);
  const canSend = !busy && !uploading && !missingKeys.length && (s.prompt.trim().length > 0 || (s.mode === 'ads' && !!s.productId));
  const submit = async () => {
    if (!canSend) return;
    setBusy(true);
    try { await onSubmit(s); set({ prompt: '' }); }
    catch (e: any) { toast(e.message, 'error'); }
    finally { setBusy(false); }
  };

  return (
    <div className="w-full rounded-[20px] bg-surface shadow-composer border border-ink/[0.04] p-3"
      onDragOver={(e) => { if ([...e.dataTransfer.items].some((i) => i.kind === 'file')) e.preventDefault(); }}
      onDrop={(e) => { if (e.dataTransfer.files.length) { e.preventDefault(); addFiles(e.dataTransfer.files); } }}>
      <input ref={fileRef} type="file" accept="image/*" multiple hidden onChange={(e) => { if (e.target.files) addFiles(e.target.files); e.target.value = ''; }} />

      <div className="flex flex-wrap items-center gap-2 pb-0.5 max-md:flex-nowrap max-md:overflow-x-auto max-md:[scrollbar-width:none] max-md:-mx-1 max-md:px-1 [&>*]:shrink-0">
        <Chip icon={uploading ? <Spinner className="h-4 w-4" /> : <Upload className="h-4 w-4" />} label="References" value={s.refs.length ? `${s.refs.length} added` : 'None'}
          onClick={() => fileRef.current?.click()} onClear={s.refs.length ? () => set({ refs: [] }) : undefined} />

        <Popover width={280} trigger={({ toggle, open }) => (
          <Chip active={open} onClick={toggle} label="Product" value={product?.name || 'None'}
            icon={product?.hero ? <img src={product.hero.url} alt="" className="h-full w-full object-cover" /> : <Package className="h-4 w-4" />}
            onClear={product ? () => { setTouchedProduct(true); set({ productId: null }); } : undefined} />
        )}>
          {(close) => (
            <>
              <MenuLabel>Product</MenuLabel>
              {products.length === 0 && <div className="px-2.5 py-2 text-[13px] text-mute">No products yet. Add one on the Products page.</div>}
              {products.map((p) => (
                <MenuItem key={p.id} active={p.id === s.productId} onClick={() => { setTouchedProduct(true); set({ productId: p.id }); close(); }}
                  icon={p.hero ? <img src={p.hero.url} alt="" className="h-4 w-4 rounded object-cover" /> : <Package className="h-4 w-4" />} hint={p.id === s.productId ? <Check className="h-3.5 w-3.5" /> : undefined}>
                  <span className="truncate block">{p.name}</span>
                </MenuItem>
              ))}
              {product && <><MenuSep /><MenuItem icon={<X className="h-4 w-4" />} onClick={() => { setTouchedProduct(true); set({ productId: null }); close(); }}>Clear product</MenuItem></>}
            </>
          )}
        </Popover>

        <Popover width={240} trigger={({ toggle, open }) => <Chip active={open} onClick={toggle} icon={s.mode === 'ads' ? <Megaphone className="h-4 w-4" /> : <Sparkles className="h-4 w-4" />} label="Type" value={s.mode === 'ads' ? 'Ads' : 'Anything'} />}>
          {(close) => (
            <>
              <MenuItem active={s.mode === 'ads'} icon={<Megaphone className="h-4 w-4" />} onClick={() => { set({ mode: 'ads' }); close(); }}>
                <div className="font-medium">Ads</div><div className="text-[12px] text-mute">Finished ads with headline, layout and copy</div>
              </MenuItem>
              <MenuItem active={s.mode === 'anything'} icon={<Sparkles className="h-4 w-4" />} onClick={() => { set({ mode: 'anything' }); close(); }}>
                <div className="font-medium">Anything</div><div className="text-[12px] text-mute">Any image, exactly as you describe it</div>
              </MenuItem>
            </>
          )}
        </Popover>

        <Chip icon={<ShieldCheck className="h-4 w-4" />} label="Safe zones" value={s.safeZones ? 'On' : 'Off'} active={s.safeZones} pressed={s.safeZones} onClick={() => set({ safeZones: !s.safeZones })} />
        <Chip icon={<PenLine className="h-4 w-4" />} label="Research" value={s.research ? 'On' : 'Off'} active={s.research} pressed={s.research} onClick={() => set({ research: !s.research })} />

        <Popover width={240} trigger={({ toggle, open }) => <Chip active={open} onClick={toggle} icon={<Folder className="h-4 w-4" />} label="Project" value={project?.name || 'None'} onClear={project ? () => set({ projectId: null }) : undefined} />}>
          {(close) => (
            <>
              <MenuLabel>Project</MenuLabel>
              <MenuItem active={!s.projectId} onClick={() => { set({ projectId: null }); close(); }}>None</MenuItem>
              {projects.map((p) => <MenuItem key={p.id} active={p.id === s.projectId} icon={<Folder className="h-4 w-4" />} onClick={() => { set({ projectId: p.id }); close(); }}><span className="truncate block">{p.name}</span></MenuItem>)}
            </>
          )}
        </Popover>

        <Popover width={300} trigger={({ toggle, open }) => <Chip active={open} onClick={toggle} icon={<Settings2 className="h-4 w-4" />} label="Model" value={model?.short || model?.label || s.model} />}>
          {(close) => (
            <>
              <MenuLabel>Image model</MenuLabel>
              {models.map((m) => (
                <MenuItem key={m.id} active={m.id === s.model} onClick={() => { set({ model: m.id }); close(); }} hint={m.id === s.model ? <Check className="h-3.5 w-3.5" /> : undefined}>
                  <div className="font-medium">{m.label}</div>{m.desc && <div className="text-[12px] text-mute">{m.desc}</div>}
                </MenuItem>
              ))}
            </>
          )}
        </Popover>
      </div>

      {(s.refs.length > 0 || uploading > 0) && (
        <div className="mt-2.5 flex flex-wrap gap-2 px-1">
          {s.refs.map((r) => (
            <div key={r.id} className="group relative h-14 w-14 rounded-[10px] overflow-hidden bg-pill">
              <img src={r.url} alt={r.title || 'Reference'} className="h-full w-full object-cover" />
              <button aria-label="Remove reference" onClick={() => set({ refs: s.refs.filter((x) => x.id !== r.id) })} className="absolute right-0.5 top-0.5 hidden group-hover:flex h-5 w-5 rounded-full bg-surface/95 items-center justify-center"><X className="h-3 w-3" /></button>
            </div>
          ))}
          {Array.from({ length: uploading }).map((_, i) => <div key={i} className="h-14 w-14 rounded-[10px] dotgrid flex items-center justify-center"><Spinner className="h-4 w-4" /></div>)}
          {s.refs.length < MAX_REFS && <button aria-label="Add reference" onClick={() => fileRef.current?.click()} className="h-14 w-14 rounded-[10px] border border-dashed border-n-300 text-n-550 flex items-center justify-center hover:bg-n-25"><Plus className="h-4 w-4" /></button>}
        </div>
      )}

      <textarea ref={taRef} aria-label="Static ad prompt" value={s.prompt} onChange={(e) => set({ prompt: e.target.value })} rows={2}
        placeholder={agent ? 'Ask Loopy to plan and make static ads…' : s.mode === 'ads' ? 'What should these ads say and show?' : 'What should the image show?'}
        onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); submit(); } }}
        onPaste={(e) => { const files = [...e.clipboardData.files].filter((f) => f.type.startsWith('image/')); if (files.length) { e.preventDefault(); addFiles(files); } }}
        className="mt-2 block w-full resize-none bg-transparent px-2 py-1.5 text-[15px] leading-[1.5] outline-none placeholder:text-n-500 max-h-40" />

      <div className="mt-1 flex flex-wrap items-center gap-2 pl-2">
        <span className="text-[12px] text-mute tabular-nums" aria-label={`${s.refs.length} of ${MAX_REFS} reference images attached`}>{s.refs.length} / {MAX_REFS}</span>
        <div className="ml-auto flex flex-wrap items-center justify-end gap-2">
          <MissingKeyHint missing={missingKeys} />
          {estimate !== null && !agent && <span className="text-[12px] text-mute tabular-nums" title="Estimated provider cost">≈ ${estimate.toFixed(2)}</span>}
          <Popover align="end" side="top" width={190} trigger={({ toggle, open }) => (
            <button onClick={toggle} aria-label={`Aspect Ratio: ${s.ratios.join(', ')}`} className={cx('h-10 rounded-full px-3.5 inline-flex items-center gap-1.5 text-[13px] font-medium', open ? 'bg-n-200' : 'bg-soft hover:bg-n-150')}>
              <Crop className="h-4 w-4 text-n-700" />{s.ratios.join(' · ')}
            </button>
          )}>
            <MenuLabel>Aspect ratios</MenuLabel>
            {ALL_RATIOS.map((r) => {
              const on = s.ratios.includes(r);
              return (
                <button key={r} role="menuitemcheckbox" aria-checked={on} onClick={() => toggleRatio(r)} className="w-full flex items-center gap-2.5 rounded-[10px] px-2.5 py-2 text-sm hover:bg-n-75">
                  <span className={cx('h-4 w-4 rounded-[5px] border flex items-center justify-center', on ? 'bg-btn border-btn text-on-btn' : 'border-n-400')}>{on && <Check className="h-3 w-3" strokeWidth={3} />}</span>
                  <RatioGlyph r={r} />{r}
                </button>
              );
            })}
          </Popover>
          <Stepper value={s.variations} onChange={(v) => set({ variations: v })} min={s.ratios.length} max={10} label="Variations" />
          <button aria-label="Generate" disabled={!canSend} onClick={submit} className="h-10 w-10 rounded-full bg-btn disabled:bg-off text-on-btn flex items-center justify-center transition-colors">
            {busy ? <Spinner className="h-4 w-4" /> : <ArrowUp className="h-[18px] w-[18px]" />}
          </button>
        </div>
      </div>
    </div>
  );
}

function RatioGlyph({ r }: { r: string }) {
  const m = r.match(/(\d+):(\d+)/);
  const a = m ? Number(m[1]) / Number(m[2]) : 1;
  const w = a >= 1 ? 14 : Math.round(14 * a), h = a >= 1 ? Math.round(14 / a) : 14;
  return <span className="w-4 flex items-center justify-center"><span className={cx('rounded-[2px] border-[1.5px] border-n-600', !m && 'border-dashed')} style={{ width: w, height: h }} /></span>;
}

