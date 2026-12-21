'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useState, type ReactNode } from 'react';
import { Menu, X } from 'lucide-react';
import { LangSwitch, Logo } from '@/components/ui';
import { useI18n } from '@/lib/i18n';

const NAV = [['/about', 'За нас', 'About'], ['/product', 'Чевли', 'Shoes'], ['/technology', 'Технологија', 'Technology'], ['/how-it-works', 'Како работи', 'How it works'], ['/features', 'Функции', 'Features'], ['/privacy', 'Приватност', 'Privacy'], ['/contact', 'Контакт', 'Contact']] as const;

export default function SiteLayout({ children }: { children: ReactNode }) {
  const { t } = useI18n();
  const path = usePathname();
  const [open, setOpen] = useState(false);
  useEffect(() => setOpen(false), [path]);
  const links = NAV.map(([href, mk, en]) => <Link key={href} href={href} aria-current={path === href ? 'page' : undefined} className={`flex min-h-11 items-center rounded-lg px-3 text-[15px] font-medium ${path === href ? 'text-brand' : 'text-ink hover:text-brand'}`}>{t(mk, en)}</Link>);
  return (
    <>
      <a href="#main" className="sr-only z-60 rounded bg-white p-3 focus:not-sr-only focus:fixed focus:top-2 focus:left-2">{t('Прескокни до содржината', 'Skip to content')}</a>
      <header className="sticky top-0 z-40 border-b border-line bg-white/95 backdrop-blur">
        <div className="wrap flex h-[68px] items-center gap-2">
          <Link href="/" aria-label="SafeS 360°" className="mr-auto"><Logo /></Link>
          <nav className="hidden xl:flex" aria-label={t('Главно мени', 'Main menu')}>{links}</nav>
          <LangSwitch />
          <Link href="/login" className="btn btn-ghost btn-sm hidden sm:inline-flex">{t('Најава', 'Log in')}</Link>
          <Link href="/demo" className="btn btn-primary btn-sm hidden sm:inline-flex">{t('GPS демо', 'GPS demo')}</Link>
          <button className="grid size-11 place-items-center rounded-lg hover:bg-mist xl:hidden" aria-expanded={open} onClick={() => setOpen(!open)} aria-label={open ? t('Затвори мени', 'Close menu') : t('Отвори мени', 'Open menu')}>{open ? <X /> : <Menu />}</button>
        </div>
        {open && <nav className="wrap grid gap-1 border-t border-line py-3 xl:hidden">{links}<div className="mt-2 grid grid-cols-2 gap-2 sm:hidden"><Link href="/login" className="btn btn-ghost">{t('Најава', 'Log in')}</Link><Link href="/demo" className="btn btn-primary">{t('GPS демо', 'GPS demo')}</Link></div></nav>}
      </header>
      <main id="main">{children}</main>
      <footer className="bg-navy text-white">
        <div className="wrap grid gap-10 py-14 md:grid-cols-[1.4fr_1fr_1fr_1fr]">
          <div><Logo light /><p className="mt-4 max-w-xs leading-relaxed text-white/70">{t('Паметни детски чевли и апликација за родители. Секој чекор е важен.', 'Smart children’s shoes and an app for parents. Every Step Matters.')}</p><p className="mt-4 text-sm font-semibold">SAFE STEP TECHNOLOGIES</p></div>
          {([[t('Производ', 'Product'), [['/product', 'Чевли', 'Shoes'], ['/technology', 'Технологија', 'Technology'], ['/features', 'Функции', 'Features'], ['/how-it-works', 'Како работи', 'How it works']]], [t('Испробај', 'Try it'), [['/demo', 'GPS демо', 'GPS demo'], ['/login', 'Најава', 'Log in'], ['/register', 'Регистрација', 'Register']]], [t('Компанија', 'Company'), [['/about', 'За нас', 'About'], ['/contact', 'Контакт', 'Contact'], ['/privacy', 'Безбедност и приватност', 'Safety and privacy'], ['/terms', 'Услови', 'Terms']]]] as [string, string[][]][]).map(([h, ls]) => (
            <div key={h}><p className="mb-2 font-semibold">{h}</p><ul>{ls.map(([href, mk, en]) => <li key={href}><Link href={href} className="inline-flex min-h-9 items-center text-white/70 hover:text-white">{t(mk, en)}</Link></li>)}</ul></div>))}
        </div>
        <div className="border-t border-white/12"><p className="wrap py-5 text-sm leading-relaxed text-white/60">{t('Концепт производ во развој. Сликите се визуелизации. SafeS 360° не е медицински уред. Мапи: © OpenStreetMap contributors.', 'Concept product in development. Images are visualisations. SafeS 360° is not a medical device. Maps: © OpenStreetMap contributors.')}</p></div>
      </footer>
    </>
  );
}
