'use client';
import { PRIVACY } from '@safes360/shared';
import { PageHead } from '@/components/site';
import { useI18n } from '@/lib/i18n';

export default function Privacy() {
  const { t } = useI18n();
  const s = PRIVACY.map(([a, b]) => [t(...a), t(...b)]);
  return <>
    <PageHead title={t('Безбедност и приватност', 'Safety and privacy')}>{t('Локацијата на едно дете е меѓу најчувствителните податоци. Вака ја чуваме.', 'A child’s location is among the most sensitive data there is. This is how we protect it.')}</PageHead>
    <section className="wrap py-20"><div className="grid gap-x-14 gap-y-10 md:grid-cols-2">{s.map(([a, b]) => <div key={a} className="border-t-2 border-brand pt-5"><h2 className="text-xl font-bold">{a}</h2><p className="mt-2 max-w-[56ch] leading-relaxed text-muted">{b}</p></div>)}</div>
      <p className="mt-14 max-w-[70ch] rounded-2xl bg-mist p-6 leading-relaxed text-muted">{t('Ова е опис на прототипот, а не правен документ. Пред јавно пуштање е потребна правна политика усогласена со законите за заштита на податоци на деца во секоја земја.', 'This describes the prototype and is not a legal document. Before public launch, a legal policy is needed that follows child data protection law in each country.')}</p></section>
  </>;
}
