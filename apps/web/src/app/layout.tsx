import '@fontsource-variable/onest';
import './globals.css';
import type { Metadata, Viewport } from 'next';
import { cookies } from 'next/headers';
import type { ReactNode } from 'react';
import { I18nProvider } from '@/lib/i18n';

export const metadata: Metadata = {
  title: { default: 'SafeS 360° | Секој чекор е важен', template: '%s | SafeS 360°' },
  description: 'Паметни детски чевли со GPS и родителска апликација. Smart children’s shoes with GPS and a parent app. SAFE STEP TECHNOLOGIES.',
  icons: { icon: '/icon.svg' },
};
export const viewport: Viewport = { themeColor: '#071a36' };

export default async function RootLayout({ children }: { children: ReactNode }) {
  const lang = (await cookies()).get('lang')?.value === 'en' ? 'en' : 'mk';
  return (
    <html lang={lang} data-scroll-behavior="smooth">
      <body><I18nProvider initial={lang}>{children}</I18nProvider></body>
    </html>
  );
}
