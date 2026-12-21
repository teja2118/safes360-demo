import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import type { Lang } from '@safes360/shared';
import { store } from './store';

interface I18n { lang: Lang; setLang: (l: Lang) => void; t: (mk: string, en: string) => string }
const Ctx = createContext<I18n | null>(null);
export const useI18n = () => useContext(Ctx)!;

export function I18nProvider({ children }: { children: ReactNode }) {
  const [lang, set] = useState<Lang>('mk');
  useEffect(() => { void store.get('lang').then((l) => { if (l === 'en') set('en'); }); }, []);
  const value = useMemo<I18n>(() => ({ lang, setLang: (l) => { set(l); void store.set('lang', l); }, t: (mk, en) => (lang === 'mk' ? mk : en) }), [lang]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}
