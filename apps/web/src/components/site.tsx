'use client';
import Link from 'next/link';
import type { ReactNode } from 'react';
import { Activity, BatteryCharging, Bell, Droplets, Footprints, HeartPulse, History, MapPinned, Route, Satellite, ShieldCheck, Smartphone, UsersRound } from 'lucide-react';
import { useI18n } from '@/lib/i18n';

export function PageHead({ title, children }: { title: string; children?: ReactNode }) {
  return <section className="border-b border-line bg-mist"><div className="wrap py-14 sm:py-20"><h1 className="max-w-[20ch] text-4xl leading-[1.08] font-bold sm:text-5xl">{title}</h1>{children && <div className="lead mt-5">{children}</div>}</div></section>;
}
export function Phone({ shot, alt, className = '' }: { shot: string; alt: string; className?: string }) {
  return (
    <div className={`overflow-hidden rounded-[2.4rem] border-[9px] border-[#0c1f3d] bg-[#0c1f3d] shadow-lift ring-1 ring-white/15 ${className}`}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={`/app/${shot}.webp`} alt={alt} width={780} height={1688} className="block w-full rounded-[1.8rem]" />
    </div>
  );
}
export function useFeatures() {
  const { t } = useI18n();
  return [
    { icon: MapPinned, title: t('Мапа на целиот свет', 'A map of the whole world'), text: t('Пребарајте држава, град, улица или адреса и видете ја позицијата на детето во тој контекст.', 'Search any country, city, street or address and see your child’s position in context.') },
    { icon: ShieldCheck, title: t('Безбедни зони', 'Safe zones'), text: t('Поставете дом, училиште и други места со радиус по ваш избор. Дознајте кога детето влегува или излегува.', 'Set home, school and other places with the radius you choose. Know when your child enters or leaves.') },
    { icon: Route, title: t('Вообичаена рута', 'The usual route'), text: t('Зачувајте го патот до училиште и добијте предупредување ако детето се оддалечи од него.', 'Save the way to school and get a warning if your child moves away from it.') },
    { icon: Bell, title: t('Паметни известувања', 'Smart notifications'), text: t('Пристигнување, излегување, слаба батерија или изгубен сигнал. Вие избирате што е важно.', 'Arrival, departure, low battery or lost signal. You choose what matters.') },
    { icon: History, title: t('Историја на рути', 'Route history'), text: t('Прегледајте го секое движење на мапа, со времетраење, растојание и настани.', 'Review each trip on the map, with duration, distance and events.') },
    { icon: HeartPulse, title: t('Следење на пулс', 'Pulse monitoring'), text: t('Отчитувања и историја за активност и добросостојба. Не е медицинска дијагноза.', 'Readings and history for activity and wellness. Not a medical diagnosis.') },
    { icon: Activity, title: t('Дневна активност', 'Daily activity'), text: t('Поминато растојание, време на движење и проценети чекори по ден.', 'Distance travelled, active time and estimated steps per day.') },
    { icon: BatteryCharging, title: t('Батерија под контрола', 'Battery at a glance'), text: t('Ниво на батерија, статус на полнење и навремено потсетување за магнетниот полнач.', 'Battery level, charging status and a timely reminder to use the magnetic charger.') },
    { icon: UsersRound, title: t('Повеќе деца, една сметка', 'Several children, one account'), text: t('Секое дете има свој профил, зони и поставки, целосно одвоени.', 'Each child has their own profile, zones and settings, kept fully separate.') },
  ];
}
export function useTech() {
  const { t } = useI18n();
  return [
    { icon: Satellite, title: t('GPS модул во петата', 'GPS module in the heel'), img: 'gps', status: t('Прототип на интерфејс', 'Interface prototype'), text: t('Отстранлив модул што одредува позиција преку GNSS сателити. Известува за јачина на сигнал, последна успешна позиција и статус на врска.', 'A removable module that finds its position from GNSS satellites. It reports signal quality, the last successful position and connection status.') },
    { icon: HeartPulse, title: t('Сензор за пулс', 'Pulse sensor'), img: 'pulse', status: t('Прототип на интерфејс', 'Interface prototype'), text: t('Поставен над глуждот, каде што чевелот добро налегнува. Податоците се за добросостојба и активност, а границите за известување ги избира родителот.', 'Placed above the ankle bone, where the shoe fits closely. The data is for wellness and activity, and parents choose the notification limits.') },
    { icon: BatteryCharging, title: t('Магнетно полнење', 'Magnetic charging'), img: 'charging', status: t('Дизајн', 'Design'), text: t('Полначот се прикачува сам на контактите од модулот. Без мали отвори и капачиња што детето би ги изгубило.', 'The charger snaps onto the module’s contacts. No small ports or caps for a child to lose.') },
    { icon: Droplets, title: t('Отпорност на вода и удари', 'Water and shock resistance'), img: 'side', status: t('Цел на дизајнот', 'Design target'), text: t('Чевелот е замислен за дожд, барички и игра. Тестирањето и сертификацијата допрва следуваат.', 'The shoe is designed for rain, puddles and play. Testing and certification are still to come.') },
    { icon: Footprints, title: t('Расте со детето', 'Grows with the child'), img: 'top', status: t('Дизајн', 'Design'), text: t('Прилагодлива конструкција со лента преку глуждот и простор за проширување, за подолга употреба.', 'An adjustable build with an ankle strap and room to expand, for longer use.') },
    { icon: Smartphone, title: t('Апликација за родители', 'Parent app'), img: 'hero', status: t('Функционален прототип', 'Working prototype'), text: t('Мапа, зони, историја и известувања на телефон и на компјутер, со исти податоци во исто време.', 'Map, zones, history and notifications on phone and computer, with the same data at the same time.') },
  ];
}
export function DemoCta() {
  const { t } = useI18n();
  return (
    <section className="wrap py-20"><div className="grid items-center gap-8 rounded-3xl bg-navy p-8 text-white sm:p-14 md:grid-cols-[1fr_auto]">
      <div><h2 className="h-section">{t('Видете го патот до училиште, чекор по чекор', 'See the walk to school, step by step')}</h2><p className="mt-4 max-w-[52ch] text-lg leading-relaxed text-white/75">{t('Симулацијата работи во вашиот прелистувач, без регистрација.', 'The simulation runs in your browser, with no registration.')}</p></div>
      <Link href="/demo" className="btn bg-white text-ink hover:bg-sky">{t('Отвори GPS демо', 'Open the GPS demo')}</Link>
    </div></section>
  );
}
