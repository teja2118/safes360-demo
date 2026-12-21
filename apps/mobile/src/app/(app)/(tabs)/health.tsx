import { useMemo, useState } from 'react';
import { View } from 'react-native';
import { LABELS, formatDateTime, formatDay, formatDistance, timeAgo, type ActivityDTO, type ChildDTO, type PulseDTO } from '@safes360/shared';
import { useI18n } from '@/lib/i18n';
import { useLive } from '@/lib/live';
import { Chart } from '@/ui/Chart';
import { WithChild } from '@/ui/parts';
import { Badge, Card, Choice, ErrorState, Loading, Muted, Note, Row, Screen, T, sourceLabel, useFetch } from '@/ui';

interface HealthDTO { pulses: PulseDTO[]; min: number | null; max: number | null; activity: ActivityDTO[]; source: 'SIMULATED' | 'DEVICE' }
export default function Health() { return <WithChild>{(c) => <Body key={c.id} child={c} />}</WithChild>; }

function Body({ child }: { child: ChildDTO }) {
  const { t, lang } = useI18n();
  const l = useLive();
  const [days, setDays] = useState(7);
  const { data, error, reload } = useFetch<HealthDTO>(`/children/${child.id}/health?days=${days}`, l.version);
  const pulse = useMemo(() => data?.pulses.map((p, i, all) => ({ label: formatDateTime(p.recordedAt, lang), value: p.bpm, gap: i > 0 && +new Date(p.recordedAt) - +new Date(all[i - 1].recordedAt) > 20 * 60_000 })) ?? [], [data, lang]);
  const now = l.overview?.pulse, d = l.overview?.child.device;
  const none = <Muted>{t('Сè уште нема податоци.', 'No data yet.')}</Muted>;
  const total = (k: 'distanceM' | 'activeMin' | 'steps') => data!.activity.reduce((n, x) => n + (x[k] ?? 0), 0);
  return (
    <Screen refresh={reload}>
      <Choice label={t('Период', 'Period')} value={days} onChange={setDays} options={[7, 14, 30].map((n) => [n, `${n} ${t('дена', 'days')}`])} />
      {error ? <ErrorState error={error} retry={() => void reload()} /> : !data ? <Loading /> : <>
        <Card>
          <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: 12 }}>
            <View style={{ flex: 1 }}><Muted>{t('Последен пулс', 'Latest pulse')}</Muted><T size={38} weight={700}>{now ? now.bpm : '–'} <T size={18} weight={600}>bpm</T></T></View>
            <Badge tone={data.source === 'DEVICE' ? 'ok' : 'warn'}>{sourceLabel(data.source, lang)}</Badge>
          </View>
          <View>
            <Row k={t('Ажурирано', 'Updated')} v={now ? timeAgo(now.recordedAt, lang) : '–'} />
            <Row k={t('Опсег во периодот', 'Range in the period')} v={data.min != null ? `${data.min}–${data.max} bpm` : '–'} />
            <Row last k={t('Сензор за пулс', 'Pulse sensor')} v={d ? LABELS.sensor[d.pulseSensor][lang] : '–'} />
          </View>
        </Card>
        <Note>{t('Пулсот е за активност и добросостојба. SafeS 360° не е медицински уред. За здравствени прашања обратете се кај лекар.', 'Pulse is for activity and wellness. SafeS 360° is not a medical device. Ask a doctor about health questions.')}</Note>
        <Card title={t('Историја на пулс', 'Pulse history')}>{pulse.length > 1 ? <Chart kind="line" points={pulse} unit="bpm" title={t('Историја на пулс', 'Pulse history')} /> : none}</Card>
        <Card title={t('Растојание по ден', 'Distance per day')}>{data.activity.length ? <Chart kind="bar" unit={t('м', 'm')} title={t('Растојание по ден', 'Distance per day')} points={data.activity.map((x) => ({ label: formatDay(x.date, lang), value: Math.round(x.distanceM) }))} /> : none}</Card>
        <Card title={t('Време на активност', 'Active time')}>{data.activity.length ? <Chart kind="bar" unit={t('мин', 'min')} title={t('Време на активност', 'Active time')} points={data.activity.map((x) => ({ label: formatDay(x.date, lang), value: x.activeMin }))} /> : none}</Card>
        {!!data.activity.length && (
          <Card title={t('Вкупно во периодот', 'Total for the period')}><View>
            <Row k={t('Растојание', 'Distance')} v={formatDistance(total('distanceM'), lang)} />
            <Row last={!total('steps')} k={t('Активност', 'Active time')} v={`${total('activeMin')} ${t('мин', 'min')}`} />
            {total('steps') > 0 && <Row last k={t('Чекори (проценка)', 'Steps (estimate)')} v={`~${total('steps')}`} />}
          </View></Card>)}
      </>}
    </Screen>);
}
