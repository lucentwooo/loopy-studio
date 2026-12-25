// Settings → Memory: notes Loopy applies to every chat, scoped to this brand or all brands.
import { useCallback, useEffect, useState } from 'react';
import { Trash2, Pencil, Check, X, Globe, Building2, Brain } from 'lucide-react';
import { api } from '../../../lib/api';
import { useStore } from '../../../lib/store';
import { Button, Textarea, Spinner, Empty, Segmented, cx, timeAgo } from '../../ui';

type Mem = { id: string; brand_id: string | null; text: string; created_at: string };

export function Memory() {
  const { brand, toast } = useStore();
  const [list, setList] = useState<Mem[] | null>(null);
  const [text, setText] = useState('');
  const [scope, setScope] = useState<'brand' | 'all'>('brand');
  const [editing, setEditing] = useState<string | null>(null);
  const [draft, setDraft] = useState('');
  const load = useCallback(() => { if (brand) api.get<Mem[]>('/api/memories').then(setList).catch(() => setList([])); }, [brand]);
  useEffect(() => { load(); }, [load]);

  const add = async () => {
    if (!text.trim()) return;
    await api.post('/api/memories', { text: text.trim(), global: scope === 'all' });
    setText(''); load();
  };
  const save = async (m: Mem, body: any) => {
    try { await api.patch(`/api/workspace/memories/${m.id}`, body); setEditing(null); load(); } catch (e: any) { toast(e.message, 'error'); }
  };
  const remove = async (m: Mem) => { await api.del(`/api/memories/${m.id}`); load(); };

  if (!list) return <div className="flex items-center gap-2 text-mute text-sm"><Spinner className="h-4 w-4" />Loading your notes</div>;
  return (
    <div>
      <p className="text-[13.5px] text-n-700 mb-4">Saved rules and facts Loopy applies to every chat. Brand notes apply only to {brand?.name || 'this brand'}; all-brand notes apply everywhere.</p>
      <div className="rounded-2xl bg-n-50 p-4 mb-6">
        <Textarea rows={2} value={text} onChange={(e) => setText(e.target.value)} placeholder="e.g. Always write prices in AUD. Our founder is called Sam." className="bg-surface" onKeyDown={(e) => { if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) add(); }} />
        <div className="flex items-center gap-2 mt-2.5">
          <Segmented size="sm" value={scope} onChange={setScope} options={[{ value: 'brand', label: brand?.name || 'This brand', icon: <Building2 className="h-3.5 w-3.5" /> }, { value: 'all', label: 'All brands', icon: <Globe className="h-3.5 w-3.5" /> }]} />
          <Button className="ml-auto" variant="primary" size="sm" disabled={!text.trim()} onClick={add}>Add memory</Button>
        </div>
      </div>
      {!list.length ? <Empty icon={<Brain className="h-5 w-5" />} title="No memories yet">Add a note above, or ask Loopy in chat to remember something.</Empty> : (
        <div className="rounded-2xl border border-line divide-y divide-line">
          {list.map((m) => (
            <div key={m.id} className="px-4 py-3 flex items-start gap-3 group">
              <span className={cx('mt-0.5 inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-medium shrink-0', m.brand_id ? 'bg-pill text-n-750' : 'bg-blue-50 text-blue-700')}>{m.brand_id ? <Building2 className="h-3 w-3" /> : <Globe className="h-3 w-3" />}{m.brand_id ? 'Brand' : 'All brands'}</span>
              {editing === m.id ? (
                <div className="flex-1">
                  <Textarea autoFocus rows={2} value={draft} onChange={(e) => setDraft(e.target.value)} />
                  <div className="flex gap-2 mt-2">
                    <Button size="sm" variant="primary" icon={<Check className="h-3.5 w-3.5" />} onClick={() => save(m, { text: draft })}>Save</Button>
                    <Button size="sm" variant="ghost" icon={<X className="h-3.5 w-3.5" />} onClick={() => setEditing(null)}>Cancel</Button>
                    <Button size="sm" variant="ghost" className="ml-auto" onClick={() => save(m, { global: !!m.brand_id })}>{m.brand_id ? 'Apply to all brands' : `Only ${brand?.name || 'this brand'}`}</Button>
                  </div>
                </div>
              ) : (
                <>
                  <div className="flex-1 min-w-0"><div className="text-[14px] whitespace-pre-wrap">{m.text}</div><div className="text-[11.5px] text-mute mt-0.5">{timeAgo(m.created_at)}</div></div>
                  <div className="flex gap-1 opacity-0 group-hover:opacity-100 focus-within:opacity-100">
                    <button aria-label="Edit memory" onClick={() => { setEditing(m.id); setDraft(m.text); }} className="h-8 w-8 rounded-full hover:bg-n-100 flex items-center justify-center"><Pencil className="h-3.5 w-3.5" /></button>
                    <button aria-label="Delete memory" onClick={() => remove(m)} className="h-8 w-8 rounded-full hover:bg-red-50 hover:text-red-600 flex items-center justify-center"><Trash2 className="h-3.5 w-3.5" /></button>
                  </div>
                </>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
