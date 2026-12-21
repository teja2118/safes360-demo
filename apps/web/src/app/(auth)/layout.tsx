'use client';
import Link from 'next/link';
import type { ReactNode } from 'react';
import { RouteArt } from '@/components/RouteArt';
import { LangSwitch, Logo } from '@/components/ui';
import { useI18n } from '@/lib/i18n';

export default function AuthLayout({ children }: { children: ReactNode }) {
  const { t } = useI18n();
  return (
    <div className="grid min-h-dvh lg:grid-cols-2">
      <main className="flex flex-col px-5 py-5 sm:px-10">
        <div className="flex items-center justify-between"><Link href="/"><Logo /></Link><LangSwitch /></div>
        <div className="mx-auto my-auto w-full max-w-md py-10">{children}</div>
      </main>
      <div className="relative hidden overflow-hidden bg-navy text-white lg:block">
        <RouteArt className="absolute inset-0 size-full" />
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/shoe/hero.webp" alt="" className="absolute top-1/2 left-1/2 w-[85%] -translate-x-1/2 -translate-y-[58%]" />
        <p className="absolute right-12 bottom-14 left-12 text-4xl leading-tight font-bold">{t('Секој чекор е важен.', 'Every Step Matters.')}</p>
      </div>
    </div>
  );
}
