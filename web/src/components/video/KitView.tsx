// Director Kit: products, people, locations, props, voices, b-roll. Upload, generate a still, remove.
import { useCallback, useEffect, useRef, useState } from 'react';
import { Upload, Sparkles, Trash2, Mic, Package, User, MapPin, Box, Film, ZoomIn, ZoomOut } from 'lucide-react';
import { api, Asset } from '../../lib/api';
import { useStore, useLive } from '../../lib/store';
import { Segmented, Popover, MenuItem, MenuLabel, MenuSep, Empty, Spinner, Modal, Button, Textarea } from '../ui';
import { Pill } from './shared';

type Kit = { kinds: Record<string, string>; assets: Asset[]; voices: { id: string; name: string; desc: string }[] };
const ICON: Record<string, any> = { product: Package, person: User, location: MapPin, prop: Box, voice: Mic, broll: Film };

export function KitView() {
  const { toast } = useStore();
  const [kind, setKind] = useState<string>('all');
  const [kit, setKit] = useState<Kit | null>(null);
  const [zoom, setZoom] = useState(1);
  const [gen, setGen] = useState<string | null>(null);
  const [genPrompt, setGenPrompt] = useState('');
  const [busy, setBusy] = useState(false);
  const file = useRef<HTMLInputElement>(null);
  const uploadKind = useRef('person');

  const load = useCallback(() => api.get<Kit>(`/api/director/kit${kind !== 'all' ? `?kind=${kind}` : ''}`).then(setKit).catch((e) => toast(e.message, 'error')), [kind, toast]);
  useEffect(() => { load(); }, [load]);
  useLive(['asset'], load, [load]);

  const upload = async (files: FileList | null) => {
    if (!files?.length) return;
    setBusy(true);
    try {
      for (const f of Array.from(files)) {
        const a = await api.upload(f, { role: 'kit', title: f.name.replace(/\.[^.]+$/, '') });
        await api.post('/api/director/kit', { asset_id: a.id, kind: uploadKind.current });
      }
      toast('Added to Kit'); load();
    } catch (e: any) { toast(e.message, 'error'); } finally { setBusy(false); }
  };
  const generate = async () => {
    if (!gen || !genPrompt.trim()) return;
    setBusy(true);
    try { await api.post('/api/director/kit', { kind: gen, prompt: genPrompt.trim() }); toast('Generating a still. It appears here when ready.'); setGen(null); setGenPrompt(''); }
    catch (e: any) { toast(e.message, 'error'); } finally { setBusy(false); }
  };
  const remove = (a: Asset) => api.del(`/api/director/kit/${a.id}`).then(load).catch((e) => toast(e.message, 'error'));
  const kinds = kit?.kinds || { product: 'Products', person: 'People', location: 'Locations', prop: 'Props', voice: 'Voices', broll: 'B-Roll' };
  const size = [120, 160, 210][zoom];
  const assets = (kit?.assets || []).filter((a) => kind === 'all' || a.meta?.kit_kind === kind);
  const showVoices = kind === 'all' || kind === 'voice';

  return (
    <div>
      <div className="flex items-center gap-2 flex-wrap pb-4">
        <input ref={file} type="file" accept="image/*,video/*,audio/*" multiple hidden onChange={(e) => { upload(e.target.files); e.target.value = ''; }} />
        <Popover width={240} trigger={({ toggle }) => <Pill onClick={toggle} icon={busy ? <Spinner /> : <Upload className="h-4 w-4" />}>Upload</Pill>}>
          {(close) => <>
            <MenuLabel>Upload as</MenuLabel>
            {Object.entries(kinds).map(([k, label]) => { const I = ICON[k]; return <MenuItem key={k} icon={<I className="h-4 w-4" />} onClick={() => { close(); uploadKind.current = k; file.current?.click(); }}>{label}</MenuItem>; })}
            <MenuSep />
            <MenuLabel>Generate a still</MenuLabel>
            {['person', 'location', 'prop', 'broll'].map((k) => <MenuItem key={k} icon={<Sparkles className="h-4 w-4" />} onClick={() => { close(); setGen(k); }}>{kinds[k]}</MenuItem>)}
          </>}
        </Popover>
        <Segmented value={kind} onChange={setKind} options={[{ value: 'all', label: 'All' }, ...Object.entries(kinds).map(([value, label]) => ({ value, label }))]} />
        <div className="inline-flex items-center rounded-[10px] bg-pill p-[3px]">
          <button aria-label="Zoom out" disabled={zoom === 0} onClick={() => setZoom(zoom - 1)} className="h-8 w-8 rounded-[8px] hover:bg-surface/70 flex items-center justify-center disabled:opacity-30"><ZoomOut className="h-4 w-4" /></button>
          <button aria-label="Zoom in" disabled={zoom === 2} onClick={() => setZoom(zoom + 1)} className="h-8 w-8 rounded-[8px] hover:bg-surface/70 flex items-center justify-center disabled:opacity-30"><ZoomIn className="h-4 w-4" /></button>
        </div>
      </div>
      {!kit ? <div className="py-20 flex justify-center"><Spinner className="h-5 w-5" /></div> : (
        <>
          {assets.length === 0 && kind === 'all' && <div className="rounded-[14px] bg-n-50 px-4 py-3 text-[13px] text-mute mb-2">Your Kit is empty. Upload photos of the people, places and props you want in your videos (or generate a still). Product hero photos show up here automatically.</div>}
          {assets.length === 0 && !showVoices ? <Empty title={`No ${(kinds[kind] || 'kit items').toLowerCase()} yet`}>Upload photos of the people, places and props you want in your videos, or generate a still.</Empty> : (
            <div className="flex flex-wrap gap-3">
              {assets.map((a) => {
                const I = ICON[a.meta?.kit_kind] || Box;
                return (
                  <div key={a.id} className="group shrink-0" style={{ width: size }}>
                    <div className="relative rounded-[12px] overflow-hidden bg-pill" style={{ height: size * 1.25 }}>
                      {a.kind === 'image' ? <img src={a.url} loading="lazy" className="h-full w-full object-cover" />
                        : a.kind === 'video' ? <video src={`${a.url}#t=0.1`} muted preload="metadata" className="h-full w-full object-cover" onMouseEnter={(e) => e.currentTarget.play().catch(() => {})} onMouseLeave={(e) => e.currentTarget.pause()} />
                          : <div className="h-full w-full flex items-center justify-center"><audio src={a.url} controls className="w-[90%]" /></div>}
                      <span className="absolute left-2 top-2 h-6 px-2 rounded-full bg-surface/90 text-[11px] font-medium inline-flex items-center gap-1"><I className="h-3 w-3" />{kinds[a.meta?.kit_kind] || ''}</span>
                      {!a.meta?.virtual && <button aria-label="Remove from Kit" onClick={() => remove(a)} className="absolute right-2 top-2 h-7 w-7 rounded-full bg-surface/90 hidden group-hover:flex items-center justify-center"><Trash2 className="h-3.5 w-3.5" /></button>}
                    </div>
                    <div className="px-0.5 pt-1 text-[12.5px] font-medium truncate">{a.meta?.product_name || a.title || 'Untitled'}</div>
                  </div>
                );
              })}
            </div>
          )}
          {showVoices && (
            <section className="mt-6">
              <h3 className="mb-2 text-[13px] font-semibold text-n-750">Voices</h3>
              <div className="grid grid-cols-[repeat(auto-fill,minmax(210px,1fr))] gap-2">
                {kit.voices.map((v) => (
                  <div key={v.id} className="rounded-[12px] bg-n-50 px-3 py-2.5 flex items-center gap-2.5">
                    <span className="h-8 w-8 rounded-full bg-surface flex items-center justify-center"><Mic className="h-4 w-4" /></span>
                    <div className="min-w-0"><div className="text-[13px] font-semibold">{v.name}</div><div className="text-[12px] text-mute truncate">{v.desc}</div></div>
                  </div>
                ))}
              </div>
            </section>
          )}
        </>
      )}
      <Modal open={!!gen} onClose={() => setGen(null)} title={`Generate ${gen ? kinds[gen] : ''} still`}>
        <div className="px-6 pb-6 space-y-3">
          <Textarea rows={3} autoFocus value={genPrompt} onChange={(e) => setGenPrompt(e.target.value)} placeholder={gen === 'person' ? 'A friendly dad in his late 30s, short beard, grey t-shirt' : gen === 'location' ? 'A bright suburban kitchen with a timber bench' : 'Describe it'} />
          <div className="text-[12px] text-mute">Uses Nano Banana 2 (about $0.04). The still is added to your Kit.</div>
          <div className="flex justify-end gap-2"><Button onClick={() => setGen(null)}>Cancel</Button><Button variant="primary" loading={busy} disabled={!genPrompt.trim()} onClick={generate}>Generate</Button></div>
        </div>
      </Modal>
    </div>
  );
}
