import { useState } from 'react';
import { router } from 'expo-router';
import { useI18n } from '@/lib/i18n';
import { useSession } from '@/lib/session';
import { AuthScreen } from '@/ui/Auth';
import { Btn, C, Check, Field, Note, T, useAction } from '@/ui';

export default function Register() {
  const { t, lang } = useI18n();
  const { enter } = useSession();
  const a = useAction();
  const [f, setF] = useState({ fullName: '', email: '', password: '', repeat: '', terms: false, consent: false });
  const [tried, setTried] = useState(false);
  const set = (p: Partial<typeof f>) => setF({ ...f, ...p });
  const bad = {
    fullName: f.fullName.trim().length < 2 ? t('Внесете име и презиме.', 'Enter your full name.') : null,
    email: !/^\S+@\S+\.\S+$/.test(f.email.trim()) ? t('Внесете важечка е-пошта.', 'Enter a valid email address.') : null,
    password: f.password.length < 8 || !/\p{L}/u.test(f.password) || !/\d/.test(f.password) ? t('Најмалку 8 знаци, со буква и бројка.', 'At least 8 characters, with a letter and a number.') : null,
    repeat: f.repeat !== f.password ? t('Лозинките не се исти.', 'The passwords do not match.') : null,
    checks: !f.terms || !f.consent ? t('За да продолжите, потребни се двете согласности.', 'Both confirmations are needed to continue.') : null,
  };
  const go = () => { setTried(true); if (Object.values(bad).every((x) => !x)) void a.run(() => enter('/auth/register', { fullName: f.fullName.trim(), email: f.email.trim(), password: f.password, acceptTerms: true, acceptChildConsent: true, language: lang })); };
  const link = (text: string, tab: string) => <T size={14} weight={600} color={C.brand} accessibilityRole="link" onPress={() => router.push({ pathname: '/legal', params: { tab } })}>{text}</T>;
  const terms = t('Се согласувам со условите и политиката за приватност.', 'I agree to the terms and the privacy policy.');
  const consent = t('Родител или старател сум и давам согласност за обработка на локацијата и податоците за активност на моето дете.', 'I am a parent or guardian and consent to the processing of my child’s location and activity data.');
  return (
    <AuthScreen title={t('Создадете родителска сметка', 'Create a parent account')}>
      <Field label={t('Име и презиме', 'Full name')} value={f.fullName} onChangeText={(v) => set({ fullName: v })} autoComplete="name" textContentType="name" maxLength={100} error={tried ? bad.fullName : null} />
      <Field label={t('Е-пошта', 'Email')} value={f.email} onChangeText={(v) => set({ email: v })} keyboardType="email-address" autoCapitalize="none" autoComplete="email" textContentType="emailAddress" error={tried ? bad.email : null} />
      <Field label={t('Лозинка', 'Password')} value={f.password} onChangeText={(v) => set({ password: v })} secure autoCapitalize="none" autoComplete="new-password" textContentType="newPassword" hint={t('Најмалку 8 знаци, со буква и бројка.', 'At least 8 characters, with a letter and a number.')} error={tried ? bad.password : null} />
      <Field label={t('Потврди лозинка', 'Confirm password')} value={f.repeat} onChangeText={(v) => set({ repeat: v })} secure autoCapitalize="none" autoComplete="new-password" textContentType="newPassword" error={tried ? bad.repeat : null} />
      <Check label={terms} value={f.terms} onChange={(v) => set({ terms: v })}><T size={14}>{t('Се согласувам со ', 'I agree to the ')}{link(t('условите', 'terms'), 'terms')}{t(' и ', ' and the ')}{link(t('политиката за приватност', 'privacy policy'), 'privacy')}.</T></Check>
      <Check label={consent} value={f.consent} onChange={(v) => set({ consent: v })}><T size={14}>{consent}</T></Check>
      {tried && bad.checks && <T size={14} color={C.bad} accessibilityRole="alert">{bad.checks}</T>}
      {a.error && <Note tone="error">{a.error}</Note>}
      <Btn label={t('Создади сметка', 'Create account')} busy={a.busy} onPress={go} />
      <T center size={15}>{t('Веќе имате сметка? ', 'Already have an account? ')}<T size={15} weight={600} color={C.brand} accessibilityRole="link" onPress={() => router.replace('/login')}>{t('Најавете се', 'Log in')}</T></T>
    </AuthScreen>);
}
