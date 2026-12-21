'use client';
import Link from 'next/link';
import { useEffect, useMemo, useRef } from 'react';
import { LABELS, formatDateTime, formatDistance, formatSpeed, timeAgo, type LngLat } from '@safes360/shared';
import { Address } from '@/components/MapWorkspace';
import { MapView, ZONE_COLORS, type MapHandle } from '@/components/map/MapView';
import { Panel, WithChild } from '@/components/parts';
import { Empty, Loading, Note } from '@/components/ui';
import { useI18n } from '@/lib/i18n';
import { useLive } from '@/lib/live';

export default function Page() { return <WithChild>{() => <Live />}</WithChild>; }
function Live() {
  const { t, lang } = useI18n();
  const { overview: o, zones, sim } = useLive();
  const map = useRef<MapHandle>(null);
  const loc = o?.location;
  const circles = useMemo(() => zones.map((z) => ({ id: z.id, center: [z.lng, z.lat] as LngLat, radiusM: z.radiusM, color: ZONE_COLORS[z.type] })), [zones]);
  const markers = useMemo(() => [...zones.map((z) => ({ id: `z${z.id}`, at: [z.lng, z.lat] as LngLat, kind: 'zone' as const, zoneType: z.type, label: z.name })), ...(loc ? [{ id: 'child', at: [loc.lng, loc.lat] as LngLat, kind: 'child' as const, simulated: loc.source === 'SIMULATED', heading: loc.heading, label: o!.child.name }] : [])], [zones, loc, o]);
  useEffect(() => { if (loc) map.current?.panTo([loc.lng, loc.lat]); }, [loc?.lat, loc?.lng]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!o) return <Loading />;
  if (!loc) return <div className="card"><Empty title={t('Сè уште нема локација', 'No location yet')}>{o.mode === 'LIVE' ? t('Уредот е спарен. Локацијата ќе се појави кога ќе испрати прва позиција.', 'The device is paired. A location appears once it sends its first position.') : <Link className="btn btn-primary" href={o.mode === 'DEMO' ? '/dashboard/map' : '/dashboard/devices'}>{o.mode === 'DEMO' ? t('Започни симулација', 'Start a simulation') : t('Додади уред', 'Add a device')}</Link>}</Empty></div>;
  const running = sim.state?.snapshot.status === 'running';
  const zone = zones.find((z) => Math.hypot((z.lng - loc.lng) * 111_320 * Math.cos((loc.lat * Math.PI) / 180), (z.lat - loc.lat) * 111_320) <= z.radiusM);
  const rows: [string, string][] = [
    [t('Движење', 'Movement'), LABELS.movement[loc.movement][lang]], [t('Брзина', 'Speed'), loc.speedKmh != null ? formatSpeed(loc.speedKmh, lang) : '–'], [t('Точност', 'Accuracy'), loc.accuracyM != null ? `±${formatDistance(loc.accuracyM, lang)}` : '–'],
    [t('Безбедна зона', 'Safe zone'), zone?.name ?? t('Надвор од зона', 'Outside all zones')], [t('GPS сигнал', 'GPS signal'), o.child.device ? LABELS.signal[o.child.device.gpsSignal][lang] : '–'], [t('Ажурирано', 'Updated'), `${formatDateTime(loc.recordedAt, lang)} (${timeAgo(loc.recordedAt, lang)})`],
  ];
  return (
    <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_340px]">
      <div className="card overflow-hidden"><MapView ref={map} center={[loc.lng, loc.lat]} zoom={16.5} markers={markers} circles={circles} className="h-full min-h-[max(420px,62dvh)]" /></div>
      <Panel title={o.child.name}>
        <Address lat={loc.lat} lng={loc.lng} moving={running} className="text-lg leading-snug font-semibold" />
        <dl className="mt-4 divide-y divide-line">{rows.map(([k, v]) => <div key={k} className="flex justify-between gap-4 py-2.5"><dt className="text-muted">{k}</dt><dd className="text-right font-semibold">{v}</dd></div>)}</dl>
        {loc.source === 'SIMULATED' ? <Note tone="warn" className="mt-4">{t('Демо режим. Ова е симулирана позиција, а не вистинска локација на дете.', 'Demo mode. This is a simulated position, not the real location of a child.')}</Note> : <Note tone="ok" className="mt-4">{t('Потврдени податоци од поврзаниот уред.', 'Verified data from the paired device.')}</Note>}
        {o.mode === 'DEMO' && <Link href="/dashboard/map" className="btn btn-primary mt-4 w-full">{running ? t('Контроли на симулацијата', 'Simulation controls') : t('Започни симулација', 'Start a simulation')}</Link>}
      </Panel>
    </div>
  );
}
