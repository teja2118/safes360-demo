'use client';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { Check, Field, Note, useAction } from '@/components/ui';
import { api, setAccess } from '@/lib/api';
import { useI18n } from '@/lib/i18n';

export default function Register() {
  const { t, lang } = useI18n();
  const router = useRouter();
  const a = useAction();
  const [f, setF] = useState({ fullName: '', email: '', password: '', again: '', terms: false, child: false });
  const [tried, setTried] = useState(false);
  const weak = !(f.password.length >= 8 && /\p{L}/u.test(f.password) && /\d/.test(f.password));
  const differ = f.password !== f.again;
  const submit = () => {
    setTried(true);
    if (weak || differ) return;
    void a.run(async () => {
      const r = await api<{ accessToken: string }>('/auth/register', 'POST', { fullName: f.fullName, email: f.email, password: f.password, acceptTerms: f.terms, acceptChildConsent: f.child, language: lang });
      setAccess(r.accessToken);
      router.push('/dashboard/child');
    });
  };
  return (
    <>
      <h1 className="text-3xl font-bold">{t('Создадете родителска сметка', 'Create a parent account')}</h1>
      <form className="mt-7 grid gap-4" onSubmit={(e) => { e.preventDefault(); submit(); }}>
        <Field label={t('Име и презиме', 'Full name')} autoComplete="name" required minLength={2} maxLength={100} value={f.fullName} onChange={(e) => setF({ ...f, fullName: e.target.value })} />
        <Field label={t('Е-пошта', 'Email')} type="email" autoComplete="email" required value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} />
        <Field label={t('Лозинка', 'Password')} type="password" autoComplete="new-password" required value={f.password} onChange={(e) => setF({ ...f, password: e.target.value })} hint={t('Најмалку 8 знаци, со буква и бројка.', 'At least 8 characters, with a letter and a number.')} error={tried && weak ? t('Лозинката треба да има најмалку 8 знаци, со буква и бројка.', 'The password needs at least 8 characters, with a letter and a number.') : undefined} />
        <Field label={t('Потврди лозинка', 'Confirm password')} type="password" autoComplete="new-password" required value={f.again} onChange={(e) => setF({ ...f, again: e.target.value })} error={tried && differ ? t('Лозинките не се исти.', 'The passwords do not match.') : undefined} />
        <Check required checked={f.terms} onChange={(e) => setF({ ...f, terms: e.target.checked })}>{t('Се согласувам со ', 'I accept the ')}<Link href="/terms" target="_blank" className="font-semibold text-brand underline">{t('условите', 'terms')}</Link>{t(' и ', ' and the ')}<Link href="/privacy" target="_blank" className="font-semibold text-brand underline">{t('политиката за приватност', 'privacy policy')}</Link>.</Check>
        <Check required checked={f.child} onChange={(e) => setF({ ...f, child: e.target.checked })}>{t('Родител или старател сум и давам согласност за обработка на локацијата и податоците за активност на моето дете.', 'I am a parent or guardian and consent to processing my child’s location and activity data.')}</Check>
        {a.error && <Note tone="error">{a.error}</Note>}
        <button className="btn btn-primary" disabled={a.busy}>{t('Создади сметка', 'Create account')}</button>
      </form>
      <p className="mt-7 text-center">{t('Веќе имате сметка?', 'Already have an account?')} <Link href="/login" className="font-semibold text-brand hover:underline">{t('Најавете се', 'Log in')}</Link></p>
    </>
  );
}
