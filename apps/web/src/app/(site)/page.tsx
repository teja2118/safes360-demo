'use client';
import Link from 'next/link';
import { ArrowRight } from 'lucide-react';
import { describeNotification } from '@safes360/shared';
import { RouteArt } from '@/components/RouteArt';
import { DemoCta, Phone, useFeatures, useTech } from '@/components/site';
import { useI18n } from '@/lib/i18n';

export default function Home() {
  const { t, lang } = useI18n();
  const features = useFeatures().slice(0, 4);
  const tech = useTech();
  return (
    <>
      <section className="relative overflow-hidden bg-navy text-white">
        <RouteArt className="absolute inset-y-0 right-0 h-full w-full opacity-60 lg:w-[68%] lg:opacity-100" />
        <div className="absolute inset-0 bg-gradient-to-r from-navy via-navy/75 to-transparent max-lg:bg-gradient-to-b max-lg:from-navy max-lg:via-navy/80" />
        <div className="wrap relative grid items-center gap-4 pt-14 pb-10 lg:min-h-[640px] lg:grid-cols-[minmax(0,1fr)_minmax(0,1.12fr)] lg:py-10">
          <div>
            <p className="text-lg font-semibold text-sky">SafeS 360°</p>
            <h1 className="mt-3 text-[2.9rem] leading-[1.02] font-bold sm:text-6xl xl:text-[4.4rem]">{t('Секој чекор е важен.', 'Every Step Matters.')}</h1>
            <p className="mt-6 max-w-[46ch] text-lg leading-relaxed text-white/80">{t('Паметни детски чевли со GPS и апликација за родители. Знајте дека детето стигнало на училиште, без да му ѕвоните.', 'Smart children’s shoes with GPS, and an app for parents. Know your child reached school, without having to call.')}</p>
            <div className="mt-8 flex flex-wrap gap-3"><Link href="/product" className="btn bg-white text-ink hover:bg-sky">{t('Откријте го SafeS 360°', 'Discover SafeS 360°')}</Link><Link href="/technology" className="btn btn-dark">{t('Истражете ја технологијата', 'Explore the Technology')}</Link></div>
          </div>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/shoe/pair.webp" width={1200} height={900} alt={t('Пар SafeS 360° чевли со GPS модул во петата и сензор над глуждот', 'A pair of SafeS 360° shoes with a GPS module at the heel and a sensor above the ankle')} className="w-full scale-110 lg:scale-125" fetchPriority="high" />
        </div>
      </section>

      <section className="wrap grid items-center gap-12 py-20 lg:grid-cols-2 lg:py-28">
        <div>
          <h2 className="h-section">{t('Мир за вас. Слобода за детето.', 'Calm for you. Freedom for your child.')}</h2>
          <p className="lead mt-5">{t('Првото самостојно одење на училиште е голем чекор за целото семејство. SafeS 360° ги поврзува чевлите што детето и онака ги носи со едноставна апликација за вас.', 'The first walk to school alone is a big step for the whole family. SafeS 360° links the shoes your child already wears with a simple app for you.')}</p>
          <ul className="mt-9 grid gap-x-8 gap-y-7 sm:grid-cols-2">{features.map(({ icon: Icon, title, text }) => <li key={title}><Icon className="text-brand" size={26} /><h3 className="mt-2.5 text-lg font-bold">{title}</h3><p className="mt-1 leading-relaxed text-muted">{text}</p></li>)}</ul>
          <Link href="/features" className="mt-8 inline-flex min-h-11 items-center gap-1.5 font-semibold text-brand hover:underline">{t('Сите функции', 'All features')}<ArrowRight size={18} /></Link>
        </div>
        <div className="relative mx-auto flex w-full max-w-[520px] items-start justify-center gap-5 rounded-3xl bg-gradient-to-b from-[#dceafc] to-[#f3f7fc] px-6 pt-10 sm:px-10">
          <Phone shot="map" alt={t('Мапа во мобилната апликација со симулирана рута', 'Map in the mobile app with a simulated route')} className="w-1/2 translate-y-6" />
          <Phone shot="home" alt={t('Почетен екран на мобилната апликација', 'Mobile app home screen')} className="w-1/2 -translate-y-4" />
        </div>
      </section>

      <section className="bg-mist py-20 lg:py-28"><div className="wrap">
        <h2 className="h-section max-w-[22ch]">{t('Технологија што не се гледа додека детето игра', 'Technology that disappears while your child plays')}</h2>
        <div className="mt-11 grid gap-5 lg:grid-cols-3">{tech.slice(0, 3).map((x) => (
          <article key={x.img} className="overflow-hidden rounded-2xl bg-white shadow-card">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={`/shoe/${x.img}.webp`} alt="" width={1200} height={900} loading="lazy" className="w-full bg-gradient-to-b from-[#e3edf9] to-[#cfdff3]" />
            <div className="p-6"><h3 className="text-xl font-bold">{x.title}</h3><p className="mt-2 leading-relaxed text-muted">{x.text}</p></div>
          </article>))}</div>
        <Link href="/technology" className="mt-8 inline-flex min-h-11 items-center gap-1.5 font-semibold text-brand hover:underline">{t('Целата технологија', 'All the technology')}<ArrowRight size={18} /></Link>
      </div></section>

      <section className="wrap grid items-center gap-12 py-20 lg:grid-cols-[1fr_1.1fr] lg:pb-4">
        <div className="grid gap-3">{(['LEFT_HOME', 'ROUTE_DEVIATION', 'ARRIVED_SCHOOL'] as const).map((k, i) => { const n = describeNotification(k, {}, lang); return (
          <div key={k} className={`rounded-2xl border border-line border-l-4 bg-white p-5 shadow-card ${['mr-10 border-l-brand', 'ml-5 mr-5 border-l-bad', 'ml-10 border-l-ok'][i]}`}><div className="flex justify-between gap-4"><p className="font-bold">{n.title}</p><span className="text-sm text-muted">{['07:32', '07:39', '07:48'][i]}</span></div><p className="mt-1 text-muted">{n.body}</p></div>); })}</div>
        <div><h2 className="h-section">{t('Известување кога е важно, тишина кога не е', 'Told when it matters, quiet when it doesn’t')}</h2><p className="lead mt-5">{t('Вие ги поставувате зоните, рутата и праговите. Платформата ги споредува со движењето и ве известува само за промените.', 'You set the zones, the route and the thresholds. The platform compares them with the movement and tells you only about changes.')}</p></div>
      </section>
      <DemoCta />
    </>
  );
}
