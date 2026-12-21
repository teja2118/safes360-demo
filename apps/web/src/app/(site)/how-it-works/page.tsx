'use client';
import Link from 'next/link';
import { DemoCta, PageHead } from '@/components/site';
import { useI18n } from '@/lib/i18n';

export default function HowItWorks() {
  const { t } = useI18n();
  const steps = [
    [t('Создадете сметка', 'Create an account'), t('Родителот се регистрира и дава согласност за обработка на податоците.', 'The parent registers and consents to the data processing.')],
    [t('Додадете профил на детето', 'Add a child profile'), t('Име, слика и број на чевли. Датумот на раѓање не е задолжителен.', 'Name, photo and shoe size. The birth date is optional.')],
    [t('Поврзете ги чевлите', 'Connect the shoes'), t('Внесете сериски број и код за спарување. За проба, додадете демо чевел.', 'Enter the serial number and pairing code. To try it out, add a demo shoe.')],
    [t('Чевлите испраќаат локација', 'The shoes send their location'), t('Кога хардверот е активен и има мрежна врска, позициите пристигнуваат заштитено.', 'When the hardware is active and has a network connection, positions arrive securely.')],
    [t('Следете на мапа', 'Follow on the map'), t('Позиција, рута, безбедни зони и историја, на телефон или компјутер.', 'Position, route, safe zones and history, on phone or computer.')],
    [t('Добивајте известувања', 'Get notified'), t('Пристигнување, излегување, отстапување од рутата или проблем со уредот.', 'Arrival, departure, route deviation or a device problem.')],
  ];
  return <>
    <PageHead title={t('Од кутија до прв пат на училиште', 'From the box to the first walk to school')}>{t('Шест чекори. Можете да ги поминете уште денес со демо чевел.', 'Six steps. You can go through them today with a demo shoe.')}</PageHead>
    <section className="wrap py-20"><ol className="relative mx-auto max-w-3xl before:absolute before:top-4 before:bottom-16 before:left-[27px] before:border-l-[5px] before:border-dotted before:border-sky">{steps.map(([a, b], i) => (
      <li key={a} className="relative flex gap-6 pb-12 last:pb-0"><span className={`z-10 grid size-14 shrink-0 place-items-center rounded-full text-xl font-bold ring-8 ring-white ${i === 5 ? 'bg-ok text-white' : 'bg-brand text-white'}`}>{i + 1}</span><div className="pt-2.5"><h2 className="text-2xl font-bold">{a}</h2><p className="mt-2 text-lg leading-relaxed text-muted">{b}</p></div></li>))}</ol>
      <div className="mx-auto mt-12 max-w-3xl sm:pl-20"><Link href="/register" className="btn btn-primary">{t('Создади сметка', 'Create an account')}</Link></div></section>
    <DemoCta />
  </>;
}
