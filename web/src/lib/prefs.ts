// Workspace preferences (settings key "prefs", edited in Settings → General). Cached once per page load;
// Settings dispatches "lb:prefs" after saving so open chats pick up the change.
import { useEffect, useState } from 'react';
import { api } from './api';

export type Prefs = { theme?: 'light' | 'dark' | 'system'; file_downloads?: boolean; tab_autocomplete?: boolean; nickname?: string; occupation?: string; custom_instructions?: string };
const DEFAULTS: Prefs = { file_downloads: false, tab_autocomplete: true };

let cache: Prefs | null = null;
let inflight: Promise<Prefs> | null = null;
const load = () => (inflight ||= api.get<Record<string, any>>('/api/settings').then((s) => (cache = { ...DEFAULTS, ...(s.prefs || {}) })).catch(() => (cache = DEFAULTS)).finally(() => { inflight = null; }));

export function usePrefs(): Prefs {
  const [p, setP] = useState<Prefs>(cache || DEFAULTS);
  useEffect(() => {
    let live = true;
    if (!cache) load().then((x) => live && setP(x));
    const on = (e: Event) => { const next: Prefs = { ...DEFAULTS, ...((e as CustomEvent).detail || {}) }; cache = next; if (live) setP(next); };
    window.addEventListener('lb:prefs', on);
    return () => { live = false; window.removeEventListener('lb:prefs', on); };
  }, []);
  return p;
}
