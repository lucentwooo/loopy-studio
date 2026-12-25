// "All Brands" helpers: a brand label for list items, and the notice that asks for a brand before creating.
import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Building2, Layers } from 'lucide-react';
import { useStore } from '../lib/store';
import { api, Brand } from '../lib/api';
import { cx, Popover, MenuItem, Modal, Input, Field, Button } from './ui';

/** Small brand label on a list item. Renders only in All Brands mode. */
export function BrandTag({ id, className, compact }: { id?: string | null; className?: string; compact?: boolean }) {
  const { allBrands, brandName } = useStore();
  if (!allBrands) return null;
  if (compact) {
    const name = brandName(id);
    const initials = name.split(/\s+/).filter((w) => !/^the$/i.test(w)).map((w) => w[0]).join('').slice(0, 2).toUpperCase() || '?';
    return <span title={`Brand: ${name}`} aria-label={`Brand: ${name}`} className={cx('inline-flex h-[18px] min-w-[18px] shrink-0 items-center justify-center rounded-full bg-chip px-1 text-[9px] font-bold text-n-700', className)}>{initials}</span>;
  }
  return <span title={`Brand: ${brandName(id)}`} className={cx('inline-flex max-w-[140px] shrink-0 items-center rounded-full bg-pill px-2 py-0.5 text-[11px] font-medium text-n-700 truncate', className)}>{brandName(id)}</span>;
}

/** Shown above every page while All Brands is on: lists span brands, creating needs one brand. */
export function AllBrandsBar() {
  const { allBrands, brands, switchBrand } = useStore();
  if (!allBrands) return null;
  return (
    <div role="status" className="flex flex-wrap items-center gap-x-3 gap-y-1 border-b border-line bg-soft px-4 py-2 text-[13px]">
      <Layers className="h-4 w-4 text-mute shrink-0" />
      <span><b className="font-semibold">All Brands.</b> <span className="text-mute">Lists show every brand. To create or generate, pick a brand.</span></span>
      <Popover align="end" width={220} trigger={({ toggle }) => <button onClick={toggle} className="ml-auto h-7 rounded-lg bg-btn px-3 text-[12.5px] font-medium text-on-btn">Pick a brand</button>}>
        {(close) => brands.map((b) => <MenuItem key={b.id} onClick={() => { switchBrand(b.id); close(); }}>{b.name}</MenuItem>)}
      </Popover>
    </div>
  );
}

/** Inline replacement for a create box while All Brands is on. */
export function PickBrandPrompt({ what = 'create something', className }: { what?: string; className?: string }) {
  const { brands, switchBrand } = useStore();
  return (
    <div className={cx('rounded-2xl border border-dashed border-line bg-soft p-5 text-center', className)}>
      <div className="text-[14.5px] font-semibold">Pick a brand to {what}</div>
      <p className="mt-1 text-[13px] text-mute">You are viewing All Brands. New work always belongs to one brand.</p>
      <div className="mt-3 flex flex-wrap justify-center gap-2">
        {brands.map((b) => <button key={b.id} onClick={() => switchBrand(b.id)} className="h-8 rounded-full border border-line bg-surface px-3.5 text-[13px] font-medium hover:bg-hover">{b.name}</button>)}
      </div>
    </div>
  );
}

/** First run: shown in place of anything that needs a brand to work from. */
export function AddBrandCard({ className }: { className?: string }) {
  const [open, setOpen] = useState(false);
  return (
    <div className={cx('rounded-[20px] border border-line bg-surface p-6 sm:p-8 text-center shadow-composer', className)}>
      <div className="mx-auto mb-4 h-12 w-12 rounded-2xl bg-pill flex items-center justify-center text-n-750"><Building2 className="h-5 w-5" /></div>
      <h2 className="text-[17px] font-semibold">Add your brand</h2>
      <p className="mt-1.5 text-[14px] text-mute max-w-[440px] mx-auto">Loopy works from your brand and its products. Start with a name; the website, voice and colors can come later.</p>
      <button onClick={() => setOpen(true)} className="mt-5 h-10 px-5 rounded-full bg-btn text-on-btn text-[14px] font-medium hover:bg-btn-hover">Add your brand</button>
      <AddBrandDialog open={open} onClose={() => setOpen(false)} />
    </div>
  );
}

/** Add Brand dialog: name (+ optional website), then makes it the current brand.
 *  By default goes to Products next; pass onAdded to stay where you are. */
export function AddBrandDialog({ open, onClose, onAdded }: { open: boolean; onClose: () => void; onAdded?: (b: Brand) => void }) {
  const { refresh, switchBrand, toast } = useStore();
  const nav = useNavigate();
  const [name, setName] = useState('');
  const [website, setWebsite] = useState('');
  const [busy, setBusy] = useState(false);
  useEffect(() => { if (open) { setName(''); setWebsite(''); } }, [open]);
  const submit = async () => {
    if (!name.trim() || busy) return;
    setBusy(true);
    try {
      const b = await api.post<Brand>('/api/brands', { name: name.trim(), website: website.trim() || undefined });
      await refresh(['brands']);
      switchBrand(b.id);
      onClose();
      if (onAdded) onAdded(b);
      else if (b.website) { nav('/research'); toast('Brand added. Loopy is reading your website and importing products in the background.'); }
      else { nav('/products'); toast('Brand added. Add a product link next.'); }
    } catch (e: any) { toast(e.message, 'error'); } finally { setBusy(false); }
  };
  return (
    <Modal open={open} onClose={onClose} title="Add brand">
      <form className="px-6 pb-6 space-y-3" onSubmit={(e) => { e.preventDefault(); submit(); }}>
        <Field label="Brand name"><Input autoFocus placeholder="e.g. Northwind Coffee" value={name} onChange={(e) => setName(e.target.value)} /></Field>
        <Field label="Website (optional)" hint="With a website, Loopy reads it, imports up to 8 products and searches the web for what customers say. It uses your AI service; no images or videos are made."><Input inputMode="url" placeholder="example.com" value={website} onChange={(e) => setWebsite(e.target.value)} spellCheck={false} /></Field>
        <div className="flex justify-end gap-2 pt-1"><Button type="button" variant="ghost" onClick={onClose}>Cancel</Button><Button variant="primary" loading={busy} disabled={!name.trim()}>Add brand</Button></div>
      </form>
    </Modal>
  );
}
