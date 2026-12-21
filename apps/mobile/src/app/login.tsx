import { useState } from 'react';
import { router } from 'expo-router';
import { useI18n } from '@/lib/i18n';
import { useSession } from '@/lib/session';
import { AuthScreen } from '@/ui/Auth';
import { Btn, C, Field, Note, T, useAction } from '@/ui';

export default function Login() {
  const { t } = useI18n();
  const { enter } = useSession();
  const a = useAction();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [tried, setTried] = useState(false);
  const required = t('Ова поле е задолжително.', 'This field is required.');
  const go = () => { setTried(true); if (email.trim() && password) void a.run(() => enter('/auth/login', { email: email.trim(), password })); };
  return (
    <AuthScreen title={t('Најава за родители', 'Parent login')}>
      <Field label={t('Е-пошта', 'Email')} value={email} onChangeText={setEmail} keyboardType="email-address" autoCapitalize="none" autoComplete="email" textContentType="username" error={tried && !email.trim() ? required : null} />
      <Field label={t('Лозинка', 'Password')} value={password} onChangeText={setPassword} secure autoCapitalize="none" autoComplete="current-password" textContentType="password" onSubmitEditing={go} error={tried && !password ? required : null} />
      <T weight={600} size={15} color={C.brand} accessibilityRole="link" onPress={() => router.push('/forgot')} style={{ alignSelf: 'flex-end', paddingVertical: 6 }}>{t('Заборавена лозинка?', 'Forgot password?')}</T>
      {a.error && <Note tone="error">{a.error}</Note>}
      <Btn label={t('Најави се', 'Log in')} busy={a.busy} onPress={go} />
      <T center size={15}>{t('Немате сметка? ', 'No account yet? ')}<T size={15} weight={600} color={C.brand} accessibilityRole="link" onPress={() => router.replace('/register')}>{t('Регистрирајте се', 'Register')}</T></T>
    </AuthScreen>);
}
