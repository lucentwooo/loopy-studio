// Product files: spec sheets, ingredient lists, brand guides, review exports attached to a product.
// Stored as assets with role "product-file" and the product id.
import { useCallback, useEffect, useRef, useState } from 'react';
import { FileText, Download, Trash2, Upload, X } from 'lucide-react';
import { api, Asset, downloadUrl } from '../../lib/api';
import { useStore } from '../../lib/store';
import { Button, Modal, Spinner, timeAgo } from '../ui';

export const PRODUCT_FILE_ROLE = 'product-file';

export function useProductFiles(productId: string) {
  const [files, setFiles] = useState<Asset[] | null>(null);
  const load = useCallback(() => api.get<Asset[]>(`/api/assets?product_id=${productId}&role=${PRODUCT_FILE_ROLE}`).then(setFiles).catch(() => setFiles([])), [productId]);
  useEffect(() => { load(); }, [load]);
  return { files, load };
}

export function FilesDialog({ open, onClose, productId, name, files, onChange }: { open: boolean; onClose: () => void; productId: string; name: string; files: Asset[] | null; onChange: () => void }) {
  const { toast } = useStore();
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(0);
  const upload = async (list: FileList | null) => {
    if (!list?.length) return;
    setBusy(list.length);
    try {
      for (const f of Array.from(list)) { await api.upload(f, { role: PRODUCT_FILE_ROLE, product_id: productId, title: f.name }); setBusy((n) => n - 1); }
      onChange();
    } catch (e: any) { toast(e.message, 'error'); } finally { setBusy(0); if (input.current) input.current.value = ''; }
  };
  const remove = async (a: Asset) => { if (!confirm(`Delete ${a.title || 'this file'}?`)) return; await api.del(`/api/assets/${a.id}`).catch((e) => toast(e.message, 'error')); onChange(); };
  return (
    <Modal open={open} onClose={onClose} title={`Files for ${name}`}>
      <div className="px-6 pb-6">
        <p className="text-[13px] text-n-700 mb-3">Spec sheets, ingredient lists, lab results, brand guides. Keep the source documents for this product in one place.</p>
        <input ref={input} type="file" multiple hidden accept=".pdf,.txt,.md,.csv,.doc,.docx,.xlsx,.json,image/*" onChange={(e) => upload(e.target.files)} />
        <div
          onDragOver={(e) => e.preventDefault()}
          onDrop={(e) => { e.preventDefault(); upload(e.dataTransfer.files); }}
          className="rounded-xl border border-dashed border-n-300 p-4 flex items-center gap-3 text-sm text-mute"
        >
          <Upload className="h-4 w-4" />Drop files here or
          <Button size="sm" onClick={() => input.current?.click()} loading={busy > 0}>Choose files</Button>
        </div>
        <div className="mt-3 max-h-[46vh] overflow-y-auto">
          {files === null ? <div className="py-6 flex justify-center"><Spinner className="h-4 w-4 text-mute" /></div>
            : !files.length ? <div className="py-6 text-center text-sm text-mute">No files yet.</div>
            : (
              <ul className="divide-y divide-line rounded-xl border border-line">
                {files.map((f) => (
                  <li key={f.id} className="flex items-center gap-3 px-3 py-2.5">
                    <FileText className="h-4 w-4 text-n-700 shrink-0" />
                    <a href={f.url} target="_blank" rel="noreferrer" className="flex-1 min-w-0 text-sm truncate hover:underline">{f.title || f.path.split('/').pop()}</a>
                    <span className="text-[12px] text-mute shrink-0">{timeAgo(f.created_at)}</span>
                    <button aria-label={`Download ${f.title || 'file'}`} onClick={() => downloadUrl(f.url, f.title || 'file')} className="h-7 w-7 rounded-md hover:bg-n-100 flex items-center justify-center"><Download className="h-3.5 w-3.5" /></button>
                    <button aria-label={`Delete ${f.title || 'file'}`} onClick={() => remove(f)} className="h-7 w-7 rounded-md hover:bg-n-100 flex items-center justify-center"><Trash2 className="h-3.5 w-3.5" /></button>
                  </li>
                ))}
              </ul>
            )}
        </div>
        <div className="mt-4 flex justify-end"><Button variant="ghost" icon={<X className="h-4 w-4" />} onClick={onClose}>Close</Button></div>
      </div>
    </Modal>
  );
}
