// App-wide state: brands, current brand, products, projects, chats, catalog, live events.
import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { api, setBrandId, getBrandId, stream, ALL_BRANDS, Brand, Product, Project, Chat, ModelInfo, PickerTool } from './api';

type Catalog = { image: ModelInfo[]; video: ModelInfo[]; tts: ModelInfo[]; tools: PickerTool[]; chatModel: string };
type Store = {
  brands: Brand[]; brand: Brand | null; products: Product[]; projects: Project[]; chats: Chat[]; catalog: Catalog | null;
  /** "All Brands" mode: lists span every brand (items carry brand_id); brand is null; creating asks for a brand. */
  allBrands: boolean; brandName: (id?: string | null) => string;
  switchBrand: (id: string) => void; refresh: (what?: ('brands' | 'products' | 'projects' | 'chats')[]) => Promise<void>;
  /** Which provider keys the server has (null until loaded). Never the key values. */
  keys: Keys | null; refreshKeys: () => Promise<void>;
  /** True once the brand list has loaded at least once (so "no brand yet" is real, not loading). */
  loaded: boolean;
  on: (type: string, fn: (data: any) => void) => () => void;
  toast: (msg: string, kind?: 'info' | 'error') => void; toasts: { id: number; msg: string; kind: string }[];
};
/** `ai`: a chat service is ready (Claude Code, Codex or an OpenRouter key). */
export type Keys = { ai: boolean; openrouter: boolean; kie: boolean; revana: boolean; media: boolean };
const Ctx = createContext<Store>(null as any);
export const useStore = () => useContext(Ctx);

export function StoreProvider({ children }: { children: React.ReactNode }) {
  const [brands, setBrands] = useState<Brand[]>([]);
  const [brand, setBrand] = useState<Brand | null>(null);
  const [allBrands, setAllBrands] = useState(() => getBrandId() === ALL_BRANDS);
  const [products, setProducts] = useState<Product[]>([]);
  const [projects, setProjects] = useState<Project[]>([]);
  const [chats, setChats] = useState<Chat[]>([]);
  const [catalog, setCatalog] = useState<Catalog | null>(null);
  const [keys, setKeys] = useState<Keys | null>(null);
  const [loaded, setLoaded] = useState(false);
  // Latest brand list, so switchBrand right after refresh(['brands']) (e.g. Add Brand) sees the new brand.
  const brandsRef = useRef<Brand[]>([]);
  const [toasts, setToasts] = useState<{ id: number; msg: string; kind: string }[]>([]);
  const listeners = useRef(new Map<string, Set<(d: any) => void>>());

  const toast = useCallback((msg: string, kind: 'info' | 'error' = 'info') => {
    const id = Date.now() + Math.random();
    setToasts((t) => [...t, { id, msg, kind }]);
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), kind === 'error' ? 7000 : 4000);
  }, []);

  const refresh = useCallback(async (what: ('brands' | 'products' | 'projects' | 'chats')[] = ['brands', 'products', 'projects', 'chats']) => {
    if (what.includes('brands')) {
      const bs = await api.get<Brand[]>('/api/brands');
      brandsRef.current = bs;
      setBrands(bs);
      const all = getBrandId() === ALL_BRANDS && bs.length > 0;
      const cur = all ? null : bs.find((b) => b.id === getBrandId()) || bs[0] || null;
      setBrandId(all ? ALL_BRANDS : cur?.id || null);
      setBrand(cur);
      setAllBrands(all);
      setLoaded(true);
    }
    if (!getBrandId()) return;
    await Promise.all([
      what.includes('products') && api.get<Product[]>('/api/products').then(setProducts),
      what.includes('projects') && api.get<Project[]>('/api/projects').then(setProjects),
      what.includes('chats') && api.get<Chat[]>('/api/chats').then(setChats),
    ]);
  }, []);

  const switchBrand = useCallback((id: string) => {
    setBrandId(id);
    setAllBrands(id === ALL_BRANDS);
    const found = brandsRef.current.find((b) => b.id === id) || null;
    setBrand(found);
    setProducts([]); setProjects([]); setChats([]);
    // A brand we have not listed yet (made elsewhere): reload the list too.
    refresh(found || id === ALL_BRANDS ? ['products', 'projects', 'chats'] : undefined);
  }, [refresh]);

  const refreshKeys = useCallback(async () => {
    try { const g = await api.get<{ keys: Keys }>('/api/workspace/general'); setKeys(g.keys); } catch { /* server down: keep last */ }
  }, []);

  const on = useCallback((type: string, fn: (d: any) => void) => {
    if (!listeners.current.has(type)) listeners.current.set(type, new Set());
    listeners.current.get(type)!.add(fn);
    return () => { listeners.current.get(type)?.delete(fn); };
  }, []);

  useEffect(() => {
    refresh();
    refreshKeys();
    api.get<Catalog>('/api/catalog').then(setCatalog).catch(() => {});
    const emit = (type: string) => (d: any) => listeners.current.get(type)?.forEach((f) => f(d));
    let chatTimer: any;
    const unsub = stream('/api/events', {
      job: emit('job'), asset: emit('asset'), page: emit('page'),
      chat: (d) => { emit('chat')(d); clearTimeout(chatTimer); chatTimer = setTimeout(() => refresh(['chats']), 300); },
      notify: (d) => { emit('notify')(d); if (d.type === 'product') refresh(['products']); if (d.type === 'brand_research' && (d.status === 'done' || d.status === 'failed')) refresh(['brands']); if (d.message) toast(d.message, d.level || 'info'); },
    }, () => { refresh(); emit('resume')({}); });
    return unsub;
  }, [refresh, refreshKeys, toast]);

  const brandName = useCallback((id?: string | null) => brands.find((b) => b.id === id)?.name || (id ? 'Unknown brand' : 'No brand'), [brands]);

  return <Ctx.Provider value={{ brands, brand, allBrands, brandName, products, projects, chats, catalog, switchBrand, refresh, on, toast, toasts, keys, refreshKeys, loaded }}>{children}</Ctx.Provider>;
}

/** Re-runs `load` when any of the given live event types fire (debounced). */
export function useLive(types: string[], load: () => void, deps: any[] = []) {
  const { on } = useStore();
  useEffect(() => {
    let t: any;
    const offs = [...types, 'resume'].map((ty) => on(ty, () => { clearTimeout(t); t = setTimeout(load, 250); }));
    return () => { offs.forEach((o) => o()); clearTimeout(t); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);
}
