// /settings/:section: full-screen settings with its own left nav (replaces the app sidebar).
import { useEffect } from 'react';
import { Link, Navigate, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { ArrowLeft, SlidersHorizontal, Gauge, Building2, Brain, Code2, Archive, ChevronDown } from 'lucide-react';
import { useStore } from '../lib/store';
import { Toasts, cx } from '../components/ui';
import { General, Usage, ArchiveSection } from '../components/ops/settings/Sections';
import { Brands } from '../components/ops/settings/Brands';
import { Memory } from '../components/ops/settings/Memory';
import { Developers } from '../components/ops/settings/Developers';

const NAV = [
  { id: 'general', label: 'General', icon: SlidersHorizontal, el: General },
  { id: 'usage', label: 'Usage', icon: Gauge, el: Usage },
  { id: 'brands', label: 'Brands', icon: Building2, el: Brands },
  { id: 'memory', label: 'Memory', icon: Brain, el: Memory },
  { id: 'developers', label: 'Developers', icon: Code2, el: Developers },
  { id: 'archive', label: 'Archive', icon: Archive, el: ArchiveSection },
];

export default function SettingsPage() {
  const { section } = useParams();
  const [params] = useSearchParams();
  const { toasts } = useStore();
  const nav = useNavigate();
  const from = params.get('from');
  const back = from && from.startsWith('/') && !from.startsWith('/settings') ? from : '/chat';
  const cur = NAV.find((n) => n.id === section);
  useEffect(() => { document.title = `${cur ? `${cur.label} Settings` : 'Settings'} | Loopy Studio`; return () => { document.title = 'Loopy Studio'; }; }, [cur]);
  if (!cur) return <Navigate to={`/settings/general${from ? `?from=${encodeURIComponent(from)}` : ''}`} replace />;
  const Section = cur.el;
  const q = from ? `?from=${encodeURIComponent(from)}` : '';
  return (
    <div className="h-full flex flex-col md:flex-row bg-side overflow-hidden">
      {/* Phone: back link + a dropdown in place of the left menu. */}
      <div className="md:hidden flex items-center gap-2 px-3 py-2.5 shrink-0">
        <Link to={back} aria-label="Back to app" className="h-10 w-10 rounded-[10px] hover:bg-hover flex items-center justify-center"><ArrowLeft className="h-4 w-4" /></Link>
        <label className="relative flex-1">
          <span className="sr-only">Settings section</span>
          <select value={cur.id} onChange={(e) => nav(`/settings/${e.target.value}${q}`)} className="w-full h-10 appearance-none rounded-full bg-surface border border-field pl-4 pr-9 text-[14px] font-medium outline-none focus:border-ink focus:ring-2 focus:ring-ink/10">
            {NAV.map((n) => <option key={n.id} value={n.id}>{n.label}</option>)}
          </select>
          <ChevronDown className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 h-4 w-4 text-mute" />
        </label>
      </div>
      <nav className="hidden md:flex w-[256px] shrink-0 h-full flex-col px-2 py-4" aria-label="Settings">
        <Link to={back} className="flex items-center gap-3 h-[38px] px-3 mx-1 rounded-[10px] text-[14.5px] hover:bg-hover"><ArrowLeft className="h-4 w-4" />Back to app</Link>
        <div className="h-px bg-line mx-3 my-3" />
        {NAV.map((n) => (
          <Link key={n.id} to={`/settings/${n.id}${q}`} aria-label={`Open ${n.label} settings`} className={cx('flex items-center gap-3 h-[38px] px-3 mx-1 rounded-[10px] text-[14.5px]', n.id === cur.id ? 'bg-hover font-medium' : 'hover:bg-hover')}>
            <n.icon className="h-4 w-4 text-n-750" />{n.label}
          </Link>
        ))}
        <div className="mt-auto px-4 text-[12px] text-mute">Loopy Studio · local workspace</div>
      </nav>
      <main className="flex-1 min-w-0 min-h-0 md:h-full bg-surface rounded-t-[14px] md:rounded-tr-none md:rounded-l-[14px] overflow-y-auto shadow-[-1px_0_0_#0000000a]">
        <div className="max-w-[860px] px-5 py-6 md:px-10 md:py-8">
          <h1 className="text-[22px] font-semibold tracking-[-0.02em] mb-6">{cur.label}</h1>
          <Section />
        </div>
      </main>
      <Toasts toasts={toasts} />
    </div>
  );
}
