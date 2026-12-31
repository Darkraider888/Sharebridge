'use client';

import { CircleCheck, TriangleAlert } from 'lucide-react';
import { createContext, useCallback, useContext, useMemo, useRef, useState, type ReactNode } from 'react';
import { call } from '@/lib/api';
import type { Lang, TextSize, Theme } from '@/lib/constants';
import { fill } from '@/lib/format';
import { apiMessage, dictionaries, type Dictionary } from '@/lib/i18n';
import { PhoneSetup } from './phone';

interface Prefs { lang: Lang; theme: Theme; text_size: TextSize }
export interface Me { id: string; name: string; isChild: boolean; isStaff: boolean; isAdmin: boolean }

interface AppState {
  t: Dictionary;
  lang: Lang;
  prefs: Prefs;
  me: Me | null;
  setPrefs: (change: Partial<Prefs>, save?: boolean) => void;
  /** Fills numbers and names into a translated sentence. */
  say: (text: string, values: Record<string, string | number>) => string;
  toast: (message: string, kind?: 'good' | 'bad') => void;
  /** Shows the sentence for an error code. */
  problem: (code: string) => void;
}

const Context = createContext<AppState | null>(null);

export function useApp(): AppState {
  const value = useContext(Context);
  if (!value) throw new Error('useApp must be used inside AppProvider');
  return value;
}

/** Applies a choice to the page at once and keeps it in cookies, for guests as well. */
function applyPrefs(p: Prefs) {
  const root = document.documentElement;
  root.lang = p.lang;
  root.dataset.theme = p.theme;
  root.dataset.size = p.text_size;
  const secure = location.protocol === 'https:' ? '; secure' : '';
  for (const [key, value] of [['sb_lang', p.lang], ['sb_theme', p.theme], ['sb_size', p.text_size]]) {
    document.cookie = `${key}=${value}; path=/; max-age=31536000; samesite=lax${secure}`;
  }
}

export function AppProvider({ initial, me, children }: { initial: Prefs; me: Me | null; children: ReactNode }) {
  const [prefs, set] = useState(initial);
  const [note, setNote] = useState<{ id: number; text: string; kind: 'good' | 'bad' } | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const { lang } = prefs;
  const t = dictionaries[lang];

  const setPrefs = useCallback((change: Partial<Prefs>, save = true) => {
    const next = { ...prefs, ...change };
    set(next);
    applyPrefs(next);
    if (save) void call('PUT', '/api/preferences', next);
  }, [prefs]);

  const toast = useCallback((text: string, kind: 'good' | 'bad' = 'good') => {
    clearTimeout(timer.current);
    setNote({ id: Date.now(), text, kind });
    timer.current = setTimeout(() => setNote(null), kind === 'good' ? 5000 : 8000);
  }, []);

  const value = useMemo<AppState>(() => ({
    t, lang, prefs, me, setPrefs, toast,
    say: (text, values) => fill(text, values, lang),
    problem: (code) => toast(apiMessage(t, code), 'bad'),
  }), [t, lang, prefs, me, setPrefs, toast]);

  return (
    <Context.Provider value={value}>
      <PhoneSetup />
      {children}
      <div aria-live="polite" role="status" className="pointer-events-none fixed inset-x-0 bottom-4 z-50 flex justify-center px-4">
        {note && (
          <p key={note.id} className={`sheet flex max-w-md items-start gap-3 rounded-xl border-2 px-4 py-3 font-semibold shadow-lg ${note.kind === 'good' ? 'border-good bg-good-tint text-good' : 'border-bad bg-bad-tint text-bad'}`}>
            {note.kind === 'good' ? <CircleCheck className="mt-0.5 shrink-0" aria-hidden /> : <TriangleAlert className="mt-0.5 shrink-0" aria-hidden />}
            <span>{note.text}</span>
          </p>
        )}
      </div>
    </Context.Provider>
  );
}
