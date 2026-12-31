'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Gauge, Menu, X } from 'lucide-react';
import type { Locale } from '@/i18n/config';
import type { Dictionary } from '@/i18n/get-dictionary';
import { LanguageSwitcher } from './LanguageSwitcher';

interface NavbarProps {
  locale: Locale;
  dict: Dictionary['nav'];
}

export function Navbar({ locale, dict }: NavbarProps) {
  const pathname = usePathname();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  // Close mobile drawer automatically on route change
  useEffect(() => {
    setMobileMenuOpen(false);
  }, [pathname]);

  const navItems = [
    { href: `/${locale}`, label: dict.home, exact: true },
    { href: `/${locale}/catalog`, label: dict.catalog, exact: false },
    { href: `/${locale}/brands`, label: dict.brands, exact: false },
    { href: `/${locale}/compare`, label: dict.compare, exact: false },
    { href: `/${locale}/simulator`, label: dict.simulator, exact: false },
  ];

  const isActive = (href: string, exact: boolean) =>
    exact ? pathname === href : Boolean(pathname?.startsWith(href));

  return (
    <header className="sticky top-0 z-50 border-b border-silver/15 bg-carbon/90 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-3 px-4 sm:px-6 lg:px-8">
        {/* Brand Logo */}
        <Link
          href={`/${locale}`}
          className="group flex min-w-0 shrink-0 items-center gap-2 text-white sm:gap-2.5"
          aria-label="AutoDriveLab"
        >
          <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded border border-silver/20 bg-anthracite transition-colors group-hover:border-racing/50 sm:h-8 sm:w-8">
            <Gauge
              className="h-3.5 w-3.5 text-white transition-colors group-hover:text-racing sm:h-4 sm:w-4"
              strokeWidth={1.5}
            />
          </span>
          <span className="flex items-center gap-1 font-mono text-xs font-semibold uppercase tracking-[0.14em] sm:gap-1.5 sm:text-sm sm:tracking-[0.18em]">
            <span className="text-white">AUTODRIVE</span>
            <span className="rounded-[3px] border border-racing/50 bg-racing/10 px-1.5 py-[1px] text-[10px] font-bold leading-tight tracking-[0.16em] text-racing sm:text-[11px]">
              LAB
            </span>
          </span>
        </Link>

        {/* Desktop Navigation (md+) */}
        <nav
          className="hidden items-center gap-6 md:flex lg:gap-7"
          aria-label="Primary"
        >
          {navItems.map((item) => {
            const active = isActive(item.href, item.exact);
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`relative py-1 text-sm font-medium transition-colors ${
                  active ? 'text-white' : 'text-silver hover:text-white'
                }`}
              >
                {item.label}
                {active && (
                  <span className="absolute inset-x-0 -bottom-[21px] h-[2px] bg-racing" />
                )}
              </Link>
            );
          })}

          <div className="h-4 w-px bg-silver/20" aria-hidden="true" />

          <LanguageSwitcher currentLocale={locale} />
        </nav>

        {/* Mobile Controls (< md) */}
        <div className="flex items-center gap-2.5 md:hidden">
          <LanguageSwitcher currentLocale={locale} />

          <button
            type="button"
            onClick={() => setMobileMenuOpen((prev) => !prev)}
            aria-expanded={mobileMenuOpen}
            aria-controls="mobile-nav-drawer"
            aria-label={mobileMenuOpen ? dict.closeMenu : dict.openMenu}
            className="flex h-10 w-10 items-center justify-center rounded-md border border-silver/20 bg-anthracite text-white transition-colors hover:border-silver/40"
          >
            {mobileMenuOpen ? (
              <X className="h-5 w-5" />
            ) : (
              <Menu className="h-5 w-5" />
            )}
          </button>
        </div>
      </div>

      {/* Mobile Slide-Down Drawer */}
      {mobileMenuOpen && (
        <nav
          id="mobile-nav-drawer"
          aria-label="Mobile Navigation"
          className="border-t border-silver/15 bg-carbon/95 px-4 py-3 backdrop-blur-md md:hidden"
        >
          <div className="flex flex-col gap-1">
            {navItems.map((item) => {
              const active = isActive(item.href, item.exact);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={() => setMobileMenuOpen(false)}
                  className={`flex min-h-[46px] items-center justify-between rounded-lg px-3.5 py-2.5 text-sm font-medium transition-colors ${
                    active
                      ? 'border-l-2 border-racing bg-anthracite text-white'
                      : 'text-silver hover:bg-anthracite/60 hover:text-white'
                  }`}
                >
                  <span>{item.label}</span>
                  {active && (
                    <span className="h-1.5 w-1.5 rounded-full bg-racing" />
                  )}
                </Link>
              );
            })}
          </div>
        </nav>
      )}
    </header>
  );
}
