'use client';
import { DemoCta, PageHead, useFeatures } from '@/components/site';
import { useI18n } from '@/lib/i18n';

export default function Features() {
  const { t } = useI18n();
  return <>
    <PageHead title={t('Сè што му треба на родителот, на едно место', 'Everything a parent needs, in one place')}>{t('Исти функции на телефон и на компјутер, на македонски и на англиски.', 'The same features on phone and computer, in Macedonian and English.')}</PageHead>
    <section className="wrap grid gap-5 pt-16 sm:grid-cols-2 lg:grid-cols-3">{useFeatures().map(({ icon: Icon, title, text }) => <article key={title} className="card p-6"><span className="grid size-12 place-items-center rounded-xl bg-[#e1ecff] text-brand"><Icon size={24} /></span><h2 className="mt-5 text-xl font-bold">{title}</h2><p className="mt-2 leading-relaxed text-muted">{text}</p></article>)}</section>
    <DemoCta />
  </>;
}
