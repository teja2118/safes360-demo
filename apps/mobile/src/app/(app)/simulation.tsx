import { useEffect, useMemo, useRef, useState } from 'react';
import { View } from 'react-native';
import { router } from 'expo-router';
import { LABELS, PLAYBACK_SPEEDS, SCENARIOS, describeNotification, formatDistance, formatSpeed, type ChildDTO, type LngLat, type PlaceDTO, type RouteDTO, type ScenarioId } from '@safes360/shared';
import { api } from '@/lib/api';
import { useI18n } from '@/lib/i18n';
import { useLive, type SimCommand } from '@/lib/live';
import { Map, useWalk, type MapHandle, type MapMarker } from '@/map/Map';
import { PlaceSearch, WithChild } from '@/ui/parts';
import { Slider } from '@/ui/Slider';
import { Badge, Btn, Card, Choice, Empty, Field, Muted, Note, Screen, T, useAction } from '@/ui';

export default function Page() { return <WithChild>{(c) => <Simulation key={c.id} child={c} />}</WithChild>; }
const STATUS = { ready: ['Подготвено', 'Ready'], running: ['Во тек', 'Running'], paused: ['Паузирано', 'Paused'], finished: ['Завршено', 'Finished'], stopped: ['Запрено', 'Stopped'] } as const;
const TONE = { critical: 'error', warning: 'warn', success: 'ok', info: 'info' } as const;

function Simulation({ child }: { child: ChildDTO }) {
  const { t, lang } = useI18n();
  const l = useLive();
  const map = useRef<MapHandle>(null);
  const a = useAction(), planner = useAction(), saving = useAction();
  const [tab, setTab] = useState<'scenario' | 'route'>('scenario');
  const [pick, setPick] = useState<ScenarioId>('home-to-school');
  const [from, setFrom] = useState<PlaceDTO | null>(null);
  const [to, setTo] = useState<PlaceDTO | null>(null);
  const [picking, setPicking] = useState<'from' | 'to' | null>(null);
  const [route, setRoute] = useState<RouteDTO | null>(null);
  const [name, setName] = useState('');
  const [saved, setSaved] = useState(false);
  const [drag, setDrag] = useState<number | null>(null);
  const [follow, setFollow] = useState(true);
  const s = l.sim?.snapshot.status === 'stopped' ? undefined : l.sim?.snapshot;
  const active = s?.status === 'running' || s?.status === 'paused';
  const planning = tab === 'route' && !s;
  const walk = useWalk(s ? l.sim : null, child.name);

  const step = s ? `${Math.round(s.lng * 2500)},${Math.round(s.lat * 2500)}` : '';
  useEffect(() => { if (s && follow && s.status === 'running') map.current?.pan([s.lng, s.lat]); }, [step, follow, s?.status]); // eslint-disable-line react-hooks/exhaustive-deps

  const plan = (x: PlaceDTO | null, y: PlaceDTO | null) => {
    setRoute(null); setSaved(false);
    if (x && y) void planner.run(async () => { const r = await api<RouteDTO>('/geo/route', 'POST', { from: [x.lng, x.lat], to: [y.lng, y.lat] }); setRoute(r); map.current?.fit(r.coordinates); });
  };
  const setEnd = (which: 'from' | 'to', p: PlaceDTO) => { if (which === 'from') { setFrom(p); plan(p, to); } else { setTo(p); plan(from, p); } };
  const press = async (p: LngLat) => {
    if (!picking) return;
    const which = picking;
    setPicking(null);
    const named = await api<PlaceDTO | null>(`/geo/reverse?lat=${p[1]}&lng=${p[0]}&lang=${lang}`).catch(() => null);
    setEnd(which, { label: named?.label || `${p[1].toFixed(5)}, ${p[0].toFixed(5)}`, sublabel: '', lat: p[1], lng: p[0], bbox: null });
  };
  const start = () => void a.run(async () => {
    const custom = tab === 'route' ? route : null;
    await l.startSim(custom ? { route: custom.coordinates } : { scenarioId: pick });
    setFollow(true);
    if (custom) map.current?.fly(custom.coordinates[0], 16);
  });
  const cmd = (c: SimCommand) => void a.run(() => l.controlSim(c));

  const markers = useMemo<MapMarker[]>(() => {
    if (!planning) return walk.markers;
    const m: MapMarker[] = [];
    if (from) m.push({ id: 'from', at: [from.lng, from.lat], kind: 'start', label: from.label });
    if (to) m.push({ id: 'to', at: [to.lng, to.lat], kind: 'end', label: to.label });
    return m;
  }, [planning, from, to, walk]);
  const lines = useMemo(() => (planning ? (route ? [{ id: 'plan', coords: route.coordinates, color: '#1b63ee', width: 6 }] : []) : walk.lines), [planning, route, walk]);
  const simZones = s ? l.sim!.zones : null;
  const zones = simZones ?? l.zones;

  if (child.device?.kind === 'HARDWARE') return <Empty icon="radio" title={t('Поврзан е вистински уред', 'Real hardware is paired')}>{t('Симулациите се оневозможени за да не се мешаат со вистински податоци.', 'Simulations are disabled so they never mix with real data.')}</Empty>;
  if (!child.device) return <Empty icon="cpu" title={t('Потребен е демо чевел', 'A demo shoe is needed')}><Btn label={t('Отвори „Уреди“', 'Open device management')} onPress={() => router.push('/device')} /></Empty>;

  const stat = (k: string, v: string) => <View key={k} style={{ width: '33.3%', paddingRight: 6 }}><Muted size={12}>{k}</Muted><T size={15} weight={700}>{v}</T></View>;
  const end = (which: 'from' | 'to', label: string, value: PlaceDTO | null) => (
    <View style={{ gap: 6 }}>
      <T size={14} weight={600}>{label}</T>
      <PlaceSearch placeholder={t('Адреса, улица или град', 'Address, street or city')} value={value?.label} icon={which === 'from' ? 'map-pin' : 'flag'} onPick={(p) => { setEnd(which, p); map.current?.fly([p.lng, p.lat], 15); }} />
      <Btn small kind="ghost" icon="crosshair" label={picking === which ? t('Допрете ја мапата (откажи)', 'Tap the map (cancel)') : t('Избери на мапа', 'Pick on the map')} onPress={() => setPicking(picking === which ? null : which)} />
    </View>);
  const tSec = drag ?? s?.tSec ?? 0;
  return (
    <View style={{ flex: 1 }}>
      <Map ref={map} markers={markers} lines={lines} zones={zones} style={{ height: '40%' }} onPress={(p) => void press(p)} onDrag={() => setFollow(false)}
        onReady={() => { if (s) map.current?.fit(l.sim!.route); else if (l.zones.length > 1) map.current?.fit(l.zones.map((z) => [z.lng, z.lat])); }} />
      <View pointerEvents="none" style={{ position: 'absolute', top: 10, left: 12 }}><Badge tone="warn">{t('ДЕМО РЕЖИМ', 'DEMO MODE')}</Badge></View>
      <View style={{ flex: 1 }}><Screen>
        {a.error && <Note tone="error">{a.error}</Note>}
        {s ? <>
          <Card>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}><T weight={700} style={{ flex: 1 }}>{s.scenarioId === 'custom' ? t('Ваша рута', 'Your route') : SCENARIOS.find((x) => x.id === s.scenarioId)!.title[lang]}</T><Badge tone={s.status === 'finished' ? 'ok' : 'info'}>{STATUS[s.status][lang === 'mk' ? 0 : 1]}</Badge></View>
            <View style={{ flexDirection: 'row', gap: 8 }}>
              {s.status === 'running' && <Btn small style={{ flex: 1 }} icon="pause" label={t('Пауза', 'Pause')} onPress={() => cmd({ action: 'pause' })} />}
              {s.status === 'paused' && <Btn small style={{ flex: 1 }} icon="play" label={t('Продолжи', 'Resume')} onPress={() => cmd({ action: 'resume' })} />}
              <Btn small kind={active ? 'ghost' : 'primary'} style={{ flex: 1 }} icon="rotate-ccw" label={t('Одново', 'Restart')} onPress={() => { setFollow(true); cmd({ action: 'restart' }); }} />
              <Btn small kind="ghost" style={{ flex: 1 }} icon={active ? 'square' : 'plus'} label={active ? t('Стоп', 'Stop') : t('Ново', 'New')} onPress={() => cmd({ action: 'stop' })} />
            </View>
            <View>
              <Slider value={tSec} max={s.durationSec} label={t('Временска линија', 'Timeline')} text={s.clock} onChange={setDrag} onCommit={(v) => void a.run(() => l.controlSim({ action: 'seek', tSec: v })).then(() => setDrag(null))} />
              <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}><T size={14} weight={700}>{s.clock}</T><Muted>{Math.round((s.travelledM / Math.max(1, s.totalM)) * 100)}% {t('од рутата', 'of the route')}</Muted></View>
            </View>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', rowGap: 10 }}>{stat(t('Поминато', 'Travelled'), formatDistance(s.travelledM, lang))}{stat(t('Преостанато', 'Remaining'), formatDistance(s.remainingM, lang))}{stat(t('Брзина', 'Speed'), formatSpeed(s.speedKmh, lang))}{stat(t('Движење', 'Movement'), LABELS.movement[s.movement][lang])}{stat(t('Батерија', 'Battery'), `${s.batteryPct}%`)}{stat(t('Пулс', 'Pulse'), `${s.pulseBpm} bpm`)}</View>
            <Choice label={t('Брзина на репродукција', 'Playback speed')} value={s.speed} onChange={(speed) => cmd({ action: 'speed', speed })} options={PLAYBACK_SPEEDS.map((x) => [x, `${x}x`])} />
          </Card>
          {!!l.sim!.events.length && <Card title={t('Настани', 'Events')}>{[...l.sim!.events].reverse().map((e, i) => { const n = describeNotification(e.type, e.params, lang); return <Note key={`${e.type}${e.tSec}${i}`} tone={TONE[n.severity]}>{n.body}</Note>; })}</Card>}
        </> : <>
          <Choice<'scenario' | 'route'> label={t('Вид симулација', 'Simulation type')} value={tab} onChange={(v) => { setTab(v); setPicking(null); }} options={[['scenario', t('Готово сценарио', 'Built-in scenario')], ['route', t('Своја рута', 'Your own route')]]} />
          {tab === 'scenario' ? (
            <Card>
              <Choice<ScenarioId> label={t('Сценарио', 'Scenario')} value={pick} onChange={setPick} options={SCENARIOS.map((x) => [x.id, x.title[lang]])} />
              <Muted>{SCENARIOS.find((x) => x.id === pick)!.description[lang]}</Muted>
              <Btn icon="play" busy={a.busy} label={t('Започни симулација', 'Start simulation')} onPress={start} />
              <Muted size={13}>{t('Времето е забрзано: на 1x, една секунда прикажува 15 симулирани секунди.', 'Time is compressed: at 1x, one second shows 15 simulated seconds.')}</Muted>
            </Card>
          ) : (
            <Card>
              {end('from', t('Почетна точка', 'Starting point'), from)}{end('to', t('Дестинација', 'Destination'), to)}
              {planner.busy && <Muted>{t('Се пресметува пешачка рута…', 'Finding a walking route…')}</Muted>}
              {planner.error && <Note tone="error">{planner.error}</Note>}
              {route && <>
                <T>{t('Пешачка рута', 'Walking route')}: <T weight={700}>{formatDistance(route.distanceM, lang)}</T></T>
                <Btn icon="play" busy={a.busy} label={t('Симулирај движење', 'Simulate movement')} onPress={start} />
                {saved ? <Note tone="ok">{t('Рутата е зачувана како вообичаена.', 'The route is saved as the usual route.')}</Note> : <>
                  <Field label={t('Име на рутата', 'Route name')} value={name} onChangeText={setName} maxLength={80} placeholder={t('Дом – Училиште', 'Home – School')} />
                  <Btn kind="ghost" busy={saving.busy} disabled={!name.trim()} label={t('Зачувај како вообичаена', 'Save as usual route')} onPress={() => void saving.run(() => api(`/children/${child.id}/routes`, 'POST', { name: name.trim(), path: route.coordinates, isUsual: true })).then((ok) => ok && setSaved(true))} />
                  {saving.error && <Note tone="error">{saving.error}</Note>}
                </>}
              </>}
            </Card>)}
        </>}
      </Screen></View>
    </View>);
}
