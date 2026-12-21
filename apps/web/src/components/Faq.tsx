'use client';
import { FAQ } from '@safes360/shared';
import { useI18n } from '@/lib/i18n';

export function Faq() {
  const { t } = useI18n();
  const items = FAQ.map(([q, a]) => [t(...q), t(...a)]);
  return (
    <div className="divide-y divide-line">{items.map(([q, a]) => (
      <details key={q} className="group py-1"><summary className="flex min-h-12 list-none items-center justify-between gap-4 font-semibold">{q}<span aria-hidden className="text-xl text-brand transition group-open:rotate-45">+</span></summary><p className="max-w-[65ch] pb-4 leading-relaxed text-muted">{a}</p></details>))}
    </div>
  );
}
