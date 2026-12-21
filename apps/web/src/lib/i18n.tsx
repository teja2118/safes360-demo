'use client';
import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from 'react';
import type { Lang } from '@safes360/shared';

interface I18n { lang: Lang; setLang: (l: Lang) => void; t: (mk: string, en: string) => string }
const Ctx = createContext<I18n | null>(null);

/** Both languages sit side by side in the code, so a missing translation is a type error. Macedonian is the default. */
export function I18nProvider({ initial, children }: { initial: Lang; children: ReactNode }) {
  const [lang, set] = useState<Lang>(initial);
  const setLang = useCallback((l: Lang) => {
    set(l);
    document.cookie = `lang=${l};path=/;max-age=31536000;samesite=lax`;
    document.documentElement.lang = l;
  }, []);
  const value = useMemo(() => ({ lang, setLang, t: (mk: string, en: string) => (lang === 'mk' ? mk : en) }), [lang, setLang]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}
export function useI18n() {
  const c = useContext(Ctx);
  if (!c) throw new Error('I18nProvider is missing');
  return c;
}
