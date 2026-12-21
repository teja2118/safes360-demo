import { useEffect, useMemo, useRef, useState } from 'react';
import { View } from 'react-native';
import { router } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { LABELS, formatDistance, formatSpeed, timeAgo, type ChildDTO, type LngLat, type PlaceDTO, type SavedRouteDTO } from '@safes360/shared';
import { useI18n } from '@/lib/i18n';
import { useLive } from '@/lib/live';
import { Map, useWalk, type MapHandle, type MapMarker } from '@/map/Map';
import { PlaceSearch, WithChild, useAddress } from '@/ui/parts';
import { Btn, C, Card, H, IconBtn, ModeBadge, Muted, T, useFetch } from '@/ui';

export default function MapTab() { return <WithChild>{(c) => <LiveMap key={c.id} child={c} />}</WithChild>; }

function LiveMap({ child }: { child: ChildDTO }) {
  const { t, lang } = useI18n();
  const l = useLive();
  const { top } = useSafeAreaInsets();
  const map = useRef<MapHandle>(null);
  const [ready, setReady] = useState(false);
  const [card, setCard] = useState(false);
  const [follow, setFollow] = useState(true);
  const [zonesOn, setZones] = useState(true);
  const [routeOn, setRoute] = useState(true);
  const [found, setFound] = useState<PlaceDTO | null>(null);
  const saved = useFetch<SavedRouteDTO[]>(`/children/${child.id}/routes`, l.version);
  const o = l.overview, loc = o?.location, d = o?.child.device;
  const live = o?.mode === 'LIVE';
  const sim = !live && l.sim && l.sim.snapshot.status !== 'stopped' ? l.sim : null;
  const running = sim?.snapshot.status === 'running';
  const walk = useWalk(sim, child.name);
  const pos: LngLat | null = sim ? [sim.snapshot.lng, sim.snapshot.lat] : loc ? [loc.lng, loc.lat] : null;
  const address = useAddress(card ? pos?.[1] : undefined, card ? pos?.[0] : undefined, running);
  const usual = saved.data?.find((r) => r.isUsual);

  // Go to the child once, when both the map and a position are there.
  const placed = useRef(false);
  const hasPos = !!pos;
  useEffect(() => { if (ready && pos && !placed.current) { placed.current = true; map.current?.fly(pos, 15); } }, [ready, hasPos]); // eslint-disable-line react-hooks/exhaustive-deps
  const step = pos ? `${Math.round(pos[0] * 2500)},${Math.round(pos[1] * 2500)}` : '';
  useEffect(() => { if (pos && follow && (running || live)) map.current?.pan(pos); }, [step, follow, running, live]); // eslint-disable-line react-hooks/exhaustive-deps

  const markers = useMemo<MapMarker[]>(() => {
    const m = [...walk.markers];
    if (!sim && loc) m.push({ id: 'child', at: [loc.lng, loc.lat], kind: 'child', label: child.name, simulated: loc.source === 'SIMULATED', heading: loc.speedKmh ? loc.heading : null });
    if (found) m.push({ id: 'found', at: [found.lng, found.lat], kind: 'place', label: found.label });
    return m;
  }, [walk, sim, loc, found, child.name]);
  const lines = useMemo(() => (sim ? walk.lines : routeOn && usual ? [{ id: 'usual', coords: usual.path, color: '#52647f', width: 5, dash: true }] : []), [sim, walk, routeOn, usual]);
  const zones = useMemo(() => (zonesOn ? [...l.zones, ...(sim?.zones.filter((z) => !l.zones.some((x) => x.id === z.id)) ?? [])] : []), [zonesOn, l.zones, sim?.zones]); // eslint-disable-line react-hooks/exhaustive-deps
  const speed = sim ? sim.snapshot.speedKmh : loc?.speedKmh;
  const facts: [string, string][] = [
    [t('GPS сигнал', 'GPS signal'), d ? LABELS.signal[d.gpsSignal][lang] : '–'], [t('Батерија', 'Battery'), d?.batteryPct != null ? `${d.batteryPct}%` : '–'],
    [t('Движење', 'Movement'), loc ? LABELS.movement[loc.movement][lang] : '–'], [t('Брзина', 'Speed'), speed != null ? formatSpeed(speed, lang) : '–'],
    [t('Точност', 'Accuracy'), loc?.accuracyM != null ? `±${formatDistance(loc.accuracyM, lang)}` : '–'], [t('Ажурирано', 'Updated'), loc ? timeAgo(loc.recordedAt, lang) : '–'],
  ];
  return (
    <View style={{ flex: 1 }}>
      <Map ref={map} center={pos ?? undefined} markers={markers} lines={lines} zones={zones} style={{ flex: 1 }} onReady={() => setReady(true)} onDrag={() => setFollow(false)} onMarker={(id) => { if (id === 'child') setCard((c) => !c); }} />
      <View pointerEvents="box-none" style={{ position: 'absolute', top: top + 10, left: 12, right: 12, gap: 8 }}>
        <PlaceSearch placeholder={t('Држава, град, улица, адреса', 'Country, city, street, address')} onPick={(p) => { setFound(p); setFollow(false); if (p.bbox) map.current?.fit([[p.bbox[0], p.bbox[1]], [p.bbox[2], p.bbox[3]]]); else map.current?.fly([p.lng, p.lat]); }} />
        <View pointerEvents="box-none" style={{ flexDirection: 'row', gap: 8, alignItems: 'center' }}>{o && <ModeBadge mode={o.mode} />}{found && <Btn small kind="ghost" icon="x" label={t('Тргни резултат', 'Clear result')} onPress={() => setFound(null)} />}</View>
      </View>
      <View pointerEvents="box-none" style={{ position: 'absolute', bottom: 34, left: 12, right: 12, gap: 10 }}>
        <View style={{ alignSelf: 'flex-end', backgroundColor: C.white, borderRadius: 14, padding: 3, gap: 3, boxShadow: '0 4px 16px rgba(7,26,54,0.2)' }}>
          <IconBtn icon="shield" label={t('Прикажи безбедни зони', 'Show safe zones')} active={zonesOn} onPress={() => setZones(!zonesOn)} />
          <IconBtn icon="git-commit" label={t('Прикажи вообичаена рута', 'Show usual route')} active={routeOn} onPress={() => setRoute(!routeOn)} />
          {pos && <IconBtn icon="crosshair" label={t('Следи го детето', 'Follow the child')} active={follow} onPress={() => { setFollow(true); map.current?.fly(pos, 16); }} />}
        </View>
        {card && pos ? (
          <Card style={{ gap: 8 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center' }}>
              <View style={{ flex: 1 }}><H>{child.name}</H><T size={13} weight={600} color={loc?.source === 'DEVICE' ? C.ok : C.warn}>{loc?.source === 'DEVICE' ? t('Потврдена локација од уредот', 'Verified device location') : t('Симулирана локација', 'Simulated location')}</T></View>
              <IconBtn icon="x" label={t('Затвори', 'Close')} onPress={() => setCard(false)} />
            </View>
            <T size={15}>{address ?? `${pos[1].toFixed(5)}, ${pos[0].toFixed(5)}`}</T>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', rowGap: 8 }}>{facts.map(([k, v]) => <View key={k} style={{ width: '33.3%', paddingRight: 6 }}><Muted size={12}>{k}</Muted><T size={14} weight={600}>{v}</T></View>)}</View>
          </Card>
        ) : (
          <View style={{ flexDirection: 'row', gap: 10 }}>
            {!live && <Btn small style={{ flex: 1 }} icon="play" label={running ? t('Контроли', 'Controls') : t('Симулација', 'Simulation')} onPress={() => router.push('/simulation')} />}
            <Btn small kind="ghost" style={{ flex: 1 }} icon="shield" label={t('Зони', 'Zones')} onPress={() => router.push('/zones')} />
          </View>)}
      </View>
    </View>);
}
