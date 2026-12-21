import { useState } from 'react';
import { View } from 'react-native';
import { router } from 'expo-router';
import type { Lang, UserDTO, UserSettingsDTO } from '@safes360/shared';
import { api, keep } from '@/lib/api';
import { useI18n } from '@/lib/i18n';
import { useLive } from '@/lib/live';
import { useSession } from '@/lib/session';
import { Btn, Card, Choice, Confirm, Field, Muted, Note, Row, Screen, Sheet, T, Toggle, useAction } from '@/ui';

export default function Settings() {
  const { t, lang, setLang } = useI18n();
  const { user, setUser, logout } = useSession();
  const l = useLive();
  const a = useAction(), pw = useAction(), del = useAction(), demo = useAction();
  const [name, setName] = useState(user?.fullName ?? '');
  const [p, setP] = useState({ current: '', password: '' });
  const [done, setDone] = useState<'password' | 'demo' | null>(null);
  const [dialog, setDialog] = useState<'history' | 'account' | null>(null);
  const [confirm, setConfirm] = useState('');
  if (!user) return null;
  const s = user.settings;
  const save = (b: Partial<UserSettingsDTO> & { fullName?: string }) => void a.run(async () => setUser(await api<UserDTO>('/account', 'PATCH', b)));
  const weak = p.password.length < 8 || !/\p{L}/u.test(p.password) || !/\d/.test(p.password);
  return (
    <Screen>
      {a.error && <Note tone="error">{a.error}</Note>}
      {user.isDemo && <Card title={t('Демо сметка', 'Demo account')}>
        <Muted>{t('Ова е заедничка сметка за испробување. Вратете ги почетните податоци пред нова презентација.', 'This is a shared account for trying the platform. Restore the original data before a new presentation.')}</Muted>
        {demo.error && <Note tone="error">{demo.error}</Note>}{done === 'demo' && <Note tone="ok">{t('Податоците се вратени.', 'The data has been restored.')}</Note>}
        <Btn small busy={demo.busy} label={t('Врати ги демо податоците', 'Reset demo data')} onPress={() => void demo.run(async () => { await api('/account/reset-demo', 'POST', {}); await l.reloadChildren(); await l.reloadUnread(); setDone('demo'); })} />
      </Card>}
      <Card title={t('Јазик', 'Language')}><Choice<Lang> label={t('Јазик', 'Language')} value={lang} onChange={(x) => { setLang(x); save({ language: x }); }} options={[['mk', 'Македонски'], ['en', 'English']]} /></Card>
      <Card title={t('Известувања', 'Notifications')} style={{ gap: 6 }}>
        <Toggle label={t('Локација и зони', 'Location and zones')} hint={t('Пристигнувања, излегувања и отстапување од рутата.', 'Arrivals, departures and route deviation.')} value={s.notifyLocation} onChange={(v) => save({ notifyLocation: v })} />
        <Toggle label={t('Уред', 'Device')} hint={t('Батерија, GPS сигнал, врска и сензори.', 'Battery, GPS signal, connection and sensors.')} value={s.notifyDevice} onChange={(v) => save({ notifyDevice: v })} />
        <Toggle label={t('Пулс', 'Pulse')} hint={t('Само ако сте поставиле граници во профилот на детето.', 'Only if you have set limits in the child profile.')} value={s.notifyPulse} onChange={(v) => save({ notifyPulse: v })} />
        <Muted size={13}>{t('Известувањата пристигнуваат додека апликацијата е отворена и се чуваат во „Известувања“.', 'Notifications arrive while the app is open and are kept in Alerts.')}</Muted>
      </Card>
      <Card title={t('Приватност', 'Privacy')}>
        <T size={14} weight={600}>{t('Чувај историја', 'Keep history for')}</T>
        <Choice label={t('Чувај историја', 'Keep history for')} value={s.retentionDays} onChange={(v) => save({ retentionDays: v })} options={[7, 14, 30, 90, 180, 365].map((n) => [n, `${n} ${t('дена', 'days')}`])} />
        <Toggle label={t('Дозволи пристап за поддршка', 'Allow support access')} hint={t('Поддршката ги гледа само името и бројот на чевли. Никогаш локација или пулс.', 'Support sees only the name and shoe size. Never location or pulse.')} value={s.supportAccess} onChange={(v) => save({ supportAccess: v })} />
        <Muted size={13}>{t('Сите податоци можете да ги преземете од „Поставки“ на веб-страницата.', 'You can download all your data from Settings on the website.')}</Muted>
        <Btn small kind="ghost" label={t('Безбедност и приватност', 'Safety and privacy')} onPress={() => router.push('/legal')} />
        <Btn small kind="danger" label={t('Избриши историја', 'Delete history')} onPress={() => setDialog('history')} />
      </Card>
      <Card title={t('Сметка', 'Account')}>
        <View><Row last k={t('Е-пошта', 'Email')} v={user.email} /></View>
        {!user.isDemo && <><Field label={t('Име и презиме', 'Full name')} value={name} maxLength={100} onChangeText={setName} /><Btn small kind="ghost" busy={a.busy} disabled={name.trim().length < 2 || name.trim() === user.fullName} label={t('Зачувај име', 'Save name')} onPress={() => save({ fullName: name.trim() })} /></>}
      </Card>
      {!user.isDemo && <>
        <Card title={t('Лозинка', 'Password')}>
          <Field label={t('Сегашна лозинка', 'Current password')} secure autoCapitalize="none" autoComplete="current-password" value={p.current} onChangeText={(current) => setP({ ...p, current })} />
          <Field label={t('Нова лозинка', 'New password')} secure autoCapitalize="none" autoComplete="new-password" value={p.password} onChangeText={(password) => setP({ ...p, password })} hint={t('Најмалку 8 знаци, со буква и бројка.', 'At least 8 characters, with a letter and a number.')} />
          {pw.error && <Note tone="error">{pw.error}</Note>}{done === 'password' && <Note tone="ok">{t('Лозинката е променета. Другите уреди се одјавени.', 'Password changed. Other devices have been logged out.')}</Note>}
          <Btn busy={pw.busy} disabled={!p.current || weak} label={t('Промени лозинка', 'Change password')} onPress={() => { setDone(null); void pw.run(async () => { await keep(await api('/account/password', 'POST', p)); setP({ current: '', password: '' }); setDone('password'); }); }} />
        </Card>
        <Btn kind="danger" label={t('Избриши сметка', 'Delete account')} onPress={() => setDialog('account')} />
      </>}
      {dialog === 'history' && <Confirm title={t('Да се избрише целата историја?', 'Delete all history?')} body={t('Се бришат локации, рути, пулс, активност и известувања за сите деца. Профилите и зоните остануваат. Ова не може да се врати.', 'Deletes locations, routes, pulse, activity and notifications for all children. Profiles and zones stay. This cannot be undone.')} action={t('Избриши историја', 'Delete history')} onClose={() => setDialog(null)} onYes={async () => { await api('/account/history', 'DELETE'); await Promise.all([l.reloadOverview(), l.reloadUnread()]); }} />}
      {dialog === 'account' && <Sheet title={t('Избриши сметка', 'Delete account')} onClose={() => setDialog(null)}>
        <T>{t('Внесете ја лозинката за потврда. Ова не може да се врати.', 'Enter your password to confirm. This cannot be undone.')}</T>
        <Field label={t('Лозинка', 'Password')} secure autoCapitalize="none" value={confirm} onChangeText={setConfirm} />
        {del.error && <Note tone="error">{del.error}</Note>}
        <Btn kind="danger" busy={del.busy} disabled={!confirm} label={t('Избриши трајно', 'Delete permanently')} onPress={() => void del.run(async () => { await api('/account/delete', 'POST', { password: confirm }); await logout(); })} />
      </Sheet>}
    </Screen>);
}
