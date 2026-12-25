// /skills: the brand's skills (SKILL.md playbooks with reference files) and brand docs, and the folders they come from.
import { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { BookOpen, FolderOpen, Search, FileText, MessageSquarePlus, Plus, X, Check, AlertCircle, ChevronDown, ChevronRight, ScrollText, Copy } from 'lucide-react';
import { api } from '../lib/api';
import { useStore } from '../lib/store';
import { PageHeader, Button, Input, Empty, Spinner, cx } from '../components/ui';
import { Markdown } from '../components/chat/Messages';
import { clearSkillCache, type SkillInfo } from '../components/chat/Composer';

type Skill = SkillInfo & { dir: string };
type Doc = { path: string; bytes: number };
type Config = { skills_dir: string; skills_dir_ok: boolean; skill_dirs: { path: string; ok: boolean }[]; counts: Record<string, number> };
type Catalog = Config & { skills: Skill[]; docs: Doc[]; brand_root: string | null };

const SOURCES: { key: Skill['source']; label: string; hint: string }[] = [
  { key: 'brand', label: 'Brand', hint: "From this brand's workspace folder" },
  { key: 'library', label: 'Library', hint: 'From your extra skill folders' },
  { key: 'built-in', label: 'Built-in', hint: 'Ships with Loopy Studio' },
];

const stripFrontMatter = (t: string) => t.replace(/^---\s*\n[\s\S]*?\n---\s*\n?/, '');
const isMd = (p: string) => /\.md$/i.test(p);
const kb = (n: number) => (n < 1024 ? `${n} B` : `${Math.round(n / 1024)} KB`);

export default function Skills() {
  const { brand, toast } = useStore();
  const nav = useNavigate();
  const [params, setParams] = useSearchParams();
  const [cat, setCat] = useState<Catalog | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [q, setQ] = useState('');
  const [foldersOpen, setFoldersOpen] = useState(false);
  const sel = params.get('skill');
  const file = params.get('file');
  const doc = params.get('doc');

  const load = useCallback(() => {
    setErr(null);
    return api.get<Catalog>('/api/skills').then((c) => { setCat(c); if (!c.skills.length) setFoldersOpen(true); }).catch((e) => setErr(e.message));
  }, []);
  useEffect(() => { setCat(null); load(); }, [brand?.id, load]);
  useEffect(() => { document.title = 'Skills | Loopy Studio'; }, []);

  const go = (p: Record<string, string | null>) => {
    const next = new URLSearchParams();
    for (const [k, v] of Object.entries(p)) if (v) next.set(k, v);
    setParams(next, { replace: false });
  };
  // Open the first skill when nothing is selected.
  useEffect(() => { if (cat && !sel && !doc && cat.skills[0]) go({ skill: cat.skills[0].id }); }, [cat]); // eslint-disable-line react-hooks/exhaustive-deps

  const filtered = useMemo(() => {
    const s = q.trim().toLowerCase();
    return (cat?.skills || []).filter((k) => !s || k.name.toLowerCase().includes(s) || k.description.toLowerCase().includes(s));
  }, [cat, q]);
  const docs = useMemo(() => (cat?.docs || []).filter((d) => !q.trim() || d.path.toLowerCase().includes(q.trim().toLowerCase())), [cat, q]);
  const current = cat?.skills.find((s) => s.id === sel) || null;

  const useInChat = (name: string) => nav(`/chat?skill=${encodeURIComponent(name)}`);

  return (
    <div className="h-full flex flex-col max-md:overflow-y-auto [&>*]:shrink-0">
      <PageHeader icon={<BookOpen className="h-[18px] w-[18px]" />} title="Skills" sub="Step-by-step playbooks Loopy follows, with their references and proven examples.">
        <Button variant={foldersOpen ? 'primary' : 'grey'} icon={<FolderOpen className="h-4 w-4" />} onClick={() => setFoldersOpen(!foldersOpen)} aria-expanded={foldersOpen}>Skill folders</Button>
      </PageHeader>
      {foldersOpen && cat && <Folders cat={cat} brandName={brand?.name || 'this brand'} onSaved={(c) => { setCat((x) => (x ? { ...x, ...c } : x)); clearSkillCache(); load(); toast('Skill folders saved'); }} />}
      {err && <div className="mx-4 md:mx-10 mb-3 rounded-xl bg-red-50 text-red-700 text-sm px-4 py-3">{err}</div>}
      {!cat ? <div className="flex-1 flex items-center justify-center text-mute"><Spinner className="h-5 w-5" /></div>
        : !cat.skills.length && !cat.docs.length ? (
          <Empty icon={<BookOpen className="h-5 w-5" />} title="No skills yet" action={!foldersOpen && <Button variant="primary" onClick={() => setFoldersOpen(true)}>Link a folder</Button>}>
            Link {brand?.name || 'the brand'}'s workspace folder (a project with <code>.claude/skills</code>, <code>CLAUDE.md</code> and <code>context/</code>) or a folder of skills. Each skill is a folder with a SKILL.md.
          </Empty>
        ) : (
          <div className="md:flex-1 md:!shrink md:min-h-0 flex max-md:flex-col border-t border-line">
            <aside className="w-full md:w-[320px] shrink-0 max-md:max-h-[320px] max-md:border-b md:border-r border-line flex flex-col min-h-0" aria-label="Skills list">
              <div className="p-3">
                <label className="flex items-center gap-2 h-9 rounded-[10px] bg-n-75 px-3 text-sm">
                  <Search className="h-4 w-4 text-mute" />
                  <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search skills and docs" aria-label="Search skills" className="flex-1 bg-transparent outline-none" />
                  {q && <button onClick={() => setQ('')} aria-label="Clear search"><X className="h-3.5 w-3.5 text-mute" /></button>}
                </label>
              </div>
              <div className="flex-1 overflow-y-auto px-2 pb-4">
                {SOURCES.map((src) => {
                  const list = filtered.filter((s) => s.source === src.key);
                  if (!list.length) return null;
                  return (
                    <Group key={src.key} label={src.label} count={list.length} hint={src.hint}>
                      {list.map((s) => (
                        <button key={s.id} onClick={() => go({ skill: s.id })} aria-current={sel === s.id ? 'page' : undefined} className={cx('w-full text-left rounded-[10px] px-3 py-2 hover:bg-hover', sel === s.id && !doc && 'bg-hover')}>
                          <div className="text-[13.5px] font-medium truncate">{s.name}</div>
                          <div className="text-[12px] text-mute line-clamp-2">{s.description}</div>
                        </button>
                      ))}
                    </Group>
                  );
                })}
                {docs.length > 0 && (
                  <Group label="Brand docs" count={docs.length} hint="Rules and context that beat any skill">
                    {docs.map((d) => (
                      <button key={d.path} onClick={() => go({ doc: d.path })} aria-current={doc === d.path ? 'page' : undefined} className={cx('w-full flex items-center gap-2 text-left rounded-[10px] px-3 py-1.5 text-[13px] hover:bg-hover', doc === d.path && 'bg-hover font-medium')}>
                        <ScrollText className="h-3.5 w-3.5 text-mute shrink-0" /><span className="truncate flex-1">{d.path}</span><span className="text-[11px] text-mute">{kb(d.bytes)}</span>
                      </button>
                    ))}
                  </Group>
                )}
                {!filtered.length && !docs.length && <div className="px-3 py-6 text-sm text-mute text-center">No matches for “{q}”.</div>}
              </div>
            </aside>
            <section className="flex-1 min-w-0 overflow-y-auto">
              {doc ? <DocView path={doc} root={cat.brand_root} />
                : current ? <SkillView key={current.id} skill={current} file={file} onFile={(f) => go({ skill: current.id, file: f })} onUse={() => useInChat(current.id)} />
                  : <Empty icon={<BookOpen className="h-5 w-5" />} title={sel ? `No skill named "${sel}"` : 'Pick a skill'}>Choose a skill on the left to read it.</Empty>}
            </section>
          </div>
        )}
    </div>
  );
}

function Group({ label, count, hint, children }: { label: string; count: number; hint: string; children: React.ReactNode }) {
  const [open, setOpen] = useState(true);
  return (
    <div className="mb-2" role="group" aria-label={`${label} skills`}>
      <button onClick={() => setOpen(!open)} className="w-full flex items-center gap-1.5 px-3 h-8 text-[12px] font-medium text-mute hover:text-ink" title={hint} aria-expanded={open}>
        {open ? <ChevronDown className="h-3.5 w-3.5" /> : <ChevronRight className="h-3.5 w-3.5" />}{label}<span className="ml-auto">{count}</span>
      </button>
      {open && <div className="space-y-0.5">{children}</div>}
    </div>
  );
}

function SkillView({ skill, file, onFile, onUse }: { skill: Skill; file: string | null; onFile: (f: string | null) => void; onUse: () => void }) {
  const { toast } = useStore();
  const [text, setText] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    setText(null); setError(null);
    const url = file ? `/api/skills/${encodeURIComponent(skill.id)}/file?path=${encodeURIComponent(file)}` : `/api/skills/${encodeURIComponent(skill.id)}`;
    let ok = true;
    api.get<{ text: string }>(url).then((r) => ok && setText(r.text)).catch((e) => ok && setError(e.message));
    return () => { ok = false; };
  }, [skill.id, file]);
  const tabs = [null, ...skill.files];
  return (
    <div className="max-w-[860px] px-4 md:px-10 py-6">
      <div className="flex items-start gap-3">
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2 flex-wrap">
            <h2 className="text-[20px] font-semibold tracking-[-0.02em]">{skill.name}</h2>
            <span className="rounded-full bg-pill px-2.5 py-0.5 text-[12px] font-medium text-n-750 capitalize">{skill.source}</span>
          </div>
          <p className="mt-1.5 text-[14px] text-n-750 leading-relaxed">{skill.description}</p>
          <button onClick={() => navigator.clipboard.writeText(skill.dir).then(() => toast('Folder path copied'))} className="mt-2 inline-flex items-center gap-1.5 text-[12px] text-mute hover:text-ink font-mono truncate max-w-full" title="Copy folder path"><Copy className="h-3 w-3 shrink-0" /><span className="truncate">{skill.dir}</span></button>
        </div>
        <Button variant="primary" icon={<MessageSquarePlus className="h-4 w-4" />} onClick={onUse} className="shrink-0">Use in chat</Button>
      </div>
      <div className="mt-5 flex flex-wrap gap-1.5" role="tablist" aria-label="Skill files">
        {tabs.map((f) => (
          <button key={f || 'SKILL.md'} role="tab" aria-selected={file === f} onClick={() => onFile(f)} className={cx('inline-flex items-center gap-1.5 h-8 rounded-full px-3 text-[12.5px] font-medium', file === f ? 'bg-btn text-on-btn' : 'bg-pill text-n-800 hover:bg-n-250')}>
            <FileText className="h-3.5 w-3.5" />{f || 'SKILL.md'}
          </button>
        ))}
      </div>
      <div className="mt-5" role="tabpanel">
        {error ? <div className="rounded-xl bg-red-50 text-red-700 text-sm px-4 py-3 flex items-center gap-2"><AlertCircle className="h-4 w-4" />{error}</div>
          : text === null ? <Spinner className="h-5 w-5 text-mute" />
          : <FileBody path={file || 'SKILL.md'} text={text} />}
      </div>
    </div>
  );
}

function FileBody({ path, text }: { path: string; text: string }) {
  if (isMd(path)) return <Markdown className="text-ink">{stripFrontMatter(text)}</Markdown>;
  return <pre className="rounded-xl bg-n-50 border border-line p-4 text-[12.5px] leading-relaxed overflow-x-auto whitespace-pre-wrap break-words">{text}</pre>;
}

function DocView({ path, root }: { path: string; root: string | null }) {
  const [text, setText] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    setText(null); setError(null);
    let ok = true;
    api.get<{ text: string }>(`/api/brand-docs/file?path=${encodeURIComponent(path)}`).then((r) => ok && setText(r.text)).catch((e) => ok && setError(e.message));
    return () => { ok = false; };
  }, [path]);
  return (
    <div className="max-w-[860px] px-4 md:px-10 py-6">
      <div className="flex items-center gap-2"><ScrollText className="h-4 w-4 text-mute" /><h2 className="text-[20px] font-semibold tracking-[-0.02em]">{path}</h2></div>
      <p className="mt-1 text-[13px] text-mute">Brand doc{root ? <> in <span className="font-mono text-[12px]">{root}</span></> : null}. Loopy reads these before writing ads; they beat any skill.</p>
      <div className="mt-5">
        {error ? <div className="rounded-xl bg-red-50 text-red-700 text-sm px-4 py-3">{error}</div> : text === null ? <Spinner className="h-5 w-5 text-mute" /> : <FileBody path={path} text={text} />}
      </div>
    </div>
  );
}

function Folders({ cat, brandName, onSaved }: { cat: Catalog; brandName: string; onSaved: (c: Config) => void }) {
  const { toast } = useStore();
  const [dir, setDir] = useState(cat.skills_dir);
  const [dirs, setDirs] = useState(cat.skill_dirs.map((d) => d.path));
  const [add, setAdd] = useState('');
  const [busy, setBusy] = useState(false);
  useEffect(() => { setDir(cat.skills_dir); setDirs(cat.skill_dirs.map((d) => d.path)); }, [cat.skills_dir, cat.skill_dirs]);
  const save = async (body: Partial<{ skills_dir: string; skill_dirs: string[] }>) => {
    setBusy(true);
    try { onSaved(await api.put<Config>('/api/skills/config', body)); return true; } catch (e: any) { toast(e.message, 'error'); return false; } finally { setBusy(false); }
  };
  const okOf = (p: string) => cat.skill_dirs.find((d) => d.path === p)?.ok;
  return (
    <div className="mx-4 md:mx-10 mb-4 rounded-2xl border border-line p-5 grid grid-cols-1 md:grid-cols-2 gap-6 shrink-0" aria-label="Skill folders">
      <div>
        <div className="text-[14px] font-semibold">Brand workspace folder</div>
        <p className="text-[12.5px] text-mute mt-0.5">{brandName}'s project folder. Loopy reads skills from <code>.claude/skills</code> or <code>skills/</code>, the hard rules in <code>CLAUDE.md</code>, and docs in <code>context/</code> and <code>proof/</code>.</p>
        <form className="mt-3 flex gap-2" onSubmit={(e) => { e.preventDefault(); save({ skills_dir: dir.trim() }); }}>
          <Input aria-label="Brand workspace folder" placeholder="~/your-brand" value={dir} onChange={(e) => setDir(e.target.value)} className="font-mono text-[13px]" />
          <Button variant="primary" disabled={busy || dir.trim() === cat.skills_dir}>Save</Button>
        </form>
        <div className="mt-2 text-[12.5px] flex items-center gap-1.5">
          {!cat.skills_dir ? <span className="text-mute">No folder linked.</span>
            : cat.skills_dir_ok ? <><Check className="h-3.5 w-3.5 text-green-600" /><span>Linked · {cat.counts.brand || 0} skills, {cat.docs.length} docs</span></>
            : <><AlertCircle className="h-3.5 w-3.5 text-red-600" /><span className="text-red-700">Folder not found</span></>}
          {cat.skills_dir && <button className="ml-auto text-mute hover:text-ink underline underline-offset-2" onClick={() => save({ skills_dir: '' }).then((ok) => ok && setDir(''))}>Unlink</button>}
        </div>
      </div>
      <div>
        <div className="text-[14px] font-semibold">Extra skill folders</div>
        <p className="text-[12.5px] text-mute mt-0.5">Skill libraries shared by every brand, such as a copywriting skills folder. Brand skills win when names clash.</p>
        <div className="mt-3 space-y-1.5">
          {dirs.length === 0 && <div className="text-[12.5px] text-mute">None yet.</div>}
          {dirs.map((d) => (
            <div key={d} className="flex items-center gap-2 rounded-[10px] bg-n-50 pl-3 pr-1 h-9 text-[12.5px]">
              {okOf(d) === false ? <AlertCircle className="h-3.5 w-3.5 text-red-600 shrink-0" aria-label="Folder not found" /> : <FolderOpen className="h-3.5 w-3.5 text-mute shrink-0" />}
              <span className="flex-1 truncate font-mono">{d}</span>
              <button disabled={busy} onClick={() => save({ skill_dirs: dirs.filter((x) => x !== d) })} className="h-7 w-7 rounded-md hover:bg-n-200 flex items-center justify-center" aria-label={`Remove ${d}`}><X className="h-3.5 w-3.5" /></button>
            </div>
          ))}
        </div>
        <form className="mt-2 flex gap-2" onSubmit={async (e) => { e.preventDefault(); const v = add.trim(); if (!v) return; if (await save({ skill_dirs: [...dirs, v] })) setAdd(''); }}>
          <Input aria-label="Add a skill folder" placeholder="~/path/to/skills" value={add} onChange={(e) => setAdd(e.target.value)} className="font-mono text-[13px]" />
          <Button disabled={busy || !add.trim()} icon={<Plus className="h-4 w-4" />}>Add</Button>
        </form>
      </div>
    </div>
  );
}
