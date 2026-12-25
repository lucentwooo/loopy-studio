// Fact dialog (spec 2.1): heading, Summary, Details lines ("Cleared lines are removed when you close"), Add Line, Close.
import { useEffect, useRef, useState } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import { Button, Input, Modal } from '../ui';
import { Fact, factParts, makeFact } from './shared';

export function FactDialog({ fact, open, onClose, onSave, onDelete }: { fact: Fact | null; open: boolean; onClose: () => void; onSave: (f: Fact) => void; onDelete?: () => void }) {
  const [label, setLabel] = useState('');
  const [summary, setSummary] = useState('');
  const [lines, setLines] = useState<string[]>([]);
  const box = useRef<HTMLDivElement>(null);
  const isNew = !fact;
  useEffect(() => {
    if (!open) return;
    const p = fact ? factParts(fact) : { summary: '', lines: [] };
    setLabel(fact?.label || ''); setSummary(p.summary); setLines(p.lines.length ? p.lines : ['']);
  }, [open, fact]);

  const close = () => {
    const l = label.trim();
    if (l && (summary.trim() || lines.some((x) => x.trim()))) {
      const next = makeFact(l, summary, lines, fact?.source || 'manual');
      const changed = !fact || JSON.stringify([fact.label, factParts(fact).summary, factParts(fact).lines]) !== JSON.stringify([next.label, next.summary, next.lines]);
      if (changed) onSave(next);
    }
    onClose();
  };
  const addLine = () => { setLines((ls) => [...ls, '']); setTimeout(() => { const ins = box.current?.querySelectorAll('input'); (ins?.[ins.length - 1] as HTMLInputElement | undefined)?.focus(); }, 0); };

  return (
    <Modal open={open} onClose={close} title={isNew ? 'New fact' : label || 'Fact'}>
      <div className="px-6 pb-6 space-y-4">
        {isNew && <div><div className="mb-1.5 text-[13px] font-medium">Name</div><Input autoFocus value={label} onChange={(e) => setLabel(e.target.value)} placeholder="e.g. Materials, Bundles, Guarantee" /></div>}
        <div>
          <div className="mb-1.5 text-[13px] font-medium">Summary</div>
          <Input value={summary} onChange={(e) => setSummary(e.target.value)} placeholder="One line Loopy can quote" aria-label={`${label} summary`} />
        </div>
        <div>
          <div className="mb-1.5 text-[13px] font-medium">Details</div>
          <div className="space-y-2" ref={box}>
            {lines.map((l, i) => (
              <Input key={i} value={l} aria-label={`${label} line ${i + 1}`} placeholder="Cleared lines are removed when you close"
                onChange={(e) => setLines((ls) => ls.map((x, j) => (j === i ? e.target.value : x)))}
                onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); addLine(); } }} />
            ))}
          </div>
          <button onClick={addLine} className="mt-2 inline-flex items-center gap-1.5 text-[13px] font-medium text-n-750 hover:underline"><Plus className="h-3.5 w-3.5" />Add line</button>
        </div>
        {fact?.source && <div className="text-[12px] text-mute">Source: {fact.source}</div>}
        <div className="flex items-center justify-between pt-1">
          {onDelete && !isNew ? <Button variant="ghost" size="sm" className="text-red-600" icon={<Trash2 className="h-4 w-4" />} onClick={() => { onDelete(); onClose(); }}>Delete fact</Button> : <span />}
          <Button variant="primary" onClick={close}>Close</Button>
        </div>
      </div>
    </Modal>
  );
}
