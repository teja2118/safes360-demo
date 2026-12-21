'use client';
import { Suspense, useEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { Trash2 } from 'lucide-react';
import { describeNotification, formatDistance, formatDuration, formatSpeed, type TripDTO } from '@safes360/shared';
import { MapView, ZONE_COLORS, type MapHandle, type MapLine, type MapMarker } from '@/components/map/MapView';
import { Panel, TripSummary, WithChild } from '@/components/parts';
import { Confirm, Empty, ErrorState, Loading, useFetch } from '@/components/ui';
import { api } from '@/lib/api';
import { useI18n } from '@/lib/i18n';
import { useLive } from '@/lib/live';

export default function Page() { return <Suspense><WithChild>{(c) => <History key={c.id} childId={c.id} />}</WithChild></Suspense>; }
function History({ childId }: { childId: string }) {
  const { t, lang } = useI18n();
  const { version, zones } = useLive();
  const q = useSearchParams().get('trip');
  const { data, error, loading, reload } = useFetch<TripDTO[]>(`/children/${childId}/trips`);
  const [id, setId] = useState(q);
  const [del, setDel] = useState(false);
  const map = useRef<MapHandle>(null);
  useEffect(() => { if (version) void reload(); }, [version, reload]);
  const trip = data?.find((x) => x.id === id) ?? data?.[0];
  useEffect(() => { if (trip && trip.path.length > 1) map.current?.fit(trip.path); }, [trip?.id]); // eslint-disable-line react-hooks/exhaustive-deps
  const { lines, markers, circles } = useMemo(() => {
    const lines: MapLine[] = [], markers: MapMarker[] = [];
    if (trip) {
      if (trip.expectedPath && trip.events.some((e) => e.type === 'ROUTE_DEVIATION')) lines.push({ id: 'exp', coords: trip.expectedPath, color: '#52647f', width: 5, dash: true });
      if (trip.path.length > 1) lines.push({ id: 'path', coords: trip.path, color: '#124bc0', width: 6 });
      if (trip.path.length) markers.push({ id: 'a', at: trip.path[0], kind: 'start', label: t('Почеток', 'Start') }, { id: 'b', at: trip.path[trip.path.length - 1], kind: 'end', label: t('Крај', 'End') });
      trip.events.filter((e) => describeNotification(e.type, e.params, lang).severity !== 'info' && describeNotification(e.type, e.params, lang).severity !== 'success').forEach((e, i) => markers.push({ id: `e${i}`, at: [e.lng, e.lat], kind: 'event', label: describeNotification(e.type, e.params, lang).title }));
    }
    return { lines, markers, circles: zones.map((z) => ({ id: z.id, center: [z.lng, z.lat] as [number, number], radiusM: z.radiusM, color: ZONE_COLORS[z.type] })) };
  }, [trip, zones, lang, t]);
  if (error) return <ErrorState error={error} retry={reload} />;
  if (loading || !data) return <Loading />;
  if (!trip) return <div className="card"><Empty title={t('Нема зачувани рути', 'No saved routes')}>{t('Рутите се појавуваат тука по секоја симулација или движење од уред.', 'Routes appear here after each simulation or device trip.')}</Empty></div>;
  return (
    <div className="grid gap-5 xl:grid-cols-[360px_minmax(0,1fr)]">
      <Panel title={t(`Рути (${data.length})`, `Routes (${data.length})`)} flush className="max-xl:order-2"><ul className="max-h-[70dvh] divide-y divide-line overflow-auto border-t border-line">{data.map((x) => <li key={x.id}><button aria-pressed={x.id === trip.id} onClick={() => setId(x.id)} className={`flex w-full px-5 py-4 ${x.id === trip.id ? 'bg-[#e9f1ff]' : 'hover:bg-mist'}`}><TripSummary trip={x} /></button></li>)}</ul></Panel>
      <div className="grid content-start gap-5">
        <div className="card overflow-hidden"><MapView ref={map} onReady={(m) => trip.path.length > 1 && m.fit(trip.path)} lines={lines} markers={markers} circles={circles} className="h-[48dvh] min-h-[360px]" /></div>
        <Panel title={t('Детали', 'Details')} action={<button className="btn btn-danger btn-sm" onClick={() => setDel(true)}><Trash2 size={15} />{t('Избриши', 'Delete')}</button>}>
          <p className="mb-4 text-muted">{formatDistance(trip.distanceM, lang)} · {formatDuration(trip.durationSec, lang)} · {t('просечно', 'average')} {formatSpeed(trip.durationSec ? (trip.distanceM / trip.durationSec) * 3.6 : 0, lang)}</p>
          {trip.events.length ? <ol className="relative grid gap-4 border-l-2 border-line pl-5">{trip.events.map((e, i) => { const n = describeNotification(e.type, e.params, lang); return <li key={i} className="relative"><span className={`absolute top-1.5 -left-[27px] size-3 rounded-full ring-4 ring-white ${{ critical: 'bg-bad', warning: 'bg-warn', success: 'bg-ok', info: 'bg-brand' }[n.severity]}`} /><p className="font-semibold">{n.title}</p><p className="text-sm text-muted">{n.body}</p></li>; })}</ol> : <p className="text-muted">{t('Без настани на оваа рута.', 'No events on this route.')}</p>}
        </Panel>
      </div>
      {del && <Confirm title={t('Да се избрише рутата?', 'Delete this route?')} body={t('Рутата и нејзините локации ќе бидат трајно избришани.', 'The route and its locations will be permanently deleted.')} action={t('Избриши рута', 'Delete route')} onClose={() => setDel(false)} onYes={async () => { await api(`/children/${childId}/trips/${trip.id}`, 'DELETE'); setId(null); await reload(); }} />}
    </div>
  );
}
