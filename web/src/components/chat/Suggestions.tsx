// Three suggestion rows under the empty-state composer, built from the brand's products and projects.
import { useMemo } from 'react';
import { ArrowUpRight, Package, Folder } from 'lucide-react';
import type { Product, Project } from '../../lib/api';
import type { Mention } from './types';

type Sugg = { verb: string; mention?: Mention & { thumb?: string }; task: string; desc: string; plain?: string };

const PRODUCT_T: ((n: string) => Omit<Sugg, 'mention'>)[] = [
  () => ({ verb: 'Write', task: 'hooks from reviews.', desc: 'Turn customer language into 10 scroll-stopping ad hooks.' }),
  () => ({ verb: 'Find', task: 'ad angles.', desc: 'Mine reviews, Reddit and competitor ads for untested angles.' }),
  () => ({ verb: 'Research', task: 'price sensitivity and positioning.', desc: 'Understand how buyers judge value against competitors.' }),
  () => ({ verb: 'Create', task: 'social proof asset library.', desc: 'Build reusable testimonial and result formats for ads and emails.' }),
  () => ({ verb: 'Draft', task: 'UGC video scripts.', desc: 'Three 30-second scripts with hooks, beats and CTAs.' }),
  () => ({ verb: 'Map', task: 'objections and answers.', desc: 'List the top buying objections and the proof that handles each.' }),
];
const PROJECT_T: ((n: string) => Omit<Sugg, 'mention'>)[] = [
  () => ({ verb: 'Outline', task: 'content calendar.', desc: 'Plan the messaging cadence and topics for the first 30 days.' }),
  () => ({ verb: 'Analyze', task: 'funnel drop-off points.', desc: 'Identify where prospects abandon the conversion path.' }),
  () => ({ verb: 'Audit', task: 'landing page copy.', desc: 'Ensure headlines and CTAs match customer search intent.' }),
  () => ({ verb: 'Plan', task: 'launch creative tests.', desc: 'Pick the first angles, formats and budgets to test.' }),
];
const GENERIC: Sugg[] = [
  { verb: 'Research', task: 'competitor positioning in my category.', desc: 'Understand how rivals frame their products and where gaps exist.', plain: 'Research competitor positioning in my category. Understand how rivals frame their products and where gaps exist.' },
  { verb: 'Review', task: 'my landing page for conversion.', desc: 'Get a grade, the biggest issues and an A/B test roadmap.', plain: 'Review my landing page for conversion: ' },
  { verb: 'Find', task: 'trending short-form formats in my niche.', desc: 'See which TikTok and Reels hooks are working right now.', plain: 'Find trending short-form formats and hooks in my niche.' },
];

const pick = <T,>(arr: T[], n: number, seed: number) => { const a = arr.slice(); const out: T[] = []; let s = seed; while (a.length && out.length < n) { s = (s * 9301 + 49297) % 233280; out.push(a.splice(Math.floor((s / 233280) * a.length), 1)[0]); } return out; };

export function buildSuggestions(products: Product[], projects: Project[], seed: number): Sugg[] {
  const out: Sugg[] = [];
  const pool: Sugg[] = [];
  for (const p of products.slice(0, 4)) for (const t of PRODUCT_T) pool.push({ ...t(p.name), mention: { type: 'product', id: p.id, name: p.name, thumb: p.hero?.url } });
  for (const p of projects.slice(0, 3)) for (const t of PROJECT_T) pool.push({ ...t(p.name), mention: { type: 'project', id: p.id, name: p.name } });
  out.push(...pick(pool, 3, seed));
  for (const g of GENERIC) if (out.length < 3) out.push(g);
  return out;
}

export function suggestionText(s: Sugg) {
  return s.plain || `${s.verb} ${s.mention ? `@${s.mention.name} ` : ''}${s.task} ${s.desc}`;
}

export function Suggestions({ products, projects, onPick }: { products: Product[]; projects: Project[]; onPick: (text: string, mentions: Mention[]) => void }) {
  const seed = useMemo(() => Math.floor(Math.random() * 100000), []);
  const list = useMemo(() => buildSuggestions(products, projects, seed), [products, projects, seed]);
  return (
    <div className="w-[564px] max-w-full mx-auto mt-[30px] flex flex-col">
      {list.map((s, i) => (
        <button key={i} onClick={() => onPick(suggestionText(s), s.mention ? [{ type: s.mention.type, id: s.mention.id, name: s.mention.name }] : [])} className="group h-[38px] flex items-center gap-2 rounded-xl px-2.5 text-left text-[14px] hover:bg-n-50 min-w-0">
          <ArrowUpRight className="h-4 w-4 text-n-500 shrink-0" />
          <span className="truncate min-w-0">
            <span>{s.verb} </span>
            {s.mention && (
              <span className="inline-flex items-center gap-1 align-middle rounded-full bg-chip pl-1 pr-2 h-[22px] text-[13px] font-medium mr-1 max-w-[180px]">
                {s.mention.thumb ? <img src={s.mention.thumb} className="h-4 w-4 rounded-full object-cover" alt="" /> : s.mention.type === 'product' ? <Package className="h-3.5 w-3.5 ml-0.5" /> : <Folder className="h-3.5 w-3.5 ml-0.5" />}
                <span className="truncate">{s.mention.name}</span>
              </span>
            )}
            <b className="font-semibold">{s.task}</b> <span className="text-mute">{s.desc}</span>
          </span>
        </button>
      ))}
    </div>
  );
}
