'use client';
import { PageHead } from '@/components/site';
import { useI18n } from '@/lib/i18n';

export default function About() {
  const { t } = useI18n();
  const values = [
    [t('Безбедност', 'Safety'), t('Секоја одлука почнува од прашањето дали му помага на детето и го смирува родителот.', 'Every decision starts with whether it helps the child and reassures the parent.')],
    [t('Доверба', 'Trust'), t('Јасно кажуваме што е симулација, што е прототип и што сè уште не е тестирано.', 'We say clearly what is a simulation, what is a prototype and what is not yet tested.')],
    [t('Удобност', 'Comfort'), t('Најпрво добри чевли. Технологијата не смее да пречи при трчање и игра.', 'Good shoes first. The technology must never get in the way of running and playing.')],
    [t('Приватност', 'Privacy'), t('Локацијата на детето му припаѓа на семејството и на никој друг.', 'A child’s location belongs to the family and nobody else.')],
  ];
  return <>
    <PageHead title={t('Чевли што им помагаат на децата да одат сами', 'Shoes that help children walk on their own')}>{t('SafeS 360° е паметен детски чевел со GPS, сензор за пулс и апликација за родители. Го развива SAFE STEP TECHNOLOGIES.', 'SafeS 360° is a smart children’s shoe with GPS, a pulse sensor and an app for parents. It is developed by SAFE STEP TECHNOLOGIES.')}</PageHead>
    <section className="wrap grid items-center gap-12 py-20 lg:grid-cols-2">
      <div><h2 className="h-section">{t('Зошто чевел?', 'Why a shoe?')}</h2>
        <p className="lead mt-5">{t('Телефонот се заборава, часовникот се симнува, а привезокот останува во друга чанта. Чевлите детето ги обува секогаш кога излегува.', 'Phones get forgotten, watches come off, and tags stay in the other bag. Shoes go on every time a child leaves the house.')}</p>
        <p className="lead mt-4">{t('Затоа технологијата е во чевелот. Детето не мора да мисли на неа, а родителот знае дека е таму.', 'So the technology is in the shoe. The child does not have to think about it, and the parent knows it is there.')}</p>
        <h2 className="mt-11 text-2xl font-bold">{t('Како им помага на родителите', 'How it helps parents')}</h2>
        <p className="lead mt-3">{t('Наместо „Стигна ли?“ по телефон, добивате известување кога детето ќе влезе во зоната на училиштето. Ако скршне од вообичаената рута, дознавате веднаш.', 'Instead of calling to ask “Are you there yet?”, you are notified when your child enters the school zone. If they leave the usual route, you know right away.')}</p></div>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src="/shoe/rear.webp" alt={t('Задна страна на чевелот со GPS модул', 'Rear of the shoe with the GPS module')} width={1200} height={900} className="w-full rounded-3xl bg-gradient-to-b from-[#e3edf9] to-[#cddef4]" />
    </section>
    <section className="bg-mist py-20"><div className="wrap"><h2 className="h-section">{t('Во што веруваме', 'What we believe in')}</h2><dl className="mt-9 grid gap-x-12 gap-y-8 sm:grid-cols-2">{values.map(([a, b]) => <div key={a}><dt className="text-xl font-bold">{a}</dt><dd className="mt-2 max-w-[48ch] leading-relaxed text-muted">{b}</dd></div>)}</dl></div></section>
  </>;
}
