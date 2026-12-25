// Static ad "why this ad" + compliance UI: the badge on gallery tiles and the viewer sections
// (on-image copy, brief/angle, buyer proof, compliance result with rewrites and a re-check).
import React, { useState } from 'react';
import { ShieldCheck, ShieldAlert, ShieldX, ChevronDown, Quote, RefreshCw } from 'lucide-react';
import { Spinner, cx } from '../ui';

export type ComplianceStatus = 'pass' | 'review' | 'fail';
export type ComplianceIssue = { field: string; rule: string; severity: 'fail' | 'review' | 'warn'; text?: string; message?: string };
export type Compliance = {
  status: ComplianceStatus; checked_at?: string; summary?: string; rounds?: number; issues?: ComplianceIssue[];
  llm?: { ok: boolean | null; issues?: { field: string; rule: string; note: string }[]; fixed?: boolean; error?: string } | null;
  rewrites?: { round: number; field: string; from: string; to: string }[];
};
export type ProofQuote = { id: string; text: string; theme?: string | null; rating?: number | null; source?: string };
export type StaticBrief = {
  layout?: string; layout_label?: string; awareness?: string; who?: string; moment?: string; angle?: string; cause?: string; doubt?: string;
  not_said?: string; theme_title?: string; proof_count?: string; hook_source?: { quote_id?: string; words?: string } | null; headline_category?: string; reference?: string; why?: string;
};

const LOOK: Record<ComplianceStatus, { label: string; cls: string; icon: React.ReactNode }> = {
  pass: { label: 'Compliant', cls: 'bg-[#e7f6ec] text-[#13693a]', icon: <ShieldCheck className="h-3.5 w-3.5" /> },
  review: { label: 'Needs sign-off', cls: 'bg-[#fff4dc] text-[#8a5a00]', icon: <ShieldAlert className="h-3.5 w-3.5" /> },
  fail: { label: 'Fails rules', cls: 'bg-[#fde8e8] text-[#a11d1d]', icon: <ShieldX className="h-3.5 w-3.5" /> },
};
const FIELD: Record<string, string> = { headline: 'Headline', subhead: 'Subhead', footer: 'Footer bar', cta: 'CTA', primary_text: 'Primary text', meta_headline: 'Meta headline', description: 'Description', 'quote.text': 'Quote' };
const fieldName = (f: string) => FIELD[f] || f.replace(/\[(\d+)\]/, (_, i) => ` ${Number(i) + 1}`).replace(/^badges/, 'Pill').replace(/^items/, 'Item').replace(/^panels/, 'Panel').replace('.caption', ' caption').replace('.label', ' label');

export function ComplianceBadge({ status, compact }: { status: ComplianceStatus; compact?: boolean }) {
  const l = LOOK[status] || LOOK.review;
  return (
    <span title={`Compliance: ${l.label}`} className={cx('inline-flex items-center gap-1 rounded-full font-medium', compact ? 'h-6 px-2 text-[11px] shadow-sm dark:!bg-neutral-900/85' : 'h-7 px-2.5 text-[12px]', l.cls)}>
      {l.icon}{l.label}
    </span>
  );
}

function Section({ title, children, right, defaultOpen = true }: { title: string; children: React.ReactNode; right?: React.ReactNode; defaultOpen?: boolean }) {
  const [open, setOpen] = useState(defaultOpen);
  return (
    <section className="mt-5">
      <div className="flex items-center gap-2">
        <button onClick={() => setOpen((o) => !o)} aria-expanded={open} className="flex items-center gap-1 text-[13px] font-semibold">
          <ChevronDown className={cx('h-3.5 w-3.5 transition-transform', !open && '-rotate-90')} />{title}
        </button>
        <div className="ml-auto">{right}</div>
      </div>
      {open && <div className="mt-2">{children}</div>}
    </section>
  );
}

/** On-image copy as rendered (headline, subhead, pills, items, panels, footer, quote). */
export function OnImageCopy({ concept }: { concept: any }) {
  if (!concept) return null;
  const rows: [string, React.ReactNode][] = [];
  if (concept.quote?.text) rows.push(['Quote', <>“{concept.quote.text}”</>]);
  else if (concept.headline) rows.push(['Headline', <span className="font-semibold">{concept.headline}</span>]);
  if (concept.subhead) rows.push(['Subhead', concept.subhead]);
  if (concept.badges?.length) rows.push(['Pills', concept.badges.join(' · ')]);
  if (concept.items?.length) rows.push(['Items', concept.items.join(' · ')]);
  (concept.panels || []).forEach((p: any, i: number) => rows.push([i === 0 ? 'Panel 1' : 'Panel 2', [p.label, p.caption].filter(Boolean).join(': ')]));
  if (concept.footer) rows.push(['Footer bar', concept.footer]);
  if (!rows.length) return null;
  return (
    <Section title="On the image">
      <dl className="grid grid-cols-[84px_1fr] gap-y-1.5 text-[13px]">
        {rows.map(([k, v], i) => <div key={i} className="contents"><dt className="text-mute">{k}</dt><dd className="min-w-0">{v}</dd></div>)}
      </dl>
    </Section>
  );
}

export function WhyThisAd({ brief, layoutLabel }: { brief?: StaticBrief | null; layoutLabel?: string }) {
  if (!brief || !(brief.angle || brief.why)) return null;
  const rows: [string, string | undefined][] = [
    ['Angle', brief.angle], ['Who', brief.who], ['Moment', brief.moment], ['Cause', brief.cause], ['Doubt', brief.doubt],
    ['Left out', brief.not_said], ['Awareness', brief.awareness], ['Layout', layoutLabel || brief.layout_label || brief.layout], ['Hook from', brief.hook_source?.words ? `“${brief.hook_source.words}”${brief.hook_source.quote_id ? ` (${brief.hook_source.quote_id})` : ''}` : undefined],
  ];
  return (
    <Section title="Why this ad">
      {brief.why && <p className="rounded-[12px] bg-n-75 px-3 py-2 text-[13px] leading-[1.5]">{brief.why}</p>}
      <dl className="mt-2 grid grid-cols-[84px_1fr] gap-y-1.5 text-[13px]">
        {rows.filter(([, v]) => v).map(([k, v]) => <div key={k} className="contents"><dt className="text-mute">{k}</dt><dd className="min-w-0 leading-[1.45]">{v}</dd></div>)}
      </dl>
    </Section>
  );
}

export function ProofList({ proof, count }: { proof?: ProofQuote[] | null; count?: string }) {
  if (!proof?.length && !count) return null;
  return (
    <Section title={`Proof${proof?.length ? ` (${proof.length})` : ''}`}>
      {count && <div className="mb-2 text-[12.5px] font-medium">{count}</div>}
      <ul className="space-y-2">
        {(proof || []).map((q) => (
          <li key={q.id} className="rounded-[12px] bg-n-75 px-3 py-2">
            <div className="flex gap-1.5 text-[13px] leading-[1.45]"><Quote className="mt-0.5 h-3.5 w-3.5 shrink-0 text-mute" /><span>{q.text}</span></div>
            <div className="mt-1 text-[11.5px] text-mute">{q.id}{q.rating ? ` · ${q.rating}★` : ''}{q.theme ? ` · ${q.theme}` : ''} · buyer review, no name shown</div>
          </li>
        ))}
      </ul>
    </Section>
  );
}

export function ComplianceSection({ compliance, onRecheck }: { compliance?: Compliance | null; onRecheck?: () => Promise<void> }) {
  const [busy, setBusy] = useState(false);
  if (!compliance) return null;
  const blocking = (compliance.issues || []).filter((i) => i.severity !== 'warn');
  const warns = (compliance.issues || []).filter((i) => i.severity === 'warn');
  const llmNotes = (compliance.llm?.issues || []).filter((i) => i.note);
  return (
    <Section title="Compliance" right={
      <div className="flex items-center gap-1.5">
        <ComplianceBadge status={compliance.status} />
        {onRecheck && (
          <button aria-label="Re-check compliance" title="Re-check the current copy" disabled={busy} onClick={async () => { setBusy(true); try { await onRecheck(); } finally { setBusy(false); } }}
            className="h-7 w-7 rounded-full hover:bg-black/5 flex items-center justify-center text-n-700">{busy ? <Spinner className="h-3.5 w-3.5" /> : <RefreshCw className="h-3.5 w-3.5" />}</button>
        )}
      </div>
    }>
      {compliance.summary && <p className="text-[12.5px] text-n-750">{compliance.summary}</p>}
      {blocking.length > 0 && (
        <ul className="mt-2 space-y-1.5">
          {blocking.map((i, k) => (
            <li key={k} className={cx('rounded-[10px] px-2.5 py-1.5 text-[12.5px]', i.severity === 'fail' ? 'bg-[#fde8e8]' : 'bg-[#fff4dc]')}>
              <span className="font-medium">{fieldName(i.field)}:</span> {i.message}{i.text ? <span className="text-mute"> “{i.text}”</span> : null}
            </li>
          ))}
        </ul>
      )}
      {compliance.rewrites?.length ? (
        <details className="mt-2 text-[12.5px]">
          <summary className="cursor-pointer text-n-750">{compliance.rewrites.length} line{compliance.rewrites.length === 1 ? '' : 's'} rewritten before rendering</summary>
          <ul className="mt-1.5 space-y-1.5">
            {compliance.rewrites.map((r, k) => (
              <li key={k} className="rounded-[10px] bg-n-75 px-2.5 py-1.5">
                <div className="font-medium">{fieldName(r.field)} (round {r.round})</div>
                <div className="text-mute line-through">{r.from}</div>
                <div>{r.to}</div>
              </li>
            ))}
          </ul>
        </details>
      ) : null}
      {llmNotes.length > 0 && (
        <details className="mt-2 text-[12.5px]">
          <summary className="cursor-pointer text-n-750">Compliance review notes ({llmNotes.length})</summary>
          <ul className="mt-1.5 list-disc pl-4 space-y-1">{llmNotes.map((n, k) => <li key={k}><span className="font-medium">{fieldName(n.field)}</span>: {n.note}</li>)}</ul>
        </details>
      )}
      {warns.length > 0 && <div className="mt-2 text-[12px] text-mute">Style notes: {warns.map((w) => `${fieldName(w.field)} ${w.message?.toLowerCase()}`).join('; ')}</div>}
      {compliance.checked_at && <div className="mt-1.5 text-[11.5px] text-mute">Checked {new Date(compliance.checked_at).toLocaleString()}</div>}
    </Section>
  );
}
