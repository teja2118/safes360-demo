import { useEffect, useMemo, useRef, useState } from 'react';
import { Pressable, View } from 'react-native';
import { SCENARIOS, describeNotification, formatDateTime, formatDistance, formatDuration, formatSpeed, type ChildDTO, type TripDTO, type WalkLine } from '@safes360/shared';
import { api } from '@/lib/api';
import { useI18n } from '@/lib/i18n';
import { useLive } from '@/lib/live';
import { Map, type MapHandle, type MapMarker } from '@/map/Map';
import { WithChild } from '@/ui/parts';
import { Badge, Btn, C, Card, Confirm, Empty, ErrorState, Icon, Loading, Muted, Screen, T, useFetch } from '@/ui';

export default function Page() { return <WithChild>{(c) => <History key={c.id} child={c} />}</WithChild>; }
const DOT = { critical: C.bad, warning: C.warn, success: C.ok, info: C.brand };

function History({ child }: { child: ChildDTO }) {
  const { t, lang } = useI18n();
  const l = useLive();
  const { data, error, reload } = useFetch<TripDTO[]>(`/children/${child.id}/trips`, l.version);
  const [id, setId] = useState<string | null>(null);
  const [del, setDel] = useState(false);
  const map = useRef<MapHandle>(null);
  const trip = data?.find((x) => x.id === id) ?? data?.[0];
  const title = (x: TripDTO) => SCENARIOS.find((s) => s.id === x.scenario)?.title[lang] ?? (x.source === 'DEVICE' ? t('Движење од уред', 'Device trip') : t('Ваша рута', 'Your route'));
  useEffect(() => { if (trip && trip.path.length > 1) map.current?.fit(trip.path); }, [trip?.id]); // eslint-disable-line react-hooks/exhaustive-deps
  const { lines, markers } = useMemo(() => {
    const lines: WalkLine[] = [], markers: MapMarker[] = [];
    if (trip?.path.length) {
      if (trip.expectedPath && trip.events.some((e) => e.type === 'ROUTE_DEVIATION')) lines.push({ id: 'exp', coords: trip.expectedPath, color: '#52647f', width: 5, dash: true });
      lines.push({ id: 'path', coords: trip.path, color: '#124bc0', width: 6 });
      markers.push({ id: 'a', at: trip.path[0], kind: 'start', label: t('Почеток', 'Start') }, { id: 'b', at: trip.path[trip.path.length - 1], kind: 'end', label: t('Крај', 'End') });
      trip.events.forEach((e, i) => { const n = describeNotification(e.type, e.params, lang); if (n.severity === 'critical' || n.severity === 'warning') markers.push({ id: `e${i}`, at: [e.lng, e.lat], kind: 'event', label: n.title }); });
    }
    return { lines, markers };
  }, [trip, lang, t]);
  if (error) return <ErrorState error={error} retry={() => void reload()} />;
  if (!data) return <Loading />;
  if (!trip) return <Empty icon="map" title={t('Нема зачувани рути', 'No saved routes')}>{t('Рутите се појавуваат тука по секоја симулација или движење од уред.', 'Routes appear here after each simulation or device trip.')}</Empty>;
  return (
    <View style={{ flex: 1 }}>
      <Map ref={map} lines={lines} markers={markers} zones={l.zones} style={{ height: '38%' }} onReady={() => { if (trip.path.length > 1) map.current?.fit(trip.path); }} />
      <View style={{ flex: 1 }}><Screen refresh={reload}>
        <Card title={title(trip)}>
          <Muted>{formatDistance(trip.distanceM, lang)} · {formatDuration(trip.durationSec, lang)} · {t('просечно', 'average')} {formatSpeed(trip.durationSec ? (trip.distanceM / trip.durationSec) * 3.6 : 0, lang)}</Muted>
          {trip.events.map((e, i) => { const n = describeNotification(e.type, e.params, lang); return <View key={i} style={{ flexDirection: 'row', gap: 10 }}><View style={{ width: 10, height: 10, borderRadius: 5, marginTop: 7, backgroundColor: DOT[n.severity] }} /><View style={{ flex: 1 }}><T size={15} weight={600}>{n.title}</T><Muted>{n.body}</Muted></View></View>; })}
          {!trip.events.length && <Muted>{t('Без настани на оваа рута.', 'No events on this route.')}</Muted>}
          <Btn small kind="danger" icon="trash-2" label={t('Избриши рута', 'Delete route')} onPress={() => setDel(true)} />
        </Card>
        <Card title={t(`Сите рути (${data.length})`, `All routes (${data.length})`)} style={{ gap: 0 }}>
          {data.map((x) => (
            <Pressable key={x.id} accessibilityRole="button" accessibilityState={{ selected: x.id === trip.id }} onPress={() => setId(x.id)} style={{ flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 12, borderTopWidth: 1, borderTopColor: C.line }}>
              <View style={{ flex: 1, gap: 3 }}><T size={15} weight={600} color={x.id === trip.id ? C.brand : C.ink}>{title(x)}</T><Muted size={13}>{formatDateTime(x.startedAt, lang)} · {formatDistance(x.distanceM, lang)}</Muted>
                <View style={{ flexDirection: 'row', gap: 6 }}>{x.events.some((e) => ['critical', 'warning'].includes(describeNotification(e.type, e.params, lang).severity)) && <Badge tone="warn">{t('Со предупредување', 'Had a warning')}</Badge>}{x.source === 'SIMULATED' && <Badge tone="plain">{t('Симулација', 'Simulated')}</Badge>}</View></View>
              <Icon name={x.id === trip.id ? 'eye' : 'chevron-right'} color={x.id === trip.id ? C.brand : '#8ba0bb'} />
            </Pressable>))}
        </Card>
      </Screen></View>
      {del && <Confirm title={t('Да се избрише рутата?', 'Delete this route?')} body={t('Рутата и нејзините локации ќе бидат трајно избришани.', 'The route and its locations will be permanently deleted.')} action={t('Избриши рута', 'Delete route')} onClose={() => setDel(false)} onYes={async () => { await api(`/children/${child.id}/trips/${trip.id}`, 'DELETE'); setId(null); await reload(); }} />}
    </View>);
}
