// Theme: Light / Dark / System (Settings → General → Appearance). The choice lives in localStorage so
// index.html can apply it before first paint (no flash), and in the "prefs" setting so it follows the
// workspace to another browser. System follows the OS setting live.
import { api } from './api';

export type Theme = 'light' | 'dark' | 'system';
const KEY = 'lb.theme';
const mq = () => window.matchMedia('(prefers-color-scheme: dark)');
const valid = (t: unknown): t is Theme => t === 'light' || t === 'dark' || t === 'system';

export const getTheme = (): Theme => { const t = localStorage.getItem(KEY); return valid(t) ? t : 'light'; };
export const isDark = (t: Theme = getTheme()) => t === 'dark' || (t === 'system' && mq().matches);

function apply(t: Theme) {
  document.documentElement.classList.toggle('dark', isDark(t));
}

/** Applies and remembers a theme locally. Saving to the server is the caller's job (Settings saves prefs). */
export function setTheme(t: Theme) {
  localStorage.setItem(KEY, t);
  apply(t);
  window.dispatchEvent(new CustomEvent('lb:theme', { detail: t }));
}

/** Call once at startup: follows OS changes in System mode and adopts the saved workspace theme. */
export function initTheme() {
  apply(getTheme());
  mq().addEventListener('change', () => { if (getTheme() === 'system') apply('system'); });
  api.get<Record<string, any>>('/api/settings').then((s) => {
    const t = s?.prefs?.theme;
    if (valid(t) && t !== getTheme()) setTheme(t);
  }).catch(() => {});
}
