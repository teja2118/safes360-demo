'use client';
import { TERMS } from '@safes360/shared';
import { PageHead } from '@/components/site';
import { useI18n } from '@/lib/i18n';

export default function Terms() {
  const { t } = useI18n();
  const s = TERMS.map(([a, b]) => [t(...a), t(...b)]);
  return <><PageHead title={t('Услови за користење', 'Terms of use')}>{t('Важат за прототипот. Пред комерцијално пуштање треба да ги подготви правник.', 'These apply to the prototype. A lawyer should prepare the terms before commercial launch.')}</PageHead>
    <section className="wrap grid gap-9 py-20">{s.map(([a, b]) => <div key={a}><h2 className="text-xl font-bold">{a}</h2><p className="mt-2 max-w-[66ch] leading-relaxed text-muted">{b}</p></div>)}</section></>;
}
