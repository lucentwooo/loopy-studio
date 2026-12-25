// /projects/:id: icon + name, Share/More, Instructions / Files / Products / Schedules cards, a composer for new chats, the chats and what was made.
import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { Folder, MessageSquare, Plus, Package, Check, MoreHorizontal, Trash2, Share, ScrollText, Paperclip, CalendarClock, FileText, X, Upload } from 'lucide-react';
import { api, Asset } from '../lib/api';
import { useStore, useLive } from '../lib/store';
import { Button, Popover, MenuItem, MenuLabel, MenuSep, Spinner, Empty, Modal, Textarea, timeAgo, cx } from '../components/ui';
import { Composer, SendPayload } from '../components/chat/Composer';
import { Thumb, Lightbox } from '../components/chat/Messages';
import { ScheduleDialog, ScheduleDraft, blankDraft, describe } from '../components/ops/ScheduleDialog';

type ProjectData = { id: string; name: string; icon?: string | null; instructions?: string | null; product_id?: string | null; brand_id: string; created_at: string; chats: { id: string; title?: string; updated_at: string }[]; assets: Asset[] };
type Sched = { id: string; title: string; project_id?: string | null; enabled: boolean; frequency?: any; cron: string; next_run_at?: string };

const ICONS = ['📁', '🚀', '🎯', '💡', '🧪', '📣', '🛒', '🎬', '🖼️', '✍️', '📈', '🔥', '🌱', '💪', '🥤', '⭐', '🧠', '🗂️', '📦', '🎁'];

export default function Project() {
  const { id } = useParams();
  const nav = useNavigate();
  const { products, refresh, toast } = useStore();
  const [p, setP] = useState<ProjectData | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [editing, setEditing] = useState(false);
  const [name, setName] = useState('');
  const [box, setBox] = useState<number | null>(null);
  const [instrOpen, setInstrOpen] = useState(false);
  const [filesOpen, setFilesOpen] = useState(false);
  const [schedules, setSchedules] = useState<Sched[] | null>(null);
  const [schedDraft, setSchedDraft] = useState<ScheduleDraft | null>(null);

  const load = () => { if (id) api.get<ProjectData>(`/api/projects/${id}`).then((d) => { setP(d); setErr(null); }).catch((e) => setErr(e.message)); };
  const loadSchedules = () => api.get<Sched[]>('/api/schedules').then((xs) => setSchedules(xs.filter((s) => s.project_id === id))).catch(() => setSchedules([]));
  useEffect(() => { setP(null); load(); loadSchedules(); }, [id]); // eslint-disable-line react-hooks/exhaustive-deps
  useLive(['chat', 'asset'], load, [id]);
  useEffect(() => { document.title = `${p?.name || 'Project'} | Loopy Studio`; }, [p?.name]);

  const patch = async (b: any) => {
    try { await api.patch(`/api/projects/${id}`, b); load(); refresh(['projects']); } catch (e: any) { toast(e.message, 'error'); }
  };
  const patchSettings = async (b: { icon?: string | null; instructions?: string | null }) => {
    try { await api.patch(`/api/projects/${id}/settings`, b); load(); refresh(['projects']); return true; } catch (e: any) { toast(e.message, 'error'); return false; }
  };
  const saveName = () => { setEditing(false); if (name.trim() && name.trim() !== p?.name) patch({ name: name.trim() }); };
  // Opens the new-chat screen tied to this project; the chat is only created when the first message is sent.
  const newChat = () => nav(`/chat?project=${encodeURIComponent(id || '')}`);
  const send = async (s: SendPayload) => {
    try { const r = await api.post('/api/chats', { ...s, project_id: id }); refresh(['chats', 'projects']); nav(`/chat/${r.chat.id}`); } catch (e: any) { toast(e.message, 'error'); return false; }
  };

  const files = useMemo(() => (p?.assets || []).filter((a) => a.role === 'upload' || a.role === 'reference'), [p]);
  const made = useMemo(() => (p?.assets || []).filter((a) => !(a.role === 'upload' || a.role === 'reference')), [p]);
  const media = made.filter((a) => a.kind === 'image' || a.kind === 'video');

  if (err) return <div className="h-full flex items-center justify-center"><Empty icon={<Folder className="h-5 w-5" />} title="Project not found" action={<Button onClick={() => nav('/chat')}>Back to chat</Button>}>It may have been deleted, or the link is wrong.</Empty></div>;
  if (!p) return <div className="h-full flex items-center justify-center text-mute"><Spinner className="h-5 w-5" /></div>;
  const product = products.find((x) => x.id === p.product_id);
  const host = product?.url ? product.url.replace(/^https?:\/\/(www\.)?/, '').split('/')[0] : '';
  const card = 'flex-1 min-w-[180px] rounded-2xl border border-line bg-surface px-4 py-3.5 text-left hover:bg-n-25 transition-colors';

  return (
    <div className="h-full overflow-y-auto">
      <div className="flex items-center gap-2 pl-10 pr-6 pt-6 pb-4 min-h-[68px]">
        <Popover width={264} trigger={({ toggle }) => (
          <button onClick={toggle} aria-label="Change icon" title="Change icon" className="h-9 w-9 rounded-[10px] hover:bg-n-100 flex items-center justify-center text-[18px]">
            {p.icon ? <span>{p.icon}</span> : <Folder className="h-5 w-5 text-n-800" />}
          </button>
        )}>
          {(close) => (
            <div className="p-1.5">
              <MenuLabel>Project icon</MenuLabel>
              <div className="grid grid-cols-5 gap-1 px-1 pb-1">
                {ICONS.map((ic) => <button key={ic} aria-label={`Use ${ic}`} onClick={() => { close(); patchSettings({ icon: ic }); }} className={cx('h-10 rounded-[10px] text-[20px] hover:bg-n-100', p.icon === ic && 'bg-n-150')}>{ic}</button>)}
              </div>
              {p.icon && <><MenuSep /><MenuItem icon={<X className="h-4 w-4" />} onClick={() => { close(); patchSettings({ icon: null }); }}>Remove icon</MenuItem></>}
            </div>
          )}
        </Popover>
        {editing
          ? <input autoFocus value={name} onChange={(e) => setName(e.target.value)} onBlur={saveName} onKeyDown={(e) => { if (e.key === 'Enter') saveName(); if (e.key === 'Escape') setEditing(false); }} className="text-[17px] font-semibold outline-none border-b border-line min-w-[240px]" aria-label="Project name" />
          : <button onClick={() => { setName(p.name); setEditing(true); }} className="text-[17px] font-semibold tracking-[-0.01em] truncate" aria-label={`Rename project: ${p.name}`}>{p.name}</button>}
        <div className="ml-auto flex items-center gap-1">
          <Button variant="primary" size="sm" icon={<Plus className="h-4 w-4" />} onClick={newChat}>New chat</Button>
          <button onClick={() => navigator.clipboard.writeText(window.location.href).then(() => toast('Project link copied'))} className="h-9 w-9 rounded-[10px] hover:bg-n-100 flex items-center justify-center" aria-label="Share" title="Share"><Share className="h-[18px] w-[18px]" /></button>
          <Popover align="end" width={220} trigger={({ toggle }) => <button onClick={toggle} className="h-9 w-9 rounded-[10px] hover:bg-n-100 flex items-center justify-center" aria-label="More" title="More"><MoreHorizontal className="h-[18px] w-[18px]" /></button>}>
            {(close) => (<>
              <MenuItem icon={<ScrollText className="h-4 w-4" />} onClick={() => { close(); setInstrOpen(true); }}>Edit instructions</MenuItem>
              <MenuItem icon={<Paperclip className="h-4 w-4" />} onClick={() => { close(); setFilesOpen(true); }}>Manage files</MenuItem>
              <MenuItem icon={<CalendarClock className="h-4 w-4" />} onClick={() => { close(); setSchedDraft({ ...blankDraft(), project_id: p.id }); }}>New schedule</MenuItem>
              <MenuSep />
              <MenuItem danger icon={<Trash2 className="h-4 w-4" />} onClick={async () => { close(); if (!confirm(`Delete project "${p.name}"? Its chats are kept.`)) return; await api.del(`/api/projects/${id}`); refresh(['projects', 'chats']); nav('/chat'); }}>Delete project</MenuItem>
            </>)}
          </Popover>
        </div>
      </div>

      <div className="px-4 md:px-10 pb-12 max-w-[1100px]">
        <div className="flex flex-wrap gap-3 mb-6 max-w-[900px]">
          <button className={card} onClick={() => setInstrOpen(true)} aria-label={`Instructions ${p.instructions ? p.instructions.slice(0, 60) : 'No instructions yet'}`}>
            <div className="flex items-center gap-2 text-[13.5px] font-semibold"><ScrollText className="h-4 w-4 text-n-700" />Instructions</div>
            <div className="mt-1 text-[12.5px] text-mute line-clamp-2">{p.instructions || 'No instructions yet'}</div>
          </button>
          <button className={card} onClick={() => setFilesOpen(true)} aria-label={`Files ${files.length ? `${files.length} files` : 'No files yet'}`}>
            <div className="flex items-center gap-2 text-[13.5px] font-semibold"><Paperclip className="h-4 w-4 text-n-700" />Files</div>
            <div className="mt-1 text-[12.5px] text-mute truncate">{files.length ? `${files.length} file${files.length === 1 ? '' : 's'} · ${files.slice(0, 2).map((f) => f.title).join(', ')}` : 'No files yet'}</div>
          </button>
          <div className="flex-1 min-w-[180px] flex [&>span]:flex-1"><Popover width={260} trigger={({ toggle }) => (
            <button className={cx(card, 'w-full h-full')} onClick={toggle} aria-label={`Products ${product ? `${product.name} ${host}` : 'No product'}`}>
              <div className="flex items-center gap-2 text-[13.5px] font-semibold"><Package className="h-4 w-4 text-n-700" />Products</div>
              <div className="mt-1 flex items-center gap-2 text-[12.5px] text-mute min-w-0">
                {product?.hero?.url && <img src={product.hero.url} className="h-5 w-5 rounded object-cover shrink-0" alt="" />}
                <span className="truncate">{product ? <><span className="text-ink">{product.name}</span>{host ? ` · ${host}` : ''}</> : 'No product picked'}</span>
              </div>
            </button>
          )}>
            {(close) => (
              <div>
                <MenuLabel>Product for this project</MenuLabel>
                {products.length === 0 && <div className="px-2.5 py-2 text-sm text-mute">No products yet. <Link className="underline" to="/products">Add one</Link></div>}
                {products.map((x) => <MenuItem key={x.id} icon={<Package className="h-4 w-4" />} active={x.id === p.product_id} hint={x.id === p.product_id ? <Check className="h-4 w-4 text-ink" /> : undefined} onClick={() => { close(); patch({ product_id: x.id }); }}>{x.name}</MenuItem>)}
                {p.product_id && <><MenuSep /><MenuItem onClick={() => { close(); patch({ product_id: null }); }}>No product</MenuItem></>}
              </div>
            )}
          </Popover></div>
          <div className={cx(card, 'cursor-default hover:bg-surface')}>
            <div className="flex items-center gap-2 text-[13.5px] font-semibold"><CalendarClock className="h-4 w-4 text-n-700" />Schedules
              <button onClick={() => setSchedDraft({ ...blankDraft(), project_id: p.id })} className="ml-auto shrink-0 whitespace-nowrap inline-flex items-center gap-1 h-6 px-2 rounded-full bg-pill text-[12px] font-medium hover:bg-n-250" aria-label="New schedule"><Plus className="h-3 w-3" />New schedule</button>
            </div>
            <div className="mt-1 text-[12.5px] text-mute truncate">
              {schedules === null ? '…' : schedules.length === 0 ? 'No schedules yet' : <Link to="/schedule" className="hover:underline">{schedules.length} schedule{schedules.length === 1 ? '' : 's'} · {schedules[0].frequency ? describe(schedules[0].frequency) : schedules[0].title}</Link>}
            </div>
          </div>
        </div>

        <div className="max-w-[833px] mb-10">
          <Composer onSend={send} placeholder={`New chat in ${p.name}`} />
          {(product || p.instructions) && <div className="mt-2 text-[12.5px] text-mute pl-2">{[product ? `Focused on ${product.name}.` : '', p.instructions ? 'Project instructions apply.' : ''].filter(Boolean).join(' ')}</div>}
        </div>

        <section aria-label="Chats">
          <h2 className="text-[15px] font-semibold mb-2">Chats</h2>
          {p.chats.length === 0
            ? <div className="rounded-2xl border border-dashed border-line px-5 py-8 text-center mb-10"><h3 className="text-[14px] font-semibold">No chats yet</h3><p className="text-sm text-mute mt-1">Start one above, or use “Add to Project” in any chat.</p></div>
            : (
              <div className="rounded-2xl border border-line divide-y divide-line mb-10 overflow-hidden">
                {p.chats.map((c) => (
                  <Link key={c.id} to={`/chat/${c.id}`} className="flex items-center gap-3 px-4 py-3 hover:bg-n-25">
                    <MessageSquare className="h-4 w-4 text-mute shrink-0" />
                    <span className="flex-1 truncate text-[14px]">{c.title || 'Untitled chat'}</span>
                    <span className="text-[12px] text-mute">{timeAgo(c.updated_at)}</span>
                  </Link>
                ))}
              </div>
            )}
        </section>

        <h2 className="text-[15px] font-semibold mb-2">Made in this project</h2>
        {made.length === 0
          ? <div className="rounded-2xl border border-dashed border-line px-5 py-8 text-center text-sm text-mute">Nothing made yet. Images and videos created in this project's chats show up here.</div>
          : (
            <div className="grid grid-cols-[repeat(auto-fill,minmax(160px,1fr))] gap-3">
              {made.map((a) => (
                <div key={a.id} className="min-w-0">
                  <Thumb a={a} size="w-full aspect-square" onClick={() => { const i = media.findIndex((m) => m.id === a.id); if (i >= 0) setBox(i); else window.open(a.url, '_blank'); }} />
                  <div className="mt-1 text-[12px] text-mute truncate">{a.title || a.kind}</div>
                </div>
              ))}
            </div>
          )}
      </div>
      {box !== null && <Lightbox items={media} index={box} onClose={() => setBox(null)} onIndex={setBox} />}
      <InstructionsModal open={instrOpen} value={p.instructions || ''} onClose={() => setInstrOpen(false)} onSave={async (v) => { if (await patchSettings({ instructions: v.trim() || null })) { setInstrOpen(false); toast('Instructions saved'); } }} />
      <FilesModal open={filesOpen} projectId={p.id} productId={p.product_id || null} files={files} onClose={() => setFilesOpen(false)} onChanged={load} />
      <ScheduleDialog open={!!schedDraft} initial={schedDraft} onClose={() => setSchedDraft(null)} onSaved={() => { setSchedDraft(null); loadSchedules(); }} />
    </div>
  );
}

function InstructionsModal({ open, value, onClose, onSave }: { open: boolean; value: string; onClose: () => void; onSave: (v: string) => void }) {
  const [v, setV] = useState(value);
  useEffect(() => { if (open) setV(value); }, [open, value]);
  return (
    <Modal open={open} onClose={onClose} title="Instructions">
      <div className="px-6 pb-6 space-y-3">
        <p className="text-[13px] text-mute">Loopy follows these in every chat in this project, on top of your brand rules.</p>
        <Textarea autoFocus rows={8} value={v} onChange={(e) => setV(e.target.value)} placeholder="e.g. This project is the spring launch. Speak to first-time buyers, feature the large size, keep hooks under 7 words." aria-label="Project instructions" />
        <div className="flex justify-end gap-2"><Button variant="ghost" onClick={onClose}>Cancel</Button><Button variant="primary" onClick={() => onSave(v)}>Save</Button></div>
      </div>
    </Modal>
  );
}

function FilesModal({ open, projectId, productId, files, onClose, onChanged }: { open: boolean; projectId: string; productId: string | null; files: Asset[]; onClose: () => void; onChanged: () => void }) {
  const { toast } = useStore();
  const [uploading, setUploading] = useState(0);
  const input = useRef<HTMLInputElement>(null);
  const add = async (list: FileList | null) => {
    if (!list) return;
    for (const f of Array.from(list)) {
      setUploading((n) => n + 1);
      try { await api.upload(f, { role: 'upload', project_id: projectId, ...(productId ? { product_id: productId } : {}) }); } catch (e: any) { toast(e.message, 'error'); } finally { setUploading((n) => n - 1); }
    }
    onChanged();
  };
  const remove = async (a: Asset) => { await api.patch(`/api/assets/${a.id}`, { project_id: null }).catch((e) => toast(e.message, 'error')); onChanged(); };
  return (
    <Modal open={open} onClose={onClose} title="Files">
      <div className="px-6 pb-6">
        <p className="text-[13px] text-mute mb-3">Briefs, research, product shots and past ads for this project. Attach them to a chat from here, or Loopy can use them when you mention the project.</p>
        <div className="rounded-2xl border border-line divide-y divide-line max-h-[46vh] overflow-y-auto">
          {files.length === 0 && <div className="px-4 py-6 text-center text-sm text-mute">No files yet</div>}
          {files.map((a) => (
            <div key={a.id} className="flex items-center gap-3 px-3 py-2">
              {a.kind === 'image' ? <img src={a.url} alt="" className="h-9 w-9 rounded-lg object-cover" /> : <span className="h-9 w-9 rounded-lg bg-pill flex items-center justify-center"><FileText className="h-4 w-4 text-n-700" /></span>}
              <a href={a.url} target="_blank" rel="noreferrer" className="flex-1 min-w-0 text-[13.5px] truncate hover:underline">{a.title || a.id}</a>
              <span className="text-[12px] text-mute">{timeAgo(a.created_at)}</span>
              <button onClick={() => remove(a)} aria-label={`Remove ${a.title || 'file'} from project`} className="h-7 w-7 rounded-full hover:bg-n-100 flex items-center justify-center text-mute"><X className="h-3.5 w-3.5" /></button>
            </div>
          ))}
        </div>
        <input ref={input} type="file" multiple hidden onChange={(e) => { add(e.target.files); e.target.value = ''; }} />
        <div className="mt-4 flex justify-end gap-2">
          <Button variant="ghost" onClick={onClose}>Done</Button>
          <Button variant="primary" loading={uploading > 0} icon={<Upload className="h-4 w-4" />} onClick={() => input.current?.click()}>Add files</Button>
        </div>
      </div>
    </Modal>
  );
}
