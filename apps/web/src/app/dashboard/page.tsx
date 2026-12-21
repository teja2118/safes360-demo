'use client';
import Link from 'next/link';
import { ArrowRight, Footprints, HeartPulse, Satellite } from 'lucide-react';
import { LABELS, formatDistance, timeAgo, type LngLat } from '@safes360/shared';
import { Address } from '@/components/MapWorkspace';
import { MapView, ZONE_COLORS } from '@/components/map/MapView';
import { Avatar, BatteryIcon, NotificationRow, Panel, TripSummary, WithChild } from '@/components/parts';
import { Empty, ErrorState, Loading } from '@/components/ui';
import { useI18n } from '@/lib/i18n';
import { useLive } from '@/lib/live';
import { useMemo } from 'react';

export default function Overview() { return <WithChild>{() => <Body />}</WithChild>; }

function Body() {
  const { t, lang } = useI18n();
  const { overview: o, overviewError, reloadOverview, zones, sim } = useLive();
  const loc = o?.location;
  const layers = useMemo(() => ({
    circles: zones.map((z) => ({ id: z.id, center: [z.lng, z.lat] as LngLat, radiusM: z.radiusM, color: ZONE_COLORS[z.type] })),
    zoneMarkers: zones.map((z) => ({ id: `z${z.id}`, at: [z.lng, z.lat] as LngLat, kind: 'zone' as const, zoneType: z.type, label: z.name })),
  }), [zones]);
  const markers = useMemo(() => [...layers.zoneMarkers, ...(loc ? [{ id: 'child', at: [loc.lng, loc.lat] as LngLat, kind: 'child' as const, simulated: loc.source === 'SIMULATED', heading: null, label: o!.child.name }] : [])], [layers, loc, o]);
  if (overviewError && !o) return <ErrorState error={overviewError} retry={() => void reloadOverview()} />;
  if (!o) return <Loading />;
  const d = o.child.device;
  const running = sim.state?.snapshot.status === 'running';
  const link = (href: string, label: string) => <Link href={href} className="inline-flex min-h-9 items-center gap-1 text-sm font-semibold text-brand hover:underline">{label}<ArrowRight size={15} /></Link>;
  const tile = (icon: React.ReactNode, label: string, value: React.ReactNode, sub: string) => <div className="card flex items-start gap-3.5 p-4"><span className="grid size-10 shrink-0 place-items-center rounded-xl bg-[#e1ecff] text-brand">{icon}</span><div className="min-w-0"><p className="text-sm text-muted">{label}</p><p className="text-xl font-bold">{value}</p><p className="text-xs leading-snug text-muted">{sub}</p></div></div>;

  return (
    <div className="grid gap-5">
      {o.mode === 'NO_DEVICE' && <div className="card flex flex-wrap items-center justify-between gap-4 bg-navy! p-5 text-white"><div><p className="text-lg font-bold">{t('Нема поврзани чевли', 'No shoes connected')}</p><p className="text-white/75">{t('Поврзете SafeS 360° чевли или испробајте со демо чевел.', 'Pair SafeS 360° shoes, or try it with a demo shoe.')}</p></div><Link href="/dashboard/devices" className="btn bg-white text-ink hover:bg-sky">{t('Додади уред', 'Add a device')}</Link></div>}
      <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_380px]">
        <section className="card overflow-hidden">
          <div className="flex flex-wrap items-center gap-4 p-5">
            <Avatar child={o.child} size={60} />
            <div className="min-w-0 flex-1"><h2 className="text-xl font-bold">{o.child.name}</h2>
              {loc ? <><Address lat={loc.lat} lng={loc.lng} moving={running} className="text-muted" /><p className="text-sm text-muted">{loc.source === 'SIMULATED' ? t('Симулирана локација', 'Simulated location') : t('Локација од уредот', 'Device location')} · {timeAgo(loc.recordedAt, lang)}</p></> : <p className="text-muted">{t('Сè уште нема локација', 'No location yet')}</p>}</div>
            <Link href="/dashboard/map" className="btn btn-primary max-sm:w-full">{t('Отвори мапа', 'Open map')}</Link>
          </div>
          <MapView key={loc ? 'on' : 'off'} center={loc ? [loc.lng, loc.lat] : undefined} zoom={14.6} markers={markers} circles={layers.circles} className="h-[340px]" />
        </section>
        <div className="grid content-start gap-4 sm:grid-cols-2 xl:grid-cols-1">
          {tile(<Footprints size={20} />, t('Чевли', 'Shoes'), d ? LABELS.status[d.status][lang] : t('Нема уред', 'No device'), d ? (d.lastSeenAt ? `${d.kind === 'SIMULATED' ? t('Демо чевел', 'Demo shoe') : d.serial} · ${timeAgo(d.lastSeenAt, lang)}` : d.serial) : t('Додадете во „Уреди“', 'Add one in Devices'))}
          {tile(<BatteryIcon pct={d?.batteryPct ?? null} charging={d?.charging} />, t('Батерија', 'Battery'), d?.batteryPct != null ? `${d.batteryPct}%` : '–', d?.charging ? t('Се полни', 'Charging') : t('Не се полни', 'Not charging'))}
          {tile(<Satellite size={20} />, t('GPS сигнал', 'GPS signal'), d ? LABELS.signal[d.gpsSignal][lang] : '–', loc ? `${t('Движење', 'Movement')}: ${LABELS.movement[loc.movement][lang]}` : '')}
          {tile(<HeartPulse size={20} />, t('Пулс', 'Pulse'), o.pulse ? `${o.pulse.bpm} bpm` : '–', o.pulse ? `${timeAgo(o.pulse.recordedAt, lang)} · ${t('не е медицински податок', 'not medical data')}` : t('Нема податоци', 'No data'))}
        </div>
      </div>
      {o.today && <p className="card px-5 py-3.5 text-[15px]">{t('Денес', 'Today')}: <strong>{formatDistance(o.today.distanceM, lang)}</strong> {t('поминато', 'travelled')}, <strong>{o.today.activeMin} {t('мин', 'min')}</strong> {t('активност', 'active')}{o.today.steps != null && <>, <strong>~{o.today.steps}</strong> {t('чекори (проценка)', 'steps (estimated)')}</>}.</p>}
      <div className="grid gap-5 xl:grid-cols-2">
        <Panel title={t('Последни известувања', 'Latest notifications')} action={link('/dashboard/notifications', t('Сите', 'All'))} flush>
          {o.notifications.length ? <div className="divide-y divide-line border-t border-line">{o.notifications.map((n) => <NotificationRow key={n.id} n={n} />)}</div> : <Empty title={t('Нема известувања', 'No notifications')}>{t('Започнете симулација на мапата за да видите како изгледаат.', 'Start a simulation on the map to see how they look.')}</Empty>}
        </Panel>
        <Panel title={t('Последни рути', 'Recent routes')} action={link('/dashboard/history', t('Сите', 'All'))} flush>
          {o.trips.length ? <div className="divide-y divide-line border-t border-line">{o.trips.map((x) => <Link key={x.id} href={`/dashboard/history?trip=${x.id}`} className="flex items-center gap-3 px-5 py-4 hover:bg-mist"><TripSummary trip={x} /><ArrowRight size={17} className="text-muted" /></Link>)}</div> : <Empty title={t('Нема зачувани рути', 'No saved routes')} />}
        </Panel>
      </div>
    </div>
  );
}
