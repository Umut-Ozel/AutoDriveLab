'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { i18n, type Locale } from '@/i18n/config';

interface LanguageSwitcherProps {
  currentLocale: Locale;
}

export function LanguageSwitcher({ currentLocale }: LanguageSwitcherProps) {
  const pathname = usePathname();

  const getLocalizedPath = (targetLocale: Locale) => {
    if (!pathname) return `/${targetLocale}`;
    const segments = pathname.split('/');
    if (segments.length > 1 && i18n.locales.includes(segments[1] as Locale)) {
      segments[1] = targetLocale;
      return segments.join('/') || `/${targetLocale}`;
    }
    return `/${targetLocale}${pathname}`;
  };

  return (
    <div
      className="inline-flex items-center rounded-md border border-silver/20 bg-anthracite p-0.5"
      role="group"
      aria-label="Language switcher"
    >
      {i18n.locales.map((locale) => {
        const isActive = locale === currentLocale;
        return (
          <Link
            key={locale}
            href={getLocalizedPath(locale)}
            className={`rounded px-2.5 py-1 font-mono text-xs font-semibold uppercase tracking-wider transition-colors ${
              isActive
                ? 'bg-racing text-white'
                : 'text-silver hover:text-white'
            }`}
            aria-current={isActive ? 'true' : undefined}
          >
            {locale}
          </Link>
        );
      })}
    </div>
  );
}
