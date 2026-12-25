// Chat composer: auto-growing textarea with @mention chips, "/" snippets, attachments, tools, connectors, dictation.
import React, { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { Plus, Plug, Wrench, Mic, ArrowUp, Square, X, Check, Loader2, Package, Folder, FileText, ChevronDown, SquareSlash, ExternalLink, BookOpen } from 'lucide-react';
import { api, Asset, PickerTool } from '../../lib/api';
import { useStore } from '../../lib/store';
import { usePrefs } from '../../lib/prefs';
import { CircleButton, Popover, MenuItem, MenuLabel, MenuSep, cx, Segmented } from '../ui';
import type { Mention } from './types';
import { useMissingKeys, MissingKeyHint } from '../keys';

export type SendPayload = { content: string; attachments: { asset_id: string }[]; tool: string | null; tool_options: any; mentions: Mention[] };
export type Prefill = { text: string; mentions?: Mention[]; tool?: string | null; toolOptions?: Record<string, any> | null; n: number } | null;
export type SkillInfo = { id: string; name: string; description: string; source: 'brand' | 'library' | 'built-in'; files: string[] };

type Att = { key: string; name: string; preview?: string; mime: string; asset?: Asset; error?: string };
type Snip = { id: string; title: string; body: string };

// Tool groups in menu order, then the Skills group (one entry per skill, all run through use_skill).
const GROUPS = ['Ads and pages', 'Research', 'Video'];
const ORDER = ['cro_funnel_review', 'build_page', 'static_ad_generator', 'angle_finder', 'web_search', 'comment_scraper', 'shortform_research', 'find_shortform_creators', 'transcript', 'video_analyzer', 'create_video_cuts'];
const SKILL_TOOL = 'use_skill';
const SOURCE_ORDER = { brand: 0, library: 1, 'built-in': 2 } as const;

/** Skills for the current brand, fetched once per brand and shared by every composer. */
const skillCache = new Map<string, Promise<SkillInfo[]>>();
export function useSkills(brandId: string | null | undefined) {
  const [skills, setSkills] = useState<SkillInfo[] | null>(null);
  useEffect(() => {
    const key = brandId || '';
    if (!skillCache.has(key)) skillCache.set(key, api.get<{ skills: SkillInfo[] }>('/api/skills').then((r) => r.skills).catch(() => { skillCache.delete(key); return []; }));
    let live = true;
    skillCache.get(key)!.then((x) => live && setSkills(x));
    return () => { live = false; };
  }, [brandId]);
  return skills;
}
export const clearSkillCache = () => skillCache.clear();
const rank = (t: PickerTool) => { const i = ORDER.indexOf(t.name); return i < 0 ? 99 : i; };

/** Speech recognition errors in plain words. */
export const DICTATION_ERRORS: Record<string, string> = {
  'not-allowed': 'Microphone access is blocked. Allow the microphone for this site in your browser, then try again.',
  'service-not-allowed': 'Dictation is turned off in this browser. Allow the microphone for this site, then try again.',
  'audio-capture': 'No microphone found. Plug one in or check your sound settings.',
  network: 'Dictation needs an internet connection in this browser.',
};

export function Composer({ onSend, running, onStop, waiting = 0, prefill, menuSide = 'bottom', autoFocus, disabled, placeholder, suggestion }: {
  onSend: (p: SendPayload) => Promise<boolean | void> | boolean | void; running?: boolean; onStop?: () => void; waiting?: number; prefill?: Prefill; menuSide?: 'top' | 'bottom'; autoFocus?: boolean; disabled?: boolean;
  /** Placeholder for the empty box (default "Ask Loopy anything..."). */
  placeholder?: string;
  /** Next-message suggestion shown in the empty box; Tab accepts it (Settings → General → Tab autocomplete). */
  suggestion?: string | null;
}) {
  const { products, projects, catalog, toast, brand } = useStore();
  const prefs = usePrefs();
  const skills = useSkills(brand?.id);
  const [text, setText] = useState('');
  const [mentions, setMentions] = useState<Mention[]>([]);
  const [atts, setAtts] = useState<Att[]>([]);
  const [tool, setTool] = useState<string | null>(null);
  const [toolOpts, setToolOpts] = useState<Record<string, any>>({});
  const [keepTool, setKeepTool] = useState(() => localStorage.getItem('lb.keepTool') === '1');
  const [caret, setCaret] = useState(0);
  const [menuIdx, setMenuIdx] = useState(0);
  const [menuDismissed, setMenuDismissed] = useState<string | null>(null);
  const [snips, setSnips] = useState<Snip[] | null>(null);
  const [sending, setSending] = useState(false);
  const [drag, setDrag] = useState(false);
  const ta = useRef<HTMLTextAreaElement>(null);
  const back = useRef<HTMLDivElement>(null);
  const fileIn = useRef<HTMLInputElement>(null);

  useEffect(() => { localStorage.setItem('lb.keepTool', keepTool ? '1' : '0'); }, [keepTool]);
  const pendingOpts = useRef<Record<string, any> | null>(null);
  useEffect(() => {
    if (!prefill) return;
    setText(prefill.text);
    setMentions(prefill.mentions || []);
    if (prefill.tool !== undefined) {
      if (prefill.tool === tool) setToolOpts(prefill.toolOptions || {});
      else { pendingOpts.current = prefill.toolOptions || null; setTool(prefill.tool); }
    }
    requestAnimationFrame(() => { const el = ta.current; if (el) { el.focus(); el.setSelectionRange(prefill.text.length, prefill.text.length); setCaret(prefill.text.length); } });
  }, [prefill?.n]); // eslint-disable-line react-hooks/exhaustive-deps

  // Auto-grow.
  useLayoutEffect(() => {
    const el = ta.current; if (!el) return;
    el.style.height = '0px';
    el.style.height = `${Math.min(el.scrollHeight, 260)}px`;
    if (back.current) back.current.scrollTop = el.scrollTop;
  }, [text]);

  const tools = useMemo(() => (catalog?.tools || []).slice().sort((a, b) => rank(a) - rank(b)), [catalog]);
  const toolInfo = tools.find((t) => t.name === tool) || null;
  // A picked skill is sent by folder id (toolOptions.name); its display name comes from the catalog.
  const skillId: string | null = tool === SKILL_TOOL && toolOpts.name ? String(toolOpts.name) : null;
  const skillName = skillId ? (skills || []).find((k) => k.id === skillId || k.name === skillId)?.name || skillId : null;
  const pickSkill = (name: string) => { pendingOpts.current = { name }; setTool(SKILL_TOOL); if (tool === SKILL_TOOL) { setToolOpts({ name }); pendingOpts.current = null; } };
  useEffect(() => {
    // Options set together with the tool (a picked skill, a prefill) win over the tool's defaults.
    if (pendingOpts.current) { setToolOpts(pendingOpts.current); pendingOpts.current = null; return; }
    // Defaults for a tool's options when it is picked.
    if (!toolInfo || !Array.isArray(toolInfo.options)) { setToolOpts({}); return; }
    setToolOpts(Object.fromEntries(toolInfo.options.map((o: any) => [o.key, o.default ?? (o.type === 'multi' ? [] : o.choices?.[0]?.value)])));
  }, [tool]); // eslint-disable-line react-hooks/exhaustive-deps

  // ---- @mention and /snippet triggers (based on the text before the caret)
  const before = text.slice(0, caret);
  const atMatch = before.match(/(^|\s)@([^@\n]{0,40})$/);
  const slashMatch = before.match(/(^|\n)\/([^\n]{0,40})$/);
  const atStart = atMatch ? caret - atMatch[2].length - 1 : -1;
  // An @ that begins an already-inserted mention chip is not a new trigger.
  const atIsChip = atMatch ? mentions.some((m) => text.startsWith(`@${m.name}`, atStart) && caret >= atStart + m.name.length + 1) : false;
  const trigger = atMatch && !atIsChip ? { kind: 'mention' as const, q: atMatch[2], start: atStart } : slashMatch ? { kind: 'snippet' as const, q: slashMatch[2], start: caret - slashMatch[2].length - 1 } : null;
  const triggerKey = trigger ? `${trigger.kind}:${trigger.start}` : null;

  const mentionItems = useMemo(() => {
    if (trigger?.kind !== 'mention') return [];
    const q = trigger.q.toLowerCase().trim();
    const m = (n: string) => !q || n.toLowerCase().includes(q);
    return [
      ...products.filter((p) => m(p.name)).slice(0, 8).map((p) => ({ type: 'product' as const, id: p.id, name: p.name, thumb: p.hero?.url })),
      ...projects.filter((p) => m(p.name)).slice(0, 8).map((p) => ({ type: 'project' as const, id: p.id, name: p.name, thumb: undefined as string | undefined })),
    ];
  }, [trigger?.kind, trigger?.q, products, projects]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (trigger?.kind === 'snippet' && snips === null) api.get<Snip[]>('/api/snippets').then(setSnips).catch(() => setSnips([]));
  }, [trigger?.kind, snips]);
  const snippetItems = useMemo(() => {
    if (trigger?.kind !== 'snippet') return [];
    const q = trigger.q.toLowerCase();
    return (snips || []).filter((s) => !q || s.title.toLowerCase().includes(q) || s.body.toLowerCase().includes(q)).slice(0, 8);
  }, [trigger?.kind, trigger?.q, snips]); // eslint-disable-line react-hooks/exhaustive-deps
  const items = trigger?.kind === 'mention' ? mentionItems : snippetItems;
  // Close once the user has typed past any match (e.g. "@ " in normal prose, or "/ something").
  const menuOpen = !!trigger && menuDismissed !== triggerKey && !(items.length === 0 && /\s/.test(trigger.q) && (trigger.kind === 'mention' || snips !== null));
  useEffect(() => { setMenuIdx(0); }, [triggerKey, trigger?.q]);

  const replaceRange = (start: number, end: number, insert: string) => {
    const next = text.slice(0, start) + insert + text.slice(end);
    setText(next);
    const pos = start + insert.length;
    requestAnimationFrame(() => { ta.current?.focus(); ta.current?.setSelectionRange(pos, pos); setCaret(pos); });
  };
  const pickMention = (it: { type: 'product' | 'project'; id: string; name: string }) => {
    if (!trigger) return;
    replaceRange(trigger.start, caret, `@${it.name} `);
    setMentions((ms) => (ms.some((m) => m.id === it.id) ? ms : [...ms, { type: it.type, id: it.id, name: it.name }]));
  };
  const pickSnippet = (s: Snip) => {
    if (!trigger) return;
    replaceRange(trigger.start, caret, s.body);
    api.post(`/api/snippets/${s.id}/used`).catch(() => {});
  };

  // ---- attachments
  const addFiles = useCallback(async (files: FileList | File[]) => {
    const list = Array.from(files).slice(0, 10);
    for (const f of list) {
      const key = `${Date.now()}-${Math.random()}`;
      const preview = f.type.startsWith('image/') || f.type.startsWith('video/') ? URL.createObjectURL(f) : undefined;
      setAtts((a) => [...a, { key, name: f.name || 'pasted image', preview, mime: f.type }]);
      try {
        const asset = await api.upload(f.name ? f : new File([f], `pasted-${Date.now()}.png`, { type: f.type }));
        setAtts((a) => a.map((x) => (x.key === key ? { ...x, asset } : x)));
      } catch (e: any) {
        setAtts((a) => a.map((x) => (x.key === key ? { ...x, error: e.message } : x)));
        toast(`Upload failed: ${e.message}`, 'error');
      }
    }
  }, [toast]);
  const onPaste = (e: React.ClipboardEvent) => {
    const files = Array.from(e.clipboardData.files || []);
    if (files.length) { e.preventDefault(); addFiles(files); }
  };

  // ---- dictation
  const SR: any = typeof window !== 'undefined' ? (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition : null;
  const rec = useRef<any>(null);
  const [listening, setListening] = useState(false);
  const toggleDictation = () => {
    if (listening) { rec.current?.stop(); return; }
    const r = new SR();
    r.continuous = true; r.interimResults = false; r.lang = navigator.language || 'en-US';
    r.onresult = (ev: any) => {
      let s = '';
      for (let i = ev.resultIndex; i < ev.results.length; i++) if (ev.results[i].isFinal) s += ev.results[i][0].transcript;
      if (s) setText((t) => (t && !/\s$/.test(t) ? `${t} ` : t) + s.trim());
    };
    r.onend = () => setListening(false);
    r.onerror = (e: any) => { setListening(false); if (e.error !== 'aborted' && e.error !== 'no-speech') toast(DICTATION_ERRORS[e.error] || `Dictation stopped (${e.error}).`, 'error'); };
    rec.current = r;
    r.start();
    setListening(true);
  };
  useEffect(() => () => rec.current?.abort?.(), []);

  // ---- send
  const uploading = atts.some((a) => !a.asset && !a.error);
  const missingKeys = useMissingKeys(['ai']);
  const canSend = !disabled && !missingKeys.length && !sending && !uploading && (text.trim().length > 0 || atts.some((a) => a.asset));
  const send = async () => {
    if (!canSend) return;
    const content = text.trim();
    const used = mentions.filter((m) => content.includes(`@${m.name}`));
    setSending(true);
    try {
      const ok = await onSend({ content, attachments: atts.filter((a) => a.asset).map((a) => ({ asset_id: a.asset!.id })), tool, tool_options: tool && Object.keys(toolOpts).length ? toolOpts : null, mentions: used });
      if (ok === false) return;
      setText(''); setMentions([]); setAtts([]); setCaret(0);
      if (!keepTool) setTool(null);
      rec.current?.stop?.();
    } finally { setSending(false); }
  };

  const ghost = prefs.tab_autocomplete !== false && !text && !disabled && suggestion ? suggestion : null;
  const onKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (menuOpen && items.length) {
      if (e.key === 'ArrowDown') { e.preventDefault(); setMenuIdx((i) => (i + 1) % items.length); return; }
      if (e.key === 'ArrowUp') { e.preventDefault(); setMenuIdx((i) => (i - 1 + items.length) % items.length); return; }
      if (e.key === 'Enter' || e.key === 'Tab') {
        e.preventDefault();
        const it: any = items[menuIdx];
        if (trigger?.kind === 'mention') pickMention(it); else pickSnippet(it);
        return;
      }
    }
    if (menuOpen && e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); setMenuDismissed(triggerKey); return; }
    if (e.key === 'Tab' && !e.shiftKey && ghost) { e.preventDefault(); setText(ghost); requestAnimationFrame(() => { const el = ta.current; if (el) { el.setSelectionRange(ghost.length, ghost.length); setCaret(ghost.length); } }); return; }
    if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); send(); }
  };

  // Backdrop with highlighted @mentions (same metrics as the textarea, text transparent).
  const highlighted = useMemo(() => {
    const names = mentions.map((m) => `@${m.name}`).sort((a, b) => b.length - a.length);
    if (!names.length) return [text + '\u200b'];
    const rx = new RegExp(`(${names.map((n) => n.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|')})`, 'g');
    const out: React.ReactNode[] = [];
    let last = 0; let m: RegExpExecArray | null; let k = 0;
    while ((m = rx.exec(text))) {
      out.push(text.slice(last, m.index));
      out.push(<mark key={k++} className="bg-chip text-transparent rounded-[6px] shadow-[0_0_0_2px_rgb(var(--c-chip))]">{m[0]}</mark>);
      last = m.index + m[0].length;
    }
    out.push(text.slice(last) + '\u200b');
    return out;
  }, [text, mentions]);

  const productMention = mentions.find((m) => m.type === 'product' && text.includes(`@${m.name}`));
  const mentionedProduct = productMention ? products.find((p) => p.id === productMention.id) : null;
  const mentionedProject = !mentionedProduct ? mentions.find((m) => m.type === 'project' && text.includes(`@${m.name}`)) : null;

  const textCls = 'w-full px-[17px] pt-[14px] pb-1 text-[16px] leading-[24px] whitespace-pre-wrap break-words font-sans';

  return (
    <div className="relative w-full">
      {(mentionedProduct || mentionedProject) && (
        <div className="mx-4 mb-[-10px] rounded-t-[18px] bg-n-50 border border-b-0 border-ink/5 px-4 pt-2.5 pb-4 text-[13px] text-n-750 flex items-center gap-2.5">
          {mentionedProduct?.hero?.url ? <img src={mentionedProduct.hero.url} className="h-7 w-7 rounded-md object-cover shrink-0" alt="" /> : <span className="h-7 w-7 rounded-md bg-surface flex items-center justify-center shrink-0">{mentionedProduct ? <Package className="h-4 w-4" /> : <Folder className="h-4 w-4" />}</span>}
          <span className="line-clamp-2"><b className="font-semibold text-ink">@{mentionedProduct?.name || mentionedProject?.name}</b>{mentionedProduct ? ` - ${mentionedProduct.description || mentionedProduct.facts?.map((f) => `${f.label}: ${f.value}`).join(', ') || 'No description yet.'}` : ' - Project'}</span>
        </div>
      )}
      <div
        className={cx('relative bg-surface rounded-composer shadow-composer border border-ink/[0.04] transition-colors', drag && 'ring-2 ring-ink/20')}
        onDragOver={(e) => { if (e.dataTransfer.types.includes('Files')) { e.preventDefault(); setDrag(true); } }}
        onDragLeave={() => setDrag(false)}
        onDrop={(e) => { if (e.dataTransfer.files.length) { e.preventDefault(); setDrag(false); addFiles(e.dataTransfer.files); } }}
      >
        {atts.length > 0 && (
          <div className="flex flex-wrap gap-2 px-4 pt-3.5">
            {atts.map((a) => (
              <div key={a.key} className="group relative h-16 w-16 rounded-xl overflow-hidden bg-pill flex items-center justify-center" title={a.name}>
                {a.preview && a.mime.startsWith('image/') ? <img src={a.preview} className="h-full w-full object-cover" alt={a.name} />
                  : a.preview && a.mime.startsWith('video/') ? <video src={a.preview} className="h-full w-full object-cover" muted />
                  : <div className="flex flex-col items-center gap-0.5 px-1"><FileText className="h-5 w-5 text-n-700" /><span className="text-[9px] text-mute truncate w-14 text-center">{a.name}</span></div>}
                {!a.asset && !a.error && <div className="absolute inset-0 bg-surface/60 flex items-center justify-center"><Loader2 className="h-4 w-4 animate-spin" /></div>}
                {a.error && <div className="absolute inset-0 bg-red-50/80 flex items-center justify-center text-[10px] text-red-600">Failed</div>}
                <button onClick={() => setAtts((x) => x.filter((y) => y.key !== a.key))} className="absolute top-1 right-1 h-5 w-5 rounded-full bg-black/70 text-white hidden group-hover:flex items-center justify-center" aria-label={`Remove ${a.name}`}><X className="h-3 w-3" /></button>
              </div>
            ))}
          </div>
        )}
        <div className="relative">
          <div ref={back} aria-hidden className={cx(textCls, 'absolute inset-0 overflow-hidden text-transparent pointer-events-none')}>{highlighted}</div>
          <textarea
            ref={ta}
            aria-label="Message"
            autoFocus={autoFocus}
            rows={1}
            value={text}
            placeholder={ghost ? `${ghost}  ⇥ Tab` : skillName ? `What should Loopy make with ${skillName}?` : placeholder || 'Ask Loopy anything...'}
            onChange={(e) => { setText(e.target.value); setCaret(e.target.selectionStart); }}
            onSelect={(e) => setCaret((e.target as HTMLTextAreaElement).selectionStart)}
            onKeyDown={onKeyDown}
            onPaste={onPaste}
            onScroll={(e) => { if (back.current) back.current.scrollTop = (e.target as HTMLTextAreaElement).scrollTop; }}
            className={cx(textCls, 'relative block resize-none bg-transparent outline-none placeholder:text-n-500 min-h-[38px] caret-ink')}
          />
        </div>
        <div className="flex items-center gap-2 px-3 pb-3 pt-1.5">
          <input ref={fileIn} type="file" multiple hidden accept="image/*,video/*,audio/*,.pdf,.txt,.csv,.md,.doc,.docx" onChange={(e) => { if (e.target.files) addFiles(e.target.files); e.target.value = ''; }} />
          <CircleButton aria-label="Add files or photos" title="Add files or photos" onClick={() => fileIn.current?.click()}><Plus className="h-[18px] w-[18px]" /></CircleButton>
          <ConnectorsMenu />
          <Popover width={300} side={menuSide === 'top' ? 'top' : 'bottom'} trigger={({ toggle, open }) => <CircleButton aria-label="Tools" title="Tools" aria-haspopup="menu" aria-expanded={open} onClick={toggle} className={open ? '!bg-n-200' : ''}><Wrench className="h-[17px] w-[17px]" /></CircleButton>}>
            {(close) => {
              const pick = (name: string | null) => { setTool(name); close(); ta.current?.focus(); };
              const extra = [...new Set(tools.map((t) => (t as any).group || 'Research'))].filter((g) => !GROUPS.includes(g) && g !== 'Skills');
              const skillList = (skills || []).slice().sort((a, b) => SOURCE_ORDER[a.source] - SOURCE_ORDER[b.source] || a.name.localeCompare(b.name));
              const hasSkillTool = tools.some((t) => t.name === SKILL_TOOL);
              return (
                <div role="menu" aria-label="Tools" className="max-h-[min(70vh,620px)] overflow-y-auto">
                  {GROUPS.concat(extra).map((g) => {
                    const ts = tools.filter((t) => ((t as any).group || 'Research') === g && t.name !== SKILL_TOOL);
                    if (!ts.length) return null;
                    return (
                      <div key={g} role="group" aria-label={g}>
                        <MenuLabel>{g}</MenuLabel>
                        {ts.map((t) => <ToolRow key={t.name} label={t.label} sub={t.description} checked={tool === t.name} onClick={() => pick(t.name)} />)}
                      </div>
                    );
                  })}
                  {hasSkillTool && (
                    <div role="group" aria-label="Skills">
                      <div className="flex items-center pr-1"><MenuLabel>Skills</MenuLabel><Link to="/skills" onClick={close} className="ml-auto text-[11.5px] text-mute hover:text-ink pt-1">Manage</Link></div>
                      {skills === null && <div className="px-2.5 py-2 text-sm text-mute flex items-center gap-2"><Loader2 className="h-4 w-4 animate-spin" />Loading skills</div>}
                      {skills?.length === 0 && <Link to="/skills" onClick={close} className="block px-2.5 py-2 text-[13px] text-mute hover:text-ink">No skills yet. Link a skills folder</Link>}
                      {skillList.map((sk) => <ToolRow key={sk.id} icon={<BookOpen className="h-3.5 w-3.5" />} label={sk.name} sub={sk.description} checked={skillId === sk.id || skillId === sk.name} onClick={() => { pickSkill(sk.id); close(); ta.current?.focus(); }} />)}
                    </div>
                  )}
                  <MenuSep />
                  <ToolRow label="No tools" checked={!tool} onClick={() => pick(null)} />
                  <div role="group" aria-label="Keep this tool on">
                    <button role="menuitemcheckbox" aria-checked={keepTool} onClick={() => setKeepTool(!keepTool)} className="w-full px-2.5 py-2 flex items-center justify-between text-sm rounded-[10px] hover:bg-n-75">
                      <span>Keep this tool on</span>
                      <span aria-hidden className={cx('relative h-[22px] w-[38px] rounded-full transition-colors', keepTool ? 'bg-btn' : 'bg-n-300')}><span className={cx('absolute top-[3px] h-4 w-4 rounded-full bg-surface shadow transition-all', keepTool ? 'left-[19px]' : 'left-[3px]')} /></span>
                    </button>
                  </div>
                </div>
              );
            }}
          </Popover>
          {toolInfo && (
            <span className="inline-flex items-center gap-1.5 h-10 rounded-full bg-pill pl-3.5 pr-2 text-[13.5px] font-medium max-w-[280px]">
              {skillName ? <BookOpen className="h-3.5 w-3.5 text-n-700 shrink-0" /> : <Wrench className="h-3.5 w-3.5 text-n-700 shrink-0" />}<span className="truncate">{skillName || toolInfo.label}</span>
              <button onClick={() => setTool(null)} className="h-6 w-6 rounded-full hover:bg-n-250 flex items-center justify-center shrink-0" aria-label={`Remove ${skillName || toolInfo.label}`}><X className="h-3.5 w-3.5" /></button>
            </span>
          )}
          {toolInfo && Array.isArray(toolInfo.options) && toolInfo.options.map((o: any) => <ToolOption key={o.key} opt={o} value={toolOpts[o.key]} onChange={(v) => setToolOpts((s) => ({ ...s, [o.key]: v }))} />)}
          <div className="ml-auto flex items-center gap-2">
            {waiting > 0 && <span className="text-[12.5px] text-mute mr-1" role="status">{waiting} Waiting</span>}
            <MissingKeyHint missing={missingKeys} className="mr-1" compact />
            {SR && <CircleButton aria-label={listening ? 'Stop dictation' : 'Start dictation'} title={listening ? 'Stop dictation' : 'Start dictation'} active={listening} onClick={toggleDictation}><Mic className="h-[17px] w-[17px]" /></CircleButton>}
            {running && !canSend
              ? <button aria-label="Stop" title="Stop (Esc)" onClick={onStop} className="h-10 w-10 rounded-full bg-btn text-on-btn flex items-center justify-center hover:bg-btn-hover"><Square className="h-3.5 w-3.5 fill-white" /></button>
              : <button aria-label="Send" title={running ? 'Send (steers the current reply)' : 'Send'} disabled={!canSend} onClick={send} className={cx('h-10 w-10 rounded-full flex items-center justify-center text-on-btn transition-colors', canSend ? 'bg-btn hover:bg-btn-hover' : 'bg-off cursor-not-allowed')}>{sending ? <Loader2 className="h-4 w-4 animate-spin" /> : <ArrowUp className="h-[18px] w-[18px]" strokeWidth={2.4} />}</button>}
          </div>
        </div>

        {menuOpen && (
          <div className={cx('absolute left-3 z-40 w-[360px] max-w-[calc(100%-24px)] rounded-2xl bg-surface shadow-pop border border-ink/5 p-1.5', menuSide === 'top' ? 'bottom-full mb-2' : 'top-full mt-2')} role="listbox" aria-label={trigger!.kind === 'mention' ? 'Mention a product, project, connector, Workspace file or ad' : 'Insert a snippet'}>
            {trigger!.kind === 'mention' ? (
              mentionItems.length === 0 ? <div className="px-3 py-3 text-sm text-mute">{products.length + projects.length === 0 ? <>No products or projects yet. <Link className="underline" to="/products">Add a product</Link></> : 'No matches'}</div> : (
                <>
                  <div className="px-2.5 pt-1.5 pb-1 text-[12px] text-mute">Mention a product, project…</div>
                  {(['product', 'project'] as const).map((type) => {
                    const group = mentionItems.map((it, i) => ({ it, i })).filter((x) => x.it.type === type);
                    if (!group.length) return null;
                    return (
                      <div key={type}>
                        <MenuLabel>{type === 'product' ? 'Products' : 'Projects'}</MenuLabel>
                        {group.map(({ it, i }) => (
                          <button key={it.id} role="option" aria-selected={i === menuIdx} onMouseEnter={() => setMenuIdx(i)} onMouseDown={(e) => { e.preventDefault(); pickMention(it); }} className={cx('w-full flex items-center gap-2.5 rounded-[10px] px-2.5 py-2 text-left text-sm', i === menuIdx && 'bg-n-100')}>
                            {it.thumb ? <img src={it.thumb} className="h-6 w-6 rounded-md object-cover" alt="" /> : <span className="h-6 w-6 rounded-md bg-pill flex items-center justify-center">{type === 'product' ? <Package className="h-3.5 w-3.5" /> : <Folder className="h-3.5 w-3.5" />}</span>}
                            <span className="truncate">@{it.name}</span>
                          </button>
                        ))}
                      </div>
                    );
                  })}
                </>
              )
            ) : (
              snips === null ? <div className="px-3 py-3 text-sm text-mute flex items-center gap-2"><Loader2 className="h-4 w-4 animate-spin" />Loading snippets</div>
                : snippetItems.length === 0 ? <div className="px-3 py-3 text-sm text-mute">{snips.length ? 'No matching snippets' : <>No snippets yet. <Link className="underline" to="/snippets">Create one</Link></>}</div>
                : (
                  <>
                    <MenuLabel>Snippets</MenuLabel>
                    {snippetItems.map((s, i) => (
                      <button key={s.id} role="option" aria-selected={i === menuIdx} onMouseEnter={() => setMenuIdx(i)} onMouseDown={(e) => { e.preventDefault(); pickSnippet(s); }} className={cx('w-full flex items-start gap-2.5 rounded-[10px] px-2.5 py-2 text-left', i === menuIdx && 'bg-n-100')}>
                        <SquareSlash className="h-4 w-4 mt-0.5 text-n-700 shrink-0" />
                        <span className="min-w-0"><span className="block text-sm font-medium truncate">{s.title}</span><span className="block text-xs text-mute truncate">{s.body}</span></span>
                      </button>
                    ))}
                  </>
                )
            )}
          </div>
        )}
      </div>
    </div>
  );
}

function ToolRow({ label, sub, checked, onClick, icon }: { label: string; sub?: string; checked: boolean; onClick: () => void; icon?: React.ReactNode }) {
  return (
    <button role="menuitemradio" aria-checked={checked} onClick={onClick} className={cx('w-full flex items-center gap-2.5 rounded-[10px] px-2.5 py-2 text-left text-sm hover:bg-n-75', checked && 'bg-n-100')}>
      {icon && <span className="w-4 h-4 flex items-center justify-center text-n-700 shrink-0">{icon}</span>}
      <span className="flex-1 min-w-0"><span className="block font-medium text-[13.5px] truncate">{label}</span>{sub && <span className="block text-[12px] text-mute truncate">{sub}</span>}</span>
      {checked && <Check className="h-4 w-4 text-ink shrink-0" />}
    </button>
  );
}

function ToolOption({ opt, value, onChange }: { opt: any; value: any; onChange: (v: any) => void }) {
  if (opt.type === 'select') {
    return <Segmented size="sm" value={value} onChange={onChange} options={(opt.choices || []).map((c: any) => ({ value: c.value, label: c.label }))} className="!rounded-full [&>button]:!rounded-full" />;
  }
  if (opt.type === 'multi') {
    const sel: string[] = Array.isArray(value) ? value : [];
    return (
      <Popover width={240} trigger={({ toggle }) => <button onClick={toggle} className="inline-flex items-center gap-1 h-10 rounded-full bg-pill px-3.5 text-[13px] font-medium hover:bg-n-250">{opt.label} · {sel.length}<ChevronDown className="h-3.5 w-3.5" /></button>}>
        <MenuLabel>{opt.label}</MenuLabel>
        {(opt.choices || []).map((c: any) => {
          const on = sel.includes(c.value);
          return <MenuItem key={c.value} active={on} hint={on ? <Check className="h-4 w-4 text-ink" /> : undefined} onClick={() => onChange(on ? sel.filter((x) => x !== c.value) : [...sel, c.value])}>{c.label}</MenuItem>;
        })}
      </Popover>
    );
  }
  return null;
}

function ConnectorsMenu() {
  const [list, setList] = useState<any[] | null>(null);
  const load = () => api.get<any>('/api/connectors').then((r) => setList(Array.isArray(r) ? r : r?.connectors || [])).catch(() => setList([]));
  // Connected tools first, then the featured ones still to connect (Meta).
  const shown = (list || []).filter((c) => c.connected || c.status === 'connected' || c.top);
  return (
    <Popover width={280} onOpenChange={(o) => { if (o) load(); }} trigger={({ toggle, open }) => <CircleButton aria-label="Connectors" title="Connectors" aria-haspopup="menu" aria-expanded={open} onClick={toggle} className={open ? '!bg-n-200' : ''}><Plug className="h-[17px] w-[17px]" /></CircleButton>}>
      {(close) => (
        <div role="menu" aria-label="Connectors">
          {list === null && <div className="px-3 py-2 text-sm text-mute flex items-center gap-2"><Loader2 className="h-4 w-4 animate-spin" />Loading</div>}
          {list !== null && shown.length === 0 && <div className="px-3 py-2 text-sm text-mute">No connectors yet.</div>}
          {shown.map((c) => {
            const on = c.connected || c.status === 'connected';
            return (
              <div key={c.id} role="group" aria-label={c.name}>
                {on ? (
                  <div role="menuitem" className="flex items-center gap-2.5 px-2.5 py-2 text-sm">
                    <Plug className="h-4 w-4 text-n-700" /><span className="flex-1 truncate">{c.name}</span>
                    <span className="text-xs text-green-700 inline-flex items-center gap-1"><Check className="h-3.5 w-3.5" />Connected</span>
                  </div>
                ) : (
                  <Link role="menuitem" aria-label={`Connect ${c.name}`} to={`/connectors?connect=${encodeURIComponent(c.id)}`} onClick={close} className="flex items-center gap-2.5 rounded-[10px] px-2.5 py-2 text-sm hover:bg-n-75">
                    <Plug className="h-4 w-4 text-n-700" /><span className="flex-1 truncate">{c.name}</span><span className="text-xs font-medium">Connect</span>
                  </Link>
                )}
              </div>
            );
          })}
          <MenuSep />
          <Link to="/connectors" onClick={close} className="flex items-center gap-2.5 rounded-[10px] px-2.5 py-2 text-sm hover:bg-n-75"><ExternalLink className="h-4 w-4 text-n-700" />Manage connectors</Link>
        </div>
      )}
    </Popover>
  );
}
