// /chat and /chat/:chatId: new-chat empty state, threads with live agent runs, Workspace panel.
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { PanelRight, FolderPlus, Share, MoreHorizontal, Trash2, Folder, Check, Pin, PinOff, EyeOff, ArrowDown, FolderMinus, ListTree, Pencil, Download, Copy, KeyRound } from 'lucide-react';
import { api, Asset } from '../lib/api';
import { useStore } from '../lib/store';
import { usePrefs } from '../lib/prefs';
import { Popover, MenuItem, MenuLabel, MenuSep, cx, Spinner, LINK } from '../components/ui';
import { Composer, Prefill, SendPayload } from '../components/chat/Composer';
import { UserMessage, AssistantMessage, setToolLabels, useAssetCache } from '../components/chat/Messages';
import { Workspace } from '../components/chat/Workspace';
import { Suggestions } from '../components/chat/Suggestions';
import { ChatData, Live, Message, applyEvent, newLive, subscribeRun } from '../components/chat/types';
import { PickBrandPrompt, AddBrandCard } from '../components/brand';
import { KEY_LABEL, settingsKeysPath, type KeyName } from '../components/keys';

const DEFAULT_TITLE = 'New Chat | Loopy Studio';
const overlayOpen = () => !!document.querySelector('.fixed.z-\\[60\\], .fixed.z-\\[70\\]');

export default function Chat() {
  const { chatId } = useParams();
  const [params, setParams] = useSearchParams();
  const nav = useNavigate();
  const { products, projects, catalog, refresh, toast, on, allBrands, brand, loaded, keys } = useStore();
  // First run: no brand yet. Incognito chats still work without one.
  const noBrand = loaded && !allBrands && !brand;
  const missingKeys = (keys ? (['ai', 'media'] as KeyName[]).filter((k) => !keys[k]) : []);
  const [data, setData] = useState<ChatData | null>(null);
  const [notFound, setNotFound] = useState(false);
  const [live, setLive] = useState<Live | null>(null);
  const [workspace, setWorkspace] = useState(() => localStorage.getItem('lb.workspace.open') === '1');
  const [prefill, setPrefill] = useState<Prefill>(null);
  const [incognito, setIncognito] = useState(false);
  const [atBottom, setAtBottom] = useState(true);
  const unsub = useRef<(() => void) | null>(null);
  const current = useRef(chatId);
  const scroller = useRef<HTMLDivElement>(null);
  const stick = useRef(true);
  const { assets, fetchAsset } = useAssetCache(data?.assets || EMPTY);

  useEffect(() => { localStorage.setItem('lb.workspace.open', workspace ? '1' : '0'); }, [workspace]);
  useEffect(() => { if (catalog) setToolLabels(Object.fromEntries(catalog.tools.map((t) => [t.name, t.label]))); }, [catalog]);

  // ---- load + attach to the active run
  const attach = useCallback(async (runId: string) => {
    const cid = current.current;
    unsub.current?.();
    let startedAt = Date.now();
    try { const run = await api.get(`/api/runs/${runId}`); startedAt = Date.parse(run.created_at) || startedAt; } catch { /* use now */ }
    if (current.current !== cid) return;
    setLive(newLive(runId, startedAt));
    unsub.current = subscribeRun(runId, 0,
      (t, d, seq) => setLive((s) => (s && s.runId === runId ? applyEvent(s, t, d, seq) : s)),
      async () => {
        if (current.current !== cid) return;
        try {
          const fresh = await api.get<ChatData>(`/api/chats/${cid}`);
          if (current.current !== cid) return;
          setData(fresh);
          setLive((s) => (s?.runId === runId ? null : s));
          if (fresh.active_run && fresh.active_run !== runId) attach(fresh.active_run);
        } catch { setLive(null); }
      });
  }, []);

  const load = useCallback(async () => {
    const cid = current.current;
    if (!cid) return;
    try {
      const d = await api.get<ChatData>(`/api/chats/${cid}`);
      if (current.current !== cid) return;
      setData(d);
      setNotFound(false);
      return d;
    } catch { if (current.current === cid) setNotFound(true); }
  }, []);

  useEffect(() => {
    current.current = chatId;
    unsub.current?.(); unsub.current = null;
    setLive(null); setData(null); setNotFound(false); setPrefill(null);
    stick.current = true;
    if (!chatId) return;
    load().then((d) => { if (d?.active_run) attach(d.active_run); });
    return () => { unsub.current?.(); unsub.current = null; };
  }, [chatId, load, attach]);

  // Title updates, deletes and runs started elsewhere (schedules, other tabs).
  const liveRef = useRef(live); liveRef.current = live;
  useEffect(() => on('chat', (d: any) => {
    if (!chatId || d?.id !== chatId) return;
    if (d.deleted) { nav('/chat'); return; }
    if (d.title) setData((x) => (x ? { ...x, chat: { ...x.chat, title: d.title } } : x));
    else if (!liveRef.current) load().then((x) => { if (x?.active_run && !liveRef.current) attach(x.active_run); });
  }), [chatId, on, load, attach, nav]);

  // ?prompt= prefill (from Snippets "Use"); ?tool= preselects a tool, ?skill= a skill (from Skills "Use in chat").
  useEffect(() => {
    const p = params.get('prompt');
    const skill = params.get('skill');
    const tool = skill ? 'use_skill' : params.get('tool');
    if (p === null && !tool) return;
    setPrefill({ text: p || '', n: Date.now(), ...(tool ? { tool, toolOptions: skill ? { name: skill } : null } : {}) });
    for (const k of ['prompt', 'tool', 'skill']) params.delete(k);
    setParams(params, { replace: true });
  }, [params, setParams]);

  // Tab autocomplete: one suggested next message once a reply has finished (Settings → General).
  const prefs = usePrefs();
  const [nextSuggestion, setNextSuggestion] = useState<string | null>(null);
  const lastMsg = data?.messages[data.messages.length - 1];
  useEffect(() => {
    setNextSuggestion(null);
    if (!chatId || prefs.tab_autocomplete === false || live || !lastMsg || lastMsg.role !== 'assistant' || !lastMsg.content) return;
    let ok = true;
    const t = setTimeout(() => api.get<{ suggestion: string | null }>(`/api/chats/${chatId}/next-suggestion`).then((r) => ok && setNextSuggestion(r.suggestion)).catch(() => {}), 600);
    return () => { ok = false; clearTimeout(t); };
  }, [chatId, lastMsg?.id, lastMsg?.content, !!live, prefs.tab_autocomplete]); // eslint-disable-line react-hooks/exhaustive-deps

  // Document title.
  const title = data?.chat.title || null;
  useEffect(() => { document.title = chatId ? `${title || 'Chat'} | Loopy Studio` : DEFAULT_TITLE; }, [chatId, title]);

  const running = !!live && live.status !== 'done';
  const stop = useCallback(() => { if (liveRef.current) api.post(`/api/runs/${liveRef.current.runId}/cancel`).catch(() => {}); }, []);
  useEffect(() => {
    const k = (e: KeyboardEvent) => { if (e.key === 'Escape' && liveRef.current && liveRef.current.status !== 'done' && !e.defaultPrevented && !overlayOpen()) stop(); };
    window.addEventListener('keydown', k);
    return () => window.removeEventListener('keydown', k);
  }, [stop]);

  // ---- auto-scroll
  const onScroll = () => {
    const el = scroller.current; if (!el) return;
    const near = el.scrollHeight - el.scrollTop - el.clientHeight < 120;
    stick.current = near; setAtBottom(near);
  };
  const toBottom = (smooth = false) => { const el = scroller.current; if (el) el.scrollTo({ top: el.scrollHeight, behavior: smooth ? 'smooth' : 'auto' }); stick.current = true; setAtBottom(true); };
  useLayoutEffect(() => { if (stick.current) toBottom(); }, [data, live?.text, live?.tools, live?.artifacts, live?.status]); // eslint-disable-line react-hooks/exhaustive-deps
  // Keep pinned to the bottom when content reflows (images load, panel opens).
  const content = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = content.current; if (!el) return;
    const ro = new ResizeObserver(() => { if (stick.current) toBottom(); });
    ro.observe(el);
    return () => ro.disconnect();
  }, [chatId, !!data]); // eslint-disable-line react-hooks/exhaustive-deps

  // ---- actions
  const sendNew = async (p: SendPayload) => {
    try {
      const r = await api.post('/api/chats', { ...p, incognito, project_id: params.get('project') || undefined });
      if (!incognito) refresh(['chats']);
      nav(`/chat/${r.chat.id}`);
    } catch (e: any) { toast(e.message, 'error'); return false; }
  };
  const sendInThread = async (p: SendPayload) => {
    if (!chatId) return false;
    try {
      const r = await api.post(`/api/chats/${chatId}/messages`, p);
      stick.current = true;
      await load();
      if (!liveRef.current || liveRef.current.runId !== r.run_id) attach(r.run_id);
    } catch (e: any) { toast(e.message, 'error'); return false; }
  };
  const rerun = async (mid: string, content?: string) => {
    if (!chatId) return;
    try {
      const r = await api.post(`/api/chats/${chatId}/messages/${mid}/rerun`, content ? { content } : {});
      stick.current = true;
      await load();
      attach(r.run_id);
    } catch (e: any) { toast(e.message, 'error'); }
  };

  const waitingIds = useMemo(() => new Set((live?.steered || []).filter((id) => !live!.steerUsed.includes(id))), [live?.steered, live?.steerUsed]); // eslint-disable-line react-hooks/exhaustive-deps

  // Workspace contents.
  const { outputs, uploads } = useMemo(() => {
    const outIds: string[] = []; const upIds: string[] = [];
    for (const m of data?.messages || []) {
      if (m.role === 'user') for (const a of m.parts?.attachments || []) { if (a.asset_id) upIds.push(a.asset_id); }
      else for (const a of m.parts?.artifacts || []) outIds.push(a);
    }
    for (const a of live?.artifacts || []) if (!outIds.includes(a)) outIds.push(a);
    const get = (ids: string[]) => [...new Set(ids)].reverse().map((i) => assets[i]).filter(Boolean) as Asset[];
    return { outputs: get(outIds), uploads: get(upIds) };
  }, [data, live?.artifacts, assets]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { for (const m of data?.messages || []) for (const a of m.parts?.artifacts || []) if (!assets[a]) fetchAsset(a); }, [data]); // eslint-disable-line react-hooks/exhaustive-deps

  const messages = data?.messages || [];
  const liveInList = !!live?.messageId && messages.some((m) => m.id === live.messageId);
  // Steering messages are shown inside the reply they changed, at the point the agent read them.
  const byId = useMemo(() => new Map(messages.map((m) => [m.id, m])), [messages]);
  const inlined = useMemo(() => {
    const ids = new Set<string>();
    for (const m of messages) if (m.role === 'assistant') for (const st of m.parts?.steers || []) ids.add(st.message_id);
    for (const st of live?.steers || []) ids.add(st.message_id);
    return ids;
  }, [messages, live?.steers]);

  return (
    <div className="h-full flex">
      <div className="flex-1 min-w-0 h-full flex flex-col relative">
        <ChatHeader chatId={chatId} data={data} setData={setData} workspace={workspace} setWorkspace={setWorkspace} running={running} incognito={incognito} setIncognito={setIncognito} scroller={scroller} />

        {!chatId ? (
          <div className="flex-1 overflow-y-auto px-3 sm:px-6">
            <div className="flex flex-col items-center" style={{ paddingTop: 'max(48px, calc(31vh - 84px))' }}>
              <h1 className="text-[25px] font-semibold tracking-[-0.6px] text-ink mb-[30px] text-center">{incognito ? 'Incognito chat' : 'What are we making today?'}</h1>
              {incognito && <p className="-mt-5 mb-6 text-sm text-mute">No brand context, memory or products. Not saved to Recent.</p>}
              {missingKeys.length > 0 && (
                <p role="status" className="-mt-4 mb-5 max-w-[640px] text-[13px] leading-5 text-mute text-center text-balance">
                  <KeyRound className="inline h-3.5 w-3.5 mr-1.5 -mt-0.5 text-amber-600 dark:text-amber-400" />
                  <span>{missingKeys.includes('ai') ? 'Connect your AI: sign in to Claude Code or Codex (ChatGPT) on this computer, or add an OpenRouter key.' : `Missing: ${missingKeys.map((k) => KEY_LABEL[k]).join(', ')} (images, video and voice).`}</span>
                  {' '}<Link to={settingsKeysPath('/chat', missingKeys)} className={cx(LINK, 'whitespace-nowrap')}>Set up in Settings</Link>
                </p>
              )}
              <div className="w-[833px] max-w-full">
                {allBrands ? <PickBrandPrompt what="start a chat" /> : noBrand && !incognito ? <AddBrandCard /> : <Composer onSend={sendNew} prefill={prefill} autoFocus />}
              </div>
              {!incognito && !allBrands && !noBrand && <Suggestions products={products} projects={projects} onPick={(text, mentions) => setPrefill({ text, mentions, n: Date.now() })} />}
            </div>
          </div>
        ) : notFound ? (
          <div className="flex-1 flex flex-col items-center justify-center text-center">
            <div className="text-[17px] font-semibold">Chat not found</div>
            <button className="mt-3 text-sm underline" onClick={() => nav('/chat')}>Start a new chat</button>
          </div>
        ) : (
          <>
            <div ref={scroller} onScroll={onScroll} className="flex-1 overflow-y-auto px-6">
              <div ref={content} className="max-w-[768px] mx-auto pt-4 pb-10 space-y-7">
                {!data && <div className="flex justify-center py-20 text-mute"><Spinner className="h-5 w-5" /></div>}
                {messages.map((m: Message) => {
                  if (m.role === 'user') return inlined.has(m.id) ? null : <UserMessage key={m.id} m={m} chatId={chatId} assets={assets} waiting={waitingIds.has(m.id)} busy={running} onRerun={rerun} />;
                  const isLive = !!live && live.messageId === m.id;
                  const steers = isLive ? live!.steers : m.parts?.steers || [];
                  const inserts = steers.map((st) => ({ st, um: byId.get(st.message_id) })).filter((x) => x.um).map(({ st, um }) => ({ offset: st.offset, node: <UserMessage m={um!} chatId={chatId} assets={assets} busy={running} onRerun={rerun} /> }));
                  return <AssistantMessage key={m.id} m={m} live={isLive ? live : null} assets={assets} onAsset={fetchAsset} inserts={inserts} />;
                })}
                {live && !liveInList && <AssistantMessage live={live} assets={assets} onAsset={fetchAsset} />}
              </div>
            </div>
            {!atBottom && (
              <button onClick={() => toBottom(true)} className="absolute left-1/2 -translate-x-1/2 bottom-[150px] h-9 w-9 rounded-full bg-surface shadow-pop border border-ink/5 flex items-center justify-center z-20" aria-label="Scroll to bottom"><ArrowDown className="h-4 w-4" /></button>
            )}
            <div className="shrink-0 px-3 sm:px-6 pb-5 pt-1 bg-gradient-to-t from-surface via-surface to-surface/0">
              <div className="w-[833px] max-w-full mx-auto">
                <Composer onSend={sendInThread} running={running} onStop={stop} waiting={waitingIds.size} menuSide="top" prefill={prefill} autoFocus disabled={!data} suggestion={running ? null : nextSuggestion} />
              </div>
            </div>
          </>
        )}
      </div>
      {workspace && <Workspace outputs={outputs} uploads={uploads} onClose={() => setWorkspace(false)} working={running} />}
    </div>
  );
}
const EMPTY: Record<string, Asset> = {};

function ChatHeader({ chatId, data, setData, workspace, setWorkspace, running, incognito, setIncognito, scroller }: {
  chatId?: string; data: ChatData | null; setData: (f: (d: ChatData | null) => ChatData | null) => void; workspace: boolean; setWorkspace: (v: boolean) => void; running: boolean; incognito: boolean; setIncognito: (v: boolean) => void; scroller: React.RefObject<HTMLDivElement | null>;
}) {
  const { projects, refresh, toast } = useStore();
  const nav = useNavigate();
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState('');
  const chat = data?.chat;
  // Nothing while loading or when the chat does not exist; "Untitled chat" only for a real chat with no title yet.
  const title = chatId ? (chat ? chat.title || 'Untitled chat' : '') : 'New chat';
  const patch = async (b: any) => {
    if (!chatId) return;
    try {
      const c = await api.patch(`/api/chats/${chatId}`, b);
      setData((d) => (d ? { ...d, chat: c } : d));
      refresh(['chats', 'projects']);
    } catch (e: any) { toast(e.message, 'error'); }
  };
  const save = () => { setEditing(false); const t = draft.trim(); if (t && t !== chat?.title) patch({ title: t }); };
  const project = projects.find((p) => p.id === chat?.project_id);
  const iconBtn = 'h-9 w-9 rounded-[10px] flex items-center justify-center text-n-800 hover:bg-n-100';

  return (
    <div className="flex items-center gap-2 pl-4 sm:pl-10 pr-2 sm:pr-4 h-[68px] shrink-0">
      {chatId && editing ? (
        <input autoFocus value={draft} onChange={(e) => setDraft(e.target.value)} onBlur={save} onKeyDown={(e) => { if (e.key === 'Enter') save(); if (e.key === 'Escape') { e.preventDefault(); setEditing(false); } }} className="text-[17px] font-semibold tracking-[-0.01em] outline-none border-b border-line min-w-[200px] max-w-[60%]" aria-label="Chat title" />
      ) : (
        <button disabled={!chatId || !chat} onClick={() => { setDraft(chat?.title || ''); setEditing(true); }} aria-label={chatId ? `Rename chat: ${title}` : 'New chat'} className="text-[17px] font-semibold tracking-[-0.01em] truncate max-w-[60%] text-left disabled:cursor-default">{title}</button>
      )}
      {project && <button onClick={() => nav(`/projects/${project.id}`)} className="inline-flex items-center gap-1 rounded-full bg-pill px-2.5 h-7 text-[12.5px] font-medium text-n-750 hover:bg-n-250 truncate max-w-[200px]"><Folder className="h-3.5 w-3.5" />{project.name}</button>}
      {chatId && !chat?.brand_id && chat && <span className="inline-flex items-center gap-1 rounded-full bg-pill px-2.5 h-7 text-[12.5px] text-n-750"><EyeOff className="h-3.5 w-3.5" />Incognito</span>}
      {running && <span className="ml-1 text-[12.5px] shimmer-text font-medium" role="status">Working</span>}
      <div className="ml-auto flex items-center gap-1">
        {!chatId && (
          <button onClick={() => setIncognito(!incognito)} className={cx('h-9 px-3 rounded-[10px] inline-flex items-center gap-1.5 text-[13px] font-medium', incognito ? 'bg-btn text-on-btn hover:bg-btn-hover' : 'text-n-750 hover:bg-n-100 dark:hover:bg-white/[0.07]')} aria-pressed={incognito} title="Incognito chat: no brand context, not saved to Recent">
            <EyeOff className="h-4 w-4" />Incognito
          </button>
        )}
        {chatId && chat && (
          <>
            <Popover align="end" width={260} trigger={({ toggle }) => <button onClick={toggle} className={iconBtn} aria-label="Add to project" title="Add to project"><FolderPlus className="h-[18px] w-[18px]" /></button>}>
              {(close) => (
                <div>
                  <MenuLabel>Add to project</MenuLabel>
                  {projects.length === 0 && <div className="px-2.5 py-2 text-sm text-mute">No projects yet. Create one from the sidebar.</div>}
                  {projects.map((p) => <MenuItem key={p.id} icon={<Folder className="h-4 w-4" />} active={p.id === chat.project_id} hint={p.id === chat.project_id ? <Check className="h-4 w-4 text-ink" /> : undefined} onClick={() => { close(); patch({ project_id: p.id }); toast(`Added to ${p.name}`); }}>{p.name}</MenuItem>)}
                  {chat.project_id && <><MenuSep /><MenuItem icon={<FolderMinus className="h-4 w-4" />} onClick={() => { close(); patch({ project_id: null }); }}>Remove from project</MenuItem></>}
                </div>
              )}
            </Popover>
            <button className={iconBtn} aria-label="Share" title="Share" onClick={() => { navigator.clipboard.writeText(window.location.href).then(() => toast('Link copied')); }}><Share className="h-[18px] w-[18px]" /></button>
            <Popover align="end" width={200} trigger={({ toggle }) => <button onClick={toggle} className={iconBtn} aria-label="More" title="More"><MoreHorizontal className="h-[18px] w-[18px]" /></button>}>
              {(close) => (
                <div>
                  <MenuItem icon={<Pencil className="h-4 w-4" />} onClick={() => { close(); setDraft(chat.title || ''); setEditing(true); }}>Rename</MenuItem>
                  <MenuItem icon={chat.pinned ? <PinOff className="h-4 w-4" /> : <Pin className="h-4 w-4" />} onClick={() => { close(); patch({ pinned: chat.pinned ? 0 : 1 }); }}>{chat.pinned ? 'Unpin' : 'Pin'}</MenuItem>
                  <MenuItem icon={<Copy className="h-4 w-4" />} onClick={() => { close(); navigator.clipboard.writeText(transcript(data!)).then(() => toast('Chat copied as Markdown')); }}>Copy as Markdown</MenuItem>
                  <MenuItem icon={<Download className="h-4 w-4" />} onClick={() => { close(); const u = URL.createObjectURL(new Blob([transcript(data!)], { type: 'text/markdown' })); const a = document.createElement('a'); a.href = u; a.download = `${(chat.title || 'chat').replace(/[^\w -]+/g, '').trim() || 'chat'}.md`; a.click(); setTimeout(() => URL.revokeObjectURL(u), 4000); }}>Download chat</MenuItem>
                  <MenuSep />
                  <MenuItem danger icon={<Trash2 className="h-4 w-4" />} onClick={async () => {
                    close();
                    if (!confirm('Delete this chat? This cannot be undone.')) return;
                    await api.del(`/api/chats/${chatId}`).catch((e) => toast(e.message, 'error'));
                    refresh(['chats', 'projects']);
                    nav('/chat');
                  }}>Delete</MenuItem>
                </div>
              )}
            </Popover>
          </>
        )}
        {chatId && data && data.messages.length > 0 && <TableOfContents data={data} scroller={scroller} iconBtn={iconBtn} />}
        <button className={cx(iconBtn, workspace && 'bg-n-100')} aria-label={running ? 'Workspace, working' : 'Workspace'} aria-pressed={workspace} title="Workspace" onClick={() => setWorkspace(!workspace)}><PanelRight className="h-[18px] w-[18px]" /></button>
      </div>
    </div>
  );
}

/** The chat as Markdown (for Copy as Markdown / Download Chat). */
function transcript(d: ChatData) {
  const head = `# ${d.chat.title || 'Chat'}\n\n`;
  return head + d.messages.filter((m) => m.content).map((m) => (m.role === 'user' ? `## You\n\n${m.content}` : `## Loopy\n\n${m.content}`)).join('\n\n---\n\n') + '\n';
}

/** Table of contents: each prompt, with the headings of the reply under it. Click to jump. */
function TableOfContents({ data, scroller, iconBtn }: { data: ChatData; scroller: React.RefObject<HTMLDivElement | null>; iconBtn: string }) {
  const entries = useMemo(() => {
    const out: { id: string; label: string; level: 0 | 1; heading?: string }[] = [];
    for (const m of data.messages) {
      if (m.role === 'user') { if (m.content.trim()) out.push({ id: m.id, label: m.content.replace(/\s+/g, ' ').slice(0, 90), level: 0 }); continue; }
      const hs = [...(m.content || '').matchAll(/^#{1,3}\s+(.+)$|^\*\*([^*\n]{3,80})\*\*\s*$/gm)].map((x) => (x[1] || x[2]).replace(/[*_`]/g, '').trim()).filter(Boolean).slice(0, 12);
      for (const h of hs) out.push({ id: m.id, label: h, level: 1, heading: h });
    }
    return out;
  }, [data.messages]);
  const jump = (e: { id: string; heading?: string }) => {
    const root = scroller.current;
    const msg = root?.querySelector<HTMLElement>(`[data-message-id="${e.id}"]`);
    if (!root || !msg) return;
    let target: HTMLElement = msg;
    if (e.heading) {
      const el = [...msg.querySelectorAll<HTMLElement>('h1,h2,h3,p > strong:only-child')].find((h) => h.textContent?.trim() === e.heading);
      if (el) target = el;
    }
    root.scrollTo({ top: root.scrollTop + target.getBoundingClientRect().top - root.getBoundingClientRect().top - 16, behavior: 'smooth' });
  };
  return (
    <Popover align="end" width={320} trigger={({ toggle, open }) => <button onClick={toggle} className={cx(iconBtn, open && 'bg-n-100')} aria-label="Table of contents" title="Table of contents"><ListTree className="h-[18px] w-[18px]" /></button>}>
      {(close) => (
        <nav aria-label="Table of contents">
          <MenuLabel>Table of contents</MenuLabel>
          {entries.length === 0 && <div className="px-2.5 py-2 text-sm text-mute">Nothing to show yet.</div>}
          {entries.map((e, i) => (
            <button key={i} onClick={() => { close(); jump(e); }} className={cx('w-full text-left rounded-[10px] py-1.5 pr-2.5 text-[13px] hover:bg-n-75 truncate block', e.level ? 'pl-6 text-n-700' : 'pl-2.5 font-medium')}>{e.label}</button>
          ))}
        </nav>
      )}
    </Popover>
  );
}
