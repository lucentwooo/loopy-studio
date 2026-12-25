// Settings → Developers: API keys (shown once, stored hashed) and docs for /api/v1 and the MCP endpoint.
import { useCallback, useEffect, useState } from 'react';
import { Copy, KeyRound, Plus, Check } from 'lucide-react';
import { api } from '../../../lib/api';
import { useStore } from '../../../lib/store';
import { Button, Input, Modal, Spinner, cx, timeAgo } from '../../ui';
import { Section } from './Sections';

type Key = { id: string; name: string; prefix: string; created_at: string; last_used_at?: string; revoked_at?: string };

function Code({ children }: { children: string }) {
  const [ok, setOk] = useState(false);
  return (
    <div className="relative group">
      <pre className="rounded-xl bg-neutral-900 text-neutral-200 dark:ring-1 dark:ring-white/10 text-[12px] leading-relaxed p-4 overflow-x-auto"><code>{children}</code></pre>
      <button aria-label="Copy" onClick={() => { navigator.clipboard.writeText(children); setOk(true); setTimeout(() => setOk(false), 1200); }} className="absolute top-2 right-2 h-7 w-7 rounded-md bg-white/10 hover:bg-white/20 text-white flex items-center justify-center opacity-0 group-hover:opacity-100">{ok ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}</button>
    </div>
  );
}

export function Developers() {
  const { toast, brand } = useStore();
  const [keys, setKeys] = useState<Key[] | null>(null);
  const [name, setName] = useState('');
  const [created, setCreated] = useState<{ key: string; name: string } | null>(null);
  const load = useCallback(() => api.get<Key[]>('/api/workspace/api-keys').then(setKeys).catch(() => setKeys([])), []);
  useEffect(() => { load(); }, [load]);
  const create = async () => {
    const r = await api.post('/api/workspace/api-keys', { name: name.trim() || 'API key' });
    setCreated({ key: r.key, name: r.name }); setName(''); load();
  };
  const revoke = async (k: Key) => { if (!confirm(`Revoke “${k.name}”? Apps using it stop working.`)) return; await api.del(`/api/workspace/api-keys/${k.id}`); load(); };
  const base = window.location.origin;
  const bid = brand?.id || '<brand_id>';

  return (
    <>
      <Section title="API keys" sub="Use a key to call the local API or MCP endpoint from scripts and other AI tools. Requests from this computer also work without a key; keys are needed for anything else (and for browser pages on other sites).">
        <form className="flex gap-2 mb-3" onSubmit={(e) => { e.preventDefault(); create(); }}>
          <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="Key name, e.g. Claude Desktop" className="max-w-[320px]" />
          <Button type="submit" variant="primary" icon={<Plus className="h-4 w-4" />}>Create key</Button>
        </form>
        {!keys ? <Spinner className="h-4 w-4 text-mute" /> : !keys.length ? <p className="text-[13px] text-mute">No keys yet.</p> : (
          <div className="rounded-2xl border border-line divide-y divide-line">
            {keys.map((k) => (
              <div key={k.id} className={cx('flex items-center gap-3 px-4 py-3', k.revoked_at && 'opacity-50')}>
                <KeyRound className="h-4 w-4 text-mute" />
                <div className="flex-1 min-w-0"><div className="text-[14px] font-medium truncate">{k.name}</div><div className="text-[12px] text-mute"><code>{k.prefix}…</code> · created {timeAgo(k.created_at)} · {k.revoked_at ? `revoked ${timeAgo(k.revoked_at)}` : k.last_used_at ? `last used ${timeAgo(k.last_used_at)}` : 'never used'}</div></div>
                {!k.revoked_at && <Button size="sm" variant="ghost" className="text-red-600" onClick={() => revoke(k)}>Revoke</Button>}
              </div>
            ))}
          </div>
        )}
      </Section>

      <Section title="Local API" sub={<>Base URL <code className="bg-pill rounded px-1">{base}/api/v1</code>. Runs are durable: they keep going if you disconnect.</>}>
        <div className="space-y-3 text-[13px]">
          <div className="rounded-xl border border-line divide-y divide-line">
            {[
              ['POST', '/runs', '{prompt, brand_id?, tool?, chat_id?} → {run_id, chat_id}'],
              ['GET', '/runs/:id', 'status + final text (add ?wait=60 to block until done)'],
              ['GET', '/runs/:id/events', 'SSE stream: status, text, tool_start, tool_end, done, end'],
              ['POST', '/runs/:id/cancel', 'stop a run'],
              ['GET', '/tools', 'agent tools and their JSON schemas'],
              ['POST', '/tools/:name', '{args, brand_id?} run one tool directly'],
              ['POST', '/jobs', '{kind: image|video|tts, model?, input} → job (paid, daily-capped)'],
              ['GET', '/jobs/:id', 'job status + asset URLs'],
              ['GET', '/assets/:id', 'asset metadata + URL'],
              ['GET', '/brands · /products', 'workspace brands, products (?brand_id=)'],
            ].map(([m, p, d]) => (
              <div key={p} className="flex gap-3 px-3.5 py-2"><code className="w-12 shrink-0 font-semibold">{m}</code><code className="w-[170px] shrink-0">{p}</code><span className="text-n-700">{d}</span></div>
            ))}
          </div>
          <Code>{`# Start a run
curl -s -X POST ${base}/api/v1/runs \\
  -H "Authorization: Bearer $LOOPY_API_KEY" -H "Content-Type: application/json" \\
  -d '{"prompt":"Give me five hooks for our bestseller","brand_id":"${bid}"}'

# Wait for the answer
curl -s "${base}/api/v1/runs/<run_id>?wait=120" -H "Authorization: Bearer $LOOPY_API_KEY"

# Or stream events
curl -N ${base}/api/v1/runs/<run_id>/events -H "Authorization: Bearer $LOOPY_API_KEY"`}</Code>
        </div>
      </Section>

      <Section title="MCP server" sub={<>Streamable HTTP endpoint at <code className="bg-pill rounded px-1">{base}/api/mcp</code> (also <code className="bg-pill rounded px-1">/api/v1/mcp</code>). Tools: ask_loopy, get_run, generate_image, get_job, list_products, list_brands.</>}>
        <div className="space-y-3">
          <Code>{`# Claude Code
claude mcp add --transport http loopy-studio ${base}/api/mcp \\
  --header "Authorization: Bearer $LOOPY_API_KEY"

# Any MCP client config
{ "mcpServers": { "loopy-studio": { "type": "http", "url": "${base}/api/mcp",
    "headers": { "Authorization": "Bearer <key>" } } } }`}</Code>
          <Code>{`# Raw JSON-RPC
curl -s -X POST ${base}/api/mcp -H "Authorization: Bearer $LOOPY_API_KEY" \\
  -H "Content-Type: application/json" -H "Accept: application/json, text/event-stream" \\
  -d '{"jsonrpc":"2.0","id":1,"method":"tools/call","params":{"name":"ask_loopy","arguments":{"prompt":"Three angles for our new launch"}}}'`}</Code>
        </div>
      </Section>

      <Modal open={!!created} onClose={() => setCreated(null)} title="Copy your API key">
        <div className="px-6 pb-6 pt-1">
          <p className="text-[13.5px] text-n-700">This is the only time “{created?.name}” is shown. It is stored hashed.</p>
          <div className="mt-3 flex gap-2">
            <code className="flex-1 min-w-0 rounded-[10px] bg-pill px-3 py-2.5 text-[12.5px] break-all">{created?.key}</code>
            <Button variant="primary" icon={<Copy className="h-4 w-4" />} onClick={() => { navigator.clipboard.writeText(created!.key); toast('Copied'); }}>Copy</Button>
          </div>
          <div className="mt-4 flex justify-end"><Button variant="grey" onClick={() => setCreated(null)}>Done</Button></div>
        </div>
      </Modal>
    </>
  );
}
