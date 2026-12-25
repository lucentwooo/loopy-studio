import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Outlet, useLocation, useNavigate } from 'react-router-dom';
import { Search, MessageSquare, Package, Image as ImageIcon, AppWindow, SquareSlash } from 'lucide-react';
import { Sidebar } from './Sidebar';
import { useStore } from '../lib/store';
import { api } from '../lib/api';
import { Modal, Toasts } from './ui';
import { AddBrandCard, AllBrandsBar, PickBrandPrompt } from './brand';

// Pages that only make sense for one brand (its ad account, its skills). All Brands shows a brand picker there.
const ONE_BRAND_ONLY: [RegExp, string][] = [[/^\/launch/, 'launch ads'], [/^\/insights/, 'see its ad performance'], [/^\/skills/, 'see its skills']];
// Default tab title per route ("Page | Loopy Studio"); pages with a better name (a chat, a product) set their own.
const TITLES: [RegExp, string][] = [[/^\/chat/, 'Chat'], [/^\/products/, 'Products'], [/^\/connectors/, 'Connectors'], [/^\/schedule/, 'Schedule'], [/^\/snippets/, 'Snippets'], [/^\/skills/, 'Skills'], [/^\/pages/, 'Landing pages'], [/^\/images/, 'Images'], [/^\/videos/, 'Videos'], [/^\/director/, 'Director'], [/^\/launch/, 'Launch'], [/^\/insights/, 'Ad Insights'], [/^\/projects/, 'Project']];
const PHONE = '(max-width: 767px)';

/** True below 768px. */
export function useIsPhone() {
  const [phone, setPhone] = useState(() => window.matchMedia(PHONE).matches);
  useEffect(() => {
    const m = window.matchMedia(PHONE);
    const f = () => setPhone(m.matches);
    m.addEventListener('change', f);
    return () => m.removeEventListener('change', f);
  }, []);
  return phone;
}

export function Layout() {
  const [width, setWidth] = useState(() => Number(localStorage.getItem('lb.sidebar.w')) || 256);
  const [collapsed, setCollapsed] = useState(() => localStorage.getItem('lb.sidebar.c') === '1');
  const [search, setSearch] = useState(false);
  const [shortcuts, setShortcuts] = useState(false);
  const { toasts, allBrands, brand, loaded } = useStore();
  const loc = useLocation();
  // First run: nothing but chat (which has its own card) and connectors works without a brand.
  const needsBrand = loaded && !allBrands && !brand && !/^\/(chat|connectors)/.test(loc.pathname);
  const oneBrandOnly = allBrands ? ONE_BRAND_ONLY.find(([rx]) => rx.test(loc.pathname)) : undefined;
  const nav = useNavigate();
  const dragging = useRef(false);
  // Phone: the sidebar stays a narrow rail; expanding slides the full sidebar in over the page.
  const phone = useIsPhone();
  const [drawer, setDrawer] = useState(false);
  useEffect(() => { setDrawer(false); }, [loc.pathname, phone]);
  // Layout effects run before the pages' own effects, so a page title set by the page wins.
  useLayoutEffect(() => { const t = TITLES.find(([rx]) => rx.test(loc.pathname)); document.title = t ? `${t[1]} | Loopy Studio` : 'Loopy Studio'; }, [loc.pathname]);

  useEffect(() => { localStorage.setItem('lb.sidebar.w', String(width)); }, [width]);
  useEffect(() => { localStorage.setItem('lb.sidebar.c', collapsed ? '1' : '0'); }, [collapsed]);
  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      const mod = e.metaKey || e.ctrlKey;
      if (mod && e.key.toLowerCase() === 'k') { e.preventDefault(); setSearch(true); }
      else if (mod && e.shiftKey && e.key.toLowerCase() === 'o') { e.preventDefault(); nav('/chat'); }
      else if (mod && e.key === '.') { e.preventDefault(); if (window.matchMedia(PHONE).matches) setDrawer((d) => !d); else setCollapsed((c) => !c); }
      else if (mod && e.key === '/') { e.preventDefault(); setShortcuts(true); }
    };
    const s = () => setShortcuts(true);
    window.addEventListener('keydown', k);
    window.addEventListener('lb:shortcuts', s);
    return () => { window.removeEventListener('keydown', k); window.removeEventListener('lb:shortcuts', s); };
  }, [nav]);
  useEffect(() => {
    const move = (e: MouseEvent) => { if (dragging.current) setWidth(Math.max(200, Math.min(420, e.clientX))); };
    const up = () => { dragging.current = false; document.body.style.cursor = ''; };
    window.addEventListener('mousemove', move); window.addEventListener('mouseup', up);
    return () => { window.removeEventListener('mousemove', move); window.removeEventListener('mouseup', up); };
  }, []);

  return (
    <div className="h-full flex bg-side overflow-hidden">
      <Sidebar width={width} collapsed={phone || collapsed} onCollapse={(c) => (phone ? setDrawer(!c) : setCollapsed(c))} onSearch={() => setSearch(true)} />
      {phone && drawer && (
        <div className="fixed inset-0 z-50 flex">
          <div className="absolute inset-0 bg-black/30" onClick={() => setDrawer(false)} aria-hidden />
          <div className="relative h-full shadow-pop animate-[slidein_.18s_ease-out]" role="dialog" aria-modal="true" aria-label="Menu">
            <Sidebar width={Math.min(300, window.innerWidth - 48)} collapsed={false} onCollapse={(c) => { if (c) setDrawer(false); }} onSearch={() => { setDrawer(false); setSearch(true); }} />
          </div>
        </div>
      )}
      {!collapsed && !phone && <div role="separator" aria-label="Resize sidebar" aria-valuenow={width} onMouseDown={() => { dragging.current = true; document.body.style.cursor = 'col-resize'; }} className="w-1 -ml-1 cursor-col-resize hover:bg-black/5 z-10" />}
      <main className="flex-1 min-w-0 h-full bg-surface rounded-l-[14px] max-md:rounded-l-[12px] overflow-hidden relative shadow-[-1px_0_0_#0000000a] dark:shadow-[-1px_0_0_#ffffff10] flex flex-col">
        <AllBrandsBar />
        {/* Keyed by brand scope so every page reloads its lists when the brand (or All Brands) changes. */}
        <div key={allBrands ? 'all' : brand?.id || 'none'} className="flex-1 min-h-0 relative">
          {needsBrand ? <div className="h-full flex items-center justify-center p-6"><AddBrandCard className="max-w-[560px] w-full" /></div> : oneBrandOnly ? <div className="h-full flex items-center justify-center p-6"><PickBrandPrompt what={oneBrandOnly[1]} className="max-w-[520px] w-full" /></div> : <Outlet />}
        </div>
      </main>
      <SearchPalette open={search} onClose={() => setSearch(false)} />
      <Modal open={shortcuts} onClose={() => setShortcuts(false)} title="Keyboard shortcuts">
        <div className="px-6 pb-6 text-sm divide-y divide-line">
          {[['Search', '⌘ K'], ['New chat', '⌘ ⇧ O'], ['Toggle sidebar', '⌘ .'], ['Send message', 'Enter'], ['New line', '⇧ Enter'], ['Mention a product or project', '@'], ['Insert a snippet', '/'], ['Stop the reply', 'Esc'], ['Shortcuts', '⌘ /']].map(([a, b]) => (
            <div key={a} className="flex justify-between py-2.5"><span>{a}</span><kbd className="rounded-md bg-pill px-2 py-0.5 text-xs font-medium">{b}</kbd></div>
          ))}
        </div>
      </Modal>
      <Toasts toasts={toasts} />
    </div>
  );
}

function SearchPalette({ open, onClose }: { open: boolean; onClose: () => void }) {
  const [q, setQ] = useState('');
  const [res, setRes] = useState<any>(null);
  const [sel, setSel] = useState(0);
  const { allBrands } = useStore();
  const nav = useNavigate();
  const loc = useLocation();
  useEffect(() => { if (!open) { setQ(''); setRes(null); } }, [open]);
  useEffect(() => { onClose(); /* close on navigation */ // eslint-disable-next-line
  }, [loc.pathname]);
  useEffect(() => {
    if (!q.trim()) { setRes(null); return; }
    const t = setTimeout(() => api.get(`/api/search?q=${encodeURIComponent(q)}`).then(setRes).catch(() => {}), 150);
    return () => clearTimeout(t);
  }, [q]);
  const items: { icon: any; label: string; sub?: string; to: string }[] = res ? [
    ...res.chats.map((c: any) => ({ icon: MessageSquare, label: c.title || 'Chat', sub: 'Chat', to: `/chat/${c.id}` })),
    ...res.products.map((p: any) => ({ icon: Package, label: p.name, sub: 'Product', to: `/products/${p.id}` })),
    ...res.assets.map((a: any) => ({ icon: ImageIcon, label: a.title || 'Untitled', sub: a.kind === 'video' ? 'Video' : 'Image', to: a.kind === 'video' ? `/videos?open=${a.id}` : `/images?open=${a.id}` })),
    ...res.pages.map((p: any) => ({ icon: AppWindow, label: p.title, sub: 'Page', to: `/pages/${p.id}` })),
    ...res.snippets.map((s: any) => ({ icon: SquareSlash, label: s.title, sub: 'Snippet', to: `/snippets?open=${s.id}` })),
  ] : [];
  useEffect(() => setSel(0), [res]);
  return (
    <Modal open={open} onClose={onClose} className="!rounded-2xl" label="Search">
      <div className="flex items-center gap-3 px-4 h-14 border-b border-line">
        <Search className="h-5 w-5 text-mute" />
        <input autoFocus value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search chats, products, ads, pages…" className="flex-1 outline-none text-[15px]"
          onKeyDown={(e) => { if (e.key === 'ArrowDown') { e.preventDefault(); setSel((s) => Math.min(s + 1, items.length - 1)); } if (e.key === 'ArrowUp') { e.preventDefault(); setSel((s) => Math.max(0, s - 1)); } if (e.key === 'Enter' && items[sel]) { nav(items[sel].to); onClose(); } }} />
      </div>
      <div className="max-h-[50vh] overflow-y-auto p-2">
        {!q && <div className="p-6 text-center text-sm text-mute">Type to search everything in {allBrands ? 'every brand' : 'this brand'}.</div>}
        {q && res && items.length === 0 && <div className="p-6 text-center text-sm text-mute">No results for “{q}”.</div>}
        {items.map((it, i) => (
          <button key={i} onMouseEnter={() => setSel(i)} onClick={() => { nav(it.to); onClose(); }} className={`w-full flex items-center gap-3 rounded-[10px] px-3 py-2.5 text-left text-sm ${i === sel ? 'bg-n-100' : ''}`}>
            <it.icon className="h-4 w-4 text-mute" /><span className="flex-1 truncate">{it.label}</span><span className="text-xs text-mute">{it.sub}</span>
          </button>
        ))}
      </div>
    </Modal>
  );
}
