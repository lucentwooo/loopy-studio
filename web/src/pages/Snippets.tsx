// /snippets: saved prompts. Insert in chat with "/", or "Use" to open a new chat with the prompt.
import { useEffect, useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { SquareSlash, Plus, Search, ArrowUpDown, Pencil, Trash2, ArrowUpRight, Check, Users, User, Sparkles } from 'lucide-react';
import { api } from '../lib/api';
import { useStore } from '../lib/store';
import { PageHeader, Segmented, Button, Empty, Modal, Field, Input, Textarea, Popover, MenuItem, Spinner, timeAgo } from '../components/ui';

type Snippet = { id: string; title: string; body: string; scope: 'mine' | 'team'; brand_id?: string | null; last_used_at?: string | null; created_at: string };
type Sort = 'recent' | 'created' | 'title';
const SORTS: Record<Sort, string> = { recent: 'Recently used', created: 'Newest', title: 'Name' };

export default function Snippets() {
  const { brand, toast } = useStore();
  const nav = useNavigate();
  const [params, setParams] = useSearchParams();
  const [list, setList] = useState<Snippet[] | null>(null);
  // One person per install: no Mine/Team split (old 'team' snippets still show).
  const [scope] = useState<'all' | 'mine' | 'team'>('all');
  const [q, setQ] = useState('');
  const [sort, setSort] = useState<Sort>('recent');
  const [edit, setEdit] = useState<Partial<Snippet> | null>(null);
  const [saving, setSaving] = useState(false);
  const [suggested, setSuggested] = useState<{ title: string; body: string }[]>([]);

  const load = () => {
    api.get<{ title: string; body: string }[]>('/api/snippets/ideas').then(setSuggested).catch(() => setSuggested([]));
    return api.get<Snippet[]>(`/api/snippets?sort=${sort}`).then(setList).catch((e) => { toast(e.message, 'error'); setList([]); });
  };
  const addSuggested = async (sg: { title: string; body: string }) => {
    try { await api.post('/api/snippets', { title: sg.title, body: sg.body, scope: 'mine' }); toast(`Saved “${sg.title}”. Type / in chat to use it.`); load(); } catch (e: any) { toast(e.message, 'error'); }
  };
  useEffect(() => { load(); }, [sort, brand?.id]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { document.title = 'Snippets | Loopy Studio'; }, []);
  useEffect(() => {
    const open = params.get('open');
    if (open && list) { const s = list.find((x) => x.id === open); if (s) setEdit(s); params.delete('open'); setParams(params, { replace: true }); }
  }, [params, list, setParams]);

  const shown = useMemo(() => (list || []).filter((s) => (scope === 'all' || s.scope === scope) && (!q.trim() || `${s.title}\n${s.body}`.toLowerCase().includes(q.toLowerCase()))), [list, scope, q]);

  const save = async () => {
    if (!edit?.body?.trim()) return;
    setSaving(true);
    try {
      if (edit.id) await api.patch(`/api/snippets/${edit.id}`, { title: edit.title || '', body: edit.body, scope: edit.scope });
      else await api.post('/api/snippets', { title: edit.title || '', body: edit.body, scope: edit.scope || 'mine' });
      setEdit(null);
      load();
    } catch (e: any) { toast(e.message, 'error'); } finally { setSaving(false); }
  };
  const del = async (s: Snippet) => {
    if (!confirm(`Delete "${s.title}"?`)) return;
    await api.del(`/api/snippets/${s.id}`).catch((e) => toast(e.message, 'error'));
    setEdit(null);
    load();
  };
  const use = (s: Snippet) => { api.post(`/api/snippets/${s.id}/used`).catch(() => {}); nav(`/chat?prompt=${encodeURIComponent(s.body)}`); };

  return (
    <div className="h-full overflow-y-auto">
      <PageHeader icon={<SquareSlash className="h-5 w-5" />} title="Snippets">
        <Button variant="primary" icon={<Plus className="h-4 w-4" />} onClick={() => setEdit({ title: '', body: '', scope: 'mine' })}>New snippet</Button>
      </PageHeader>
      <div className="px-4 md:px-10 pb-10">
        <div className="flex flex-wrap items-center gap-3 mb-5">
          <div className="relative w-[280px] max-w-full">
            <Search className="h-4 w-4 text-mute absolute left-3 top-1/2 -translate-y-1/2" />
            <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search snippets" aria-label="Search snippets" className="pl-9" />
          </div>
          <Popover align="end" width={200} trigger={({ toggle }) => <Button variant="grey" icon={<ArrowUpDown className="h-4 w-4" />} onClick={toggle} className="ml-auto" aria-label={`Sort: ${SORTS[sort]}`}>{SORTS[sort]}</Button>}>
            {(close) => (Object.keys(SORTS) as Sort[]).map((k) => <MenuItem key={k} active={sort === k} hint={sort === k ? <Check className="h-4 w-4 text-ink" /> : undefined} onClick={() => { setSort(k); close(); }}>{SORTS[k]}</MenuItem>)}
          </Popover>
        </div>

        {!q && suggested.length > 0 && list !== null && (
          <div className="mb-6">
            <div className="text-[13px] font-medium text-mute mb-2.5 flex items-center gap-1.5"><Sparkles className="h-3.5 w-3.5" />Suggested snippets</div>
            <div className="grid grid-cols-[repeat(auto-fill,minmax(260px,1fr))] gap-3">
              {suggested.slice(0, list.length ? 3 : 6).map((sg) => (
                <div key={sg.title} className="rounded-2xl bg-n-50 p-4 flex flex-col">
                  <div className="text-[14px] font-semibold">{sg.title}</div>
                  <p className="mt-1.5 text-[13px] text-n-700 line-clamp-3 flex-1">{sg.body}</p>
                  <div className="mt-3 flex gap-2">
                    <Button size="sm" variant="outline" icon={<Plus className="h-3.5 w-3.5" />} aria-label={`Add ${sg.title}`} onClick={() => addSuggested(sg)}>Add</Button>
                    <Button size="sm" variant="ghost" icon={<ArrowUpRight className="h-3.5 w-3.5" />} onClick={() => nav(`/chat?prompt=${encodeURIComponent(sg.body)}`)}>Try</Button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {list === null ? <div className="flex justify-center py-20 text-mute"><Spinner className="h-5 w-5" /></div>
          : shown.length === 0 ? (
            list.length === 0 || (!q && scope === 'all')
              ? <Empty icon={<SquareSlash className="h-5 w-5" />} title="No snippets yet" action={<Button variant="primary" icon={<Plus className="h-4 w-4" />} onClick={() => setEdit({ title: '', body: '', scope: 'mine' })}>New snippet</Button>}>Save prompts you use often, then type / in chat to insert one. You can also save any message with “Save as snippet”.</Empty>
              : <Empty title="No matching snippets">Try a different search or filter.</Empty>
          ) : (
            <div className="grid grid-cols-[repeat(auto-fill,minmax(300px,1fr))] gap-3">
              {shown.map((s) => (
                <div key={s.id} className="group rounded-2xl border border-line bg-surface p-4 flex flex-col min-h-[150px] hover:shadow-sm transition-shadow">
                  <div className="flex items-start gap-2">
                    <button onClick={() => setEdit(s)} className="flex-1 min-w-0 text-left">
                      <div className="text-[14.5px] font-semibold truncate">{s.title}</div>
                    </button>
                  </div>
                  <button onClick={() => setEdit(s)} className="mt-1.5 text-left text-[13px] text-n-700 line-clamp-4 whitespace-pre-wrap flex-1">{s.body}</button>
                  <div className="mt-3 flex items-center gap-1">
                    <span className="text-[12px] text-mute">{s.last_used_at ? `Used ${timeAgo(s.last_used_at)}` : `Created ${timeAgo(s.created_at)}`}</span>
                    <div className="ml-auto flex items-center gap-1">
                      <button onClick={() => setEdit(s)} className="h-8 w-8 rounded-lg hover:bg-n-100 flex items-center justify-center text-n-700 opacity-0 group-hover:opacity-100" aria-label="Edit snippet"><Pencil className="h-4 w-4" /></button>
                      <button onClick={() => del(s)} className="h-8 w-8 rounded-lg hover:bg-n-100 flex items-center justify-center text-n-700 opacity-0 group-hover:opacity-100" aria-label="Delete snippet"><Trash2 className="h-4 w-4" /></button>
                      <Button size="sm" icon={<ArrowUpRight className="h-4 w-4" />} onClick={() => use(s)}>Use</Button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
      </div>

      <Modal open={!!edit} onClose={() => setEdit(null)} title={edit?.id ? 'Edit snippet' : 'New snippet'}>
        {edit && (
          <form className="px-6 pb-6 space-y-4" onSubmit={(e) => { e.preventDefault(); save(); }}>
            <Field label="Name"><Input autoFocus value={edit.title || ''} onChange={(e) => setEdit({ ...edit, title: e.target.value })} placeholder="e.g. Hooks from reviews" /></Field>
            <Field label="Prompt" hint="Type / at the start of a line in chat to insert it."><Textarea rows={8} value={edit.body || ''} onChange={(e) => setEdit({ ...edit, body: e.target.value })} placeholder="Write 10 hooks for @Product using only words from its reviews…" /></Field>
            <div className="flex items-center gap-2 pt-2">
              {edit.id && <Button type="button" variant="ghost" className="text-red-600" icon={<Trash2 className="h-4 w-4" />} onClick={() => del(edit as Snippet)}>Delete</Button>}
              <div className="ml-auto flex gap-2">
                {edit.id && <Button type="button" icon={<ArrowUpRight className="h-4 w-4" />} onClick={() => use(edit as Snippet)}>Use</Button>}
                <Button type="submit" variant="primary" loading={saving} disabled={!edit.body?.trim()}>{edit.id ? 'Save' : 'Create snippet'}</Button>
              </div>
            </div>
          </form>
        )}
      </Modal>
    </div>
  );
}
