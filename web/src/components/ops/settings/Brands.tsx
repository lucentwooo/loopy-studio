// Settings → Brands: list, add, edit (name, website, description, audience, voice, colors, rules, logo), delete.
import { useEffect, useRef, useState } from 'react';
import { Plus, Trash2, Upload, X, Check, MoreHorizontal, ArrowRightLeft, ExternalLink } from 'lucide-react';
import { api, Brand } from '../../../lib/api';
import { useStore } from '../../../lib/store';
import { Button, Input, Textarea, Field, Popover, MenuItem, MenuSep, cx } from '../../ui';
import { CoachTip } from '../common';
import { AddBrandDialog } from '../../brand';

export function Brands() {
  const { brands, brand: current, refresh, switchBrand, toast } = useStore();
  const [sel, setSel] = useState<string | null>(current?.id || null);
  const [b, setB] = useState<Brand | null>(null);
  const [saving, setSaving] = useState(false);
  const [rule, setRule] = useState('');
  const [color, setColor] = useState('#000000');
  const logoRef = useRef<HTMLInputElement>(null);
  const [adding, setAdding] = useState(false);

  useEffect(() => { if (!sel && brands[0]) setSel(current?.id || brands[0].id); }, [brands, sel, current]);
  useEffect(() => { const x = brands.find((y) => y.id === sel); setB(x ? { ...x, colors: x.colors || [], rules: x.rules || [] } : null); }, [sel, brands]);

  const add = () => setAdding(true);
  const save = async () => {
    if (!b) return;
    if (!b.name.trim()) { toast('Name is required', 'error'); return; }
    setSaving(true);
    try { await api.patch(`/api/brands/${b.id}`, { name: b.name, website: b.website || null, description: b.description || null, audience: b.audience || null, voice: b.voice || null, colors: b.colors, rules: b.rules, logo_url: b.logo_url || null }); await refresh(['brands']); toast('Brand saved'); } catch (e: any) { toast(e.message, 'error'); } finally { setSaving(false); }
  };
  const remove = async () => { if (b) await removeById(b.id); };
  const removeById = async (bid: string) => {
    const b = brands.find((x) => x.id === bid);
    if (!b) return;
    if (brands.length <= 1) { toast('Keep at least one brand', 'error'); return; }
    if (!confirm(`Delete ${b.name}? Its products, chats, ads, videos, pages, schedules and files are deleted from this computer. This cannot be undone. Anything already in Meta stays there.`)) return;
    await api.del(`/api/brands/${b.id}`);
    const next = brands.find((x) => x.id !== b.id)!;
    if (current?.id === b.id) switchBrand(next.id);
    await refresh(['brands']); setSel(next.id);
  };
  const uploadLogo = async (f: File) => {
    if (!b) return;
    try { const a = await api.upload(f, { role: 'upload', title: `${b.name} logo` }); setB({ ...b, logo_url: a.url }); } catch (e: any) { toast(e.message, 'error'); }
  };

  return (
    <div className="flex flex-col md:flex-row gap-6 md:items-start">
      <AddBrandDialog open={adding} onClose={() => setAdding(false)} onAdded={(nb) => { setSel(nb.id); toast(`${nb.name} added`); }} />
      <CoachTip id="settings-brands" title="Your brands" body="Add a brand's website and Loopy picks up its products, colors and style for your ads." />
      <div className="md:w-[220px] shrink-0">
        <ul className="space-y-0.5" aria-label="Brands">
          <li><button onClick={add} className="w-full flex items-center gap-2.5 h-10 px-2.5 rounded-[10px] text-left text-[14px] text-n-750 hover:bg-n-75" aria-label="New brand"><span className="h-6 w-6 rounded-full border border-dashed border-n-400 flex items-center justify-center"><Plus className="h-3.5 w-3.5" /></span>New brand</button></li>
          {brands.map((x) => (
            <li key={x.id} className={cx('group flex items-center rounded-[10px]', x.id === sel ? 'bg-hover' : 'hover:bg-n-75')}>
              <button onClick={() => setSel(x.id)} className={cx('flex-1 min-w-0 flex items-center gap-2.5 h-10 pl-2.5 text-left text-[14px]', x.id === sel && 'font-medium')}>
                {x.logo_url ? <img src={x.logo_url} alt="" className="h-6 w-6 rounded-full object-cover" /> : <span className="h-6 w-6 rounded-full bg-btn text-on-btn text-[11px] flex items-center justify-center">{x.name[0]?.toUpperCase()}</span>}
                <span className="truncate flex-1">{x.name}</span>
                {x.id === current?.id && <Check className="h-3.5 w-3.5 text-mute" aria-label="Current brand" />}
              </button>
              <Popover align="end" width={200} trigger={({ toggle }) => <button onClick={toggle} aria-label={`More for ${x.name}`} className="h-7 w-7 mr-1 rounded-md hover:bg-surface flex items-center justify-center opacity-0 group-hover:opacity-100 focus:opacity-100"><MoreHorizontal className="h-4 w-4" /></button>}>
                {(close) => (<>
                  {x.id !== current?.id && <MenuItem icon={<ArrowRightLeft className="h-4 w-4" />} onClick={() => { close(); switchBrand(x.id); }}>Switch to this brand</MenuItem>}
                  {x.website && <MenuItem icon={<ExternalLink className="h-4 w-4" />} onClick={() => { close(); window.open(/^https?:/.test(x.website!) ? x.website! : `https://${x.website}`, '_blank'); }}>Open website</MenuItem>}
                  <MenuSep />
                  <MenuItem danger icon={<Trash2 className="h-4 w-4" />} onClick={() => { close(); setSel(x.id); setTimeout(() => removeById(x.id), 0); }}>Delete brand</MenuItem>
                </>)}
              </Popover>
            </li>
          ))}
        </ul>
      </div>
      {b && (
        <div className="flex-1 min-w-0 space-y-4">
          <div className="flex items-center gap-4">
            <button onClick={() => logoRef.current?.click()} aria-label="Upload logo" className="relative h-16 w-16 rounded-full overflow-hidden bg-pill flex items-center justify-center group">
              {b.logo_url ? <img src={b.logo_url} alt="" className="h-full w-full object-cover" /> : <Upload className="h-5 w-5 text-mute" />}
              <span className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 flex items-center justify-center text-white text-[11px]">Logo</span>
            </button>
            <input ref={logoRef} type="file" accept="image/*" hidden onChange={(e) => { const f = e.target.files?.[0]; if (f) uploadLogo(f); e.target.value = ''; }} />
            <div className="flex-1"><Field label="Name"><Input value={b.name} onChange={(e) => setB({ ...b, name: e.target.value })} /></Field></div>
          </div>
          <Field label="Website"><Input value={b.website || ''} onChange={(e) => setB({ ...b, website: e.target.value })} placeholder="brand.com" /></Field>
          <Field label="Description" hint="What the brand sells and why people buy it."><Textarea rows={3} value={b.description || ''} onChange={(e) => setB({ ...b, description: e.target.value })} /></Field>
          <Field label="Audience"><Textarea rows={2} value={b.audience || ''} onChange={(e) => setB({ ...b, audience: e.target.value })} /></Field>
          <Field label="Voice" hint="How copy should sound."><Textarea rows={2} value={b.voice || ''} onChange={(e) => setB({ ...b, voice: e.target.value })} /></Field>
          <div>
            <div className="mb-1.5 text-[13px] font-medium">Colors</div>
            <div className="flex flex-wrap items-center gap-2">
              {(b.colors || []).map((c, i) => (
                <span key={i} className="inline-flex items-center gap-1.5 h-8 pl-1 pr-2 rounded-full bg-pill text-[12px] font-mono">
                  <span className="h-6 w-6 rounded-full border border-ink/10" style={{ background: c }} />{c}
                  <button aria-label={`Remove ${c}`} onClick={() => setB({ ...b, colors: b.colors!.filter((_, j) => j !== i) })}><X className="h-3 w-3" /></button>
                </span>
              ))}
              <span className="inline-flex items-center gap-1.5">
                <input type="color" value={color} onChange={(e) => setColor(e.target.value)} aria-label="Pick a color" className="h-8 w-8 rounded-full cursor-pointer bg-transparent" />
                <Button size="sm" variant="ghost" onClick={() => setB({ ...b, colors: [...(b.colors || []), color] })}>Add</Button>
              </span>
            </div>
          </div>
          <div>
            <div className="mb-1.5 text-[13px] font-medium">Rules <span className="font-normal text-mute">· things Loopy must always or never do</span></div>
            <div className="space-y-1.5">
              {(b.rules || []).map((r, i) => (
                <div key={i} className="flex items-center gap-2">
                  <Input value={r} onChange={(e) => { const rules = [...b.rules!]; rules[i] = e.target.value; setB({ ...b, rules }); }} />
                  <button aria-label="Remove rule" onClick={() => setB({ ...b, rules: b.rules!.filter((_, j) => j !== i) })} className="h-10 w-10 shrink-0 rounded-[10px] hover:bg-n-100 flex items-center justify-center text-mute"><X className="h-4 w-4" /></button>
                </div>
              ))}
              <form className="flex items-center gap-2" onSubmit={(e) => { e.preventDefault(); if (rule.trim()) { setB({ ...b, rules: [...(b.rules || []), rule.trim()] }); setRule(''); } }}>
                <Input value={rule} onChange={(e) => setRule(e.target.value)} placeholder="Never claim it cures anything" />
                <Button type="submit" variant="grey" disabled={!rule.trim()}>Add</Button>
              </form>
            </div>
          </div>
          <div className="flex items-center gap-2 pt-2">
            <Button variant="primary" loading={saving} onClick={save}>Save</Button>
            {b.id !== current?.id && <Button variant="grey" onClick={() => switchBrand(b.id)}>Switch to this brand</Button>}
            <Button variant="ghost" className="ml-auto text-red-600" icon={<Trash2 className="h-4 w-4" />} onClick={remove}>Delete brand</Button>
          </div>
        </div>
      )}
    </div>
  );
}
