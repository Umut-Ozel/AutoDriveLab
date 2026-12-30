'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Gauge } from 'lucide-react';
import type { Locale } from '@/i18n/config';
import type { Dictionary } from '@/i18n/get-dictionary';
import { LanguageSwitcher } from './LanguageSwitcher';

interface NavbarProps {
  locale: Locale;
  dict: Dictionary['nav'];
}

export function Navbar({ locale, dict }: NavbarProps) {
  const pathname = usePathname();

  const homePath = `/${locale}`;
  const catalogPath = `/${locale}/catalog`;
  const comparePath = `/${locale}/compare`;
  const simulatorPath = `/${locale}/simulator`;

  const isHomeActive = pathname === homePath;
  const isCatalogActive = pathname?.startsWith(catalogPath);
  const isCompareActive = pathname?.startsWith(comparePath);
  const isSimulatorActive = pathname?.startsWith(simulatorPath);

  return (
    <header className="sticky top-0 z-50 border-b border-silver/15 bg-carbon/85 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
        <Link
          href={homePath}
          className="group flex items-center gap-2.5 text-white"
        >
          <span className="flex h-8 w-8 items-center justify-center rounded border border-silver/20 bg-anthracite transition-colors group-hover:border-silver/40">
            <Gauge className="h-4 w-4 text-white" strokeWidth={1.75} />
          </span>
          <span className="font-mono text-sm font-semibold uppercase tracking-[0.2em]">
            oto-proje
          </span>
        </Link>

        <nav className="flex items-center gap-3 sm:gap-6" aria-label="Primary">
          <Link
            href={homePath}
            className={`relative hidden py-1 text-sm font-medium transition-colors sm:inline-block ${
              isHomeActive ? 'text-white' : 'text-silver hover:text-white'
            }`}
          >
            {dict.home}
            {isHomeActive && (
              <span className="absolute inset-x-0 -bottom-[21px] h-[2px] bg-racing" />
            )}
          </Link>

          <Link
            href={catalogPath}
            className={`relative py-1 text-xs font-medium transition-colors sm:text-sm ${
              isCatalogActive ? 'text-white' : 'text-silver hover:text-white'
            }`}
          >
            {dict.catalog}
            {isCatalogActive && (
              <span className="absolute inset-x-0 -bottom-[21px] h-[2px] bg-racing" />
            )}
          </Link>

          <Link
            href={comparePath}
            className={`relative py-1 text-xs font-medium transition-colors sm:text-sm ${
              isCompareActive ? 'text-white' : 'text-silver hover:text-white'
            }`}
          >
            {dict.compare}
            {isCompareActive && (
              <span className="absolute inset-x-0 -bottom-[21px] h-[2px] bg-racing" />
            )}
          </Link>

          <Link
            href={simulatorPath}
            className={`relative py-1 text-xs font-medium transition-colors sm:text-sm ${
              isSimulatorActive ? 'text-white' : 'text-silver hover:text-white'
            }`}
          >
            {dict.simulator}
            {isSimulatorActive && (
              <span className="absolute inset-x-0 -bottom-[21px] h-[2px] bg-racing" />
            )}
          </Link>

          <div className="h-4 w-px bg-silver/20" aria-hidden="true" />

          <LanguageSwitcher currentLocale={locale} />
        </nav>
      </div>
    </header>
  );
}
