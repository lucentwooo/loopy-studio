// Settings sections: General, Usage, Archive.
import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { ChevronLeft, ChevronRight, ChevronDown, CheckCircle2, XCircle, RotateCcw, Archive as ArchiveIcon } from 'lucide-react';
import { api, Asset } from '../../../lib/api';
import { useStore } from '../../../lib/store';
import { Button, Input, Textarea, Field, Spinner, Empty, Switch, Segmented, cx, timeAgo, LINK } from '../../ui';
import { fmtMoney } from '../common';
import { getTheme, setTheme, type Theme } from '../../../lib/theme';

export const Section = ({ title, children, sub, id, action }: { title: ReactNode; children: ReactNode; sub?: ReactNode; id?: string; action?: ReactNode }) => (
  <section id={id} aria-label={typeof title === 'string' ? title : undefined} className="mb-9 scroll-mt-6">
    <div className={cx('flex items-center gap-3', !!action && '-my-1')}><h2 className="text-[15px] font-semibold">{title}</h2>{action && <div className="ml-auto">{action}</div>}</div>
    {sub && <p className="text-[13px] text-mute mt-0.5">{sub}</p>}
    <div className="mt-3">{children}</div>
  </section>
);

type General = { chat_model: string; fast_model: string; vision_model: string; daily_budget_usd: number; monthly_budget_usd: number; overrides: Record<string, any>; keys: { ai: boolean; openrouter: boolean; kie: boolean; revana: boolean; media: boolean }; ai: AiStatus; media: { preference: MediaPref; active: 'kie' | 'revana' | null }; env_file: string; data_dir: string; port: number };

type MediaPref = 'auto' | 'revana' | 'kie';

type GeneralForm = { chat_model: string; fast_model: string; daily_budget_usd: string; monthly_budget_usd: string };
const toForm = (x: General): GeneralForm => ({ chat_model: x.chat_model, fast_model: x.fast_model, daily_budget_usd: String(x.daily_budget_usd), monthly_budget_usd: String(x.monthly_budget_usd) });

export function General() {
  const { toast } = useStore();
  const [g, setG] = useState<General | null>(null);
  const [form, setForm] = useState<GeneralForm>({ chat_model: '', fast_model: '', daily_budget_usd: '', monthly_budget_usd: '' });
  const [saving, setSaving] = useState(false);
  const load = useCallback(() => api.get<General>('/api/workspace/general').then((x) => { setG(x); setForm(toForm(x)); }), []);
  useEffect(() => { load(); }, [load]);
  // Opened from a "Missing key" hint: bring the keys section into view.
  useEffect(() => { const h = window.location.hash; if (g && (h === '#provider-keys' || h === '#ai-service')) document.getElementById(h.slice(1))?.scrollIntoView({ block: 'start' }); }, [!!g]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!g) return <Spinner className="h-5 w-5 text-mute" />;
  // Only fields that differ from what the server has, so saving does not pin .env defaults as overrides.
  const saved = toForm(g);
  const changed = (Object.keys(form) as (keyof GeneralForm)[]).filter((k) => form[k].trim() !== saved[k]);
  // Each Save button saves only its own section's fields.
  const save = async (keys: (keyof GeneralForm)[]) => {
    const mine = changed.filter((k) => keys.includes(k));
    if (!mine.length) return;
    setSaving(true);
    try { await api.put('/api/workspace/general', Object.fromEntries(mine.map((k) => [k, form[k].trim()]))); toast('Settings saved'); load(); } catch (e: any) { toast(e.message, 'error'); } finally { setSaving(false); }
  };
  const BUDGET: (keyof GeneralForm)[] = ['daily_budget_usd', 'monthly_budget_usd'];
  const MODELS: (keyof GeneralForm)[] = ['chat_model', 'fast_model'];
  const reset = async (k: string) => { await api.put('/api/workspace/general', { [k]: null }); load(); };
  const Over = ({ k }: { k: string }) => (g.overrides[k] !== undefined ? <button onClick={() => reset(k)} className="ml-2 text-[11.5px] font-normal text-mute underline">Reset to default</button> : null);
  return (
    <>
      <Preferences />
      <AiService initial={g.ai} />
      <Section title="Budgets" sub="Paid jobs that would go over the daily cap are refused. The monthly budget drives the Usage meter.">
        <div className="grid sm:grid-cols-2 gap-4">
          <Field label={<>Daily cap (USD)<Over k="daily_budget_usd" /></>}><Input type="number" min={1} value={form.daily_budget_usd} onChange={(e) => setForm({ ...form, daily_budget_usd: e.target.value })} /></Field>
          <Field label="Monthly budget (USD)"><Input type="number" min={1} value={form.monthly_budget_usd} onChange={(e) => setForm({ ...form, monthly_budget_usd: e.target.value })} /></Field>
        </div>
        <div className="mt-4"><Button size="sm" variant="primary" loading={saving} disabled={!changed.some((k) => BUDGET.includes(k))} onClick={() => save(BUDGET)}>Save</Button></div>
      </Section>
      <ProviderKeys keys={g.keys} media={g.media} onSaved={(next) => setG((x) => (x ? { ...x, keys: next.keys, media: next.media } : x))} />
      <Advanced>
        <div>
          <h3 className="text-[14px] font-semibold">OpenRouter models</h3>
          <p className="text-[13px] text-mute mt-0.5">Used only when the AI service is OpenRouter. Saved here, they replace the models set in the settings file.</p>
          <div className="mt-3 grid sm:grid-cols-2 gap-4">
            <Field label={<>Chat model<Over k="chat_model" /></>} hint="Used by Loopy in chat and for analysis."><Input value={form.chat_model} onChange={(e) => setForm({ ...form, chat_model: e.target.value })} spellCheck={false} /></Field>
            <Field label={<>Fast model<Over k="fast_model" /></>} hint="Titles, extraction and quick JSON tasks."><Input value={form.fast_model} onChange={(e) => setForm({ ...form, fast_model: e.target.value })} spellCheck={false} /></Field>
          </div>
          <div className="mt-4"><Button size="sm" variant="primary" loading={saving} disabled={!changed.some((k) => MODELS.includes(k))} onClick={() => save(MODELS)}>Save models</Button></div>
        </div>
        <div>
          <h3 className="text-[14px] font-semibold">Files and server</h3>
          <p className="text-[13px] text-mute mt-0.5">Where this workspace keeps its data, and the names to use if you edit the settings file yourself.</p>
          <dl className="mt-3 rounded-2xl border border-line divide-y divide-line text-[13px]">
            {([
              ['Data folder', g.data_dir],
              ['Settings file', g.env_file],
              ['Server port', String(g.port)],
              ['Model names', 'LB_CHAT_MODEL, LB_FAST_MODEL'],
              ['Key names', PROVIDERS.map((x) => x.env).join(', ')],
            ] as [string, string][]).map(([k, v]) => (
              <div key={k} className="flex flex-wrap items-baseline gap-x-4 gap-y-1 px-4 py-2.5">
                <dt className="w-[120px] shrink-0 text-mute">{k}</dt>
                <dd className="flex-1 min-w-0"><code className="bg-pill rounded px-1 break-all">{v}</code></dd>
              </div>
            ))}
          </dl>
        </div>
      </Advanced>
    </>
  );
}

/** Collapsed by default: settings most people never need (models, file paths, server port, variable names). */
function Advanced({ children }: { children: ReactNode }) {
  const [open, setOpen] = useState(() => window.location.hash === '#advanced');
  return (
    <section id="advanced" aria-label="Advanced" className="mb-9 scroll-mt-6">
      <button type="button" aria-expanded={open} aria-controls="advanced-body" onClick={() => setOpen(!open)} className="group flex w-full items-center gap-2 text-left">
        <span className="flex-1 min-w-0">
          <span className="block text-[15px] font-semibold">Advanced</span>
          <span className="block text-[13px] text-mute mt-0.5">Models, file locations and the server port. Most people never need these.</span>
        </span>
        <ChevronDown className={cx('h-4 w-4 shrink-0 text-mute transition-transform', open && 'rotate-180')} />
      </button>
      {open && <div id="advanced-body" className="mt-4 space-y-8">{children}</div>}
    </section>
  );
}

type AiId = 'claude' | 'codex' | 'openrouter';
type AiStatus = { preference: 'auto' | AiId; active: AiId | null; services: Record<AiId, { installed: boolean; signedIn: boolean }> };
const AI_SERVICES: { id: AiId; name: string; use: string; setup: ReactNode; url: string }[] = [
  { id: 'claude', name: 'Claude Code', use: 'Uses your Claude Pro or Max plan', url: 'https://claude.com/claude-code',
    setup: <>Install Claude Code, then run <code className="bg-pill rounded px-1">claude</code> in a terminal and sign in with your Claude account.</> },
  { id: 'codex', name: 'Codex (ChatGPT)', use: 'Uses your ChatGPT Plus or Pro plan', url: 'https://developers.openai.com/codex/cli',
    setup: <>Install with <code className="bg-pill rounded px-1">npm i -g @openai/codex</code>, then run <code className="bg-pill rounded px-1">codex login</code> and choose Sign in with ChatGPT.</> },
  { id: 'openrouter', name: 'OpenRouter', use: 'Pay as you go with your own key', url: 'https://openrouter.ai/keys',
    setup: <>Paste a key under Provider keys below.</> },
];

/** Which AI runs chat, planning and copy. Claude Code and Codex are the user's own installed apps; Loopy never handles their login. */
function AiService({ initial }: { initial: AiStatus }) {
  const { toast, refreshKeys } = useStore();
  const [st, setSt] = useState<AiStatus>(initial);
  const [busy, setBusy] = useState(false);
  const recheck = async (quiet = false) => {
    setBusy(true);
    try { setSt(await api.get<AiStatus>('/api/workspace/ai?fresh=1')); await refreshKeys(); if (!quiet) toast('Checked again'); }
    catch (e: any) { toast(e.message, 'error'); } finally { setBusy(false); }
  };
  const choose = async (v: AiStatus['preference']) => {
    try { await api.put('/api/workspace/general', { ai_provider: v === 'auto' ? null : v }); await recheck(true); } catch (e: any) { toast(e.message, 'error'); }
  };
  return (
    <Section id="ai-service" title="AI service" sub="Chat, planning and copy run on an AI plan you already pay for, through the app signed in on this computer. Loopy Studio never sees your login.">
      <div className="flex flex-wrap items-center gap-3">
        <div role="radiogroup" aria-label="AI service">
          <Segmented<AiStatus['preference']> size="sm" value={st.preference} onChange={choose}
            options={[{ value: 'auto', label: 'Auto' }, ...AI_SERVICES.map((a) => ({ value: a.id, label: a.name }))]} />
        </div>
        <span className="text-[12.5px] text-mute">{st.active ? <>In use: <span className="text-ink font-medium">{AI_SERVICES.find((a) => a.id === st.active)?.name}</span></> : 'None ready yet'}</span>
      </div>
      <div className="mt-3 rounded-2xl border border-line divide-y divide-line">
        {AI_SERVICES.map((a) => {
          const s = st.services[a.id];
          const label = s.signedIn ? (a.id === 'openrouter' ? 'Key saved' : 'Signed in') : a.id === 'openrouter' ? 'No key' : s.installed ? 'Not signed in' : 'Not installed';
          return (
            <div key={a.id} className="px-4 py-3">
              <div className="flex items-center gap-3">
                {s.signedIn ? <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" /> : <XCircle className="h-4 w-4 shrink-0 text-n-500" />}
                <div className="flex-1 min-w-0"><div className="text-[14px] font-medium">{a.name}{st.active === a.id && <span className="ml-2 rounded-full bg-pill px-2 py-0.5 text-[11.5px] font-medium text-ink">In use</span>}</div><div className="text-[12.5px] text-mute">{a.use}</div></div>
                <span className={cx('shrink-0 text-[12.5px] text-right', s.signedIn ? 'text-emerald-700 dark:text-emerald-400' : 'text-mute')}>{label}</span>
              </div>
              {!s.signedIn && <p className="mt-1.5 pl-7 text-[12.5px] text-n-700">{a.setup} <a href={a.url} target="_blank" rel="noreferrer" className={cx(LINK, 'whitespace-nowrap')}>Learn more</a></p>}
            </div>
          );
        })}
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2 px-4 py-3">
          <span className="flex-1 min-w-[200px] text-[12.5px] text-mute">Auto uses the first one ready: Claude Code, then Codex, then OpenRouter.</span>
          <Button size="sm" loading={busy} onClick={() => recheck()}>Check again</Button>
        </div>
      </div>
    </Section>
  );
}

const PROVIDERS: { id: 'openrouter' | 'kie' | 'revana'; name: string; env: string; use: string; url: string }[] = [
  { id: 'revana', name: 'Revana', env: 'REVANA_API_KEY', use: 'Images, video, voice', url: 'https://revana.si/' },
  { id: 'kie', name: 'KIE', env: 'KIE_API_KEY', use: 'Images, video, voice', url: 'https://kie.ai/' },
  { id: 'openrouter', name: 'OpenRouter', env: 'OPENROUTER_API_KEY', use: 'Optional: chat, analysis and copy if you do not use Claude Code or Codex', url: 'https://openrouter.ai/keys' },
];
const MEDIA_NAME = { revana: 'Revana', kie: 'KIE' } as const;

/** Provider keys: write-only fields. Saved through PUT /api/workspace/provider-keys into .env.local; values never come back. */
function ProviderKeys({ keys, media, onSaved }: { keys: General['keys']; media: General['media']; onSaved: (g: Pick<General, 'keys' | 'media'>) => void }) {
  const { toast, refreshKeys } = useStore();
  const [draft, setDraft] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);
  const chooseMedia = async (v: MediaPref) => {
    try {
      await api.put('/api/workspace/general', { media_provider: v === 'auto' ? null : v });
      const g = await api.get<General>('/api/workspace/general');
      onSaved(g);
      await refreshKeys();
    } catch (e: any) { toast(e.message, 'error'); }
  };
  const mediaNote = media.active
    ? `Images, video and voice use ${MEDIA_NAME[media.active]}.`
    : media.preference === 'auto' ? 'Add a Revana or KIE key to make images, video and voice.' : `Add a ${MEDIA_NAME[media.preference]} key below, or switch to Auto.`;
  const filled = PROVIDERS.filter((p) => (draft[p.id] || '').trim());
  const save = async () => {
    if (!filled.length) return;
    setSaving(true);
    try {
      await api.put('/api/workspace/provider-keys', Object.fromEntries(filled.map((p) => [p.id, draft[p.id].trim()])));
      setDraft({});
      // Status comes from GET (booleans only), the same source as the rest of the app.
      const g = await api.get<General>('/api/workspace/general');
      onSaved(g);
      await refreshKeys();
      toast(filled.length > 1 ? 'Keys saved' : `${filled[0].name} key saved`);
    } catch (e: any) { toast(e.message, 'error'); } finally { setSaving(false); }
  };
  return (
    <Section id="provider-keys" title="Provider keys" sub="Saved on this computer only. Saved keys are never shown again; paste a new one to replace it.">
      <form className="rounded-2xl border border-line divide-y divide-line" onSubmit={(e) => { e.preventDefault(); save(); }}>
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2.5 px-4 py-3.5">
          <div className="flex-1 min-w-[200px]">
            <div className="text-[14px] font-medium">Images, video and voice</div>
            <div className={cx('text-[12.5px] mt-0.5', media.active ? 'text-mute' : 'text-amber-700 dark:text-amber-400')}>{mediaNote} Auto uses Revana when its key is saved, otherwise KIE.</div>
          </div>
          <div role="radiogroup" aria-label="Service for images, video and voice" className="shrink-0">
            <Segmented<MediaPref> size="sm" value={media.preference} onChange={chooseMedia} options={[{ value: 'auto', label: 'Auto' }, { value: 'revana', label: 'Revana' }, { value: 'kie', label: 'KIE' }]} />
          </div>
        </div>
        {PROVIDERS.map((p) => {
          const ok = keys[p.id];
          return (
            <div key={p.id} className="px-4 py-3">
              <div className="flex items-center gap-3">
                {ok ? <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" /> : <XCircle className="h-4 w-4 shrink-0 text-red-500" />}
                <div className="flex-1 min-w-0"><div className="text-[14px] font-medium">{p.name}</div><div className="text-[12.5px] text-mute">{p.use}</div></div>
                <span className={cx('shrink-0 text-[12.5px] text-right', ok ? 'text-emerald-700 dark:text-emerald-400' : 'text-red-600 dark:text-red-400')}>{ok ? 'Present' : 'Missing'}</span>
              </div>
              <div className="mt-2.5 flex flex-wrap items-center gap-x-3 gap-y-2 pl-7">
                <Input type="password" autoComplete="off" spellCheck={false} aria-label={`${p.name} API key`} placeholder={ok ? 'Paste a new key to replace the saved one' : `Paste your ${p.name} key`}
                  value={draft[p.id] || ''} onChange={(e) => setDraft((d) => ({ ...d, [p.id]: e.target.value }))} className="flex-1 min-w-[200px] font-mono placeholder:font-sans" />
                <a href={p.url} target="_blank" rel="noreferrer" className={cx(LINK, 'text-[12.5px] whitespace-nowrap')}>Get a key</a>
              </div>
            </div>
          );
        })}
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2 px-4 py-3">
          <span className="flex-1 min-w-[200px] text-[12.5px] text-mute">To edit the settings file by hand, see Advanced below.</span>
          <Button size="sm" variant="primary" type="submit" loading={saving} disabled={!filled.length}>Save keys</Button>
        </div>
      </form>
    </Section>
  );
}

/** Workspace preferences (settings key "prefs"): read by chat (downloads, autocomplete) and the agent prompt (nickname, occupation, custom instructions). */
export type Prefs = { theme?: Theme; file_downloads?: boolean; tab_autocomplete?: boolean; nickname?: string; occupation?: string; custom_instructions?: string };
export const PREF_DEFAULTS: Prefs = { file_downloads: false, tab_autocomplete: true, nickname: '', occupation: '', custom_instructions: '' };
const SHORTCUTS: [string, string][] = [['Search', '⌘ K'], ['New chat', '⌘ ⇧ O'], ['Show or hide the sidebar', '⌘ .'], ['Send message', 'Return'], ['New line', '⇧ Return'], ['Mention a product or project', '@'], ['Insert a snippet', '/'], ['Stop the reply', 'Esc'], ['Keyboard shortcuts', '⌘ /']];

/** id: gives the title and description ids (`<id>-label`, `<id>-desc`) so the control can point at them. */
function Row({ id, title, sub, children }: { id?: string; title: ReactNode; sub?: ReactNode; children: ReactNode }) {
  return (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-2.5 px-4 py-3.5">
      <div className="flex-1 min-w-[180px]"><div id={id && `${id}-label`} className="text-[14px] font-medium">{title}</div>{sub && <div id={id && `${id}-desc`} className="text-[12.5px] text-mute mt-0.5">{sub}</div>}</div>
      <div className="shrink-0">{children}</div>
    </div>
  );
}

function Preferences() {
  const { toast } = useStore();
  const [p, setP] = useState<Prefs | null>(null);
  const [all, setAll] = useState(false);
  useEffect(() => { api.get<Record<string, any>>('/api/settings').then((s) => setP({ ...PREF_DEFAULTS, ...(s.prefs || {}) })).catch(() => setP(PREF_DEFAULTS)); }, []);
  const save = async (next: Prefs, msg?: string) => {
    setP(next);
    try { await api.put('/api/settings/prefs', { value: next }); window.dispatchEvent(new CustomEvent('lb:prefs', { detail: next })); if (msg) toast(msg); } catch (e: any) { toast(e.message, 'error'); }
  };
  const resetTips = () => {
    const keys = Object.keys(localStorage).filter((k) => k.startsWith('lb.tip.') || k === 'lb.setup.hidden');
    keys.forEach((k) => localStorage.removeItem(k));
    toast(keys.length ? `All tips will show again (${keys.length} reset)` : 'No tips have been dismissed yet');
  };
  if (!p) return <Spinner className="h-5 w-5 text-mute" />;
  const text = (k: 'nickname' | 'occupation' | 'custom_instructions') => ({ value: p[k] || '', onChange: (e: any) => setP({ ...p, [k]: e.target.value }), onBlur: () => save(p) });
  return (
    <>
      <Section title="Appearance">
        <div className="rounded-2xl border border-line divide-y divide-line">
          <Row title="Theme" sub="System follows your computer's light or dark setting.">
            <div role="radiogroup" aria-label="Theme"><Segmented<Theme> size="sm" value={p.theme || getTheme()} onChange={(t) => { setTheme(t); save({ ...p, theme: t }); }} options={[{ value: 'system', label: 'System' }, { value: 'dark', label: 'Dark' }, { value: 'light', label: 'Light' }]} /></div>
          </Row>
          <Row title="Tips" sub="Bring back the first-run tips and the setup card."><Button size="sm" onClick={resetTips} aria-label="Show tips again">Show again</Button></Row>
        </div>
      </Section>
      <Section title="Chats">
        <div className="rounded-2xl border border-line divide-y divide-line">
          <Row title="What Loopy remembers" sub="See and edit the notes Loopy keeps between chats."><Link to="/settings/memory" className="inline-flex items-center justify-center h-8 px-3 text-[13px] rounded-[10px] font-medium bg-pill text-ink hover:bg-n-250">Manage</Link></Row>
          <Row id="pref-downloads" title="Download button" sub="Show a button to save an answer as a file."><Switch checked={!!p.file_downloads} onChange={(v) => save({ ...p, file_downloads: v })} labelledBy="pref-downloads-label" describedBy="pref-downloads-desc" /></Row>
          <Row id="pref-ideas" title="Message ideas" sub="With an empty chat box, offer a next message you can accept with Tab."><Switch checked={p.tab_autocomplete !== false} onChange={(v) => save({ ...p, tab_autocomplete: v })} labelledBy="pref-ideas-label" describedBy="pref-ideas-desc" /></Row>
        </div>
      </Section>
      <Section title="About you" sub="Loopy uses these in every chat. Saved when you leave a field.">
        <div className="grid sm:grid-cols-2 gap-4">
          <Field label="Nickname"><Input aria-label="Nickname" placeholder="What should Loopy call you?" {...text('nickname')} /></Field>
          <Field label="Occupation"><Input aria-label="Occupation" placeholder="e.g. founder, designer, media buyer" {...text('occupation')} /></Field>
        </div>
        <div className="mt-4"><Field label="Standing instructions"><Textarea aria-label="Standing instructions" rows={4} placeholder="e.g. Keep answers short. Give two options when you write copy." {...text('custom_instructions')} /></Field></div>
      </Section>
      <Section title="Keyboard shortcuts" action={<Button size="sm" variant="ghost" aria-expanded={all} onClick={() => setAll(!all)}>{all ? 'Show fewer' : 'Show all'}</Button>}>
        <div className="rounded-2xl border border-line divide-y divide-line text-[13.5px]">
          {(all ? SHORTCUTS : SHORTCUTS.slice(0, 5)).map(([a, b]) => <div key={a} className="flex justify-between px-4 py-2.5"><span>{a}</span><kbd className="rounded-md bg-pill px-2 py-0.5 text-xs font-medium">{b}</kbd></div>)}
        </div>
      </Section>
    </>
  );
}

type UsageData = { month: string; days: number; total: number; monthly_budget_usd: number; pct: number; by_day: { day: string; cost: number; count: number }[]; by_model: { provider: string; model: string; kind: string; n: number; units: number; unit: string; cost: number }[]; video_minutes: number; video_count: number; kie_credits: number | null; revana_balance_usd?: number | null; today: number; daily_budget_usd: number };

const shiftMonth = (m: string, d: number) => { const [y, mo] = m.split('-').map(Number); const t = new Date(y, mo - 1 + d, 1); return `${t.getFullYear()}-${String(t.getMonth() + 1).padStart(2, '0')}`; };

export function Usage() {
  const [month, setMonth] = useState(() => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`; });
  const [u, setU] = useState<UsageData | null>(null);
  useEffect(() => { setU(null); api.get<UsageData>(`/api/workspace/usage?month=${month}`).then(setU).catch(() => {}); }, [month]);
  const [y, mo] = month.split('-').map(Number);
  const title = new Date(y, mo - 1, 1).toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
  const cells = useMemo(() => {
    const first = new Date(y, mo - 1, 1);
    const n = new Date(y, mo, 0).getDate();
    const byDay = new Map((u?.by_day || []).map((d) => [d.day, d]));
    const out: ({ date: Date; cost: number; count: number } | null)[] = Array.from({ length: first.getDay() }, () => null);
    for (let i = 1; i <= n; i++) {
      const key = `${month}-${String(i).padStart(2, '0')}`;
      const d = byDay.get(key);
      out.push({ date: new Date(y, mo - 1, i), cost: d?.cost || 0, count: d?.count || 0 });
    }
    return out;
  }, [u, month, y, mo]);
  const max = Math.max(0.0001, ...(u?.by_day || []).map((d) => d.cost));
  const isCurrent = month === `${new Date().getFullYear()}-${String(new Date().getMonth() + 1).padStart(2, '0')}`;
  if (!u) return <Spinner className="h-5 w-5 text-mute" />;
  const pct = Math.min(100, u.pct);
  return (
    <>
      <Section title={isCurrent ? 'Usage this month' : `Usage in ${title}`}>
        <div className="rounded-2xl bg-n-50 p-5">
          <div className="flex items-baseline justify-between">
            <span className="text-[14px]">Usage</span>
            <span className="text-[14px] font-semibold">{u.pct < 1 && u.total > 0 ? '<1' : Math.round(u.pct)}% used</span>
          </div>
          <div className="mt-2 h-2 rounded-full bg-n-200 overflow-hidden" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100}><div className={cx('h-full rounded-full', pct > 90 ? 'bg-red-500' : 'bg-btn')} style={{ width: `${Math.max(pct, u.total > 0 ? 1 : 0)}%` }} /></div>
          <div className="mt-1.5 text-[12.5px] text-mute">{fmtMoney(u.total)} of {fmtMoney(u.monthly_budget_usd, 0)} monthly budget (estimated provider cost)</div>
          <div className="grid grid-cols-3 gap-3 mt-5">
            <div><div className="text-[12.5px] text-mute">Video</div><div className="text-[15px] font-semibold">{u.video_minutes.toFixed(1)} min made</div></div>
            <div><div className="text-[12.5px] text-mute">Today</div><div className="text-[15px] font-semibold">{fmtMoney(u.today)} <span className="text-[12.5px] font-normal text-mute">of {fmtMoney(u.daily_budget_usd, 0)} cap</span></div></div>
            {typeof u.revana_balance_usd !== 'number' && (u.kie_credits === null || u.kie_credits === undefined) ? null : typeof u.revana_balance_usd === 'number'
              ? <div><div className="text-[12.5px] text-mute">Revana balance</div><div className="text-[15px] font-semibold">{fmtMoney(u.revana_balance_usd)}</div></div>
              : <div><div className="text-[12.5px] text-mute">KIE credits</div><div className="text-[15px] font-semibold">{Number(u.kie_credits).toLocaleString()}</div></div>}
          </div>
        </div>
      </Section>
      <section className="mb-9">
        <div className="flex items-center gap-2">
          <h2 className="text-[15px] font-semibold">{title}</h2>
          <div className="ml-auto flex gap-1">
            <button aria-label="Previous month" onClick={() => setMonth(shiftMonth(month, -1))} className="h-8 w-8 rounded-full hover:bg-n-100 flex items-center justify-center"><ChevronLeft className="h-4 w-4" /></button>
            <button aria-label="Next month" disabled={isCurrent} onClick={() => setMonth(shiftMonth(month, 1))} className="h-8 w-8 rounded-full hover:bg-n-100 flex items-center justify-center disabled:opacity-30"><ChevronRight className="h-4 w-4" /></button>
          </div>
        </div>
        <div className="mt-3 grid grid-cols-7 gap-1.5 text-center text-[11.5px] text-mute">{['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((d) => <div key={d}>{d}</div>)}</div>
        <div role="list" aria-label={`Usage by day, ${title}`} className="mt-1.5 grid grid-cols-7 gap-1.5">
          {cells.map((c, i) => {
            if (!c) return <div key={i} />;
            const lbl = `${c.date.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' })} · ${c.count ? fmtMoney(c.cost) : 'No usage'}`;
            const level = c.cost ? 0.15 + 0.85 * (c.cost / max) : 0;
            return (
              <div key={i} role="listitem" aria-label={lbl} title={lbl} className="relative h-[58px] rounded-[10px] border border-line px-2 py-1.5 text-left overflow-hidden">
                {level > 0 && <div className="absolute inset-0 bg-ink" style={{ opacity: level * 0.14 }} />}
                <div className="relative text-[12px] font-medium">{c.date.getDate()}</div>
                {c.count > 0 && <div className="relative text-[11px] text-n-750 mt-1 tabular-nums">{fmtMoney(c.cost)}</div>}
              </div>
            );
          })}
        </div>
      </section>
      <Section title="Costs" sub="There is no subscription. You pay your own providers (Revana or KIE, and OpenRouter if you use it) directly for what you use; the daily cap in General stops paid jobs that would go over it.">
        <p className="text-[13px] text-n-700">Amounts here are estimates from provider prices. Your provider dashboards show the exact charges.</p>
      </Section>
      <Section title="By provider and model">
        {!u.by_model.length ? <p className="text-[13.5px] text-mute">No usage this month.</p> : (
          <div className="rounded-2xl border border-line overflow-x-auto">
            <table className="w-full text-[13px]">
              <thead><tr className="text-left text-[12px] text-mute border-b border-line"><th className="font-medium px-4 py-2.5">Provider</th><th className="font-medium px-4 py-2.5">Model</th><th className="font-medium px-4 py-2.5">Kind</th><th className="font-medium px-4 py-2.5 text-right">Calls</th><th className="font-medium px-4 py-2.5 text-right">Units</th><th className="font-medium px-4 py-2.5 text-right">Cost</th></tr></thead>
              <tbody className="divide-y divide-line">
                {u.by_model.map((m, i) => (
                  <tr key={i}><td className="px-4 py-2.5">{m.provider}</td><td className="px-4 py-2.5 font-mono text-[12px]">{m.model || '–'}</td><td className="px-4 py-2.5">{m.kind}</td><td className="px-4 py-2.5 text-right tabular-nums">{m.n}</td><td className="px-4 py-2.5 text-right tabular-nums">{Math.round(m.units || 0).toLocaleString()} {m.unit || ''}</td><td className="px-4 py-2.5 text-right tabular-nums font-medium">{fmtMoney(m.cost, 3)}</td></tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Section>
    </>
  );
}

export function ArchiveSection() {
  const { toast } = useStore();
  const [items, setItems] = useState<Asset[] | null>(null);
  const load = useCallback(() => api.get<Asset[]>('/api/workspace/archive').then(setItems).catch(() => setItems([])), []);
  useEffect(() => { load(); }, [load]);
  const restore = async (a: Asset) => { await api.patch(`/api/assets/${a.id}`, { meta: { archived: false } }); toast('Restored'); load(); };
  return (
    <>
      <Section title="Archived images and videos" sub="Archived items are hidden from galleries. Restore puts them back.">
        {!items ? <Spinner className="h-5 w-5 text-mute" /> : !items.length ? <Empty icon={<ArchiveIcon className="h-5 w-5" />} title="Nothing archived" /> : (
          <div className="grid grid-cols-[repeat(auto-fill,minmax(150px,1fr))] gap-3">
            {items.map((a) => (
              <div key={a.id} className="rounded-xl border border-line overflow-hidden">
                <div className="aspect-square bg-n-75">{a.kind === 'video' ? <video src={a.url} muted preload="metadata" className="h-full w-full object-cover" /> : a.kind === 'image' ? <img src={a.url} alt="" className="h-full w-full object-cover" /> : null}</div>
                <div className="p-2 flex items-center gap-1.5">
                  <div className="flex-1 min-w-0"><div className="text-[12.5px] truncate">{a.title || a.id}</div><div className="text-[11px] text-mute">{timeAgo(a.created_at)}</div></div>
                  <button aria-label={`Restore ${a.title || ''}`} onClick={() => restore(a)} className="h-7 w-7 rounded-full hover:bg-n-100 flex items-center justify-center"><RotateCcw className="h-3.5 w-3.5" /></button>
                </div>
              </div>
            ))}
          </div>
        )}
      </Section>
      <Section title="Deleted chats"><p className="text-[13.5px] text-n-700">Deleting a chat removes it and its messages from this computer right away. Files it produced stay in Images and Videos.</p></Section>
    </>
  );
}
