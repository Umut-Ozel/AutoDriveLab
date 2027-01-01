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

const SITE_URL = (
  process.env.NEXT_PUBLIC_SITE_URL ?? 'https://autodrivelab.vercel.app'
).replace(/\/+$/, '');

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
    alternates: {
      canonical: `/${locale}`,
      languages: {
        tr: '/tr',
        en: '/en',
      },
    },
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
      images: [
        {
          url: '/opengraph-image',
          width: 1200,
          height: 630,
          alt: dict.meta.title,
        },
      ],
    },
    twitter: {
      card: 'summary_large_image',
      title: dict.meta.title,
      description: dict.meta.description,
      images: ['/opengraph-image'],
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

  const structuredData = {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'WebSite',
        '@id': `${SITE_URL}/#website`,
        name: 'AutoDriveLab',
        alternateName: 'AutoDrive Lab',
        url: SITE_URL,
        inLanguage: ['tr-TR', 'en-US'],
      },
      {
        '@type': 'Organization',
        '@id': `${SITE_URL}/#organization`,
        name: 'AutoDriveLab',
        url: SITE_URL,
        logo: {
          '@type': 'ImageObject',
          url: `${SITE_URL}/icon`,
          width: 192,
          height: 192,
        },
        sameAs: [
          'https://www.youtube.com/@AutoDriveLab',
          'https://www.linkedin.com/in/umut-ozel',
        ],
      },
    ],
  };

  return (
    <html
      lang={lang}
      className={`dark ${inter.variable} ${jetbrainsMono.variable}`}
    >
      <head>
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{
            __html: JSON.stringify(structuredData),
          }}
        />
      </head>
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
