import { useState } from 'react';
import { Image, View } from 'react-native';
import { LABELS, formatDateTime, formatDay, timeAgo, type ChildDTO } from '@safes360/shared';
import { api } from '@/lib/api';
import { useI18n } from '@/lib/i18n';
import { useLive } from '@/lib/live';
import { Chart } from '@/ui/Chart';
import { WithChild } from '@/ui/parts';
import { Badge, Btn, C, Card, Confirm, Field, Muted, Note, Row, Screen, T, useAction, useFetch } from '@/ui';

export default function Page() { return <WithChild>{(c) => <Device key={c.id + (c.device?.id ?? '')} child={c} />}</WithChild>; }
const EVENTS: Record<string, [string, string]> = { PAIRED: ['Спарен', 'Paired'], UNPAIRED: ['Отстранет', 'Unpaired'], CONNECTED: ['Поврзан', 'Connected'], DISCONNECTED: ['Изгубена врска', 'Connection lost'] };
interface HistoryDTO { connections: { id: string; event: string; at: string }[]; battery: { pct: number; recordedAt: string }[] }

function Device({ child }: { child: ChildDTO }) {
  const { t, lang } = useI18n();
  const l = useLive();
  const a = useAction();
  const [serial, setSerial] = useState('');
  const [pairingCode, setCode] = useState('');
  const [tried, setTried] = useState(false);
  const [del, setDel] = useState(false);
  const d = child.device;
  const hist = useFetch<HistoryDTO>(d ? `/children/${child.id}/device/history` : null, l.version);
  const refresh = async () => { await l.reloadChildren(); await l.reloadOverview(); };
  const add = (path: string, body: object = {}) => void a.run(async () => { await api(`/children/${child.id}/device/${path}`, 'POST', body); await refresh(); });
  const event = (kind: string) => void a.run(async () => { await api(`/children/${child.id}/simulation/device-event`, 'POST', { kind }); await Promise.all([l.reloadChildren(), hist.reload()]); });
  const required = t('Ова поле е задолжително.', 'This field is required.');
  const gateway = <Note>{t('GPS приемникот сам по себе не праќа локација преку интернет. За следење од далечина чевелот бара мобилна/IoT врска или телефон како посредник.', 'A GPS receiver does not send its location over the internet by itself. Remote tracking needs a cellular/IoT connection in the shoe, or a phone acting as a gateway.')}</Note>;

  if (!d) return (
    <Screen>
      {a.error && <Note tone="error">{a.error}</Note>}
      <Card title={t('Спари SafeS 360° чевли', 'Pair SafeS 360° shoes')}>
        <Muted>{t('Серискиот број и кодот за спарување доаѓаат со уредот.', 'The serial number and pairing code come with the device.')}</Muted>
        <Field label={t('Сериски број', 'Serial number')} value={serial} onChangeText={setSerial} autoCapitalize="characters" autoCorrect={false} placeholder="S360-HW-0001" error={tried && !serial.trim() ? required : null} />
        <Field label={t('Код за спарување', 'Pairing code')} value={pairingCode} onChangeText={setCode} autoCapitalize="characters" autoCorrect={false} error={tried && !pairingCode.trim() ? required : null} />
        <Btn icon="link" busy={a.busy} label={t('Спари уред', 'Pair device')} onPress={() => { setTried(true); if (serial.trim() && pairingCode.trim()) add('pair', { serial, pairingCode }); }} />
      </Card>
      <Card title={t('Испробај со демо чевел', 'Try with a demo shoe')}>
        <Muted>{t('Симулиран уред за мапата, зоните и известувањата. Неговите податоци се означени како симулација.', 'A simulated device for the map, zones and notifications. Its data is labelled as simulated.')}</Muted>
        <Btn kind="ghost" busy={a.busy} label={t('Додади демо чевел', 'Add demo shoe')} onPress={() => add('demo')} />
      </Card>
      {gateway}
    </Screen>);

  const demo = d.kind === 'SIMULATED';
  const tests: [string, string, string][] = [
    ['LOW_BATTERY', 'Слаба батерија', 'Low battery'],
    d.gpsSignal === 'LOST' ? ['GPS_RESTORED', 'Врати GPS сигнал', 'Restore GPS signal'] : ['GPS_LOST', 'Изгуби GPS сигнал', 'Lose GPS signal'],
    d.status === 'DISCONNECTED' ? ['CONNECTION_RESTORED', 'Врати врска', 'Restore connection'] : ['CONNECTION_LOST', 'Прекини врска', 'Drop connection'],
    ['SENSOR_PROBLEM', 'Проблем со сензор', 'Sensor problem'], ['PULSE_UNUSUAL', 'Невообичаен пулс', 'Unusual pulse'], ['RECHARGE', 'Ресетирај и наполни', 'Reset and recharge'],
  ];
  return (
    <Screen refresh={async () => { await Promise.all([refresh(), hist.reload()]); }}>
      <Card style={{ padding: 0, overflow: 'hidden', gap: 0 }}>
        <View style={{ backgroundColor: '#dbe8f8', alignItems: 'center' }}><Image source={require('../../../assets/shoe.webp')} accessibilityLabel={t('SafeS 360° чевел', 'SafeS 360° shoe')} resizeMode="contain" style={{ width: '78%', height: 180 }} /></View>
        <View style={{ padding: 16 }}>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, alignItems: 'center', marginBottom: 6 }}><T size={19} weight={700}>{d.name}</T>{demo && <Badge tone="warn">{t('Симулиран уред', 'Simulated device')}</Badge>}</View>
          <Row k={t('Сериски број', 'Serial number')} v={d.serial} />
          <Row k={t('Врска', 'Connection')} v={<Badge tone={d.status === 'CONNECTED' ? 'ok' : 'error'}>{LABELS.status[d.status][lang]}</Badge>} />
          <Row k={t('Батерија', 'Battery')} v={d.batteryPct != null ? `${d.batteryPct}%${d.charging ? ` (${t('се полни', 'charging')})` : ''}` : '–'} />
          <Row k={t('GPS сигнал', 'GPS signal')} v={LABELS.signal[d.gpsSignal][lang]} />
          <Row k={t('Сензор за пулс', 'Pulse sensor')} v={LABELS.sensor[d.pulseSensor][lang]} />
          <Row k={t('Последна GPS позиција', 'Last GPS position')} v={d.lastFixAt ? timeAgo(d.lastFixAt, lang) : '–'} />
          <Row k={t('Последен контакт', 'Last contact')} v={d.lastSeenAt ? timeAgo(d.lastSeenAt, lang) : '–'} />
          <Row last k={t('Верзија на firmware', 'Firmware')} v={d.firmware ?? '–'} />
        </View>
      </Card>
      {a.error && <Note tone="error">{a.error}</Note>}
      {demo && <Card title={t('Испробај состојби на уредот', 'Try device conditions')}>
        <Muted>{t('Демо чевелот пријавува настан, а платформата создава известување исто како за вистински уред.', 'The demo shoe reports an event and the platform creates a notification, just as it would for real hardware.')}</Muted>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>{tests.map(([k, mk, en]) => <Btn key={k} small kind="ghost" disabled={a.busy} label={t(mk, en)} onPress={() => event(k)} />)}</View>
      </Card>}
      <Card title={t('Историја на врската', 'Connection history')}>{hist.data?.connections.length ? <View>{hist.data.connections.map((x, i, all) => <Row key={x.id} last={i === all.length - 1} k={formatDateTime(x.at, lang)} v={(EVENTS[x.event] ?? [x.event, x.event])[lang === 'mk' ? 0 : 1]} />)}</View> : <Muted>{t('Нема записи.', 'No records.')}</Muted>}</Card>
      {(hist.data?.battery.length ?? 0) > 1 && <Card title={t('Историја на батерија', 'Battery history')}><Chart kind="line" unit="%" title={t('Историја на батерија', 'Battery history')} points={hist.data!.battery.map((b) => ({ label: formatDay(b.recordedAt.slice(0, 10), lang), value: b.pct }))} /></Card>}
      {gateway}
      <Btn kind="danger" label={demo ? t('Отстрани демо чевел', 'Remove demo shoe') : t('Отстрани уред', 'Unpair device')} onPress={() => setDel(true)} style={{ borderColor: C.line }} />
      {del && <Confirm title={t('Да се отстрани уредот?', 'Remove this device?')} body={demo ? t('Демо чевелот ќе биде избришан. Можете да додадете нов во секое време.', 'The demo shoe will be deleted. You can add a new one at any time.') : t('Следењето ќе престане. Уредот потоа може повторно да се спари со истиот код.', 'Tracking will stop. The device can be paired again later with the same code.')} action={t('Отстрани', 'Remove')} onClose={() => setDel(false)} onYes={async () => { await api(`/children/${child.id}/device`, 'DELETE'); await refresh(); }} />}
    </Screen>);
}
