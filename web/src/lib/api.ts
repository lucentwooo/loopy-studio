// API client. Every request carries the current brand id.
export type Json = any;

let brandId: string | null = localStorage.getItem('lb.brand');
export const getBrandId = () => brandId;
export function setBrandId(id: string | null) { brandId = id; if (id) localStorage.setItem('lb.brand', id); else localStorage.removeItem('lb.brand'); }
/** Brand id sentinel for "All Brands": list endpoints show every brand; creating needs a real brand. */
export const ALL_BRANDS = 'all';
export const isAllBrands = () => brandId === ALL_BRANDS;

async function req<T = Json>(method: string, path: string, body?: unknown, init: RequestInit = {}): Promise<T> {
  const headers: Record<string, string> = { ...(brandId ? { 'x-brand-id': brandId } : {}), ...(init.headers as any) };
  let payload: BodyInit | undefined;
  if (body instanceof Blob || body instanceof ArrayBuffer) payload = body as any;
  else if (body !== undefined) { headers['Content-Type'] = 'application/json'; payload = JSON.stringify(body); }
  const r = await fetch(path, { ...init, method, headers, body: payload });
  if (!r.ok) {
    let msg = r.statusText;
    try { const j = await r.json(); msg = j.error || msg; } catch { /* not json */ }
    throw new Error(msg);
  }
  if (r.status === 204) return undefined as T;
  const ct = r.headers.get('content-type') || '';
  return (ct.includes('application/json') ? r.json() : r.text()) as Promise<T>;
}

export const api = {
  get: <T = Json>(p: string) => req<T>('GET', p),
  post: <T = Json>(p: string, b?: unknown) => req<T>('POST', p, b ?? {}),
  put: <T = Json>(p: string, b?: unknown) => req<T>('PUT', p, b ?? {}),
  patch: <T = Json>(p: string, b?: unknown) => req<T>('PATCH', p, b ?? {}),
  del: <T = Json>(p: string) => req<T>('DELETE', p),
  /** Uploads a File as an asset. Returns the asset row. */
  upload: (file: File, extra: Record<string, string> = {}) => {
    const q = new URLSearchParams({ filename: file.name, ...extra });
    return req<Asset>('POST', `/api/assets?${q}`, file, { headers: { 'Content-Type': file.type || 'application/octet-stream' } });
  },
  /** POSTs JSON and downloads the binary response as a file. */
  download: async (p: string, body: unknown, filename: string) => {
    const r = await fetch(p, { method: 'POST', headers: { 'Content-Type': 'application/json', ...(brandId ? { 'x-brand-id': brandId } : {}) }, body: JSON.stringify(body) });
    if (!r.ok) throw new Error((await r.json().catch(() => ({}))).error || r.statusText);
    const blob = await r.blob();
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = filename; a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 4000);
  },
};

/**
 * Subscribes to an SSE stream. Returns an unsubscribe function. A browser allows six connections to one address, so a
 * tab nobody has looked at for a while gives its one back. `onResume` runs when it reconnects, to catch up on what it missed.
 */
export function stream(path: string, handlers: Record<string, (data: any, seq?: number) => void>, onResume: () => void) {
  let es: EventSource | null = null;
  let timer: any;
  const open = () => {
    es = new EventSource(path);
    for (const [type, h] of Object.entries(handlers)) es.addEventListener(type, (e: MessageEvent) => h(JSON.parse(e.data), e.lastEventId ? Number(e.lastEventId) : undefined));
  };
  const close = () => { clearTimeout(timer); es?.close(); es = null; };
  const wake = () => { clearTimeout(timer); if (!es) { open(); onResume(); } };
  const seen = () => { if (document.hidden) { clearTimeout(timer); timer = setTimeout(close, 20000); } else wake(); };
  const back = (e: PageTransitionEvent) => { if (e.persisted) wake(); };
  open();
  if (document.hidden) seen();
  document.addEventListener('visibilitychange', seen);
  window.addEventListener('pagehide', close);
  window.addEventListener('pageshow', back);
  return () => { close(); document.removeEventListener('visibilitychange', seen); window.removeEventListener('pagehide', close); window.removeEventListener('pageshow', back); };
}

export function downloadUrl(url: string, filename: string) {
  const a = document.createElement('a'); a.href = url; a.download = filename; document.body.appendChild(a); a.click(); a.remove();
}

export const slug = (s: string) => (s || 'file').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 60);

// Shared types
export type Brand = { id: string; name: string; website?: string; description?: string; voice?: string; audience?: string; colors?: string[]; rules?: string[]; logo_url?: string };
/** Brand research (GET /api/brands/:id/research). Every list item carries a source URL or "product page". */
export type ResearchItem = { source: string; [field: string]: string | null };
export type BrandResearchDoc = {
  summary: string; gaps: string[]; mode?: 'website' | 'products'; generated_at?: string;
  audience: ResearchItem[]; pains: ResearchItem[]; desires: ResearchItem[]; objections: ResearchItem[]; proof: ResearchItem[];
  offers: ResearchItem[]; competitors: ResearchItem[]; customer_language: ResearchItem[]; insights: ResearchItem[];
  brand?: { description?: string | null; logo_url?: string | null; colors?: string[] };
  catalogue?: { found: number; imported: number };
  sources?: { url: string; kind: string; title: string }[];
};
export type BrandResearch = { brand_id: string; status: 'none' | 'queued' | 'running' | 'done' | 'failed'; doc: BrandResearchDoc | null; progress?: string | null; error?: string | null; updated_at?: string };
export type Asset = { id: string; kind: 'image' | 'video' | 'audio' | 'file'; role?: string; url: string; path: string; mime?: string; width?: number; height?: number; duration?: number; title?: string; prompt?: string; meta?: any; saved?: number; job_id?: string; parent_id?: string; product_id?: string; project_id?: string; brand_id?: string; created_at: string };
export type Product = { id: string; brand_id: string; name: string; handle?: string; url?: string; description?: string; price?: string; facts?: { label: string; value: string; source?: string }[]; benefits?: string[]; variants?: string[]; reviews?: { text: string; rating?: number; source?: string }[]; hero_asset_id?: string; hero?: Asset | null; status: string; error?: string; created_at: string };
export type Project = { id: string; brand_id: string; name: string; product_id?: string; chats?: number; assets?: number; created_at: string };
export type Job = { id: string; kind: string; model: string; status: 'queued' | 'running' | 'succeeded' | 'failed' | 'cancelled'; input: any; output?: any; error?: string; est_cost_usd?: number; batch_id?: string; created_at: string; updated_at: string };
export type Chat = { id: string; brand_id?: string; project_id?: string; title?: string; pinned?: number; run_status?: string; created_at: string; updated_at: string };
export type ModelInfo = { id: string; label: string; short?: string; default?: boolean; desc?: string; min?: number; max?: number; refs?: number; kind: string; voices?: { id: string; name: string; desc: string }[] };
export type PickerTool = { name: string; label: string; description: string; options?: any };
