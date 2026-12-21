import { useMemo } from 'react';
import { Pressable, View } from 'react-native';
import { router } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { LABELS, formatDateTime, formatDistance, formatDuration, timeAgo, type ChildDTO } from '@safes360/shared';
import { useI18n } from '@/lib/i18n';
import { useLive } from '@/lib/live';
import { useSession } from '@/lib/session';
import { Map, type MapMarker } from '@/map/Map';
import { WithChild, useAddress } from '@/ui/parts';
import { Avatar, Badge, Btn, C, Card, Choice, ErrorState, Icon, Loading, ModeBadge, Muted, NotifRow, Screen, T, type IconName } from '@/ui';

export default function Home() { return <WithChild>{(c) => <Overview key={c.id} child={c} />}</WithChild>; }

function Overview({ child }: { child: ChildDTO }) {
  const { t, lang } = useI18n();
  const { user } = useSession();
  const l = useLive();
  const { top } = useSafeAreaInsets();
  const o = l.overview, loc = o?.location, d = o?.child.device;
  const running = l.sim?.snapshot.status === 'running';
  const address = useAddress(loc?.lat, loc?.lng, running);
  const markers = useMemo<MapMarker[]>(() => (loc ? [{ id: 'child', at: [loc.lng, loc.lat], kind: 'child', label: child.name, simulated: loc.source === 'SIMULATED' }] : []), [loc, child.name]);
  if (!o) return l.error ? <ErrorState error={l.error} retry={() => void l.reloadOverview()} /> : <Loading />;
  const stat = (icon: IconName, label: string, value: string, sub: string) => (
    <View style={{ width: '48.5%', backgroundColor: C.white, borderRadius: 18, borderWidth: 1, borderColor: C.line, padding: 14, gap: 3 }}>
      <View style={{ flexDirection: 'row', gap: 7, alignItems: 'center' }}><Icon name={icon} size={16} color={C.brand} /><Muted size={13}>{label}</Muted></View>
      <T size={20} weight={700}>{value}</T><Muted size={12}>{sub}</Muted>
    </View>);
  return (
    <Screen refresh={async () => { await Promise.all([l.reloadOverview(), l.reloadZones(), l.reloadUnread()]); }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', paddingTop: top, gap: 12 }}>
        <View style={{ flex: 1 }}><Muted>{t('Здраво', 'Hello')}, {user?.fullName.split(' ')[0]}</Muted><T size={26} weight={700} accessibilityRole="header">{child.name}</T></View>
        <Pressable accessibilityRole="button" accessibilityLabel={t('Профил на дете', 'Child profile')} onPress={() => router.push('/child')}><Avatar child={child} size={54} /></Pressable>
      </View>
      {l.children!.length > 1 && <Choice label={t('Избери дете', 'Choose a child')} value={child.id} options={l.children!.map((c) => [c.id, c.name])} onChange={l.selectChild} />}
      {loc ? (
        <Card style={{ padding: 0, gap: 0, overflow: 'hidden' }}>
          <View pointerEvents="none" style={{ height: 210 }}><Map center={[loc.lng, loc.lat]} zoom={14.6} markers={markers} zones={l.zones} style={{ flex: 1 }} /></View>
          <View style={{ padding: 16, gap: 8 }}>
            <View style={{ flexDirection: 'row', gap: 8, alignItems: 'center' }}><ModeBadge mode={o.mode} /><Muted size={13}>{timeAgo(loc.recordedAt, lang)}</Muted></View>
            <T size={17} weight={600}>{address ?? `${loc.lat.toFixed(5)}, ${loc.lng.toFixed(5)}`}</T>
            <Muted>{loc.source === 'SIMULATED' ? t('Симулирана локација', 'Simulated location') : t('Потврдена локација од уредот', 'Verified device location')}</Muted>
            <View style={{ flexDirection: 'row', gap: 10, marginTop: 4 }}>
              <Btn small style={{ flex: 1 }} icon="map" label={t('Отвори мапа', 'Open map')} onPress={() => router.navigate('/map')} />
              {o.mode === 'DEMO' && <Btn small kind="ghost" style={{ flex: 1 }} icon="play" label={running ? t('Контроли', 'Controls') : t('Симулација', 'Simulate')} onPress={() => router.push('/simulation')} />}
            </View>
          </View>
        </Card>
      ) : (
        <Card title={o.mode === 'NO_DEVICE' ? t('Нема поврзани чевли', 'No shoes connected') : t('Сè уште нема локација', 'No location yet')}>
          <Muted>{o.mode === 'NO_DEVICE' ? t('Поврзете SafeS 360° чевли или испробајте со демо чевел.', 'Pair SafeS 360° shoes, or try it with a demo shoe.') : o.mode === 'LIVE' ? t('Локацијата ќе се појави кога уредот ќе испрати прва позиција.', 'A location appears once the device sends its first position.') : t('Започнете симулација за да го видите движењето.', 'Start a simulation to see movement.')}</Muted>
          {o.mode !== 'LIVE' && <Btn label={o.mode === 'NO_DEVICE' ? t('Додади уред', 'Add a device') : t('Започни симулација', 'Start a simulation')} onPress={() => router.push(o.mode === 'NO_DEVICE' ? '/device' : '/simulation')} />}
        </Card>)}
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', rowGap: 12 }}>
        {stat('link', t('Чевли', 'Shoes'), d ? LABELS.status[d.status][lang] : t('Нема', 'None'), d ? (d.lastSeenAt ? timeAgo(d.lastSeenAt, lang) : d.name) : t('Не се поврзани', 'Not paired'))}
        {stat('battery', t('Батерија', 'Battery'), d?.batteryPct != null ? `${d.batteryPct}%` : '–', d?.charging ? t('Се полни', 'Charging') : t('Не се полни', 'Not charging'))}
        {stat('radio', t('GPS сигнал', 'GPS signal'), d ? LABELS.signal[d.gpsSignal][lang] : '–', loc ? LABELS.movement[loc.movement][lang] : '–')}
        {stat('heart', t('Пулс', 'Pulse'), o.pulse ? `${o.pulse.bpm} bpm` : '–', t('Не е медицински податок', 'Not medical data'))}
      </View>
      <Card title={t('Последни известувања', 'Latest notifications')} style={{ gap: 4 }}>
        {o.notifications.length ? o.notifications.slice(0, 3).map((n) => <NotifRow key={n.id} n={n} onPress={() => router.navigate('/alerts')} />) : <Muted>{t('Тука ќе се појават пристигнувања и предупредувања.', 'Arrivals and warnings will appear here.')}</Muted>}
      </Card>
      {!!o.trips.length && (
        <Card title={t('Последна рута', 'Latest route')} action={<Btn small kind="ghost" label={t('Сите', 'All')} onPress={() => router.push('/history')} />}>
          <View style={{ gap: 4 }}><Muted>{formatDateTime(o.trips[0].startedAt, lang)}</Muted><T weight={600}>{formatDistance(o.trips[0].distanceM, lang)} · {formatDuration(o.trips[0].durationSec, lang)}</T>{o.trips[0].source === 'SIMULATED' && <Badge tone="plain">{t('Симулација', 'Simulated')}</Badge>}</View>
        </Card>)}
    </Screen>);
}
