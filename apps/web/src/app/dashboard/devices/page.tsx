'use client';
import Link from 'next/link';
import { useState, type ReactNode } from 'react';
import { LABELS, formatDateTime, timeAgo, type ChildDTO } from '@safes360/shared';
import { Chart } from '@/components/charts';
import { Panel, WithChild } from '@/components/parts';
import { Badge, Confirm, Field, Note, useAction, useFetch } from '@/components/ui';
import { api } from '@/lib/api';
import { useI18n } from '@/lib/i18n';
import { useLive } from '@/lib/live';

export default function Page() { return <WithChild>{(c) => <Devices key={c.id + (c.device?.id ?? '')} child={c} />}</WithChild>; }
const EVENTS: Record<string, [string, string]> = { PAIRED: ['Спарен', 'Paired'], UNPAIRED: ['Отстранет', 'Unpaired'], CONNECTED: ['Поврзан', 'Connected'], DISCONNECTED: ['Изгубена врска', 'Connection lost'] };

function Devices({ child }: { child: ChildDTO }) {
  const { t, lang } = useI18n();
  const live = useLive();
  const a = useAction();
  const [p, setP] = useState({ serial: '', pairingCode: '' });
  const [del, setDel] = useState(false);
  const d = child.device;
  const hist = useFetch<{ connections: { id: string; event: string; at: string }[]; battery: { pct: number; recordedAt: string }[] }>(d ? `/children/${child.id}/device/history` : null);
  const refresh = async () => { await live.reloadChildren(); await live.reloadOverview(); };
  const add = (path: string, body: object = {}) => void a.run(async () => { await api(`/children/${child.id}/device/${path}`, 'POST', body); await refresh(); });
  const event = (kind: string) => void a.run(async () => { await api(`/children/${child.id}/simulation/device-event`, 'POST', { kind }); await Promise.all([live.reloadChildren(), hist.reload()]); });

  if (!d) return (
    <div className="mx-auto grid max-w-4xl gap-5">
      {a.error && <Note tone="error">{a.error}</Note>}
      <div className="grid gap-5 md:grid-cols-2">
        <Panel title={t('Спари SafeS 360° чевли', 'Pair SafeS 360° shoes')}>
          <p className="mb-4 text-sm leading-relaxed text-muted">{t('Серискиот број и кодот за спарување доаѓаат со уредот.', 'The serial number and pairing code come with the device.')}</p>
          <form className="grid gap-4" onSubmit={(e) => { e.preventDefault(); add('pair', p); }}>
            <Field label={t('Сериски број', 'Serial number')} required value={p.serial} placeholder="S360-HW-0001" onChange={(e) => setP({ ...p, serial: e.target.value })} autoCapitalize="characters" />
            <Field label={t('Код за спарување', 'Pairing code')} required value={p.pairingCode} onChange={(e) => setP({ ...p, pairingCode: e.target.value })} autoComplete="off" />
            <button className="btn btn-primary" disabled={a.busy}>{t('Спари уред', 'Pair device')}</button>
          </form>
        </Panel>
        <Panel title={t('Испробај со демо чевел', 'Try with a demo shoe')}>
          <p className="mb-5 leading-relaxed text-muted">{t('Симулиран уред за испробување на мапата, зоните и известувањата. Сите негови податоци се означени како симулација и никогаш не се прикажуваат како вистинска локација.', 'A simulated device for trying the map, zones and notifications. All its data is labelled as simulated and is never shown as a real location.')}</p>
          <button className="btn btn-ghost w-full" disabled={a.busy} onClick={() => add('demo')}>{t('Додади демо чевел', 'Add demo shoe')}</button>
        </Panel>
      </div>
    </div>);

  const demo = d.kind === 'SIMULATED';
  const rows: [string, ReactNode][] = [
    [t('Сериски број', 'Serial number'), d.serial], [t('Врска', 'Connection'), <Badge key="s" tone={d.status === 'CONNECTED' ? 'ok' : 'bad'}>{LABELS.status[d.status][lang]}</Badge>],
    [t('Батерија', 'Battery'), d.batteryPct != null ? `${d.batteryPct}%${d.charging ? ` (${t('се полни', 'charging')})` : ''}` : '–'], [t('GPS сигнал', 'GPS signal'), LABELS.signal[d.gpsSignal][lang]],
    [t('Сензор за пулс', 'Pulse sensor'), LABELS.sensor[d.pulseSensor][lang]], [t('Последна GPS позиција', 'Last GPS position'), d.lastFixAt ? timeAgo(d.lastFixAt, lang) : '–'],
    [t('Последен контакт', 'Last contact'), d.lastSeenAt ? timeAgo(d.lastSeenAt, lang) : '–'], [t('Верзија на firmware', 'Firmware'), d.firmware ?? '–'], [t('Број', 'Size'), d.shoeSize ?? '–'],
  ];
  const tests: [string, string, string][] = [
    ['LOW_BATTERY', 'Слаба батерија', 'Low battery'],
    d.gpsSignal === 'LOST' ? ['GPS_RESTORED', 'Врати GPS сигнал', 'Restore GPS signal'] : ['GPS_LOST', 'Изгуби GPS сигнал', 'Lose GPS signal'],
    d.status === 'DISCONNECTED' ? ['CONNECTION_RESTORED', 'Врати врска', 'Restore connection'] : ['CONNECTION_LOST', 'Прекини врска', 'Drop connection'],
    ['SENSOR_PROBLEM', 'Проблем со сензор', 'Sensor problem'], ['PULSE_UNUSUAL', 'Невообичаен пулс', 'Unusual pulse'], ['RECHARGE', 'Ресетирај и наполни', 'Reset and recharge'],
  ];
  return (
    <div className="mx-auto grid max-w-5xl gap-5">
      <section className="card grid overflow-hidden md:grid-cols-[300px_minmax(0,1fr)]">
        <div className="grid place-items-center bg-gradient-to-b from-[#e7f0fb] to-[#cfdff3] p-4">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/shoe/hero.webp" alt={t('SafeS 360° чевел', 'SafeS 360° shoe')} width={1200} height={900} className="w-full" />
        </div>
        <div className="p-5">
          <div className="mb-2 flex flex-wrap items-center gap-2"><h2 className="text-xl font-bold">{d.name}</h2>{demo && <Badge tone="warn">{t('Симулиран уред', 'Simulated device')}</Badge>}</div>
          <dl className="grid gap-x-8 sm:grid-cols-2">{rows.map(([k, v]) => <div key={k} className="flex items-center justify-between gap-3 border-b border-line py-2.5"><dt className="text-sm text-muted">{k}</dt><dd className="text-right text-[15px] font-semibold">{v}</dd></div>)}</dl>
          <button className="btn btn-danger btn-sm mt-5" onClick={() => setDel(true)}>{demo ? t('Отстрани демо чевел', 'Remove demo shoe') : t('Отстрани уред', 'Unpair device')}</button>
        </div>
      </section>
      {demo && (
        <Panel title={t('Испробај состојби на уредот', 'Try device conditions')}>
          <p className="mb-4 text-sm leading-relaxed text-muted">{t('Демо чевелот пријавува настан, а платформата создава известување исто како за вистински уред.', 'The demo shoe reports an event and the platform creates a notification, just as it would for real hardware.')}</p>
          <div className="flex flex-wrap gap-2">{tests.map(([k, mk, en]) => <button key={k} className="btn btn-ghost btn-sm" disabled={a.busy} onClick={() => event(k)}>{t(mk, en)}</button>)}</div>
          {a.error && <Note tone="error" className="mt-4">{a.error}</Note>}
        </Panel>)}
      <div className="grid gap-5 lg:grid-cols-2">
        <Panel title={t('Историја на врската', 'Connection history')}>{hist.data?.connections.length ? <ol className="divide-y divide-line">{hist.data.connections.map((x) => <li key={x.id} className="flex justify-between gap-4 py-2.5"><span className="font-semibold">{(EVENTS[x.event] ?? [x.event, x.event])[lang === 'mk' ? 0 : 1]}</span><span className="text-sm text-muted">{formatDateTime(x.at, lang)}</span></li>)}</ol> : <p className="text-muted">{t('Нема записи.', 'No records.')}</p>}</Panel>
        <Panel title={t('Историја на батерија (%)', 'Battery history (%)')}>{(hist.data?.battery.length ?? 0) > 1 ? <Chart kind="line" unit="%" height={190} title={t('Батерија', 'Battery')} points={hist.data!.battery.map((b) => ({ label: formatDateTime(b.recordedAt, lang, false), value: b.pct }))} /> : <p className="text-muted">{t('Нема доволно податоци.', 'Not enough data.')}</p>}</Panel>
      </div>
      <Note>{t('GPS приемникот сам по себе не праќа локација преку интернет. За следење од далечина чевелот бара мобилна/IoT врска или телефон како посредник.', 'A GPS receiver does not send its location over the internet by itself. Remote tracking needs a cellular/IoT connection in the shoe, or a phone acting as a gateway.')} <Link href="/technology" className="font-semibold text-brand underline">{t('Како работи технологијата', 'How the technology works')}</Link></Note>
      {del && <Confirm title={t('Да се отстрани уредот?', 'Remove this device?')} body={demo ? t('Демо чевелот ќе биде избришан. Можете да додадете нов во секое време.', 'The demo shoe will be deleted. You can add a new one at any time.') : t('Следењето ќе престане. Уредот потоа може повторно да се спари со истиот код.', 'Tracking will stop. The device can be paired again later with the same code.')} action={t('Отстрани', 'Remove')} onClose={() => setDel(false)} onYes={async () => { await api(`/children/${child.id}/device`, 'DELETE'); await refresh(); }} />}
    </div>
  );
}
