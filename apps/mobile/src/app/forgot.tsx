import { useState } from 'react';
import { router } from 'expo-router';
import { api } from '@/lib/api';
import { useI18n } from '@/lib/i18n';
import { AuthScreen } from '@/ui/Auth';
import { Btn, Field, Muted, Note, useAction } from '@/ui';

export default function Forgot() {
  const { t } = useI18n();
  const a = useAction();
  const [email, setEmail] = useState('');
  const [sent, setSent] = useState(false);
  return (
    <AuthScreen title={t('Заборавена лозинка', 'Forgot password')}>
      {sent ? <>
        <Note tone="ok">{t('Ако постои сметка со оваа е-пошта, создадена е врска за нова лозинка што важи 1 час. Отворете ја во прелистувач.', 'If an account with this email exists, a reset link valid for 1 hour has been created. Open it in a browser.')}</Note>
        <Note tone="warn">{t('Прототипот нема поврзано услуга за е-пошта. Врската се испишува во конзолата на API серверот.', 'The prototype has no email service connected. The link is printed in the API server console.')}</Note>
        <Btn label={t('Назад кон најава', 'Back to login')} onPress={() => router.replace('/login')} />
      </> : <>
        <Muted size={16}>{t('Внесете ја е-поштата од вашата сметка.', 'Enter the email for your account.')}</Muted>
        <Field label={t('Е-пошта', 'Email')} value={email} onChangeText={setEmail} keyboardType="email-address" autoCapitalize="none" autoComplete="email" />
        {a.error && <Note tone="error">{a.error}</Note>}
        <Btn label={t('Побарај нова лозинка', 'Request a reset link')} busy={a.busy} disabled={!/^\S+@\S+\.\S+$/.test(email.trim())} onPress={() => void a.run(async () => { await api('/auth/forgot-password', 'POST', { email: email.trim() }); setSent(true); })} />
      </>}
    </AuthScreen>);
}
