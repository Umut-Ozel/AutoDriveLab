import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import { Inter, JetBrains_Mono } from 'next/font/google';
import { notFound } from 'next/navigation';
import { i18n, isValidLocale } from '@/i18n/config';
import { getDictionary } from '@/i18n/get-dictionary';
import { Navbar } from '@/components/layout/Navbar';
import { Footer } from '@/components/layout/Footer';
import '../globals.css';

const inter = Inter({
  subsets: ['latin'],
  variable: '--font-inter',
  display: 'swap',
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ['latin'],
  variable: '--font-jetbrains-mono',
  display: 'swap',
});

export async function generateStaticParams() {
  return i18n.locales.map((lang) => ({ lang }));
}

const SITE_URL =
  process.env.NEXT_PUBLIC_SITE_URL ?? 'https://autodrivelab.vercel.app';

export async function generateMetadata({
  params,
}: {
  params: Promise<{ lang: string }>;
}): Promise<Metadata> {
  const { lang } = await params;
  const locale = isValidLocale(lang) ? lang : i18n.defaultLocale;
  const dict = await getDictionary(locale);

  return {
    metadataBase: new URL(SITE_URL),
    applicationName: 'AutoDriveLab',
    title: {
      default: dict.meta.title,
      template: '%s — AutoDriveLab',
    },
    description: dict.meta.description,
    verification: {
      google: process.env.NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION,
    },
    openGraph: {
      type: 'website',
      siteName: 'AutoDriveLab',
      title: dict.meta.title,
      description: dict.meta.description,
      url: `/${locale}`,
      locale: locale === 'tr' ? 'tr_TR' : 'en_US',
      alternateLocale: locale === 'tr' ? ['en_US'] : ['tr_TR'],
    },
    twitter: {
      card: 'summary_large_image',
      title: dict.meta.title,
      description: dict.meta.description,
    },
  };
}

export default async function LocaleLayout({
  children,
  params,
}: {
  children: ReactNode;
  params: Promise<{ lang: string }>;
}) {
  const { lang } = await params;

  if (!isValidLocale(lang)) {
    notFound();
  }

  const dict = await getDictionary(lang);

  return (
    <html
      lang={lang}
      className={`dark ${inter.variable} ${jetbrainsMono.variable}`}
    >
      <body className="min-h-screen overflow-x-clip bg-carbon font-sans text-white antialiased">
        <div className="flex min-h-screen flex-col overflow-x-clip bg-carbon text-white">
          <Navbar
            locale={lang}
            dict={dict.nav}
            simHubDict={dict.simulator.hub}
          />
          <main className="flex-1">{children}</main>
          <Footer dict={dict.footer} />
        </div>
      </body>
    </html>
  );
}
