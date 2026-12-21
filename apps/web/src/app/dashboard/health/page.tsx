'use client';
import { useEffect, useMemo, useState } from 'react';
import { LABELS, formatDateTime, formatDay, formatDistance, timeAgo, type ActivityDTO, type PulseDTO } from '@safes360/shared';
import { Chart } from '@/components/charts';
import { Panel, WithChild } from '@/components/parts';
import { Badge, Empty, ErrorState, Loading, Note, useFetch } from '@/components/ui';
import { useI18n } from '@/lib/i18n';
import { useLive } from '@/lib/live';

interface Health { pulses: PulseDTO[]; min: number | null; max: number | null; count: number; activity: ActivityDTO[]; source: 'SIMULATED' | 'DEVICE' }
export default function Page() { return <WithChild>{(c) => <Body key={c.id} childId={c.id} />}</WithChild>; }
function Body({ childId }: { childId: string }) {
  const { t, lang } = useI18n();
  const { overview, version } = useLive();
  const [days, setDays] = useState(7);
  const { data, error, loading, reload } = useFetch<Health>(`/children/${childId}/health?days=${days}`);
  useEffect(() => { if (version) void reload(); }, [version, reload]);
  const pulse = useMemo(() => data?.pulses.map((p, i, all) => ({ label: formatDateTime(p.recordedAt, lang), value: p.bpm, gap: i > 0 && new Date(p.recordedAt).getTime() - new Date(all[i - 1].recordedAt).getTime() > 20 * 60_000 })) ?? [], [data, lang]);
  if (error) return <ErrorState error={error} retry={reload} />;
  if (loading || !data) return <Loading />;
  const d = overview?.child.device; const now = overview?.pulse;
  const sum = (k: 'distanceM' | 'activeMin' | 'steps') => data.activity.reduce((n, x) => n + (x[k] ?? 0), 0);
  const stat = (label: string, value: string, sub?: string) => <div className="card p-4"><p className="text-sm text-muted">{label}</p><p className="text-2xl font-bold">{value}</p>{sub && <p className="text-xs text-muted">{sub}</p>}</div>;
  return (
    <div className="grid gap-5">
      <div className="flex flex-wrap items-center gap-3"><div className="inline-flex rounded-xl border border-line bg-white p-1">{[7, 14, 30].map((n) => <button key={n} aria-pressed={days === n} onClick={() => setDays(n)} className={`min-h-9 rounded-lg px-4 text-sm font-semibold ${days === n ? 'bg-brand text-white' : 'text-muted hover:text-ink'}`}>{n} {t('дена', 'days')}</button>)}</div><Badge tone={data.source === 'DEVICE' ? 'ok' : 'warn'}>{LABELS.source[data.source][lang]}</Badge></div>
      <Note>{t('Пулсот се прикажува за следење на активност и добросостојба. SafeS 360° не е медицински уред и не поставува дијагноза. За здравствени прашања обратете се кај лекар.', 'Pulse is shown for activity and wellness tracking. SafeS 360° is not a medical device and makes no diagnosis. Ask a doctor about health questions.')}</Note>
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        {stat(t('Последен пулс', 'Latest pulse'), now ? `${now.bpm} bpm` : '–', now ? timeAgo(now.recordedAt, lang) : undefined)}
        {stat(t('Најнизок измерен', 'Lowest recorded'), data.min != null ? `${data.min} bpm` : '–')}{stat(t('Највисок измерен', 'Highest recorded'), data.max != null ? `${data.max} bpm` : '–')}
        {stat(t('Сензор за пулс', 'Pulse sensor'), d ? LABELS.sensor[d.pulseSensor][lang] : '–', d ? LABELS.status[d.status][lang] : t('Нема уред', 'No device'))}
      </div>
      <Panel title={t('Историја на пулс (bpm)', 'Pulse history (bpm)')}>{pulse.length > 1 ? <Chart kind="line" points={pulse} unit="bpm" title={t('Пулс низ времето', 'Pulse over time')} /> : <Empty title={t('Нема доволно податоци', 'Not enough data')}>{t('Отчитувањата се појавуваат откако чевелот ќе испрати податоци.', 'Readings appear once the shoe sends data.')}</Empty>}</Panel>
      <div className="grid gap-5 xl:grid-cols-2">
        <Panel title={t('Поминато растојание по ден (м)', 'Distance per day (m)')}>{data.activity.length ? <Chart kind="bar" points={data.activity.map((x) => ({ label: formatDay(x.date, lang), value: Math.round(x.distanceM) }))} unit={t('м', 'm')} title={t('Растојание по ден', 'Distance per day')} /> : <Empty title={t('Нема активност', 'No activity')} />}</Panel>
        <Panel title={t('Време на активност по ден (мин)', 'Active time per day (min)')}>{data.activity.length ? <Chart kind="bar" points={data.activity.map((x) => ({ label: formatDay(x.date, lang), value: x.activeMin }))} unit={t('мин', 'min')} title={t('Активност по ден', 'Activity per day')} /> : <Empty title={t('Нема активност', 'No activity')} />}</Panel>
      </div>
      {!!data.activity.length && <p className="card px-5 py-4">{t('Вкупно во периодот', 'Total for the period')}: <strong>{formatDistance(sum('distanceM'), lang)}</strong>, <strong>{sum('activeMin')} {t('мин', 'min')}</strong>{data.activity.some((x) => x.steps != null) && <>, <strong>~{sum('steps')}</strong> {t('чекори', 'steps')} <span className="text-muted">({data.source === 'SIMULATED' ? t('проценка од симулираното растојание', 'estimated from simulated distance') : t('од сензорот', 'from the sensor')})</span></>}.</p>}
    </div>
  );
}
