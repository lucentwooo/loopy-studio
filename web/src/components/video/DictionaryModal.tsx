// "Dictionary": word replacements and pronunciations used when transcribing and captioning.
import { useEffect, useState } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import { api } from '../../lib/api';
import { useStore } from '../../lib/store';
import { Modal, Button, Input } from '../ui';

type Entry = { from: string; to: string };

export function DictionaryModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { toast } = useStore();
  const [rows, setRows] = useState<Entry[]>([]);
  const [saving, setSaving] = useState(false);
  useEffect(() => {
    if (!open) return;
    api.get<Record<string, any>>('/api/settings').then((s) => setRows(Array.isArray(s.dictionary) && s.dictionary.length ? s.dictionary : [{ from: '', to: '' }])).catch(() => setRows([{ from: '', to: '' }]));
  }, [open]);
  const set = (i: number, p: Partial<Entry>) => setRows((r) => r.map((x, k) => (k === i ? { ...x, ...p } : x)));
  const save = async () => {
    setSaving(true);
    try { await api.put('/api/settings/dictionary', { value: rows.filter((r) => r.from.trim()).map((r) => ({ from: r.from.trim(), to: r.to.trim() })) }); toast('Dictionary saved'); onClose(); }
    catch (e: any) { toast(e.message, 'error'); } finally { setSaving(false); }
  };
  return (
    <Modal open={open} onClose={onClose} title="Dictionary">
      <div className="px-6 pb-6">
        <p className="text-sm text-mute mb-4">Fix how words are spelled in transcripts and captions, e.g. brand names Whisper mishears ("north wind" → "Northwind", "eye phone" → "iPhone").</p>
        <div className="grid grid-cols-[1fr_1fr_36px] gap-2 text-[12px] font-medium text-mute mb-1.5"><span>Heard as</span><span>Write as</span><span /></div>
        <div className="space-y-2 max-h-[50vh] overflow-y-auto">
          {rows.map((r, i) => (
            <div key={i} className="grid grid-cols-[1fr_1fr_36px] gap-2">
              <Input aria-label="Heard as" value={r.from} onChange={(e) => set(i, { from: e.target.value })} placeholder="north wind" />
              <Input aria-label="Write as" value={r.to} onChange={(e) => set(i, { to: e.target.value })} placeholder="Northwind" />
              <button aria-label="Remove" onClick={() => setRows((x) => x.filter((_, k) => k !== i))} className="h-10 w-9 rounded-[10px] hover:bg-pill flex items-center justify-center text-mute"><Trash2 className="h-4 w-4" /></button>
            </div>
          ))}
        </div>
        <div className="mt-3 flex items-center justify-between">
          <Button variant="ghost" size="sm" icon={<Plus className="h-4 w-4" />} onClick={() => setRows((r) => [...r, { from: '', to: '' }])}>Add word</Button>
          <div className="flex gap-2"><Button variant="grey" onClick={onClose}>Cancel</Button><Button variant="primary" loading={saving} onClick={save}>Save</Button></div>
        </div>
      </div>
    </Modal>
  );
}
