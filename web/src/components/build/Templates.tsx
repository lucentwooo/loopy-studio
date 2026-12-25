// Build → Templates gallery: page templates with live scaled previews, and funnel chains.
import { useState } from 'react';
import { ArrowRight, Check, Eye, ShoppingCart, Plus } from 'lucide-react';
import { Modal, Segmented, cx } from '../ui';
import { ScaledFrame, Template, FunnelTemplate, Kind } from './shared';

export function TemplatesSection({ templates, funnels, kinds, tab, onTab, selectedTemplate, selectedFunnel, onPickTemplate, onPickFunnel }: {
  templates: Template[]; funnels: FunnelTemplate[]; kinds: Kind[]; tab: 'pages' | 'funnels'; onTab: (t: 'pages' | 'funnels') => void;
  selectedTemplate: string | null; selectedFunnel: string | null; onPickTemplate: (id: string) => void; onPickFunnel: (id: string) => void;
}) {
  const [kind, setKind] = useState('all');
  const [preview, setPreview] = useState<Template | null>(null);
  const shown = kind === 'all' ? templates : templates.filter((t) => (t.category || t.kind) === kind);
  const byKind = (k: string) => templates.find((t) => t.kind === k && t.kind_default) || templates.find((t) => t.kind === k);
  return (
    <section className="mt-14">
      <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
        <h2 className="text-[19px] font-semibold tracking-[-0.01em]">Templates</h2>
        <div role="radiogroup" aria-label="Show pages or funnels"><Segmented value={tab} onChange={onTab} options={[{ value: 'pages', label: 'Pages' }, { value: 'funnels', label: 'Funnels' }]} /></div>
      </div>

      {tab === 'pages' ? (
        <>
          <div className="flex flex-wrap gap-2 mb-5" role="group" aria-label="Page type">
            {[{ id: 'all', label: 'All' }, ...kinds].map((k) => (
              <button key={k.id} aria-pressed={kind === k.id} onClick={() => setKind(k.id)} className={cx('h-8 rounded-full px-3.5 text-[13px] font-medium transition-colors', kind === k.id ? 'bg-btn text-on-btn' : 'bg-pill text-n-800 hover:bg-n-250')}>{k.label}</button>
            ))}
          </div>
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {shown.map((t) => {
              const on = selectedTemplate === t.id;
              return (
                <div key={t.id} className="group">
                  <button onClick={() => onPickTemplate(t.id)} aria-pressed={on} className={cx('relative block w-full rounded-[18px] overflow-hidden border bg-n-50 text-left transition-all', on ? 'border-ink ring-2 ring-ink' : 'border-line hover:shadow-composer')}>
                    <ScaledFrame src={`/api/pages/templates/${t.id}/preview`} className="aspect-[4/3]" title={t.name} />
                    <span className={cx('absolute top-3 right-3 h-7 w-7 rounded-full flex items-center justify-center transition-opacity', on ? 'bg-btn text-on-btn opacity-100' : 'bg-surface/90 shadow opacity-0 group-hover:opacity-100')}>{on ? <Check className="h-4 w-4" /> : <Plus className="h-4 w-4" />}</span>
                  </button>
                  <div className="mt-2.5 flex items-start gap-2 px-0.5">
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2"><span className="text-[14.5px] font-semibold truncate">{t.name}</span><span className="shrink-0 rounded-full bg-pill px-2 py-0.5 text-[11px] font-medium text-n-700">{t.category_label || t.kind_label}</span></div>
                      <p className="text-[13px] text-mute leading-snug mt-0.5 line-clamp-2">{t.description}</p>
                    </div>
                    <button onClick={() => setPreview(t)} className="shrink-0 h-8 w-8 rounded-full hover:bg-pill flex items-center justify-center text-n-700" aria-label={`Preview ${t.name}`}><Eye className="h-4 w-4" /></button>
                  </div>
                </div>
              );
            })}
          </div>
        </>
      ) : (
        <div className="grid md:grid-cols-2 gap-4">
          {funnels.map((f) => {
            const on = selectedFunnel === f.id;
            return (
              <button key={f.id} onClick={() => onPickFunnel(f.id)} aria-pressed={on} className={cx('rounded-[18px] border p-4 text-left transition-all bg-surface', on ? 'border-ink ring-2 ring-ink' : 'border-line hover:shadow-composer')}>
                <div className="flex items-center gap-2 h-[118px]">
                  {f.steps.length ? f.steps.map((k, i) => {
                    const t = byKind(k);
                    return (
                      <div key={i} className="flex items-center gap-2 flex-1 min-w-0 h-full">
                        <div className="flex-1 min-w-0 h-full rounded-xl overflow-hidden border border-line bg-n-50">{t && <ScaledFrame src={`/api/pages/templates/${t.id}/preview`} frameWidth={1100} className="h-full" />}</div>
                        <ArrowRight className="h-4 w-4 text-n-500 shrink-0" />
                      </div>
                    );
                  }) : (
                    <div className="flex-1 h-full rounded-xl border-2 border-dashed border-n-300 flex items-center justify-center text-mute gap-2 text-[13px]"><Plus className="h-4 w-4" />Pick your steps</div>
                  )}
                  {f.steps.length > 0 && <div className="w-[70px] h-full rounded-xl bg-[#eef6ee] border border-[#d4e8d4] flex flex-col items-center justify-center text-[#17663a] gap-1 shrink-0"><ShoppingCart className="h-5 w-5" /><span className="text-[10.5px] font-semibold text-center leading-tight">Shopify<br />Checkout</span></div>}
                </div>
                <div className="mt-3 flex items-center gap-2">
                  <div className="min-w-0 flex-1">
                    <div className="text-[14.5px] font-semibold">{f.steps.length ? f.chain.join(' → ') : f.name}</div>
                    <div className="text-[13px] text-mute italic">{f.tagline}</div>
                  </div>
                  {on && <span className="h-6 w-6 rounded-full bg-btn text-on-btn flex items-center justify-center"><Check className="h-3.5 w-3.5" /></span>}
                </div>
              </button>
            );
          })}
        </div>
      )}

      <Modal open={!!preview} onClose={() => setPreview(null)} wide title={preview?.name}>
        {preview && (
          <div className="px-6 pb-6">
            <p className="text-sm text-mute mb-3">{preview.description}</p>
            <div className="rounded-xl overflow-hidden border border-line h-[70vh]"><iframe title={preview.name} src={`/api/pages/templates/${preview.id}/preview`} className="w-full h-full border-0" /></div>
            <div className="mt-4 flex justify-end">
              <button onClick={() => { onPickTemplate(preview.id); setPreview(null); }} className="h-9 px-4 rounded-[10px] bg-btn text-on-btn text-sm font-medium">Use this template</button>
            </div>
          </div>
        )}
      </Modal>
    </section>
  );
}
