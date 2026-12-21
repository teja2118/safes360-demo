'use client';
import Link from 'next/link';
import { useState } from 'react';
import { SHOE_SIZES } from '@safes360/shared';
import { ShoeViewer } from '@/components/shoe/ShoeViewer';
import type { ViewName } from '@/components/shoe/model';
import { useI18n } from '@/lib/i18n';

/** Interior lengths follow the common EU rule: length in mm = size × 6.667 (including about 12 mm of growing room). */
const footMm = (eu: number) => Math.round((eu * 20) / 3 - 12);

export default function Product() {
  const { t } = useI18n();
  const [view, setView] = useState<ViewName>('hero');
  const [size, setSize] = useState(31);
  const angles: [ViewName, string][] = [['hero', t('Општо', 'Overview')], ['side', t('Страна', 'Side')], ['rear', t('Назад', 'Rear')], ['front', t('Напред', 'Front')], ['top', t('Одозгора', 'Top')], ['sole', t('Ѓон', 'Sole')]];
  const parts: { view: ViewName; title: string; text: string }[] = [
    { view: 'gps', title: t('GPS модул', 'GPS module'), text: t('Сместен во петицата и отстранлив, за чевелот да може да се исчисти, а модулот да се пренесе на следниот пар.', 'Set in the heel and removable, so the shoe can be cleaned and the module moved to the next pair.') },
    { view: 'pulse', title: t('Сензор за пулс', 'Pulse sensor'), text: t('Над глуждот, од внатрешната страна на крагната. Податоците се информативни, не медицински.', 'Above the ankle bone, on the inside of the collar. The data is informative, not medical.') },
    { view: 'charging', title: t('Магнетно полнење', 'Magnetic charging'), text: t('Полначот сам се порамнува со трите контакти на модулот.', 'The charger aligns itself with the module’s three contacts.') },
    { view: 'side', title: t('Водоотпорна конструкција', 'Waterproof construction'), text: t('Цел на дизајнот: затворен горен дел, заварени рабови и гумен појас околу ѓонот. Сè уште не е сертифицирано.', 'Design target: a closed upper, bonded edges and a rubber band around the sole. Not yet certified.') },
    { view: 'front', title: t('Прилагодлива големина', 'Adjustable sizing'), text: t('Лентата и врвките ја менуваат ширината, а влошката остава простор за раст.', 'The strap and laces change the width, and the insole leaves room to grow.') },
  ];
  const specs: [string, string][] = [
    [t('Позиционирање', 'Positioning'), t('GPS/GNSS модул, отстранлив', 'GPS/GNSS module, removable')], [t('Врска за далечинско следење', 'Connection for remote tracking'), t('Мобилна/IoT или телефон како посредник (се избира при развојот на хардверот)', 'Cellular/IoT or a phone gateway (to be chosen in hardware development)')],
    [t('Сензор за пулс', 'Pulse sensor'), t('Над глуждот, за активност и добросостојба', 'Above the ankle bone, for activity and wellness')], [t('Полнење', 'Charging'), t('Магнетен приклучок со контакти', 'Magnetic connector with contacts')],
    [t('Вода и удари', 'Water and shock'), t('Цел на дизајнот, без IP сертификат', 'Design target, no IP certification')], [t('Прилагодување', 'Adjustment'), t('Лента, врвки и простор за раст', 'Strap, laces and growing room')],
    [t('Траење на батерија', 'Battery life'), t('Ќе се објави по мерење на прототипот', 'To be published after prototype measurements')], [t('Медицински статус', 'Medical status'), t('Не е медицински уред', 'Not a medical device')],
  ];
  return (
    <>
      <section className="border-b border-line bg-gradient-to-b from-[#e9f1fb] to-[#cddef4]"><div className="wrap grid gap-6 py-8 lg:grid-cols-[minmax(0,1fr)_360px] lg:py-12">
        <div><ShoeViewer view={view} className="h-[340px] sm:h-[520px]" />
          <div role="group" aria-label={t('Агол на гледање', 'Viewing angle')} className="mt-3 flex flex-wrap justify-center gap-2">{angles.map(([k, label]) => <button key={k} aria-pressed={view === k} onClick={() => setView(k)} className={`min-h-10 rounded-full px-4 text-sm font-semibold ${view === k ? 'bg-navy text-white' : 'bg-white hover:text-brand'}`}>{label}</button>)}</div></div>
        <div className="self-center">
          <h1 className="text-4xl leading-tight font-bold">{t('SafeS 360° чевли', 'SafeS 360° shoes')}</h1>
          <p className="mt-3 leading-relaxed text-muted">{t('Високи патики за секојдневно носење, со сензори таму каде што не пречат.', 'High-top shoes for everyday wear, with sensors placed where they stay out of the way.')}</p>
          <p className="mt-7 mb-2 font-semibold">{t('Број (EU)', 'Size (EU)')}</p>
          <div role="group" aria-label={t('Број', 'Size')} className="grid grid-cols-6 gap-2">{SHOE_SIZES.map((n) => <button key={n} aria-pressed={size === n} onClick={() => setSize(n)} className={`min-h-11 rounded-lg font-semibold ${size === n ? 'bg-brand text-white' : 'bg-white hover:text-brand'}`}>{n}</button>)}</div>
          <p className="mt-3 text-sm leading-relaxed text-muted">{t(`Број ${size}: за стапало до околу ${footMm(size)} mm, со простор за раст. Ориентациска вредност.`, `Size ${size}: for feet up to about ${footMm(size)} mm, with growing room. Approximate value.`)}</p>
          <Link href="/contact" className="btn btn-primary mt-7 w-full">{t('Прашајте за достапност', 'Ask about availability')}</Link>
          <p className="mt-3 text-sm text-muted">{t('Производот е во развој и сè уште не се продава.', 'The product is in development and not yet on sale.')}</p>
        </div>
      </div></section>
      <section className="wrap py-20">
        <h2 className="h-section">{t('Погледнете го секој дел', 'Look at each part')}</h2>
        <div className="mt-9 grid gap-x-8 md:grid-cols-2 lg:grid-cols-3">{parts.map((p) => (
          <button key={p.title} onClick={() => { setView(p.view); scrollTo({ top: 0, behavior: 'smooth' }); }} className="group flex flex-col items-start border-t border-line py-6 text-left">
            <span className="text-xl font-bold group-hover:text-brand">{p.title}</span><span className="mt-2 block leading-relaxed text-muted">{p.text}</span><span className="mt-3 block font-semibold text-brand">{t('Прикажи на моделот', 'Show on the model')}</span></button>))}</div>
      </section>
      <section className="bg-mist py-20"><div className="wrap"><h2 className="h-section">{t('Технички спецификации', 'Technical specifications')}</h2>
        <dl className="mt-9 grid gap-x-12 md:grid-cols-2">{specs.map(([k, v]) => <div key={k} className="flex flex-col gap-1 border-b border-[#cfdcec] py-4 sm:flex-row sm:justify-between sm:gap-6"><dt className="shrink-0 text-muted">{k}</dt><dd className="font-semibold sm:max-w-[30ch] sm:text-right">{v}</dd></div>)}</dl></div></section>
    </>
  );
}
