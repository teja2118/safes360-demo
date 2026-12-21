'use client';
import { useState } from 'react';
import { Download } from 'lucide-react';
import type { Lang, UserDTO, UserSettingsDTO } from '@safes360/shared';
import { Panel } from '@/components/parts';
import { Confirm, Field, Modal, Note, Select, Toggle, useAction } from '@/components/ui';
import { api, setAccess } from '@/lib/api';
import { useI18n } from '@/lib/i18n';
import { useLive } from '@/lib/live';

export default function Settings() {
  const { t, lang, setLang } = useI18n();
  const live = useLive();
  const { user, setUser } = live;
  const s = user.settings;
  const a = useAction();
  const pw = useAction();
  const del = useAction();
  const demo = useAction();
  const [name, setName] = useState(user.fullName);
  const [p, setP] = useState({ current: '', password: '' });
  const [pwOk, setPwOk] = useState(false);
  const [dialog, setDialog] = useState<'history' | 'account' | null>(null);
  const [confirm, setConfirm] = useState('');
  const save = (b: Partial<UserSettingsDTO> & { fullName?: string }) => void a.run(async () => setUser(await api<UserDTO>('/account', 'PATCH', b)));
  const exportData = () => void a.run(async () => {
    const data = await api('/account/export');
    const url = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }));
    Object.assign(document.createElement('a'), { href: url, download: 'safes360-export.json' }).click();
    setTimeout(() => URL.revokeObjectURL(url), 5000);
  });
  return (
    <div className="mx-auto grid max-w-3xl gap-5">
      {a.error && <Note tone="error">{a.error}</Note>}
      {user.isDemo && (
        <Panel title={t('Демо сметка', 'Demo account')}>
          <p className="mb-4 leading-relaxed text-muted">{t('Ова е заедничка сметка за испробување. Вратете ги почетните податоци пред нова презентација.', 'This is a shared account for trying the platform. Restore the original data before a new presentation.')}</p>
          <button className="btn btn-primary" disabled={demo.busy} onClick={() => demo.run(async () => { await api('/account/reset-demo', 'POST', {}); location.href = '/dashboard'; })}>{t('Врати ги демо податоците', 'Reset demo data')}</button>
          {demo.error && <Note tone="error" className="mt-3">{demo.error}</Note>}
        </Panel>)}
      <Panel title={t('Јазик и сметка', 'Language and account')}>
        <div className="grid gap-4 sm:grid-cols-2">
          <Select label={t('Јазик', 'Language')} value={lang} onChange={(e) => { const l = e.target.value as Lang; setLang(l); save({ language: l }); }}><option value="mk">Македонски</option><option value="en">English</option></Select>
          <Field label={t('Е-пошта', 'Email')} value={user.email} readOnly />
        </div>
        {!user.isDemo && <form className="mt-4 flex items-end gap-2.5" onSubmit={(e) => { e.preventDefault(); save({ fullName: name }); }}><div className="flex-1"><Field label={t('Име и презиме', 'Full name')} value={name} minLength={2} maxLength={100} onChange={(e) => setName(e.target.value)} /></div><button className="btn btn-ghost" disabled={a.busy || name === user.fullName}>{t('Зачувај', 'Save')}</button></form>}
      </Panel>
      <Panel title={t('Известувања', 'Notifications')}>
        <div className="divide-y divide-line">
          <Toggle label={t('Локација и зони', 'Location and zones')} hint={t('Пристигнувања, излегувања, отстапување од рутата и невообичаено движење.', 'Arrivals, departures, route deviation and unusual movement.')} checked={s.notifyLocation} onChange={(v) => save({ notifyLocation: v })} />
          <Toggle label={t('Уред', 'Device')} hint={t('Батерија, GPS сигнал, врска и сензори.', 'Battery, GPS signal, connection and sensors.')} checked={s.notifyDevice} onChange={(v) => save({ notifyDevice: v })} />
          <Toggle label={t('Пулс', 'Pulse')} hint={t('Само ако сте поставиле граници во профилот на детето.', 'Only if you have set limits in the child profile.')} checked={s.notifyPulse} onChange={(v) => save({ notifyPulse: v })} />
        </div>
      </Panel>
      <Panel title={t('Приватност', 'Privacy')}>
        <Select label={t('Чувај историја', 'Keep history for')} value={s.retentionDays} onChange={(e) => save({ retentionDays: Number(e.target.value) })}>{[7, 14, 30, 90, 180, 365].map((n) => <option key={n} value={n}>{n} {t('дена', 'days')}</option>)}</Select>
        <p className="mt-1.5 text-sm text-muted">{t('Постарите локации, рути, пулс и известувања се бришат автоматски.', 'Older locations, routes, pulse data and notifications are deleted automatically.')}</p>
        <div className="mt-2 border-t border-line"><Toggle label={t('Дозволи пристап за поддршка', 'Allow support access')} hint={t('Тимот за поддршка ги гледа само името на детето и бројот на чевли. Никогаш локација или пулс.', 'Support staff see only the child’s name and shoe size. Never location or pulse.')} checked={s.supportAccess} onChange={(v) => save({ supportAccess: v })} /></div>
        <div className="mt-2 flex flex-wrap gap-2.5"><button className="btn btn-ghost" onClick={exportData} disabled={a.busy}><Download size={17} />{t('Преземи ги моите податоци', 'Download my data')}</button><button className="btn btn-danger" onClick={() => setDialog('history')}>{t('Избриши историја', 'Delete history')}</button></div>
      </Panel>
      {!user.isDemo && <>
        <Panel title={t('Лозинка', 'Password')}>
          <form className="grid gap-4 sm:grid-cols-2" onSubmit={(e) => { e.preventDefault(); setPwOk(false); void pw.run(async () => { const r = await api<{ accessToken: string }>('/account/password', 'POST', p); setAccess(r.accessToken); setP({ current: '', password: '' }); setPwOk(true); }); }}>
            <Field label={t('Сегашна лозинка', 'Current password')} type="password" autoComplete="current-password" required value={p.current} onChange={(e) => setP({ ...p, current: e.target.value })} />
            <Field label={t('Нова лозинка', 'New password')} type="password" autoComplete="new-password" required minLength={8} hint={t('Најмалку 8 знаци, со буква и бројка.', 'At least 8 characters, with a letter and a number.')} value={p.password} onChange={(e) => setP({ ...p, password: e.target.value })} />
            <div className="grid gap-3 sm:col-span-2">{pw.error && <Note tone="error">{pw.error}</Note>}{pwOk && <Note tone="ok">{t('Лозинката е променета. Другите уреди се одјавени.', 'Password changed. Other devices have been logged out.')}</Note>}<div><button className="btn btn-primary" disabled={pw.busy}>{t('Промени лозинка', 'Change password')}</button></div></div>
          </form>
        </Panel>
        <Panel title={t('Бришење на сметката', 'Delete account')}><p className="mb-4 text-muted">{t('Трајно се бришат сметката и сите податоци за децата.', 'Permanently deletes your account and all data about your children.')}</p><button className="btn btn-danger" onClick={() => setDialog('account')}>{t('Избриши сметка', 'Delete account')}</button></Panel>
      </>}
      {dialog === 'history' && <Confirm title={t('Да се избрише целата историја?', 'Delete all history?')} body={t('Се бришат локации, рути, пулс, активност и известувања за сите деца. Профилите и зоните остануваат. Ова не може да се врати.', 'Deletes locations, routes, pulse, activity and notifications for all children. Profiles and zones stay. This cannot be undone.')} action={t('Избриши историја', 'Delete history')} onClose={() => setDialog(null)} onYes={async () => { await api('/account/history', 'DELETE'); await Promise.all([live.reloadOverview(), live.reloadUnread()]); }} />}
      {dialog === 'account' && (
        <Modal title={t('Избриши сметка', 'Delete account')} onClose={() => setDialog(null)}>
          <form className="grid gap-4" onSubmit={(e) => { e.preventDefault(); void del.run(async () => { await api('/account/delete', 'POST', { password: confirm }); setAccess(null); location.href = '/'; }); }}>
            <p className="leading-relaxed text-muted">{t('Внесете ја лозинката за потврда. Ова не може да се врати.', 'Enter your password to confirm. This cannot be undone.')}</p>
            <Field label={t('Лозинка', 'Password')} type="password" autoComplete="current-password" required value={confirm} onChange={(e) => setConfirm(e.target.value)} />
            {del.error && <Note tone="error">{del.error}</Note>}
            <button className="btn btn-danger" disabled={del.busy}>{t('Избриши трајно', 'Delete permanently')}</button>
          </form>
        </Modal>)}
    </div>
  );
}
