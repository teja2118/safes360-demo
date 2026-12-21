'use client';
import Link from 'next/link';
import type { ReactNode } from 'react';
import { BatteryCharging, BatteryLow, BatteryMedium, Bell, HeartPulse, MapPin, Satellite } from 'lucide-react';
import { describeNotification, formatDateTime, formatDistance, formatDuration, scenarioTitle, type ChildDTO, type NotificationDTO, type TripDTO } from '@safes360/shared';
import { useI18n } from '@/lib/i18n';
import { useLive } from '@/lib/live';
import { Badge, Empty, ErrorState, Loading } from './ui';

export function Avatar({ child, size = 48 }: { child: Pick<ChildDTO, 'name' | 'avatar'>; size?: number }) {
  // eslint-disable-next-line @next/next/no-img-element
  if (child.avatar) return <img src={child.avatar} alt="" width={size} height={size} className="shrink-0 rounded-full object-cover" style={{ width: size, height: size }} />;
  return <span aria-hidden className="grid shrink-0 place-items-center rounded-full bg-[#dbe8ff] font-bold text-brand-deep" style={{ width: size, height: size, fontSize: size * 0.38 }}>{child.name.split(/\s+/).map((w) => w[0]).slice(0, 2).join('')}</span>;
}

/** Waits for the child, and guides a new parent who has none yet. */
export function WithChild({ children }: { children: (c: ChildDTO) => ReactNode }) {
  const { t } = useI18n();
  const live = useLive();
  if (live.child) return <>{children(live.child)}</>;
  if (live.overviewError) return <ErrorState error={live.overviewError} retry={() => void live.reloadChildren()} />;
  if (live.overview === null && !live.children.length) return (
    <div className="card"><Empty title={t('Додадете го вашето дете за да започнете', 'Add your child to get started')}>
      <p className="mb-5">{t('Потоа можете да поврзете чевли, или да ја испробате платформата со демо чевел.', 'Then you can pair shoes, or try the platform with a demo shoe.')}</p>
      <Link href="/dashboard/child" className="btn btn-primary">{t('Додади дете', 'Add a child')}</Link></Empty></div>);
  return <Loading />;
}

const ICON = { location: MapPin, device: Satellite, pulse: HeartPulse };
const TONE = { critical: 'bg-[#fde4e7] text-bad', warning: 'bg-[#ffefd1] text-warn', success: 'bg-[#e0f4ea] text-ok', info: 'bg-[#e1ecff] text-brand' };
export function NotificationRow({ n, actions }: { n: NotificationDTO; actions?: ReactNode }) {
  const { t, lang } = useI18n();
  const d = describeNotification(n.type, n.params, lang);
  const Icon = ICON[d.category] ?? Bell;
  return (
    <div className={`flex items-start gap-3.5 px-5 py-4 ${n.readAt ? '' : 'bg-[#f6faff]'}`}>
      <span className={`grid size-10 shrink-0 place-items-center rounded-xl ${TONE[d.severity]}`}><Icon size={19} /></span>
      <div className="min-w-0 flex-1">
        <p className="font-semibold">{d.title}{!n.readAt && <span className="ml-2 inline-block size-2 rounded-full bg-brand align-middle" title={t('Непрочитано', 'Unread')}><span className="sr-only">{t('Непрочитано', 'Unread')}</span></span>}</p>
        <p className="text-sm leading-relaxed text-muted">{d.body}</p>
        <p className="mt-1 text-xs text-muted">{n.childName} · {formatDateTime(n.createdAt, lang)}{n.source === 'SIMULATED' && ` · ${t('симулација', 'simulation')}`}</p>
      </div>
      {actions}
    </div>
  );
}
export function TripSummary({ trip }: { trip: TripDTO }) {
  const { t, lang } = useI18n();
  const warn = trip.events.some((e) => ['ROUTE_DEVIATION', 'UNUSUAL_SPEED', 'PROLONGED_STOP'].includes(e.type));
  const title = trip.scenario === 'live' ? { mk: 'Движење од уред', en: 'Device trip' } : scenarioTitle(trip.scenario);
  return (
    <div className="min-w-0 flex-1 text-left">
      <p className="font-semibold">{title[lang]}</p>
      <p className="text-sm text-muted">{formatDateTime(trip.startedAt, lang)} · {formatDistance(trip.distanceM, lang)} · {formatDuration(trip.durationSec, lang)}</p>
      <div className="mt-1.5 flex flex-wrap gap-1.5">
        {!trip.endedAt ? <Badge tone="brand">{t('Во тек', 'In progress')}</Badge> : trip.completed ? <Badge tone="ok">{t('Завршена', 'Completed')}</Badge> : <Badge>{t('Прекината', 'Ended early')}</Badge>}
        {warn && <Badge tone="warn">{t('Со предупредување', 'Had a warning')}</Badge>}
        {trip.source === 'SIMULATED' && <Badge>{t('Симулација', 'Simulated')}</Badge>}
      </div>
    </div>
  );
}
export function BatteryIcon({ pct, charging }: { pct: number | null; charging?: boolean }) {
  return charging ? <BatteryCharging size={20} /> : (pct ?? 100) <= 20 ? <BatteryLow size={20} /> : <BatteryMedium size={20} />;
}
export function Panel({ title, action, children, className = '', flush }: { title?: string; action?: ReactNode; children: ReactNode; className?: string; flush?: boolean }) {
  return <section className={`card ${className}`}>{title && <div className="flex items-center justify-between gap-3 px-5 pt-4 pb-2"><h2 className="text-base font-bold">{title}</h2>{action}</div>}<div className={flush ? '' : title ? 'px-5 pt-1 pb-5' : 'p-5'}>{children}</div></section>;
}
