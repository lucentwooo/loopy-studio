import { useEffect, useRef, useState } from 'react';
import { NavLink, useNavigate, useLocation } from 'react-router-dom';
import { Plus, Search, PanelLeft, Users, Package, Plug, CalendarDays, SquareSlash, AppWindow, Image, Clapperboard, Film, Rocket, LineChart, FolderClosed, ChevronDown, ChevronRight, ChevronsUpDown, Check, Pin, MoreHorizontal, Settings, Layers, Keyboard, Gift, Circle, Trash2, Pencil, Folder, BookOpen, ArrowRight, SquarePen, FileSearch } from 'lucide-react';
import { useStore } from '../lib/store';
import { api, ALL_BRANDS } from '../lib/api';
import { BrandTag, AddBrandDialog } from './brand';
import { cx, Popover, MenuItem, MenuSep, MenuLabel, Modal, Input, Button } from './ui';

const ROW = 'group flex items-center gap-3 h-[38px] rounded-[10px] px-3 text-[14px] text-n-900 hover:bg-hover transition-colors';
const SUB = 'flex items-center gap-2.5 h-9 rounded-[10px] pl-3 pr-3 text-[14px] text-n-900 hover:bg-hover';
const active = ({ isActive }: { isActive: boolean }) => cx(ROW, isActive && 'bg-hover font-medium');
const subActive = ({ isActive }: { isActive: boolean }) => cx(SUB, isActive && 'bg-hover font-medium');

function Disclosure({ id, icon, label, children, extra }: { id: string; icon: React.ReactNode; label: string; children: React.ReactNode; extra?: React.ReactNode }) {
  const [open, setOpen] = useState(() => localStorage.getItem(`lb.nav.${id}`) === '1');
  useEffect(() => { localStorage.setItem(`lb.nav.${id}`, open ? '1' : '0'); }, [id, open]);
  return (
    <div>
      <div className={cx(ROW, 'cursor-pointer pr-1.5')} onClick={() => setOpen(!open)} role="button" aria-label={`Toggle ${label.toLowerCase()}`}>
        <span className="w-[18px] flex justify-center text-n-800">{icon}</span>
        <span className="flex-1">{label}</span>
        {extra}
        <span className="text-n-500 opacity-0 group-hover:opacity-100">{open ? <ChevronDown className="h-4 w-4" /> : <ChevronRight className="h-4 w-4" />}</span>
      </div>
      {open && <div className="ml-[21px] pl-[10px] border-l border-guide my-0.5 space-y-0.5">{children}</div>}
    </div>
  );
}

const GroupLabel = ({ children }: { children: React.ReactNode }) => <div className="px-3 pt-4 pb-1 text-[12px] font-medium text-mute">{children}</div>;

// Grouped by how the work flows: find what works, make the ads, put them live. Brand setup sits below, once it is done.
const NAV: { label: string; items: [string, any, string][] }[] = [
  { label: 'Research', items: [['/insights', LineChart, 'Ad Insights']] },
  { label: 'Create', items: [['/images', Image, 'Images'], ['/videos', Clapperboard, 'Videos'], ['/director', Film, 'Director'], ['/pages', AppWindow, 'Landing pages']] },
  { label: 'Publish', items: [['/launch', Rocket, 'Launch'], ['/schedule', CalendarDays, 'Schedule']] },
];
const BRAND_KIT: [string, any, string][] = [['/products', Package, 'Products'], ['/research', FileSearch, 'Brand research'], ['/skills', BookOpen, 'Skills'], ['/snippets', SquareSlash, 'Snippets'], ['/connectors', Plug, 'Connectors']];

export function Sidebar({ width, collapsed, onCollapse, onSearch }: { width: number; collapsed: boolean; onCollapse: (c: boolean) => void; onSearch: () => void }) {
  const { brands, brand, allBrands, switchBrand, chats, projects, refresh, toast } = useStore();
  const nav = useNavigate();
  const loc = useLocation();
  const [newBrand, setNewBrand] = useState(false);
  const news = useChangelog();
  const [newProject, setNewProject] = useState(false);
  const [name, setName] = useState('');
  const [rename, setRename] = useState<{ id: string; title: string } | null>(null);

  const ic = 'h-[18px] w-[18px]';
  const brandMark = <span className="h-6 w-6 rounded-full bg-btn text-on-btn text-[8px] font-bold flex items-center justify-center shrink-0 overflow-hidden">{allBrands ? <Layers className="h-3.5 w-3.5" /> : brand?.logo_url ? <img src={brand.logo_url} alt="" className="h-full w-full object-cover" /> : brand ? brand.name.split(' ').map((w) => w[0]).join('').slice(0, 3).toUpperCase() : <Plus className="h-3.5 w-3.5" />}</span>;
  const brandLabel = `Switch brand (current: ${allBrands ? 'All Brands' : brand?.name || 'none'})`;
  const brandMenu = (close: () => void) => (<>
    <MenuLabel>Brands</MenuLabel>
    {brands.length > 0 && <MenuItem icon={<Layers className="h-4 w-4" />} onClick={() => { switchBrand(ALL_BRANDS); close(); }} hint={allBrands ? <Check className="h-4 w-4" /> : null}>All Brands</MenuItem>}
    {brands.map((b) => <MenuItem key={b.id} icon={<span className="h-4 w-4 rounded-full bg-btn text-on-btn text-[8.5px] font-semibold flex items-center justify-center overflow-hidden">{b.logo_url ? <img src={b.logo_url} alt="" className="h-full w-full object-cover" /> : b.name.trim().charAt(0).toUpperCase()}</span>} onClick={() => { switchBrand(b.id); close(); nav('/chat'); }} hint={!allBrands && b.id === brand?.id ? <Check className="h-4 w-4" /> : null}>{b.name}</MenuItem>)}
    {brands.length > 0 && <MenuSep />}
    <MenuItem icon={<Plus className="h-4 w-4" />} onClick={() => { close(); setName(''); setNewBrand(true); }}>Add brand</MenuItem>
    <MenuItem icon={<Settings className="h-4 w-4" />} onClick={() => { close(); nav('/settings/brands'); }}>Manage brands</MenuItem>
  </>);
  const accountMenu = (close: () => void) => (<>
    <MenuItem icon={<Plus className="h-4 w-4" />} onClick={() => { close(); setName(''); setNewBrand(true); }}>Add brand</MenuItem>
    <MenuItem icon={<Gift className="h-4 w-4" />} onClick={() => { close(); news.open(); }} hint={news.unseen ? <span className="block h-2 w-2 rounded-full bg-[#5b8def]" aria-label="New updates" /> : null}>What's new</MenuItem>
    <MenuItem icon={<Keyboard className="h-4 w-4" />} onClick={() => { close(); window.dispatchEvent(new CustomEvent('lb:shortcuts')); }}>Keyboard shortcuts</MenuItem>
    <MenuItem icon={<Settings className="h-4 w-4" />} onClick={() => { close(); nav(`/settings/general?from=${encodeURIComponent(loc.pathname)}`); }}>Settings</MenuItem>
  </>);
  const avatar = <span className="h-[29px] w-[29px] rounded-full bg-[#96636b] text-white text-[13px] font-semibold flex items-center justify-center shrink-0">L</span>;

  const modals = (<>
      <Modal open={news.isOpen} onClose={news.close} title="What's new">
        <div className="px-6 pb-6 space-y-5 max-h-[60vh] overflow-y-auto">
          {news.entries.map((e) => (
            <section key={e.id}>
              <div className="text-[12px] text-mute">{e.date}</div>
              <h3 className="text-[14.5px] font-semibold mt-0.5">{e.title}</h3>
              <ul className="mt-1.5 space-y-1 list-disc pl-5 text-[13.5px]">{e.items.map((t, i) => <li key={i}>{t}</li>)}</ul>
            </section>
          ))}
        </div>
      </Modal>
      <AddBrandDialog open={newBrand} onClose={() => setNewBrand(false)} />
      <Modal open={newProject} onClose={() => setNewProject(false)} title="New project">
        <form className="px-6 pb-6 space-y-3" onSubmit={async (e) => { e.preventDefault(); if (!name.trim()) return; const p = await api.post('/api/projects', { name: name.trim() }); await refresh(['projects']); setNewProject(false); nav(`/projects/${p.id}`); }}>
          <Input autoFocus placeholder="Project name" value={name} onChange={(e) => setName(e.target.value)} />
          <div className="flex justify-end gap-2"><Button type="button" variant="ghost" onClick={() => setNewProject(false)}>Cancel</Button><Button variant="primary" disabled={!name.trim()}>Create</Button></div>
        </form>
      </Modal>
      <Modal open={!!rename} onClose={() => setRename(null)} title="Rename chat">
        <form className="px-6 pb-6 space-y-3" onSubmit={async (e) => { e.preventDefault(); if (!rename) return; await api.patch(`/api/chats/${rename.id}`, { title: rename.title }); refresh(['chats']); setRename(null); }}>
          <Input autoFocus aria-label="Chat title" value={rename?.title || ''} onChange={(e) => setRename((r) => r && { ...r, title: e.target.value })} />
          <div className="flex justify-end gap-2"><Button type="button" variant="ghost" onClick={() => setRename(null)}>Cancel</Button><Button variant="primary">Save</Button></div>
        </form>
      </Modal>
  </>);

  if (collapsed) {
    const railLink = ({ isActive }: { isActive: boolean }) => cx('h-10 w-10 shrink-0 rounded-[10px] flex items-center justify-center hover:bg-hover', isActive && 'bg-hover');
    const link = ([to, I, l]: any) => <NavLink key={to} to={to} title={l} aria-label={l} end={to === '/chat'} className={railLink}><I className={ic} /></NavLink>;
    return (
      <aside className="h-full w-[60px] shrink-0 flex flex-col items-center py-3 bg-side" aria-label="Sidebar">
        <div className="flex-1 min-h-0 w-full overflow-y-auto [scrollbar-width:none] flex flex-col items-center gap-1">
          <button onClick={() => onCollapse(false)} className="h-10 w-10 shrink-0 rounded-[10px] hover:bg-hover flex items-center justify-center" aria-label="Expand sidebar"><PanelLeft className={ic} /></button>
          <Popover width={260} trigger={({ toggle }) => <button onClick={toggle} title={allBrands ? 'All Brands' : brand?.name || 'Add a brand'} aria-label={brandLabel} className="h-10 w-10 shrink-0 rounded-[10px] hover:bg-hover flex items-center justify-center">{brandMark}</button>}>{brandMenu}</Popover>
          <button onClick={onSearch} title="Search" aria-label="Search" className="h-10 w-10 shrink-0 rounded-[10px] hover:bg-hover flex items-center justify-center"><Search className={ic} /></button>
          {link(['/chat', SquarePen, 'New chat'])}
          {NAV.map((g) => (<div key={g.label} className="contents"><div className="h-px w-8 bg-line my-1 shrink-0" />{g.items.map(link)}</div>))}
          <div className="h-px w-8 bg-line my-1 shrink-0" />
          {BRAND_KIT.map(link)}
        </div>
        <Popover side="top" width={240} trigger={({ toggle }) => (
          <button onClick={toggle} title="Account and settings" aria-label="Open account menu" className="relative mt-1 h-10 w-10 shrink-0 rounded-[10px] hover:bg-hover flex items-center justify-center">
            {avatar}{news.unseen && <span className="absolute top-1.5 right-1.5 h-2 w-2 rounded-full bg-[#5b8def]" aria-label="New updates" />}
          </button>
        )}>{accountMenu}</Popover>
        {modals}
      </aside>
    );
  }

  return (
    <aside style={{ width }} className="h-full shrink-0 flex flex-col bg-side select-none" aria-label="Sidebar">
      <div className="flex items-center gap-1 px-4 pt-3 pb-2">
        <Popover width={260} trigger={({ toggle }) => (
          <button onClick={toggle} aria-label={brandLabel} className="flex items-center gap-2 h-8 max-w-[160px] rounded-[10px] bg-surface border border-ink/[0.07] shadow-[0_1px_2px_#0000000d] pl-1 pr-2 text-[13.5px] font-medium">
            {brandMark}
            <span className="truncate">{allBrands ? 'All Brands' : brand?.name || 'Add a brand'}</span>
            <ChevronsUpDown className="h-3.5 w-3.5 text-n-550 shrink-0" />
          </button>
        )}>{brandMenu}</Popover>
        <div className="ml-auto flex">
          <button onClick={onSearch} className="h-8 w-8 rounded-[9px] hover:bg-hover flex items-center justify-center" aria-label="Search"><Search className="h-[17px] w-[17px]" /></button>
          <button onClick={() => onCollapse(true)} className="h-8 w-8 rounded-[9px] hover:bg-hover flex items-center justify-center" aria-label="Collapse sidebar"><PanelLeft className="h-[17px] w-[17px]" /></button>
        </div>
      </div>

      <nav className="flex-1 overflow-y-auto px-2 pb-3">
        <NavLink to="/chat" end aria-label="New chat" className={({ isActive }) => cx('mx-1 mb-1 flex items-center gap-2.5 h-9 rounded-[10px] px-3 text-[14px] font-medium bg-surface border border-ink/[0.07] shadow-[0_1px_2px_#0000000d] hover:bg-hover transition-colors', isActive && loc.pathname === '/chat' && 'bg-hover')}>
          <SquarePen className="h-4 w-4" /><span className="flex-1">New chat</span><kbd className="text-[11.5px] font-sans text-mute">⌘⇧O</kbd>
        </NavLink>
        <div className="mx-1 pb-3 border-b border-line">
          {NAV.map((g) => (
            <div key={g.label} role="group" aria-label={g.label}>
              <GroupLabel>{g.label}</GroupLabel>
              <div className="space-y-0.5">
                {g.items.map(([to, I, l]) => <NavLink key={to} to={to} className={active}><span className="w-[18px] flex justify-center"><I className={ic} /></span>{l}</NavLink>)}
              </div>
            </div>
          ))}
          <div className="space-y-0.5 pt-3">
            <Disclosure id="personalize" icon={<Users className={ic} />} label="Brand kit">
              {BRAND_KIT.map(([to, I, l]) => <NavLink key={to} to={to} className={subActive}><I className="h-4 w-4" />{l}</NavLink>)}
            </Disclosure>
            <Disclosure id="projects" icon={<FolderClosed className={ic} />} label="Projects" extra={<button onClick={(e) => { e.stopPropagation(); setName(''); setNewProject(true); }} className="h-6 w-6 rounded-md hover:bg-n-250 flex items-center justify-center opacity-0 group-hover:opacity-100" aria-label="New project"><Plus className="h-3.5 w-3.5" /></button>}>
              {projects.length === 0 && <button onClick={() => { setName(''); setNewProject(true); }} className={cx(SUB, 'text-mute w-full')}><Plus className="h-4 w-4" />New project</button>}
              {projects.map((p) => <NavLink key={p.id} to={`/projects/${p.id}`} aria-label={`Open ${p.name} project`} className={subActive}><Folder className="h-4 w-4 shrink-0" /><span className="truncate">{p.name}</span></NavLink>)}
            </Disclosure>
          </div>
        </div>

        <RecentList chats={chats} onRename={setRename} />
      </nav>

      <div className="px-2 pb-2">
        <SetupCard onAddBrand={() => setNewBrand(true)} />
        <Popover side="top" width={240} trigger={({ toggle }) => (
          <button onClick={toggle} className="mt-1 w-full flex items-center gap-2.5 h-11 rounded-[10px] px-2 hover:bg-hover" aria-label="Open account menu">
            {avatar}
            <span className="text-[13.5px] truncate">Local workspace</span>
            {news.unseen && <span className="ml-auto h-2 w-2 rounded-full bg-[#5b8def]" aria-label="New updates" />}
          </button>
        )}>{accountMenu}</Popover>
      </div>
      {modals}
    </aside>
  );
}

function RecentList({ chats, onRename }: { chats: any[]; onRename: (r: { id: string; title: string }) => void }) {
  const [open, setOpen] = useState(true);
  const { refresh, projects } = useStore();
  const nav = useNavigate();
  const loc = useLocation();
  return (
    <div className="pt-3 mx-1">
      <button onClick={() => setOpen(!open)} className="px-3 h-7 text-[12.5px] font-medium text-mute hover:text-ink flex items-center gap-1" aria-label="Recent">Recent {open ? <ChevronDown className="h-3 w-3" /> : <ChevronRight className="h-3 w-3" />}</button>
      {open && <div className="space-y-0.5">
        {chats.length === 0 && <div className="px-3 py-2 text-[13px] text-mute">No chats yet</div>}
        {chats.map((c) => (
          <div key={c.id} className={cx('group relative flex items-center h-9 rounded-[10px] hover:bg-hover', loc.pathname === `/chat/${c.id}` && 'bg-hover')}>
            <NavLink to={`/chat/${c.id}`} className="flex-1 min-w-0 pl-3 pr-14 text-[14px] truncate flex items-center gap-2">
              {c.run_status === 'running' && <span className="h-1.5 w-1.5 rounded-full bg-blue-500 animate-pulse shrink-0" />}
              {c.pinned ? <Pin className="h-3 w-3 shrink-0 text-mute" /> : null}
              <BrandTag id={c.brand_id} compact />
              <span className="truncate">{c.title || 'New chat'}</span>
            </NavLink>
            <div className="absolute right-1 hidden group-hover:flex">
              <button onClick={async () => { await api.patch(`/api/chats/${c.id}`, { pinned: c.pinned ? 0 : 1 }); refresh(['chats']); }} className="h-7 w-7 rounded-md hover:bg-n-250 flex items-center justify-center" aria-label={`Pin ${c.title}`}><Pin className="h-3.5 w-3.5" /></button>
              <Popover align="end" width={210} trigger={({ toggle }) => <button onClick={toggle} className="h-7 w-7 rounded-md hover:bg-n-250 flex items-center justify-center" aria-label={`More for ${c.title}`}><MoreHorizontal className="h-4 w-4" /></button>}>
                {(close) => (<>
                  <MenuItem icon={<Pencil className="h-4 w-4" />} onClick={() => { close(); onRename({ id: c.id, title: c.title || '' }); }}>Rename</MenuItem>
                  <MenuItem icon={<Pin className="h-4 w-4" />} onClick={async () => { close(); await api.patch(`/api/chats/${c.id}`, { pinned: c.pinned ? 0 : 1 }); refresh(['chats']); }}>{c.pinned ? 'Unpin' : 'Pin'}</MenuItem>
                  {projects.length > 0 && <MenuLabel>Add to project</MenuLabel>}
                  {projects.map((p) => <MenuItem key={p.id} icon={<Folder className="h-4 w-4" />} onClick={async () => { close(); await api.patch(`/api/chats/${c.id}`, { project_id: p.id }); refresh(['chats', 'projects']); }}>{p.name}</MenuItem>)}
                  <MenuSep />
                  <MenuItem danger icon={<Trash2 className="h-4 w-4" />} onClick={async () => { close(); if (!confirm('Delete this chat?')) return; await api.del(`/api/chats/${c.id}`); refresh(['chats']); if (loc.pathname === `/chat/${c.id}`) nav('/chat'); }}>Delete</MenuItem>
                </>)}
              </Popover>
            </div>
          </div>
        ))}
      </div>}
    </div>
  );
}

/** "Getting started" card: the next steps for this brand, in order, each one short line saying what to do. */
function SetupCard({ onAddBrand }: { onAddBrand: () => void }) {
  const { brand, brands, allBrands, products, keys, on } = useStore();
  const [hidden, setHidden] = useState(() => localStorage.getItem('lb.setup.hidden') === '1');
  const [assets, setAssets] = useState(0);
  const [connected, setConnected] = useState(false);
  const [research, setResearch] = useState<string>('none');
  const nav = useNavigate();
  const loc = useLocation();
  const ref = useRef('');
  // Re-checked when the brand changes and when leaving Images or Connectors (where these steps get done).
  useEffect(() => {
    if (!brand) return;
    const key = `${brand.id}:${/^\/(images|connectors)/.test(loc.pathname) ? 'in' : 'out'}`;
    if (ref.current === key) return;
    ref.current = key;
    api.get('/api/assets?role=generated&limit=1').then((a: any[]) => setAssets(a.length)).catch(() => {});
    api.get<any>('/api/connectors').then((r) => setConnected((Array.isArray(r) ? r : r?.connectors || []).some((c: any) => c.connected || c.status === 'connected'))).catch(() => {});
  }, [brand, loc.pathname]);
  // Research status: loaded per brand, then kept live from its progress events.
  useEffect(() => {
    if (!brand) return;
    setResearch('none');
    api.get<any>(`/api/brands/${brand.id}/research`).then((r) => setResearch(r?.status || 'none')).catch(() => {});
    return on('notify', (d) => { if (d?.type === 'brand_research' && d.brand_id === brand.id && d.status) setResearch(d.status); });
  }, [brand, on]);
  // Shown from the very first run (no brand yet); hidden in All Brands, where steps are per brand.
  if (hidden || allBrands || (!brand && brands.length > 0)) return null;
  const researchLabel = research === 'done' ? 'Review the research'
    : research === 'running' || research === 'queued' ? 'Researching your brand'
    : research === 'failed' ? 'Run the research again'
    : 'Research your brand';
  const settings = (hash: string) => `/settings/general?from=${encodeURIComponent(loc.pathname)}#${hash}`;
  const steps = [
    { done: !!brand, label: 'Add your brand', to: '' },
    { done: research === 'done', label: researchLabel, to: '/research', busy: research === 'running' || research === 'queued' },
    { done: products.length > 0, label: 'Import your products', to: '/products' },
    { done: !!keys && keys.ai, label: 'Connect your AI service', to: settings('ai-service') },
    { done: !!keys && keys.media, label: 'Add an image or video key', to: settings('provider-keys') },
    { done: assets > 0, label: 'Make your first ad', to: '/images' },
    { done: connected, label: 'Connect a tool (optional)', to: '/connectors', optional: true },
  ];
  const required = steps.filter((s) => !s.optional);
  const n = required.filter((s) => s.done).length;
  if (n === required.length) return null;
  const go = (to: string) => (to ? nav(to) : onAddBrand());
  // While research runs, point at the next step after it; the research step stays in the list.
  const next = required.find((s) => !s.done && !s.busy) || required.find((s) => !s.done)!;
  return (
    <div className="mx-1 mb-1 rounded-xl border border-line bg-surface p-3 text-[13px] [&>span]:w-full">
      <Popover side="top" width={240} trigger={({ toggle }) => (
        <button onClick={toggle} className="w-full flex items-center gap-2 rounded-md"><Circle className="h-4 w-4 shrink-0" /><span className="font-semibold truncate">Getting started</span><span className="ml-auto shrink-0 text-mute tabular-nums">{n} of {required.length}</span></button>
      )}>
        {(close) => steps.map((s) => <MenuItem key={s.label} icon={s.done ? <Check className="h-4 w-4 text-green-600" /> : <Circle className="h-4 w-4" />} onClick={() => { close(); go(s.to); }}>{s.label}</MenuItem>)}
      </Popover>
      {/* Next step: one line, left-aligned, truncated if a label is ever too long (full text in the tooltip). */}
      <button onClick={() => go(next.to)} title={next.label} className="mt-2.5 w-full h-9 rounded-[10px] bg-pill text-ink hover:bg-n-250 font-medium flex items-center gap-2 pl-3 pr-2.5 text-left">
        <span className="flex-1 min-w-0 truncate">{next.label}</span><ArrowRight className="h-3.5 w-3.5 shrink-0" />
      </button>
      <button onClick={() => { localStorage.setItem('lb.setup.hidden', '1'); setHidden(true); }} className="mt-1 w-full h-8 rounded-md text-center text-mute hover:text-ink">Hide</button>
    </div>
  );
}

type ChangeEntry = { id: string; date: string; title: string; items: string[] };

/** "What's new": polls the latest entry; a dot shows until the list is opened (last seen id in localStorage). */
function useChangelog() {
  const [latest, setLatest] = useState<ChangeEntry | null>(null);
  const [entries, setEntries] = useState<ChangeEntry[]>([]);
  const [isOpen, setOpen] = useState(false);
  const [seen, setSeen] = useState(() => localStorage.getItem('lb:changelog-seen') || '');
  useEffect(() => { api.get<ChangeEntry | null>('/api/changelog/latest').then(setLatest).catch(() => {}); }, []);
  return {
    unseen: !!latest && latest.id !== seen,
    entries,
    isOpen,
    open: async () => {
      setOpen(true);
      try { setEntries(await api.get<ChangeEntry[]>('/api/changelog')); } catch { /* offline: keep empty */ }
      if (latest) { localStorage.setItem('lb:changelog-seen', latest.id); setSeen(latest.id); }
    },
    close: () => setOpen(false),
  };
}
