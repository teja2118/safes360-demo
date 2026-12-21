'use client';
import { useState, type ReactNode } from 'react';
import { LogOut, Plus, Trash2 } from 'lucide-react';
import { LABELS, formatDateTime, type DeviceDTO } from '@safes360/shared';
import { Badge, Confirm, Empty, ErrorState, Field, LangSwitch, Loading, Logo, Modal, Note, useAction, useFetch } from '@/components/ui';
import { api } from '@/lib/api';
import { useI18n } from '@/lib/i18n';
import { useSession } from '@/lib/live';

export default function AdminPage() {
  const s = useSession('ADMIN');
  if (s.error) return <ErrorState error={s.error} retry={s.retry} />;
  if (!s.user) return <Loading className="min-h-dvh" />;
  return <Admin logout={s.logout} />;
}
const TABS = [['parents', 'Родители', 'Parents'], ['children', 'Деца', 'Children'], ['devices', 'Уреди', 'Devices'], ['tickets', 'Пријавени проблеми', 'Reported problems'], ['messages', 'Пораки', 'Messages'], ['events', 'Системски настани', 'System events']] as const;

function Admin({ logout }: { logout: () => Promise<void> }) {
  const { t } = useI18n();
  const [tab, setTab] = useState<(typeof TABS)[number][0]>('parents');
  const { data: o } = useFetch<Record<string, number>>('/admin/overview');
  const stats = [['parents', t('Родители', 'Parents')], ['children', t('Деца', 'Children')], ['devices', t('Уреди', 'Devices')], ['connected', t('Поврзани уреди', 'Connected devices')], ['openTickets', t('Отворени проблеми', 'Open problems')], ['errors', t('Грешки (24 ч)', 'Errors (24 h)')]];
  return (
    <div className="min-h-dvh bg-mist">
      <header className="bg-navy text-white">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center gap-4 px-5 py-3">
          <Logo light small /><Badge tone="brand">{t('Администрација', 'Administration')}</Badge>
          <div className="ml-auto flex items-center gap-3"><LangSwitch light /><button className="btn btn-dark btn-sm" onClick={() => void logout()}><LogOut size={16} />{t('Одјави се', 'Log out')}</button></div>
        </div>
      </header>
      <main className="mx-auto grid max-w-7xl gap-5 p-5">
        <h1 className="sr-only">{t('Администрација', 'Administration')}</h1>
        <dl className="card grid grid-cols-2 gap-y-4 p-5 sm:grid-cols-3 lg:grid-cols-6">{stats.map(([k, label]) => <div key={k}><dt className="text-sm text-muted">{label}</dt><dd className="text-3xl font-bold">{o?.[k] ?? '–'}</dd></div>)}</dl>
        <div role="tablist" className="flex gap-1.5 overflow-x-auto">{TABS.map(([k, mk, en]) => <button key={k} role="tab" aria-selected={tab === k} onClick={() => setTab(k)} className={`min-h-10 shrink-0 rounded-full border px-4 text-sm font-semibold ${tab === k ? 'border-brand bg-brand text-white' : 'border-line bg-white hover:border-brand'}`}>{t(mk, en)}</button>)}</div>
        {tab === 'parents' && <Parents />}
        {tab === 'children' && <Children />}
        {tab === 'devices' && <Devices />}
        {tab === 'tickets' && <Tickets />}
        {tab === 'messages' && <Messages />}
        {tab === 'events' && <Events />}
      </main>
    </div>
  );
}

type Reload = () => Promise<void>;
function Table<T extends { id: string }>({ path, head, row, top }: { path: string; head: string[]; row: (x: T, reload: Reload) => ReactNode[]; top?: (reload: Reload) => ReactNode }) {
  const { t } = useI18n();
  const { data, error, loading, reload } = useFetch<T[]>(path);
  return (
    <section className="card overflow-hidden">
      {top && <div className="border-b border-line p-4">{top(reload)}</div>}
      {error ? <ErrorState error={error} retry={reload} /> : loading || !data ? <Loading /> : !data.length ? <Empty title={t('Нема записи', 'No records')} /> : (
        <div className="overflow-x-auto"><table className="w-full min-w-[720px] text-left text-[15px]">
          <thead className="bg-mist text-sm text-muted"><tr>{head.map((h, i) => <th key={i} className="px-4 py-3 font-semibold">{h}</th>)}</tr></thead>
          <tbody className="divide-y divide-line">{data.map((x) => <tr key={x.id}>{row(x, reload).map((c, i) => <td key={i} className="px-4 py-3 align-top">{c}</td>)}</tr>)}</tbody>
        </table></div>)}
    </section>
  );
}

function Parents() {
  const { t, lang } = useI18n();
  return <Table<{ id: string; fullName: string; email: string; children: number; isDemo: boolean; createdAt: string }> path="/admin/parents" head={[t('Име', 'Name'), t('Е-пошта', 'Email'), t('Деца', 'Children'), t('Регистриран', 'Registered')]}
    row={(p) => [<span key="n" className="font-semibold">{p.fullName} {p.isDemo && <Badge>{t('Демо', 'Demo')}</Badge>}</span>, p.email, p.children, formatDateTime(p.createdAt, lang)]} />;
}

function Children() {
  const { t, lang } = useI18n();
  return <Table<{ id: string; granted: boolean; name: string | null; shoeSize: number | null; createdAt: string; device: { serial: string; status: DeviceDTO['status'] } | null }> path="/admin/children"
    top={() => <Note>{t('Имињата се гледаат само ако родителот дозволил пристап за поддршка. Локација, рути, пулс, слика и датум на раѓање никогаш не се достапни тука. Секој преглед се запишува.', 'Names appear only when the parent allows support access. Location, routes, pulse, photo and birth date are never available here. Every view is logged.')}</Note>}
    head={[t('Дете', 'Child'), t('Дозвола', 'Permission'), t('Број', 'Size'), t('Уред', 'Device'), t('Статус', 'Status'), t('Додадено', 'Added')]}
    row={(c) => [<span key="n" className="font-semibold">{c.name ?? `#${c.id.slice(-6)}`}</span>, c.granted ? <Badge key="g" tone="ok">{t('Дозволено', 'Granted')}</Badge> : <Badge key="g">{t('Скриено', 'Hidden')}</Badge>, c.shoeSize ?? '–', c.device?.serial ?? '–', c.device ? LABELS.status[c.device.status][lang] : '–', formatDateTime(c.createdAt, lang)]} />;
}

function Devices() {
  const { t, lang } = useI18n();
  const a = useAction();
  const [open, setOpen] = useState(false);
  const [f, setF] = useState({ serial: '', firmware: '' });
  const [made, setMade] = useState<{ device: DeviceDTO; secret: string; pairingCode: string } | null>(null);
  const [del, setDel] = useState<{ id: string; serial: string; reload: Reload } | null>(null);
  const begin = () => { setMade(null); setF({ serial: '', firmware: '' }); a.clear(); setOpen(true); };
  return <>
    <Table<DeviceDTO & { paired: boolean; createdAt: string }> path="/admin/devices"
      top={(reload) => <>
        <button className="btn btn-primary btn-sm" onClick={begin}><Plus size={16} />{t('Регистрирај уред', 'Register device')}</button>
        {open && (
          <Modal title={t('Регистрирај уред', 'Register device')} onClose={() => { setOpen(false); void reload(); }}>
            {made ? (
              <div className="grid gap-4">
                <Note tone="warn">{t('Запишете ги сега. Од безбедносни причини нема да бидат прикажани повторно.', 'Write these down now. For security they will not be shown again.')}</Note>
                {[[t('Сериски број', 'Serial number'), made.device.serial], [t('Код за спарување (за родителот)', 'Pairing code (for the parent)'), made.pairingCode], [t('Таен клуч (за firmware)', 'Secret (for the firmware)'), made.secret]].map(([k, v]) => <div key={k}><p className="text-sm font-semibold">{k}</p><code className="mt-1 block rounded-lg bg-mist p-3 text-sm break-all select-all">{v}</code></div>)}
              </div>
            ) : (
              <form className="grid gap-4" onSubmit={(e) => { e.preventDefault(); void a.run(async () => setMade(await api('/admin/devices', 'POST', { serial: f.serial, firmware: f.firmware || null }))); }}>
                <Field label={t('Сериски број', 'Serial number')} required pattern="[A-Za-z0-9\-]{6,40}" placeholder="S360-HW-0001" value={f.serial} onChange={(e) => setF({ ...f, serial: e.target.value })} hint={t('6 до 40 знаци: букви, бројки и цртички.', '6 to 40 characters: letters, numbers and dashes.')} />
                <Field label={t('Верзија на firmware (незадолжително)', 'Firmware version (optional)')} maxLength={40} value={f.firmware} onChange={(e) => setF({ ...f, firmware: e.target.value })} />
                {a.error && <Note tone="error">{a.error}</Note>}
                <button className="btn btn-primary" disabled={a.busy}>{t('Регистрирај', 'Register')}</button>
              </form>)}
          </Modal>)}
      </>}
      head={[t('Сериски број', 'Serial number'), t('Вид', 'Type'), t('Статус', 'Status'), t('Спарен', 'Paired'), t('Батерија', 'Battery'), 'Firmware', t('Последен контакт', 'Last contact'), '']}
      row={(d, reload) => [
        <span key="s" className="font-semibold">{d.serial}</span>, d.kind === 'SIMULATED' ? <Badge key="k">{t('Демо', 'Demo')}</Badge> : <Badge key="k" tone="navy">{t('Хардвер', 'Hardware')}</Badge>,
        LABELS.status[d.status][lang], d.paired ? t('Да', 'Yes') : t('Не', 'No'), d.batteryPct != null ? `${d.batteryPct}%` : '–', d.firmware ?? '–', d.lastSeenAt ? formatDateTime(d.lastSeenAt, lang) : '–',
        !d.paired && <button key="d" className="grid size-9 place-items-center rounded-lg text-muted hover:bg-mist hover:text-bad" aria-label={`${t('Избриши', 'Delete')} ${d.serial}`} onClick={() => setDel({ id: d.id, serial: d.serial, reload })}><Trash2 size={16} /></button>,
      ]} />
    {del && <Confirm title={t(`Да се избрише ${del.serial}?`, `Delete ${del.serial}?`)} body={t('Уредот повеќе нема да може да се спари или да испраќа податоци.', 'The device will no longer be able to pair or send data.')} action={t('Избриши уред', 'Delete device')} onClose={() => setDel(null)} onYes={async () => { await api(`/admin/devices/${del.id}`, 'DELETE'); await del.reload(); }} />}
  </>;
}

function Tickets() {
  const { t, lang } = useI18n();
  const a = useAction();
  return <>
    {a.error && <Note tone="error">{a.error}</Note>}
    <Table<{ id: string; subject: string; message: string; status: string; email: string; createdAt: string }> path="/admin/tickets" head={[t('Проблем', 'Problem'), t('Родител', 'Parent'), t('Пријавено', 'Reported'), t('Статус', 'Status')]}
      row={(x, reload) => [
        <div key="m" className="max-w-xl"><p className="font-semibold">{x.subject}</p><p className="text-sm whitespace-pre-wrap text-muted">{x.message}</p></div>, x.email, formatDateTime(x.createdAt, lang),
        <select key="s" aria-label={t('Статус', 'Status')} className="input min-h-9! w-40! py-1! text-sm" value={x.status} onChange={(e) => void a.run(async () => { await api(`/admin/tickets/${x.id}`, 'PATCH', { status: e.target.value }); await reload(); })}><option value="OPEN">{t('Отворено', 'Open')}</option><option value="IN_PROGRESS">{t('Се решава', 'In progress')}</option><option value="RESOLVED">{t('Решено', 'Resolved')}</option></select>,
      ]} />
  </>;
}

function Messages() {
  const { t, lang } = useI18n();
  return <Table<{ id: string; name: string; email: string; subject: string; message: string; createdAt: string }> path="/admin/messages" head={[t('Од', 'From'), t('Порака', 'Message'), t('Примено', 'Received')]}
    row={(m) => [<div key="f"><p className="font-semibold">{m.name}</p><p className="text-sm text-muted">{m.email}</p></div>, <div key="m" className="max-w-2xl"><p className="font-semibold">{m.subject}</p><p className="text-sm whitespace-pre-wrap text-muted">{m.message}</p></div>, formatDateTime(m.createdAt, lang)]} />;
}

function Events() {
  const { t, lang } = useI18n();
  const tone = { INFO: 'neutral', WARNING: 'warn', ERROR: 'bad' } as const;
  return <Table<{ id: string; level: keyof typeof tone; type: string; message: string; createdAt: string }> path="/admin/events" head={[t('Ниво', 'Level'), t('Вид', 'Type'), t('Опис', 'Description'), t('Време', 'Time')]}
    row={(e) => [<Badge key="l" tone={tone[e.level]}>{e.level}</Badge>, <code key="t" className="text-sm">{e.type}</code>, e.message, formatDateTime(e.createdAt, lang)]} />;
}
