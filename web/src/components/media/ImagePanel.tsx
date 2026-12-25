// Right panel of the image viewer: Ad Copy (editable, autosaved, regenerate per field), compliance, on-image copy,
// why this ad (brief), buyer proof, Details, actions, Launch Ad.
import React, { useEffect, useRef, useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { RefreshCw, Copy, Check, Pencil, Repeat, Scaling, Sparkles, Heart, Download, Archive, Share, Rocket, Image as ImageIcon, FileText, Link2, ArrowUp } from 'lucide-react';
import { api, Asset, downloadUrl } from '../../lib/api';
import { useStore } from '../../lib/store';
import { Popover, MenuItem, MenuLabel, Spinner, Stepper, cx, FIELD } from '../ui';
import { ComplianceBadge, ComplianceSection, OnImageCopy, ProofList, WhyThisAd } from './Compliance';

export type ImageAsset = Asset & { thumb?: string };
type CopyT = { primary_text: string; headline: string; description: string };
const FIELDS: { key: keyof CopyT; label: string; placeholder: string; rows: number }[] = [
  { key: 'primary_text', label: 'Primary text', placeholder: 'Main feed copy above the video. Hook, proof, CTA.', rows: 6 },
  { key: 'headline', label: 'Headline', placeholder: 'Short headline under the video.', rows: 1 },
  { key: 'description', label: 'Description', placeholder: 'Optional description under the headline.', rows: 1 },
];
const RESIZE = ['1:1', '3:4', '4:5', '9:16', '4:3', '16:9'];
const REWRITES = [
  { label: 'Fresh take', instruction: '' },
  { label: 'Shorter', instruction: 'Make it shorter and punchier.' },
  { label: 'More direct', instruction: 'Make it more direct: lead with the outcome.' },
  { label: 'Use a customer quote', instruction: 'Work in a verbatim customer review quote.' },
  { label: 'More casual', instruction: 'Make it more casual, like a mate texting.' },
];

function useCopied() {
  const [k, setK] = useState<string | null>(null);
  return [k, (key: string, text: string) => { navigator.clipboard.writeText(text).catch(() => {}); setK(key); setTimeout(() => setK(null), 1400); }] as const;
}

function RegenMenu({ onPick, label, busy }: { onPick: (instruction: string) => void; label: string; busy?: boolean }) {
  const [custom, setCustom] = useState('');
  return (
    <Popover align="end" width={240} trigger={({ toggle }) => (
      <button aria-label={label} onClick={toggle} disabled={busy} className="h-7 w-7 rounded-full hover:bg-black/5 flex items-center justify-center text-n-700 disabled:opacity-50">
        {busy ? <Spinner className="h-3.5 w-3.5" /> : <RefreshCw className="h-3.5 w-3.5" />}
      </button>
    )}>
      {(close) => (
        <>
          <MenuLabel>Regenerate</MenuLabel>
          {REWRITES.map((r) => <MenuItem key={r.label} onClick={() => { close(); onPick(r.instruction); }}>{r.label}</MenuItem>)}
          <div className="p-1.5 pt-1">
            <form onSubmit={(e) => { e.preventDefault(); if (!custom.trim()) return; close(); onPick(custom); setCustom(''); }} className="flex items-center gap-1 rounded-[10px] bg-pill pl-2.5 pr-1">
              <input value={custom} onChange={(e) => setCustom(e.target.value)} placeholder="Or say how…" className="flex-1 min-w-0 h-8 bg-transparent text-[13px] outline-none" />
              <button className="h-6 w-6 rounded-full bg-btn text-on-btn flex items-center justify-center" aria-label="Regenerate with instruction"><ArrowUp className="h-3.5 w-3.5" /></button>
            </form>
          </div>
        </>
      )}
    </Popover>
  );
}

/** Textarea that grows with its content (capped), used for the copy fields. */
function AutoText({ value, onChange, placeholder, min, bold }: { value: string; onChange: (v: string) => void; placeholder: string; min: number; bold?: boolean }) {
  const ref = useRef<HTMLTextAreaElement>(null);
  React.useLayoutEffect(() => {
    const el = ref.current; if (!el) return;
    el.style.height = '0px';
    el.style.height = `${Math.min(360, Math.max(min, el.scrollHeight))}px`;
  }, [value, min]);
  return <textarea ref={ref} value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder} rows={1}
    className={cx('mt-0.5 block w-full resize-none bg-transparent text-[13.5px] leading-[1.5] outline-none placeholder:text-n-500', bold && 'font-semibold')} />;
}

function ActionBtn({ icon, label, onClick, active, busy }: { icon: React.ReactNode; label: string; onClick?: () => void; active?: boolean; busy?: boolean }) {
  return (
    <button onClick={onClick} aria-pressed={active} className={cx('h-[45px] w-full rounded-[12px] flex items-center justify-center gap-2 text-[13.5px] font-medium transition-colors', active ? 'bg-btn text-on-btn' : 'bg-pill hover:bg-n-250 text-ink')}>
      {busy ? <Spinner className="h-4 w-4" /> : icon}{label}
    </button>
  );
}

export function ImagePanel({ asset, onChange, onArchived }: { asset: ImageAsset; onChange: (a: ImageAsset) => void; onArchived: () => void }) {
  const { products, projects, catalog, toast } = useStore();
  const nav = useNavigate();
  const [copy, setCopy] = useState<CopyT>({ primary_text: '', headline: '', description: '', ...(asset.meta?.copy || {}) });
  const [busy, setBusy] = useState<string | null>(null);
  const [editing, setEditing] = useState(false);
  const [instruction, setInstruction] = useState('');
  const [animPrompt, setAnimPrompt] = useState('');
  const [animModel, setAnimModel] = useState('seedance-2');
  const [varN, setVarN] = useState(2);
  const [notice, setNotice] = useState<React.ReactNode>(null);
  const [copied, copyText] = useCopied();
  const saveTimer = useRef<any>(null);
  const dirty = useRef(false);

  // Reset local copy when switching images or when the server copy changes (regenerate).
  const serverCopy = JSON.stringify(asset.meta?.copy || {});
  useEffect(() => { if (!dirty.current) setCopy({ primary_text: '', headline: '', description: '', ...(asset.meta?.copy || {}) }); }, [asset.id, serverCopy]);
  useEffect(() => { setEditing(false); setNotice(null); dirty.current = false; }, [asset.id]);
  useEffect(() => () => clearTimeout(saveTimer.current), []);

  const setField = (k: keyof CopyT, v: string) => {
    const next = { ...copy, [k]: v };
    setCopy(next);
    dirty.current = true;
    clearTimeout(saveTimer.current);
    const id = asset.id;
    saveTimer.current = setTimeout(async () => {
      try {
        let a = await api.patch<ImageAsset>(`/api/assets/${id}`, { meta: { copy: next } });
        // Re-run the free automatic checks on the edited copy so the badge stays honest.
        if (a.meta?.compliance) a = await api.post<ImageAsset>(`/api/images/${id}/compliance`, {});
        dirty.current = false; if (a.id === asset.id) onChange(a);
      } catch (e: any) { toast(e.message, 'error'); }
    }, 800);
  };

  const run = async <T,>(key: string, fn: () => Promise<T>): Promise<T | undefined> => {
    setBusy(key);
    try { return await fn(); } catch (e: any) { toast(e.message, 'error'); } finally { setBusy(null); }
  };
  const regen = (field: keyof CopyT | null, instr: string) => run(field || 'all', async () => {
    dirty.current = false;
    const a = await api.post<ImageAsset>(`/api/images/${asset.id}/copy/regenerate`, { field, instruction: instr });
    setCopy({ primary_text: '', headline: '', description: '', ...(a.meta?.copy || {}) });
    onChange(a);
  });

  const product = products.find((p) => p.id === asset.product_id);
  const project = projects.find((p) => p.id === asset.project_id);
  const model = catalog?.image.find((m) => m.id === asset.meta?.model);
  const ratio = asset.meta?.ratio || asset.meta?.aspect_ratio || (asset.width && asset.height ? `${asset.width}×${asset.height}` : '');
  const isAd = asset.meta?.type !== 'image';
  const allCopy = `Primary Text:\n${copy.primary_text}\n\nHeadline:\n${copy.headline}\n\nDescription:\n${copy.description}`;
  const started = (what: string) => setNotice(<span>{what} started. It will appear in the gallery when it's ready.</span>);

  return (
    <div className="flex min-h-full flex-col p-5">
      <div className="flex items-center justify-between">
        <h2 className="text-[16px] font-semibold flex items-center gap-2">Ad Copy{asset.meta?.compliance?.status && <ComplianceBadge status={asset.meta.compliance.status} compact />}</h2>
        <div className="flex items-center gap-1">
          <RegenMenu label="Regenerate" busy={busy === 'all'} onPick={(i) => regen(null, i)} />
          <button aria-label="Copy all" onClick={() => copyText('all', allCopy)} className="h-7 px-2 rounded-full hover:bg-black/5 inline-flex items-center gap-1 text-[12.5px] text-n-750">
            {copied === 'all' ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}Copy All
          </button>
        </div>
      </div>

      <div className="mt-3 space-y-2.5">
        {FIELDS.map((f) => (
          <div key={f.key} className="rounded-[14px] bg-n-100 px-3 pt-2 pb-2.5">
            <div className="flex items-center justify-between">
              <span className="text-[12px] font-medium text-mute">{f.label}</span>
              <div className="flex items-center">
                <RegenMenu label={`Regenerate ${f.label}`} busy={busy === f.key} onPick={(i) => regen(f.key, i)} />
                <button aria-label={`Copy ${f.label}`} onClick={() => copyText(f.key, copy[f.key])} className="h-7 w-7 rounded-full hover:bg-black/5 flex items-center justify-center text-n-700">
                  {copied === f.key ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                </button>
              </div>
            </div>
            <AutoText value={copy[f.key]} onChange={(v) => setField(f.key, v)} placeholder={f.placeholder} min={f.rows > 1 ? 120 : 22} bold={f.key === 'headline'} />
          </div>
        ))}
      </div>

      {isAd && (
        <>
          <ComplianceSection compliance={asset.meta?.compliance} onRecheck={async () => { const a = await api.post<ImageAsset>(`/api/images/${asset.id}/compliance`, {}); onChange(a); }} />
          <OnImageCopy concept={asset.meta?.concept} />
          <WhyThisAd brief={asset.meta?.static_brief} />
          <ProofList proof={asset.meta?.proof} count={asset.meta?.static_brief?.proof_count} />
        </>
      )}

      <h3 className="mt-5 text-[13px] font-semibold">Details</h3>
      <dl className="mt-2 grid grid-cols-[110px_1fr] gap-y-1.5 text-[13px]">
        {[
          ['Aspect ratio', ratio],
          ['Product', product?.name || 'None'],
          ['Project', project?.name || 'None'],
          ['Type', isAd ? 'Ad' : 'Image'],
          ['Model', model?.short || model?.label || asset.meta?.model || ''],
        ].map(([k, v]) => <div key={k} className="contents"><dt className="text-mute">{k}</dt><dd className="truncate font-medium">{v}</dd></div>)}
      </dl>

      <div className="mt-5 grid grid-cols-2 gap-2">
        <ActionBtn icon={<Pencil className="h-4 w-4" />} label="Edit" active={editing} onClick={() => setEditing((e) => !e)} />
        <Popover width={240} trigger={({ toggle }) => <div className="w-full" onClick={toggle}><ActionBtn icon={<Repeat className="h-4 w-4" />} label="Variations" busy={busy === 'var'} /></div>}>
          {(close) => (
            <div className="p-2">
              <div className="text-[13px] font-medium">Make variations</div>
              <div className="mt-0.5 text-[12px] text-mute">Same angle and look, new hooks.</div>
              <div className="mt-3 flex items-center justify-between">
                <Stepper value={varN} onChange={setVarN} min={1} max={4} label="Variations" />
                <button onClick={() => { close(); run('var', async () => { await api.post(`/api/images/${asset.id}/variations`, { n: varN }); started(`${varN} variation${varN > 1 ? 's' : ''}`); }); }} className="h-9 px-4 rounded-full bg-btn text-on-btn text-[13px] font-medium">Generate</button>
              </div>
            </div>
          )}
        </Popover>
        <Popover width={180} trigger={({ toggle }) => <div className="w-full" onClick={toggle}><ActionBtn icon={<Scaling className="h-4 w-4" />} label="Resize" busy={busy === 'resize'} /></div>}>
          {(close) => (
            <>
              <MenuLabel>Resize to</MenuLabel>
              {RESIZE.map((r) => <MenuItem key={r} disabled={r === ratio} hint={r === ratio ? 'Current' : undefined} onClick={() => { close(); run('resize', async () => { await api.post(`/api/images/${asset.id}/resize`, { ratio: r }); started(`Resize to ${r}`); }); }}>{r}</MenuItem>)}
            </>
          )}
        </Popover>
        <Popover width={300} trigger={({ toggle }) => <div className="w-full" onClick={toggle}><ActionBtn icon={<Sparkles className="h-4 w-4" />} label="Animate" busy={busy === 'anim'} /></div>}>
          {(close) => (
            <div className="p-2">
              <div className="text-[13px] font-medium">Animate this ad</div>
              <textarea value={animPrompt} onChange={(e) => setAnimPrompt(e.target.value)} rows={3} placeholder="Optional: how should it move? (default: slow push-in, product stays sharp, text unchanged)" className={cx(FIELD, 'mt-2 w-full px-2.5 py-2 text-[13px] resize-none')} />
              <div className="mt-2 flex items-center gap-2">
                <select value={animModel} onChange={(e) => setAnimModel(e.target.value)} className={cx(FIELD, 'h-9 flex-1 px-2 text-[13px]')}>
                  {(catalog?.video || [{ id: 'seedance-2', label: 'Seedance 2' } as any]).map((m) => <option key={m.id} value={m.id}>{m.label}</option>)}
                </select>
                <button onClick={() => { close(); run('anim', async () => { await api.post(`/api/images/${asset.id}/animate`, { prompt: animPrompt, model: animModel }); setNotice(<span>Animation started (5s). <Link to="/videos" className="underline font-medium">Open Videos</Link></span>); toast('Animating your ad. Find it in Videos.'); }); }} className="h-9 px-4 rounded-full bg-btn text-on-btn text-[13px] font-medium">Animate</button>
              </div>
            </div>
          )}
        </Popover>
        <ActionBtn icon={<Heart className={cx('h-4 w-4', asset.saved ? 'fill-current' : '')} />} label={asset.saved ? 'Saved' : 'Save'} active={!!asset.saved}
          onClick={() => run('save', async () => onChange(await api.patch<ImageAsset>(`/api/assets/${asset.id}`, { saved: asset.saved ? 0 : 1 })))} />
        <Popover width={200} trigger={({ toggle }) => <div className="w-full" onClick={toggle}><ActionBtn icon={<Download className="h-4 w-4" />} label="Download" /></div>}>
          {(close) => (
            <>
              <MenuItem icon={<ImageIcon className="h-4 w-4" />} onClick={() => { close(); downloadUrl(`/api/images/${asset.id}/download.jpg`, ''); }}>Image — JPG</MenuItem>
              <MenuItem icon={<FileText className="h-4 w-4" />} onClick={() => { close(); downloadUrl(`/api/images/${asset.id}/adkit.docx`, ''); }}>Ad Kit — DOCX</MenuItem>
            </>
          )}
        </Popover>
      </div>

      {editing && (
        <form className="mt-2 rounded-[14px] bg-n-100 p-2" onSubmit={(e) => { e.preventDefault(); if (!instruction.trim()) return; run('edit', async () => { await api.post(`/api/images/${asset.id}/edit`, { instruction }); setInstruction(''); setEditing(false); started('Edit'); }); }}>
          <textarea autoFocus value={instruction} onChange={(e) => setInstruction(e.target.value)} rows={2} placeholder='What should change? e.g. Change the headline to "Lunch sorted in 30 seconds"'
            onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); (e.currentTarget.form as HTMLFormElement).requestSubmit(); } }}
            className="w-full resize-none bg-transparent px-1.5 py-1 text-[13px] outline-none placeholder:text-n-500" />
          <div className="flex justify-end">
            <button disabled={!instruction.trim() || busy === 'edit'} className="h-8 px-3.5 rounded-full bg-btn text-on-btn text-[12.5px] font-medium disabled:bg-off inline-flex items-center gap-1.5">{busy === 'edit' && <Spinner className="h-3.5 w-3.5" />}Apply edit</button>
          </div>
        </form>
      )}
      {notice && <div className="mt-2 rounded-[12px] bg-n-75 px-3 py-2 text-[12.5px] text-n-750">{notice}</div>}

      <div className="mt-auto pt-5 flex items-center gap-2">
        <button aria-label="Archive" title="Archive" onClick={() => run('archive', async () => { await api.patch(`/api/assets/${asset.id}`, { meta: { archived: true } }); toast('Archived'); onArchived(); })} className="h-10 w-10 shrink-0 rounded-full bg-pill hover:bg-n-250 flex items-center justify-center"><Archive className="h-4 w-4" /></button>
        <Popover side="top" width={210} trigger={({ toggle }) => <button aria-label="Share" title="Share" onClick={toggle} className="h-10 w-10 shrink-0 rounded-full bg-pill hover:bg-n-250 flex items-center justify-center"><Share className="h-4 w-4" /></button>}>
          {(close) => (
            <>
              <MenuItem icon={<Link2 className="h-4 w-4" />} onClick={() => { close(); copyText('share', `${location.origin}/images?open=${asset.id}`); toast('Link copied'); }}>Copy link</MenuItem>
              <MenuItem icon={<ImageIcon className="h-4 w-4" />} onClick={() => { close(); copyText('share', `${location.origin}${asset.url}`); toast('Image link copied'); }}>Copy image link</MenuItem>
            </>
          )}
        </Popover>
        <button onClick={() => nav(`/launch?assets=${asset.id}`)} className="h-10 flex-1 rounded-full bg-btn hover:bg-btn-hover text-on-btn text-[14px] font-medium inline-flex items-center justify-center gap-2"><Rocket className="h-4 w-4" />Launch ad</button>
      </div>
    </div>
  );
}
