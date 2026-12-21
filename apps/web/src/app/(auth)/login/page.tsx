'use client';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { Suspense, useState } from 'react';
import type { UserDTO } from '@safes360/shared';
import { Field, Note, useAction } from '@/components/ui';
import { api, setAccess } from '@/lib/api';
import { useI18n } from '@/lib/i18n';

export default function Page() { return <Suspense><Login /></Suspense>; }
function Login() {
  const { t } = useI18n();
  const router = useRouter();
  const next = useSearchParams().get('next');
  const a = useAction();
  const [f, setF] = useState({ email: '', password: '' });
  const enter = (path: string, body: object) => void a.run(async () => {
    const r = await api<{ accessToken: string; user: UserDTO }>(path, 'POST', body);
    setAccess(r.accessToken);
    // Only dashboard paths are followed, so a crafted link cannot send a parent elsewhere.
    router.push(r.user.role === 'ADMIN' ? '/admin' : next && /^\/dashboard(\/[\w-]+)*$/.test(next) ? next : '/dashboard');
  });
  return (
    <>
      <h1 className="text-3xl font-bold">{t('Најава за родители', 'Parent login')}</h1>
      <form className="mt-7 grid gap-4" onSubmit={(e) => { e.preventDefault(); enter('/auth/login', f); }}>
        <Field label={t('Е-пошта', 'Email')} type="email" autoComplete="email" required value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} />
        <Field label={t('Лозинка', 'Password')} type="password" autoComplete="current-password" required value={f.password} onChange={(e) => setF({ ...f, password: e.target.value })} />
        <Link href="/forgot-password" className="-mt-1 justify-self-end text-sm font-semibold text-brand hover:underline">{t('Заборавена лозинка?', 'Forgot password?')}</Link>
        {a.error && <Note tone="error">{a.error}</Note>}
        <button className="btn btn-primary" disabled={a.busy}>{t('Најави се', 'Log in')}</button>
      </form>
      <div className="my-6 flex items-center gap-4 text-sm text-muted before:h-px before:flex-1 before:bg-line after:h-px after:flex-1 after:bg-line">{t('или', 'or')}</div>
      <button className="btn btn-ghost w-full" disabled={a.busy} onClick={() => enter('/auth/demo', {})}>{t('Отвори демо сметка', 'Open the demo account')}</button>
      <p className="mt-2 text-center text-sm text-muted">{t('Без регистрација, со симулирани податоци.', 'No registration, with simulated data.')}</p>
      <p className="mt-8 text-center">{t('Немате сметка?', 'No account yet?')} <Link href="/register" className="font-semibold text-brand hover:underline">{t('Регистрирајте се', 'Register')}</Link></p>
    </>
  );
}
