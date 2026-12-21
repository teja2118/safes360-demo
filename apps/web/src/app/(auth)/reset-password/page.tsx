'use client';
import Link from 'next/link';
import { useState } from 'react';
import { Field, Note, useAction } from '@/components/ui';
import { api } from '@/lib/api';
import { useI18n } from '@/lib/i18n';

export default function Reset() {
  const { t } = useI18n();
  const a = useAction();
  const [password, setPassword] = useState('');
  const [done, setDone] = useState(false);
  // The token travels in the URL fragment, which browsers never send to servers or in referrers.
  const submit = () => a.run(async () => { await api('/auth/reset-password', 'POST', { token: location.hash.slice(1).padEnd(20, '-'), password }); setDone(true); });
  return (
    <>
      <h1 className="text-3xl font-bold">{t('Нова лозинка', 'New password')}</h1>
      {done ? <div className="mt-6 grid gap-4"><Note tone="ok">{t('Лозинката е променета.', 'Your password has been changed.')}</Note><Link href="/login" className="btn btn-primary">{t('Најави се', 'Log in')}</Link></div> : (
        <form className="mt-6 grid gap-4" onSubmit={(e) => { e.preventDefault(); void submit(); }}>
          <Field label={t('Нова лозинка', 'New password')} type="password" autoComplete="new-password" required minLength={8} hint={t('Најмалку 8 знаци, со буква и бројка.', 'At least 8 characters, with a letter and a number.')} value={password} onChange={(e) => setPassword(e.target.value)} />
          {a.error && <Note tone="error">{a.error}</Note>}
          <button className="btn btn-primary" disabled={a.busy}>{t('Зачувај лозинка', 'Save password')}</button>
        </form>)}
    </>
  );
}
