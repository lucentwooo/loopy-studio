// Right-side Workspace panel: files produced (Outputs) and attached (Uploads) in this chat. 640px, resizable.
import { useEffect, useRef, useState } from 'react';
import { Search, X, FolderOpen } from 'lucide-react';
import type { Asset } from '../../lib/api';
import { Segmented, cx } from '../ui';
import { Thumb, Lightbox } from './Messages';

export function Workspace({ outputs, uploads, onClose, working }: { outputs: Asset[]; uploads: Asset[]; onClose: () => void; working?: boolean }) {
  const [show, setShow] = useState<'all' | 'outputs' | 'uploads'>('all');
  const [width, setWidth] = useState(() => Number(localStorage.getItem('lb.workspace.w')) || 640);
  const [searching, setSearching] = useState(false);
  const [q, setQ] = useState('');
  const [box, setBox] = useState<number | null>(null);
  const drag = useRef<{ x: number; w: number } | null>(null);
  useEffect(() => { localStorage.setItem('lb.workspace.w', String(width)); }, [width]);
  useEffect(() => {
    const move = (e: MouseEvent) => { if (drag.current) setWidth(Math.max(360, Math.min(window.innerWidth - 520, drag.current.w + (drag.current.x - e.clientX)))); };
    const up = () => { drag.current = null; document.body.style.cursor = ''; };
    window.addEventListener('mousemove', move); window.addEventListener('mouseup', up);
    return () => { window.removeEventListener('mousemove', move); window.removeEventListener('mouseup', up); };
  }, []);
  let list = show === 'outputs' ? outputs : show === 'uploads' ? uploads : [...outputs, ...uploads];
  if (q.trim()) list = list.filter((a) => (a.title || '').toLowerCase().includes(q.toLowerCase()));
  return (
    <aside className="relative h-full shrink-0 border-l border-line bg-surface flex flex-col" style={{ width: Math.max(320, Math.min(width, window.innerWidth - 256 - 460)) }} aria-label="Workspace">
      <div role="separator" aria-label="Resize panel" aria-valuenow={width} onMouseDown={(e) => { drag.current = { x: e.clientX, w: width }; document.body.style.cursor = 'col-resize'; }} className="absolute left-[-3px] top-0 bottom-0 w-[6px] cursor-col-resize hover:bg-black/5 z-10" />
      <div className="flex items-center gap-2 px-5 h-[68px] shrink-0">
        <h2 className="text-[16px] font-semibold">Workspace</h2>
        {working && <span className="text-xs text-mute shimmer-text font-medium">Working</span>}
        <div className="ml-auto flex items-center gap-1">
          <button onClick={() => { setSearching(!searching); setQ(''); }} className={cx('h-8 w-8 rounded-lg flex items-center justify-center hover:bg-n-100', searching && 'bg-n-100')} aria-label="Search"><Search className="h-4 w-4" /></button>
          <button onClick={onClose} className="h-8 w-8 rounded-lg flex items-center justify-center hover:bg-n-100" aria-label="Close"><X className="h-4 w-4" /></button>
        </div>
      </div>
      <div className="px-5 pb-3 flex items-center gap-3">
        <Segmented size="sm" value={show} onChange={setShow} options={[{ value: 'all', label: 'All' }, { value: 'outputs', label: 'Outputs' }, { value: 'uploads', label: 'Uploads' }]} />
        {searching && <input autoFocus value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search files" className="flex-1 h-8 rounded-lg bg-pill px-3 text-sm outline-none" />}
      </div>
      <div className="flex-1 overflow-y-auto px-5 pb-6">
        {list.length === 0 ? (
          <div className="h-full flex flex-col items-center justify-center text-center text-mute">
            <FolderOpen className="h-8 w-8 mb-3 text-n-400" />
            <div className="text-[15px] font-semibold text-ink">{show === 'uploads' ? 'No uploads yet' : 'No outputs yet'}</div>
            <div className="text-sm mt-1 max-w-[260px]">Images, videos and files from this chat show up here.</div>
          </div>
        ) : (
          <div className="grid grid-cols-[repeat(auto-fill,minmax(150px,1fr))] gap-2.5">
            {list.map((a, i) => (
              <div key={a.id} className="min-w-0">
                <Thumb a={a} size="w-full aspect-square" onClick={() => setBox(i)} />
                <div className="mt-1 text-[12px] text-mute truncate">{a.title || a.kind}</div>
              </div>
            ))}
          </div>
        )}
      </div>
      {box !== null && <Lightbox items={list} index={box} onClose={() => setBox(null)} onIndex={setBox} />}
    </aside>
  );
}
