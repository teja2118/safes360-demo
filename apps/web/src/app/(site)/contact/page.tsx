'use client';
import { useState } from 'react';
import { PageHead } from '@/components/site';
import { Field, Note, TextArea, useAction } from '@/components/ui';
import { api } from '@/lib/api';
import { useI18n } from '@/lib/i18n';

const EMPTY = { name: '', email: '', subject: '', message: '' };
export default function Contact() {
  const { t } = useI18n();
  const a = useAction();
  const [f, setF] = useState(EMPTY);
  const [sent, setSent] = useState(false);
  const set = (k: keyof typeof f) => (e: { target: { value: string } }) => setF({ ...f, [k]: e.target.value });
  return <>
    <PageHead title={t('Да зборуваме', 'Let’s talk')}>{t('За родители, училишта, партнери и инвеститори.', 'For parents, schools, partners and investors.')}</PageHead>
    <section className="wrap grid gap-12 py-16 lg:grid-cols-[minmax(0,1fr)_340px]">
      {sent ? <div className="grid content-start justify-items-start gap-5"><Note tone="ok">{t('Пораката е примена. Ќе ви одговориме на наведената е-пошта.', 'Your message was received. We will reply to the email you gave.')}</Note><button className="btn btn-ghost" onClick={() => { setSent(false); setF(EMPTY); }}>{t('Испрати друга порака', 'Send another message')}</button></div> :
        <form className="grid gap-4" onSubmit={(e) => { e.preventDefault(); void a.run(async () => { await api('/contact', 'POST', f); setSent(true); }); }}>
          <div className="grid gap-4 sm:grid-cols-2"><Field label={t('Име и презиме', 'Full name')} autoComplete="name" required minLength={2} maxLength={100} value={f.name} onChange={set('name')} /><Field label={t('Е-пошта', 'Email')} type="email" autoComplete="email" required value={f.email} onChange={set('email')} /></div>
          <Field label={t('Тема', 'Subject')} required minLength={2} maxLength={120} value={f.subject} onChange={set('subject')} /><TextArea label={t('Порака', 'Message')} required minLength={10} maxLength={3000} value={f.message} onChange={set('message')} />
          {a.error && <Note tone="error">{a.error}</Note>}<div><button className="btn btn-primary" disabled={a.busy}>{t('Испрати порака', 'Send message')}</button></div></form>}
      <aside className="grid content-start gap-6"><div><p className="text-lg font-bold">SAFE STEP TECHNOLOGIES</p><p className="mt-1 text-muted">SafeS 360°</p></div>
        <div><p className="font-semibold">{t('Е-пошта', 'Email')}</p><p className="text-muted">info@safes360.example</p></div>
        <div><p className="font-semibold">{t('Социјални мрежи', 'Social media')}</p><ul className="mt-1 text-muted">{['Instagram', 'Facebook', 'LinkedIn'].map((x) => <li key={x} className="flex justify-between border-b border-line py-2"><span>{x}</span><span>{t('наскоро', 'coming soon')}</span></li>)}</ul></div></aside>
    </section>
  </>;
}
