// /connectors: Meta and Shopify. Requests for more go to the project's GitHub issues.
import { useCallback, useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { MessageSquarePlus, ShieldCheck, Check } from 'lucide-react';
import { api } from '../lib/api';
import { useStore } from '../lib/store';
import { Button, Modal, Input, Field, PageHeader, Spinner, timeAgo } from '../components/ui';
import { newIssueUrl } from '../lib/links';
import { CoachTip, ProviderLogo } from '../components/ops/common';

type FieldDef = { key: string; label: string; secret?: boolean; placeholder?: string; optional?: boolean };
type Connector = { id: string; name: string; category: string; description?: string; help?: string; top: boolean; fields: FieldDef[]; status: string; connected: boolean; values: Record<string, string>; account?: any; updated_at?: string };

export default function ConnectorsPage() {
  const { toast } = useStore();
  const nav = useNavigate();
  const [params, setParams] = useSearchParams();
  const [list, setList] = useState<Connector[] | null>(null);
  const [open, setOpen] = useState<Connector | null>(null);
  const from = params.get('from');

  const load = useCallback(() => api.get<Connector[]>('/api/connectors').then((l) => { setList(l); return l; }), []);
  useEffect(() => { load(); }, [load]);
  // ?connect=shopify opens that connector.
  useEffect(() => {
    const p = params.get('connect');
    if (!p || !list) return;
    const c = list.find((x) => x.id === p);
    if (c) setOpen(c);
    params.delete('connect'); setParams(params, { replace: true });
  }, [params, list, setParams]);

  const meta = list?.find((c) => c.id === 'meta');
  const shown = (list || []).filter((c) => c.id !== 'meta');
  const requestUrl = newIssueUrl('Connector request: ', 'Which tool, and what should Loopy do with it?');

  const onConnected = async (c: Connector) => {
    localStorage.setItem('lb.connected', '1');
    await load();
    toast(`${c.name} connected`);
    if (from) nav(from);
  };

  return (
    <div className="h-full overflow-y-auto">
      <CoachTip id="connectors" title="Connect your tools" body="Connect a tool once, and Loopy can use it in any chat." />
      <PageHeader title="Connectors">
        {requestUrl && <a href={requestUrl} target="_blank" rel="noreferrer" className="h-9 px-4 rounded-full bg-pill text-ink hover:bg-n-250 inline-flex items-center gap-2 text-sm font-medium whitespace-nowrap"><MessageSquarePlus className="h-4 w-4" /><span className="max-sm:sr-only">Request a connector</span></a>}
      </PageHeader>
      <div className="px-4 md:px-10 pb-16">
        {!list ? <div className="py-24 flex justify-center"><Spinner className="h-5 w-5 text-mute" /></div> : (
          <>
            <h2 className="text-[15px] font-semibold mb-3">Ads</h2>
            {meta && (
              <div className="rounded-2xl bg-n-50 p-5 flex flex-wrap items-center gap-4 mb-10">
                <ProviderLogo id="meta" name="Meta" size={48} />
                <div className="flex-1 min-w-[200px]">
                  <div className="text-[15px] font-semibold">Meta <span className="font-normal text-n-750">· Loopy studies your ads and their results to make better ones</span></div>
                  <div className="text-[13.5px] text-mute mt-0.5">
                    {meta.connected ? <>Connected to <span className="text-ink font-medium">{meta.account?.name || meta.values.ad_account_id}</span> ({meta.values.ad_account_id}){meta.account?.currency ? ` · ${meta.account.currency}` : ''}. Launch ads paused and analyse results in Creative Strategist.</>
                      : 'Launch ads paused and see what is working in Ad Insights. Your token stays on this machine.'}
                  </div>
                </div>
                <Button variant={meta.connected ? 'outline' : 'primary'} onClick={() => setOpen(meta)}>{meta.connected ? 'Manage' : 'Connect Meta'}</Button>
              </div>
            )}

            <div className="flex items-center gap-3 mb-4">
              <h2 className="text-[15px] font-semibold">Store</h2>
            </div>
            {(
              <div className="grid grid-cols-[repeat(auto-fill,minmax(240px,1fr))] gap-3">
                {shown.map((c) => (
                  <div key={c.id} className="rounded-2xl border border-line p-4 flex flex-col gap-3 hover:shadow-[0_2px_12px_#0000000d] transition-shadow">
                    <div className="flex items-start gap-3">
                      <ProviderLogo id={c.id} name={c.name} />
                      <div className="min-w-0 flex-1">
                        <div className="text-[14.5px] font-semibold truncate">{c.name}</div>
                        <div className="text-[12.5px] text-mute truncate">{c.category}</div>
                      </div>
                      {c.connected && <span className="inline-flex items-center gap-1 text-[11.5px] font-medium text-emerald-700 bg-emerald-50 dark:bg-emerald-500/15 dark:text-emerald-400 rounded-full px-2 py-0.5"><Check className="h-3 w-3" />Connected</span>}
                    </div>
                    <div className="text-[13px] text-n-700 line-clamp-2 min-h-[36px]">{c.description}</div>
                    <div className="flex items-center justify-between">
                      <span className="text-[11.5px] text-mute"><span className="inline-flex items-center gap-1"><ShieldCheck className="h-3.5 w-3.5" />Verified on connect</span></span>
                      <Button size="sm" variant={c.connected ? 'outline' : 'grey'} aria-label={`${c.connected ? 'Manage' : 'Connect'} ${c.name}`} onClick={() => setOpen(c)}>{c.connected ? 'Manage' : 'Connect'}</Button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </>
        )}
      </div>
      <ConnectDialog connector={open} onClose={() => setOpen(null)} onConnected={onConnected} onChanged={load} />
    </div>
  );
}

function ConnectDialog({ connector: c, onClose, onConnected, onChanged }: { connector: Connector | null; onClose: () => void; onConnected: (c: Connector) => void; onChanged: () => void }) {
  const { toast } = useStore();
  const [vals, setVals] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  useEffect(() => { setVals(c?.values || {}); setError(''); }, [c]);
  if (!c) return null;
  const missing = c.fields.some((f) => !f.optional && !vals[f.key]?.trim());
  const save = async () => {
    setBusy(true); setError('');
    try { await api.post(`/api/connectors/${c.id}`, vals); onClose(); onConnected(c); } catch (e: any) { setError(e.message); } finally { setBusy(false); }
  };
  const disconnect = async () => {
    if (!confirm(`Disconnect ${c.name}? The stored credentials are deleted.`)) return;
    await api.del(`/api/connectors/${c.id}`); toast(`${c.name} disconnected`); onChanged(); onClose();
  };
  return (
    <Modal open onClose={onClose} title={<span className="inline-flex items-center gap-3"><ProviderLogo id={c.id} name={c.name} size={32} />{c.connected ? `Manage ${c.name}` : `Connect ${c.name}`}</span>}>
      <div className="px-6 pb-6 pt-2 space-y-4">
        {c.connected && (
          <div className="rounded-xl bg-emerald-50 text-emerald-800 text-[13px] px-3.5 py-2.5">
            Connected{c.account?.name ? ` to ${c.account.name}` : ''}{c.updated_at ? ` · updated ${timeAgo(c.updated_at)}` : ''}
          </div>
        )}
        {c.help && <p className="text-[13px] text-n-700 leading-relaxed">{c.help}</p>}
        {c.fields.map((f) => (
          <Field key={f.key} label={<>{f.label}{f.optional && <span className="font-normal text-mute"> (optional)</span>}</>}>
            <Input type={f.secret ? 'password' : 'text'} autoComplete="off" spellCheck={false} value={vals[f.key] || ''} placeholder={f.placeholder} onChange={(e) => setVals({ ...vals, [f.key]: e.target.value })}
              onFocus={(e) => { if (f.secret && e.target.value.startsWith('••••')) setVals({ ...vals, [f.key]: '' }); }} />
          </Field>
        ))}
        {error && <div className="rounded-xl bg-red-50 text-red-700 text-[13px] px-3.5 py-2.5">{error}</div>}
        <div className="flex items-center gap-2 pt-1">
          {(c.connected) && <Button variant="ghost" className="text-red-600" onClick={disconnect}>Disconnect</Button>}
          <div className="ml-auto flex gap-2">
            <Button variant="ghost" onClick={onClose}>Cancel</Button>
            <Button variant="primary" loading={busy} disabled={missing} onClick={save}>{c.connected ? 'Save and verify' : 'Verify and connect'}</Button>
          </div>
        </div>
        <div className="text-[11.5px] text-mute">Tokens are stored in the local database only and are never shown again in full.</div>
      </div>
    </Modal>
  );
}
