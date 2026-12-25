// Build → Saved Pages: the brand's pages with status, open, duplicate, delete.
import { useNavigate } from 'react-router-dom';
import { MoreHorizontal, Copy, Trash2, ExternalLink, AppWindow, Workflow, Users } from 'lucide-react';
import { api } from '../../lib/api';
import { useStore } from '../../lib/store';
import { Popover, MenuItem, MenuSep, Empty, Spinner, timeAgo } from '../ui';
import { ScaledFrame, StatusBadge, PageRow } from './shared';
import { BrandTag } from '../brand';

export function MyPages({ pages, loading, reload }: { pages: PageRow[]; loading: boolean; reload: () => void }) {
  const nav = useNavigate();
  const { toast } = useStore();
  if (loading && !pages.length) return <div className="py-20 flex justify-center text-mute"><Spinner className="h-5 w-5" /></div>;
  if (!pages.length) return <Empty icon={<AppWindow className="h-5 w-5" />} title="No pages yet">Pick a template, copy a layout you like, or start from a brief.</Empty>;
  const dup = async (p: PageRow) => { try { await api.post(`/api/pages/${p.id}/duplicate`); toast('Page duplicated'); reload(); } catch (e: any) { toast(e.message, 'error'); } };
  const del = async (p: PageRow) => {
    if (!confirm(`Delete "${p.title}"? Its versions and analytics go too.`)) return;
    try { await api.del(`/api/pages/${p.id}`); reload(); } catch (e: any) { toast(e.message, 'error'); }
  };
  return (
    <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-5 mt-8">
      {pages.map((p) => {
        const running = p.progress?.steps?.find((s) => s.status === 'running');
        return (
          <div key={p.id} className="group">
            <button onClick={() => nav(`/pages/${p.id}`)} className="relative block w-full rounded-[18px] overflow-hidden border border-line bg-n-50 hover:shadow-composer transition-shadow text-left">
              {p.status === 'building' || !p.has_html ? (
                <div className="aspect-[4/3] flex flex-col items-center justify-center gap-2 px-6 text-center">
                  {p.status === 'failed' ? <span className="text-sm text-red-600">{p.error || 'Build failed'}</span> : <><Spinner className="h-5 w-5 text-n-500" /><span className="text-[13px] shimmer-text font-medium">{running ? `${running.role}: ${running.label}` : 'Starting…'}</span></>}
                </div>
              ) : <ScaledFrame src={`/api/pages/${p.id}/html?v=${encodeURIComponent(p.updated_at)}`} className="aspect-[4/3]" title={p.title} />}
              <StatusBadge status={p.status} className="absolute top-3 left-3 shadow-sm" />
            </button>
            <div className="mt-2.5 flex items-start gap-2 px-0.5">
              <div className="min-w-0 flex-1">
                <div className="text-[14.5px] font-semibold truncate">{p.title}</div>
                <div className="text-[12.5px] text-mute flex items-center gap-1.5 flex-wrap">
                  <BrandTag id={p.brand_id} />
                  <span>{p.kind_label}</span>
                  {p.funnel_name && <><span>·</span><span className="inline-flex items-center gap-1"><Workflow className="h-3 w-3" />{p.funnel_name} step {(p.step ?? 0) + 1}</span></>}
                  <span>·</span><span>{timeAgo(p.updated_at)}</span>
                  {p.status === 'published' && <><span>·</span><span className="inline-flex items-center gap-1"><Users className="h-3 w-3" />{p.visitors || 0}</span></>}
                </div>
              </div>
              <Popover align="end" width={200} trigger={({ toggle }) => <button onClick={toggle} className="h-8 w-8 rounded-full hover:bg-pill flex items-center justify-center text-n-700" aria-label={`More for ${p.title}`}><MoreHorizontal className="h-4 w-4" /></button>}>
                {(close) => (
                  <>
                    <MenuItem icon={<AppWindow className="h-4 w-4" />} onClick={() => { close(); nav(`/pages/${p.id}`); }}>Open</MenuItem>
                    {p.status === 'published' && <MenuItem icon={<ExternalLink className="h-4 w-4" />} onClick={() => { close(); window.open(`/p/${p.slug}`, '_blank'); }}>View live page</MenuItem>}
                    <MenuItem icon={<Copy className="h-4 w-4" />} disabled={!p.has_html} onClick={() => { close(); dup(p); }}>Duplicate</MenuItem>
                    <MenuSep />
                    <MenuItem icon={<Trash2 className="h-4 w-4" />} danger onClick={() => { close(); del(p); }}>Delete</MenuItem>
                  </>
                )}
              </Popover>
            </div>
          </div>
        );
      })}
    </div>
  );
}
