// Product image carousel: prev/next, "1 / N", hero caption, thumbnails, upload, make hero, improve (packshot job).
import { useEffect, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, ImagePlus, MoreHorizontal, Sparkles, Star, Download, Trash2, Loader2, AlertCircle } from 'lucide-react';
import { api, Asset, downloadUrl, slug } from '../../lib/api';
import { useStore } from '../../lib/store';
import { Button, Popover, MenuItem, MenuSep, Modal, cx } from '../ui';

type Job = { id: string; status: string; error?: string; model: string; input: any };

export function ImageCarousel({ productId, name, images, heroId, pending, failed, onChange }: { productId: string; name: string; images: Asset[]; heroId?: string | null; pending: Job[]; failed: Job[]; onChange: () => void }) {
  const { toast } = useStore();
  // Hero first, then the rest in upload order.
  const ordered = [...images].sort((a, b) => (a.id === heroId ? -1 : b.id === heroId ? 1 : a.created_at.localeCompare(b.created_at)));
  const [i, setI] = useState(0);
  const [uploading, setUploading] = useState(0);
  const [improve, setImprove] = useState<Asset[] | null>(null);
  const file = useRef<HTMLInputElement>(null);
  const n = ordered.length;
  useEffect(() => { if (i >= n && n) setI(n - 1); }, [n, i]);
  const cur = ordered[i];
  // Images that are not already an improved packshot.
  const originals = ordered.filter((a) => !a.meta?.improved_from);
  const isHero = cur && cur.id === heroId;

  const upload = async (files: FileList | null) => {
    if (!files?.length) return;
    setUploading(files.length);
    try {
      for (const f of Array.from(files)) { await api.upload(f, { role: 'product', product_id: productId, title: name }); setUploading((u) => u - 1); }
      onChange();
    } catch (e: any) { toast(e.message, 'error'); } finally { setUploading(0); if (file.current) file.current.value = ''; }
  };
  const makeHero = async (a: Asset) => { await api.patch(`/api/products/${productId}`, { hero_asset_id: a.id }); setI(0); onChange(); };
  const remove = async (a: Asset) => {
    if (!confirm('Delete this image?')) return;
    await api.del(`/api/assets/${a.id}`);
    if (a.id === heroId) { const next = ordered.find((x) => x.id !== a.id); await api.patch(`/api/products/${productId}`, { hero_asset_id: next?.id || null }); }
    onChange();
  };

  return (
    <div>
      <div className="relative aspect-square w-full rounded-2xl bg-n-75 overflow-hidden flex items-center justify-center group">
        {cur ? <img src={cur.url} alt={cur.title || name} className="h-full w-full object-contain" /> : (
          <button onClick={() => file.current?.click()} className="flex flex-col items-center gap-2 text-mute text-sm"><ImagePlus className="h-6 w-6" />Add images to {name}</button>
        )}
        {n > 1 && <>
          <button aria-label="Previous image" onClick={() => setI((i - 1 + n) % n)} className="absolute left-3 top-1/2 -translate-y-1/2 h-9 w-9 rounded-full bg-surface/90 shadow flex items-center justify-center hover:bg-surface"><ChevronLeft className="h-4 w-4" /></button>
          <button aria-label="Next image" onClick={() => setI((i + 1) % n)} className="absolute right-3 top-1/2 -translate-y-1/2 h-9 w-9 rounded-full bg-surface/90 shadow flex items-center justify-center hover:bg-surface"><ChevronRight className="h-4 w-4" /></button>
        </>}
        {n > 0 && <span className="absolute top-3 left-3 rounded-full bg-black/60 text-white text-[12px] px-2.5 py-1 tabular-nums">{i + 1} / {n}</span>}
        {cur && (
          <div className="absolute top-3 right-3 flex gap-1.5">
            <Button size="sm" className="bg-surface/95 shadow-sm" aria-label="Retouch this image" icon={<Sparkles className="h-4 w-4" />} onClick={() => setImprove([cur])}>Improve</Button>
            <Popover align="end" width={190} trigger={({ toggle }) => <button aria-label="More for this image" onClick={toggle} className="h-8 w-8 rounded-[10px] bg-surface/95 shadow-sm flex items-center justify-center hover:bg-surface"><MoreHorizontal className="h-4 w-4" /></button>}>
              {(close) => <>
                <MenuItem icon={<Star className="h-4 w-4" />} disabled={isHero} onClick={() => { close(); makeHero(cur); }}>{isHero ? 'This is the hero' : 'Make hero'}</MenuItem>
                <MenuItem icon={<Download className="h-4 w-4" />} onClick={() => { close(); downloadUrl(cur.url, `${slug(name)}-${i + 1}${cur.path.slice(cur.path.lastIndexOf('.'))}`); }}>Download</MenuItem>
                <MenuSep />
                <MenuItem danger icon={<Trash2 className="h-4 w-4" />} onClick={() => { close(); remove(cur); }}>Delete image</MenuItem>
              </>}
            </Popover>
          </div>
        )}
      </div>
      {isHero && <p className="mt-2.5 text-[13px] text-n-700"><span className="font-semibold text-ink">Main photo.</span> This photo shows in product lists, and Loopy uses it first when making ads and videos.</p>}
      {cur && !isHero && <p className="mt-2.5 text-[13px] text-mute">{cur.meta?.improved_from ? 'Improved packshot. ' : ''}<button className="underline" onClick={() => makeHero(cur)}>Make this the hero</button></p>}

      <div className="mt-3 flex flex-wrap gap-2">
        {ordered.map((a, k) => (
          <button key={a.id} onClick={() => setI(k)} aria-label={`Image ${k + 1} of ${n}${a.id === heroId ? ', the hero' : ''}`} className={cx('h-16 w-16 rounded-[10px] overflow-hidden bg-n-75 border-2', k === i ? 'border-ink' : 'border-transparent hover:border-n-300')}>
            <img src={a.url} alt="" className="h-full w-full object-cover" />
          </button>
        ))}
        {pending.map((j) => <div key={j.id} title="Improving image…" className="h-16 w-16 rounded-[10px] bg-n-100 flex items-center justify-center"><Loader2 className="h-4 w-4 animate-spin text-mute" /></div>)}
        {Array.from({ length: uploading }).map((_, k) => <div key={`u${k}`} className="h-16 w-16 rounded-[10px] bg-n-100 flex items-center justify-center"><Loader2 className="h-4 w-4 animate-spin text-mute" /></div>)}
        <button onClick={() => file.current?.click()} aria-label={`Add images to ${name}`} className="h-16 w-16 rounded-[10px] border border-dashed border-n-400 flex items-center justify-center text-n-600 hover:bg-n-25"><ImagePlus className="h-5 w-5" /></button>
        <input ref={file} type="file" accept="image/*" multiple hidden onChange={(e) => upload(e.target.files)} />
      </div>
      {originals.length > 1 && <Button size="sm" className="mt-3" icon={<Sparkles className="h-4 w-4" />} onClick={() => setImprove(originals)}>Retouch images</Button>}
      {failed.map((j) => <div key={j.id} className="mt-2 text-[12.5px] text-red-600 flex items-center gap-1.5"><AlertCircle className="h-3.5 w-3.5" />Improve failed: {j.error || 'unknown error'}</div>)}
      <ImproveModal assets={improve} productId={productId} onClose={() => setImprove(null)} onStarted={onChange} />
    </div>
  );
}

function ImproveModal({ assets, productId, onClose, onStarted }: { assets: Asset[] | null; productId: string; onClose: () => void; onStarted: () => void }) {
  const { toast } = useStore();
  const [model, setModel] = useState('nano-banana-pro');
  const [busy, setBusy] = useState(false);
  const list = assets || [];
  const each = model === 'nano-banana-2' ? 0.04 : 0.09;
  const go = async () => {
    if (!list.length) return;
    setBusy(true);
    try {
      for (const a of list) await api.post(`/api/products/${productId}/improve-image`, { asset_id: a.id, model, resolution: model === 'nano-banana-2' ? '1K' : '2K' });
      toast(list.length > 1 ? `Improving ${list.length} images. Each is added to the product when ready.` : 'Improving the image. It is added to the product when ready.');
      onStarted(); onClose();
    } catch (e: any) { toast(e.message, 'error'); } finally { setBusy(false); }
  };
  return (
    <Modal open={!!assets} onClose={onClose} title={list.length > 1 ? `Retouch ${list.length} Images` : 'Retouch this image'}>
      <div className="px-6 pb-6">
        <div className="flex gap-4">
          <div className="flex -space-x-8 shrink-0">{list.slice(0, 3).map((a) => <img key={a.id} src={a.url} alt="" className="h-28 w-28 rounded-xl object-contain bg-n-75 ring-2 ring-white" />)}</div>
          <p className="text-sm text-n-750">Loopy makes a clean studio packshot on a white to light grey background and keeps the product exactly the same: shape, label, colours and lettering. Each result is added as a new product image, so the originals stay.</p>
        </div>
        <div className="mt-4 flex items-center gap-2 text-sm">
          <span className="text-mute">Model</span>
          {[['nano-banana-pro', 'Nano Banana Pro · about $0.09'], ['nano-banana-2', 'Nano Banana 2 · 1K · about $0.04']].map(([v, l]) => (
            <button key={v} onClick={() => setModel(v)} className={cx('h-8 px-3 rounded-[10px] text-[13px] font-medium', model === v ? 'bg-btn text-on-btn' : 'bg-pill hover:bg-n-250')}>{l}</button>
          ))}
        </div>
        {list.length > 1 && <div className="mt-2 text-[12.5px] text-mute">{list.length} images · about ${(each * list.length).toFixed(2)} in total</div>}
        <div className="mt-5 flex justify-end gap-2">
          <Button variant="ghost" onClick={onClose}>Cancel</Button>
          <Button variant="primary" loading={busy} icon={<Sparkles className="h-4 w-4" />} onClick={go}>Improve{list.length > 1 ? ` ${list.length}` : ''}</Button>
        </div>
      </div>
    </Modal>
  );
}
