// /research: the brand research doc (who buys, pains, objections, offers, customer quotes, competitors), each item
// with its source link, plus status while it runs and a Re-run button.
import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { FileSearch, RefreshCw, ExternalLink, AlertCircle, Quote } from 'lucide-react';
import { api, BrandResearch as Research, BrandResearchDoc, ResearchItem } from '../lib/api';
import { useStore, useLive } from '../lib/store';
import { Button, Card, Empty, PageHeader, Spinner, LINK, cx, timeAgo } from '../components/ui';
import { PickBrandPrompt } from '../components/brand';

const RERUN_CONFIRM = 'Run brand research again? Loopy reads your website, imports up to 8 new products and runs 3 web searches with your AI service. No images or videos are made.';

type Section = { key: keyof BrandResearchDoc; title: string; main: string; sub?: string; subLabel?: string; empty?: string };
const SECTIONS: Section[] = [
  { key: 'audience', title: 'Who buys', main: 'who', sub: 'evidence' },
  { key: 'pains', title: 'Pains', main: 'pain', sub: 'evidence' },
  { key: 'desires', title: 'What they want', main: 'desire', sub: 'evidence' },
  { key: 'objections', title: 'Objections and answers', main: 'objection', sub: 'answer', subLabel: 'Answer', empty: 'No sourced answer yet' },
  { key: 'proof', title: 'Proof', main: 'claim' },
  { key: 'offers', title: 'Offers', main: 'offer' },
  { key: 'insights', title: 'Angles to test', main: 'insight', sub: 'why', subLabel: 'Why' },
];

export default function BrandResearch() {
  const { brand, allBrands, toast } = useStore();
  const [data, setData] = useState<Research | null>(null);
  const [busy, setBusy] = useState(false);
  const load = useCallback(() => {
    if (!brand) return;
    api.get<Research>(`/api/brands/${brand.id}/research`).then(setData).catch((e) => toast(e.message, 'error'));
  }, [brand, toast]);
  useEffect(() => { setData(null); load(); }, [load]);
  useLive(['notify'], load, [load]);

  if (allBrands || !brand) return <div className="p-6 md:p-10"><PickBrandPrompt what="see its research" /></div>;

  const run = async (ask: boolean) => {
    if (ask && !confirm(RERUN_CONFIRM)) return;
    setBusy(true);
    try { setData(await api.post<Research>(`/api/brands/${brand.id}/research`)); } catch (e: any) { toast(e.message, 'error'); } finally { setBusy(false); }
  };
  const running = data?.status === 'queued' || data?.status === 'running';
  const doc = data?.doc || null;

  return (
    <div className="h-full overflow-y-auto">
      <PageHeader icon={<FileSearch className="h-5 w-5" />} title="Brand research" sub={brand.website ? brand.website.replace(/^https?:\/\//, '') : 'No website on file'}>
        {data && data.status !== 'none' && <Button size="sm" icon={<RefreshCw className="h-4 w-4" />} loading={busy} disabled={running} onClick={() => run(true)}>Re-run research</Button>}
      </PageHeader>

      <div className="px-4 md:px-10 pb-10 space-y-4 max-w-[980px]">
        {!data ? <div className="py-16 flex justify-center text-mute"><Spinner className="h-5 w-5" /></div> : <>
          <StatusBar data={data} />

          {data.status === 'none' && (
            <Empty icon={<FileSearch className="h-5 w-5" />} title="No research yet"
              action={<Button variant="primary" loading={busy} onClick={() => run(false)}>Run research</Button>}>
              {brand.website
                ? 'Loopy reads your website, imports up to 8 products and searches the web for what customers say. It uses your AI service; no images or videos are made.'
                : <>Research uses your product details only. For a fuller read, add your website in <Link to="/settings/brands" className={LINK}>Settings &gt; Brands</Link>.</>}
            </Empty>
          )}

          {doc && <ResearchDoc doc={doc} hasWebsite={!!brand.website} />}
        </>}
      </div>
    </div>
  );
}

function StatusBar({ data }: { data: Research }) {
  if (data.status === 'queued' || data.status === 'running') {
    return (
      <Card className="p-4 flex items-start gap-3" role="status">
        <Spinner className="h-4 w-4 mt-0.5 shrink-0" />
        <div className="min-w-0">
          <div className="text-[14px] font-medium">{data.progress || 'Starting'}</div>
          <div className="text-[13px] text-mute">Research takes a few minutes. You can leave this page; it keeps going.{data.doc ? ' The last research stays below until the new one is ready.' : ''}</div>
        </div>
      </Card>
    );
  }
  if (data.status === 'failed') {
    const needsAi = /AI service/i.test(data.error || '');
    return (
      <Card className="p-4 flex items-start gap-3 border-red-200" role="alert">
        <AlertCircle className="h-4 w-4 mt-0.5 shrink-0 text-red-600" />
        <div className="min-w-0 text-[13.5px]">
          <div className="font-medium">Research did not finish</div>
          <div className="text-mute">{data.error || 'Something went wrong.'}</div>
          {needsAi && <Link to="/settings/general?from=/research#ai-service" className={cx(LINK, 'mt-1 inline-block')}>Connect your AI service</Link>}
        </div>
      </Card>
    );
  }
  return null;
}

function Source({ src }: { src?: string | null }) {
  if (!src) return null;
  if (src === 'product page') return <Link to="/products" className="inline-flex items-center gap-1 text-[12px] text-mute hover:text-ink hover:underline">Product page</Link>;
  let label = src;
  try { const u = new URL(src); label = u.hostname.replace(/^www\./, '') + (u.pathname.length > 1 ? u.pathname : ''); } catch { /* keep as is */ }
  return (
    <a href={src} target="_blank" rel="noreferrer" title={src} aria-label={`Source: ${label} (opens in a new tab)`} className="inline-flex max-w-full items-center gap-1 text-[12px] text-mute hover:text-ink hover:underline">
      <ExternalLink className="h-3 w-3 shrink-0" /><span className="truncate">{label}</span>
    </a>
  );
}

function Block({ title, count, children }: { title: string; count?: number; children: React.ReactNode }) {
  return (
    <Card className="p-4 md:p-5">
      <h2 className="text-[14.5px] font-semibold">{title}{count !== undefined && <span className="ml-1.5 font-normal text-mute tabular-nums">{count}</span>}</h2>
      <div className="mt-2.5">{children}</div>
    </Card>
  );
}

function Items({ items, s }: { items: ResearchItem[]; s: Section }) {
  return (
    <ul className="space-y-2.5">
      {items.map((it, i) => (
        <li key={i} className="text-[13.5px]">
          <div>{it[s.main]}</div>
          {s.sub && (it[s.sub] || s.empty) && <div className="text-[13px] text-n-700">{s.subLabel && <span className="font-medium">{s.subLabel}: </span>}{it[s.sub] || <span className="text-mute">{s.empty}</span>}</div>}
          <Source src={it.source} />
        </li>
      ))}
    </ul>
  );
}

function ResearchDoc({ doc, hasWebsite }: { doc: BrandResearchDoc; hasWebsite: boolean }) {
  const quotes = doc.customer_language || [];
  const competitors = doc.competitors || [];
  const colors = doc.brand?.colors || [];
  return (
    <>
      <Block title="Summary">
        <p className="text-[14px] leading-relaxed">{doc.summary || 'Not enough sourced material for a summary yet.'}</p>
        <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-[12.5px] text-mute">
          {doc.generated_at && <span>Researched {timeAgo(doc.generated_at)}</span>}
          {doc.mode === 'products' && <span>From your product details only</span>}
          {!!doc.catalogue?.imported && <span>{doc.catalogue.imported} product{doc.catalogue.imported === 1 ? '' : 's'} imported</span>}
          {colors.length > 0 && <span className="inline-flex items-center gap-1">Site colours {colors.map((c) => <span key={c} title={c} className="h-3.5 w-3.5 rounded-full border border-line" style={{ background: c }} />)}</span>}
        </div>
      </Block>

      {quotes.length > 0 && (
        <Block title="Customer language" count={quotes.length}>
          <p className="-mt-1 mb-2.5 text-[12.5px] text-mute">Word for word from the source. Use these in hooks and copy as written.</p>
          <ul className="space-y-3">
            {quotes.map((q, i) => (
              <li key={i} className="flex gap-2.5">
                <Quote className="h-3.5 w-3.5 mt-1 shrink-0 text-mute" />
                <div className="min-w-0"><div className="text-[13.5px]">{q.quote}</div><Source src={q.source} /></div>
              </li>
            ))}
          </ul>
        </Block>
      )}

      {SECTIONS.map((s) => {
        const items = (doc[s.key] as ResearchItem[]) || [];
        return items.length ? <Block key={s.key} title={s.title} count={items.length}><Items items={items} s={s} /></Block> : null;
      })}

      {competitors.length > 0 && (
        <Block title="Competitors" count={competitors.length}>
          <ul className="space-y-2.5">
            {competitors.map((c, i) => (
              <li key={i} className="text-[13.5px]">
                <div className="font-medium">{c.url ? <a href={c.url} target="_blank" rel="noreferrer" className="hover:underline">{c.name}</a> : c.name}</div>
                {c.how_they_sell && <div className="text-[13px] text-n-700">{c.how_they_sell}</div>}
                <Source src={c.source} />
              </li>
            ))}
          </ul>
        </Block>
      )}

      <Block title="Not verified">
        {doc.gaps?.length ? <ul className="list-disc pl-5 space-y-1 text-[13.5px]">{doc.gaps.map((g, i) => <li key={i}>{g}</li>)}</ul> : <p className="text-[13.5px] text-mute">Nothing flagged.</p>}
        {!hasWebsite && <p className="mt-2 text-[13px]">Add your website in <Link to="/settings/brands" className={LINK}>Settings &gt; Brands</Link>, then re-run for reviews, offers and competitors.</p>}
      </Block>

      {!!doc.sources?.length && (
        <Block title="Sources read" count={doc.sources.length}>
          <ul className="space-y-1">{doc.sources.map((s) => <li key={s.url}><Source src={s.url} /></li>)}</ul>
        </Block>
      )}
    </>
  );
}
