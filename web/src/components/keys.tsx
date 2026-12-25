// Provider key checks for generate buttons: which keys a feature needs, and a small "Missing key" hint.
import { Link, useLocation } from 'react-router-dom';
import { KeyRound } from 'lucide-react';
import { useStore, type Keys } from '../lib/store';
import { cx } from './ui';

export type KeyName = keyof Keys;
export const KEY_LABEL: Record<KeyName, string> = { ai: 'AI service', openrouter: 'OpenRouter', kie: 'KIE', revana: 'Revana', media: 'Revana or KIE key' };

/** Keys from `need` that the server does not have. Empty while the status is still loading. */
export function useMissingKeys(need: KeyName[]): KeyName[] {
  const { keys } = useStore();
  if (!keys) return [];
  return need.filter((k) => !keys[k]);
}

export const settingsKeysPath = (from: string, missing: KeyName[] = []) => `/settings/general?from=${encodeURIComponent(from)}#${missing.includes('ai') ? 'ai-service' : 'provider-keys'}`;

/** "Missing key: KIE" with a link to Settings → General. Renders nothing when no key is missing. */
export function MissingKeyHint({ missing, className, compact }: { missing: KeyName[]; className?: string; /** Icon only below 640px (tight rows like the chat box). */ compact?: boolean }) {
  const loc = useLocation();
  if (!missing.length) return null;
  return (
    <Link to={settingsKeysPath(loc.pathname, missing)} title={`Missing: ${missing.map((k) => KEY_LABEL[k]).join(', ')}. Set it up in Settings.`} className={cx('inline-flex items-center gap-1.5 text-[12px] text-amber-700 dark:text-amber-400 hover:underline whitespace-nowrap', className)}>
      <KeyRound className="h-3.5 w-3.5 shrink-0" /><span className={compact ? 'max-sm:sr-only' : undefined}>Missing: {missing.map((k) => KEY_LABEL[k]).join(', ')}</span>
    </Link>
  );
}
