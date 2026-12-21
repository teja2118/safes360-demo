'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useState, type ReactNode } from 'react';
import { Activity, Baby, Bell, CircleHelp, History, LayoutDashboard, LocateFixed, LogOut, Map, Menu, Settings, ShieldCheck, Footprints, X } from 'lucide-react';
import { describeNotification } from '@safes360/shared';
import { ErrorState, LangSwitch, Loading, Logo, Note } from '@/components/ui';
import { ModeBadge } from '@/components/MapWorkspace';
import { useI18n } from '@/lib/i18n';
import { LiveProvider, useLive, useSession } from '@/lib/live';

const NAV = [
  ['/dashboard', 'Преглед', 'Overview', LayoutDashboard], ['/dashboard/live', 'Локација во живо', 'Live Location', LocateFixed], ['/dashboard/map', 'GPS мапа', 'GPS Map', Map],
  ['/dashboard/history', 'Историја на рути', 'Route History', History], ['/dashboard/zones', 'Безбедни зони', 'Safe Zones', ShieldCheck], ['/dashboard/notifications', 'Известувања', 'Notifications', Bell],
  ['/dashboard/child', 'Профил на дете', 'Child Profile', Baby], ['/dashboard/health', 'Здравје и активност', 'Health and Activity', Activity], ['/dashboard/devices', 'Уреди', 'Device Management', Footprints],
  ['/dashboard/settings', 'Поставки', 'Settings', Settings], ['/dashboard/help', 'Помош и поддршка', 'Help and Support', CircleHelp],
] as const;

export default function DashboardLayout({ children }: { children: ReactNode }) {
  const s = useSession('PARENT');
  if (s.error) return <ErrorState error={s.error} retry={s.retry} />;
  if (!s.user) return <Loading className="min-h-dvh" />;
  return <LiveProvider user={s.user} setUser={s.setUser} logout={s.logout}><Shell>{children}</Shell></LiveProvider>;
}

function Shell({ children }: { children: ReactNode }) {
  const { t, lang } = useI18n();
  const live = useLive();
  const path = usePathname();
  const [open, setOpen] = useState(false);
  useEffect(() => setOpen(false), [path]);
  const here = NAV.find(([h]) => h === path);
  return (
    <div className="min-h-dvh bg-mist lg:grid lg:grid-cols-[256px_minmax(0,1fr)]">
      {open && <button className="fixed inset-0 z-40 bg-navy/50 lg:hidden" aria-label={t('Затвори мени', 'Close menu')} onClick={() => setOpen(false)} />}
      <aside className={`fixed inset-y-0 left-0 z-50 flex w-[256px] flex-col overflow-y-auto bg-navy p-4 text-white transition-transform lg:sticky lg:top-0 lg:h-dvh lg:translate-x-0 ${open ? '' : 'max-lg:invisible max-lg:-translate-x-full'}`}>
        <Link href="/" className="px-2 py-2.5"><Logo light small /></Link>
        <nav className="mt-4 grid gap-0.5" aria-label={t('Главно мени', 'Main menu')}>
          {NAV.map(([href, mk, en, Icon]) => (
            <Link key={href} href={href} aria-current={path === href ? 'page' : undefined} className={`flex min-h-11 items-center gap-3 rounded-xl px-3 text-[15px] font-medium ${path === href ? 'bg-brand text-white' : 'text-white/75 hover:bg-white/8 hover:text-white'}`}>
              <Icon size={19} />{t(mk, en)}{href.endsWith('notifications') && live.unread > 0 && <span className="ml-auto rounded-full bg-white px-2 py-0.5 text-xs font-bold text-navy">{live.unread > 99 ? '99+' : live.unread}</span>}
            </Link>))}
        </nav>
        <div className="mt-auto border-t border-white/12 pt-4">
          <p className="px-3 text-sm font-semibold">{live.user.fullName}</p><p className="truncate px-3 text-xs text-white/60">{live.user.email}</p>
          <button onClick={() => void live.logout()} className="mt-2 flex min-h-11 w-full items-center gap-3 rounded-xl px-3 text-[15px] text-white/75 hover:bg-white/8 hover:text-white"><LogOut size={18} />{t('Одјави се', 'Log out')}</button>
        </div>
      </aside>

      <div className="min-w-0">
        <header className="sticky top-0 z-30 flex min-h-16 flex-wrap items-center gap-x-3 gap-y-1 border-b border-line bg-white/95 px-4 py-2 backdrop-blur sm:px-6">
          <button className="grid size-10 place-items-center rounded-lg hover:bg-mist lg:hidden" onClick={() => setOpen(true)} aria-label={t('Отвори мени', 'Open menu')}><Menu /></button>
          <h1 className="mr-auto text-lg font-bold sm:text-xl">{here ? t(here[1], here[2]) : ''}</h1>
          {live.child && <ModeBadge mode={live.child.device ? (live.child.device.kind === 'HARDWARE' ? 'LIVE' : 'DEMO') : 'NO_DEVICE'} />}
          {live.children.length > 1 && <select aria-label={t('Избери дете', 'Select child')} className="input min-h-9! w-auto! py-1! text-sm" value={live.child?.id} onChange={(e) => live.selectChild(e.target.value)}>{live.children.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select>}
          <div className="max-sm:hidden"><LangSwitch /></div>
        </header>
        {!live.online && <Note tone="warn" className="mx-4 mt-4 sm:mx-6">{t('Врската во живо е прекината. Повторно се поврзуваме…', 'The live connection dropped. Reconnecting…')}</Note>}
        <main className="p-4 sm:p-6">{children}</main>
      </div>

      <div className="fixed right-4 bottom-4 z-60 grid w-[min(360px,calc(100vw-2rem))] gap-2.5" aria-live="assertive">
        {live.toasts.map((n) => { const d = describeNotification(n.type, n.params, lang); return (
          <div key={n.id} className={`flex animate-rise items-start gap-3 rounded-2xl border-l-4 bg-white p-4 shadow-lift ${{ critical: 'border-bad', warning: 'border-warn', success: 'border-ok', info: 'border-brand' }[d.severity]}`}>
            <div className="min-w-0 flex-1"><p className="font-bold">{d.title}</p><p className="text-sm leading-snug">{d.body}</p><p className="mt-1 text-xs text-muted">{n.childName}{n.source === 'SIMULATED' && ` · ${t('симулација', 'simulation')}`}</p></div>
            <button onClick={() => live.dismiss(n.id)} aria-label={t('Затвори', 'Dismiss')} className="grid size-8 place-items-center rounded-lg hover:bg-mist"><X size={16} /></button>
          </div>); })}
      </div>
    </div>
  );
}
