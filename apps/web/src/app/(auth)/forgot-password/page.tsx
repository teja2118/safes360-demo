'use client';
import Link from 'next/link';
import { useState } from 'react';
import { Field, Note, useAction } from '@/components/ui';
import { api } from '@/lib/api';
import { useI18n } from '@/lib/i18n';

export default function Forgot() {
  const { t } = useI18n();
  const a = useAction();
  const [email, setEmail] = useState('');
  const [sent, setSent] = useState(false);
  return (
    <>
      <h1 className="text-3xl font-bold">{t('Заборавена лозинка', 'Forgot password')}</h1>
      <p className="mt-3 leading-relaxed text-muted">{t('Внесете ја е-поштата од вашата сметка.', 'Enter the email for your account.')}</p>
      {sent ? (
        <div className="mt-6 grid gap-3">
          <Note tone="ok">{t('Ако постои сметка со оваа е-пошта, создадена е врска за нова лозинка што важи 1 час.', 'If an account with this email exists, a reset link valid for 1 hour has been created.')}</Note>
          <Note tone="warn">{t('Прототипот нема поврзано услуга за е-пошта. Врската се испишува во конзолата на API серверот.', 'The prototype has no email service connected. The link is printed in the API server console.')}</Note>
        </div>
      ) : (
        <form className="mt-6 grid gap-4" onSubmit={(e) => { e.preventDefault(); void a.run(async () => { await api('/auth/forgot-password', 'POST', { email }); setSent(true); }); }}>
          <Field label={t('Е-пошта', 'Email')} type="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
          {a.error && <Note tone="error">{a.error}</Note>}
          <button className="btn btn-primary" disabled={a.busy}>{t('Побарај нова лозинка', 'Request a reset link')}</button>
        </form>)}
      <p className="mt-7 text-center"><Link href="/login" className="font-semibold text-brand hover:underline">{t('Назад кон најава', 'Back to login')}</Link></p>
    </>
  );
}
