'use client';
import Link from 'next/link';
import { MapWorkspace } from '@/components/MapWorkspace';
import { useLocalSimulation } from '@/components/SimulationPanel';
import { DEMO_HOME, DEMO_ZONES } from '@safes360/shared';
import { useI18n } from '@/lib/i18n';

const HOME = { childId: 'public-demo', lat: DEMO_HOME[1], lng: DEMO_HOME[0], speedKmh: 0, heading: null, accuracyM: 5, movement: 'STATIONARY' as const, source: 'SIMULATED' as const, recordedAt: new Date().toISOString() };
export default function Demo() {
  const { t } = useI18n();
  const sim = useLocalSimulation();
  const started = !!sim.state;
  return (
    <section className="bg-mist pb-16"><div className="wrap max-w-[1400px]! py-8">
      <div className="mb-5 flex flex-wrap items-end justify-between gap-4"><div><h1 className="text-3xl font-bold sm:text-4xl">{t('Интерактивно GPS демо', 'Interactive GPS demo')}</h1><p className="mt-2 max-w-[70ch] leading-relaxed text-muted">{t('Измислено дете оди по вистински улици во Скопје. Започнете сценарио, или во „Рута“ изберете две места каде било во светот.', 'A fictional child walks along real streets in Skopje. Start a scenario, or use “Route” to pick two places anywhere in the world.')}</p></div>
        <Link href="/login" className="btn btn-ghost">{t('Отвори го целиот панел', 'Open the full dashboard')}</Link></div>
      <MapWorkspace sim={sim} childName={t('Демо дете', 'Demo child')} mode="DEMO" location={started ? null : HOME} zones={started ? [] : DEMO_ZONES} />
    </div></section>
  );
}
