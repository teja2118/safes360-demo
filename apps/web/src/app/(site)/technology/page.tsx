'use client';
import { Cpu, RadioTower, Server, Smartphone } from 'lucide-react';
import { PageHead, Phone, useTech } from '@/components/site';
import { Badge } from '@/components/ui';
import { useI18n } from '@/lib/i18n';

export default function Technology() {
  const { t } = useI18n();
  const chain = [[Cpu, t('Чевел', 'Shoe'), t('GPS и сензори мерат', 'GPS and sensors measure')], [RadioTower, t('Врска', 'Connection'), t('Мобилна/IoT или телефон испраќа', 'Cellular/IoT or a phone transmits')], [Server, t('Платформа', 'Platform'), t('Проверува, чува и споредува со зоните', 'Verifies, stores and compares with zones')], [Smartphone, t('Родител', 'Parent'), t('Гледа локација и добива известување', 'Sees the location and gets notified')]] as const;
  return <>
    <PageHead title={t('Технологија за секојдневен пат', 'Technology for the everyday walk')}>{t('Што има во чевелот, што прави секој дел и во која фаза е.', 'What is in the shoe, what each part does, and what stage it is at.')}</PageHead>
    <section className="wrap grid gap-16 py-20">{useTech().map((x, i) => (
      <article key={x.title} className="grid items-center gap-8 md:grid-cols-2 md:gap-14">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        {x.img === 'hero' ? <div className={`grid h-[420px] place-items-start justify-center overflow-hidden rounded-3xl bg-gradient-to-b from-[#e3edf9] to-[#cddef4] pt-12 ${i % 2 ? 'md:order-2' : ''}`}><Phone shot="map" alt={t('Мапата во мобилната апликација SafeS 360°', 'The map in the SafeS 360° mobile app')} className="w-[260px]" /></div> :
        <img src={`/shoe/${x.img}.webp`} alt="" width={1200} height={900} loading={i > 1 ? 'lazy' : undefined} className={`w-full rounded-3xl bg-gradient-to-b from-[#e3edf9] to-[#cddef4] ${i % 2 ? 'md:order-2' : ''}`} />}
        <div><Badge tone="brand">{x.status}</Badge><h2 className="mt-4 text-3xl font-bold">{x.title}</h2><p className="lead mt-4">{x.text}</p></div>
      </article>))}</section>
    <section className="bg-navy py-20 text-white"><div className="wrap">
      <h2 className="h-section max-w-[24ch]">{t('GPS сам не е доволен за следење од далечина', 'GPS alone is not enough for remote tracking')}</h2>
      <p className="mt-5 max-w-[62ch] text-lg leading-relaxed text-white/75">{t('GPS приемникот знае каде е, но не може сам да го испрати тоа на интернет. Затоа чевелот треба мобилна/IoT врска или спарен телефон. Платформата е подготвена за двете, а изборот ќе се направи со конечниот хардвер.', 'A GPS receiver knows where it is, but cannot send that to the internet by itself. The shoe therefore needs a cellular/IoT connection or a paired phone. The platform is ready for both, and the choice will be made with the final hardware.')}</p>
      <ol className="mt-11 grid gap-px overflow-hidden rounded-2xl bg-white/15 sm:grid-cols-2 lg:grid-cols-4">{chain.map(([Icon, a, b]) => <li key={a} className="bg-navy-2 p-6"><Icon className="text-sky" size={28} /><p className="mt-4 text-lg font-bold">{a}</p><p className="mt-1 leading-relaxed text-white/70">{b}</p></li>)}</ol>
    </div></section>
  </>;
}
