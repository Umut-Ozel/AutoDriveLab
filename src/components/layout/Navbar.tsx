'use client';

import { useCallback, useEffect, useRef, useState, type FocusEvent, type KeyboardEvent } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { ArrowUpRight, ChevronDown, Gauge, Menu, X } from 'lucide-react';
import type { Locale } from '@/i18n/config';
import type { Dictionary } from '@/i18n/get-dictionary';
import { getSimulationHref, SIMULATION_REGISTRY } from '@/lib/simulations';
import { getLocalizedText } from '@/types/vehicle';
import { SimulationIcon } from '@/components/simulator/SimulationIcon';
import { LanguageSwitcher } from './LanguageSwitcher';

interface NavbarProps {
  locale: Locale;
  dict: Dictionary['nav'];
  simHubDict: Dictionary['simulator']['hub'];
}

export function Navbar({ locale, dict, simHubDict }: NavbarProps) {
  const pathname = usePathname();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [simMenuOpen, setSimMenuOpen] = useState(false);
  const closeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const clearCloseTimer = useCallback(() => {
    if (closeTimerRef.current !== null) {
      clearTimeout(closeTimerRef.current);
      closeTimerRef.current = null;
    }
  }, []);

  const openSimMenu = useCallback(() => {
    clearCloseTimer();
    setSimMenuOpen(true);
  }, [clearCloseTimer]);

  const scheduleCloseSimMenu = useCallback(() => {
    clearCloseTimer();
    closeTimerRef.current = setTimeout(() => {
      setSimMenuOpen(false);
    }, 150);
  }, [clearCloseTimer]);

  // Close menus automatically on route change
  useEffect(() => {
    setMobileMenuOpen(false);
    setSimMenuOpen(false);
  }, [pathname]);

  useEffect(() => clearCloseTimer, [clearCloseTimer]);

  const handleSimBlur = (e: FocusEvent<HTMLDivElement>) => {
    if (!e.currentTarget.contains(e.relatedTarget as Node | null)) {
      setSimMenuOpen(false);
    }
  };

  const handleSimKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.key === 'Escape') {
      setSimMenuOpen(false);
    }
  };

  const standardNavItems = [
    { href: `/${locale}`, label: dict.home, exact: true },
    { href: `/${locale}/catalog`, label: dict.catalog, exact: false },
    { href: `/${locale}/brands`, label: dict.brands, exact: false },
    { href: `/${locale}/compare`, label: dict.compare, exact: false },
  ];

  const simulatorHubHref = `/${locale}/simulator`;
  const mobileNavItems = [
    ...standardNavItems,
    { href: simulatorHubHref, label: dict.simulator, exact: false },
  ];

  const isActive = (href: string, exact: boolean) =>
    exact ? pathname === href : Boolean(pathname?.startsWith(href));

  const simulatorActive = isActive(simulatorHubHref, false);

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
          {standardNavItems.map((item) => {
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

          {/* Simulations Desktop Hover / Focus Dropdown */}
          <div
            className="relative"
            onMouseEnter={openSimMenu}
            onMouseLeave={scheduleCloseSimMenu}
            onFocus={openSimMenu}
            onBlur={handleSimBlur}
            onKeyDown={handleSimKeyDown}
          >
            <Link
              href={simulatorHubHref}
              aria-haspopup="menu"
              aria-expanded={simMenuOpen}
              className={`relative inline-flex items-center gap-1 py-1 text-sm font-medium transition-colors ${
                simulatorActive || simMenuOpen
                  ? 'text-white'
                  : 'text-silver hover:text-white'
              }`}
            >
              <span>{dict.simulator}</span>
              <ChevronDown
                className={`h-3.5 w-3.5 text-silver transition-transform duration-200 motion-reduce:transition-none ${
                  simMenuOpen ? 'rotate-180 text-white' : ''
                }`}
                aria-hidden="true"
              />
              {simulatorActive && (
                <span className="absolute inset-x-0 -bottom-[21px] h-[2px] bg-racing" />
              )}
            </Link>

            {/* Invisible Hover Bridge (pt-3) + Dropdown Panel */}
            {simMenuOpen && (
              <div
                role="menu"
                aria-label={dict.simulator}
                className="animate-telemetry-in absolute right-0 top-full z-50 w-80 pt-3"
              >
                <div className="overflow-hidden rounded-xl border border-silver/20 bg-anthracite/95 p-2 shadow-[0_18px_48px_rgba(0,0,0,0.65)] backdrop-blur-xl">
                  <div className="space-y-1">
                    {SIMULATION_REGISTRY.map((item) => {
                      const title = getLocalizedText(item.title, locale);
                      const description = getLocalizedText(
                        item.shortDescription,
                        locale
                      );
                      const href = getSimulationHref(item, locale);
                      const itemActive = pathname === href;

                      if (item.status === 'active') {
                        return (
                          <Link
                            key={item.id}
                            href={href}
                            role="menuitem"
                            onClick={() => setSimMenuOpen(false)}
                            className={`group flex items-start gap-3 rounded-lg px-3 py-2.5 transition-colors ${
                              itemActive
                                ? 'bg-racing/15 text-white'
                                : 'hover:bg-carbon/80'
                            }`}
                          >
                            <span
                              className={`mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-md border transition-colors ${
                                itemActive
                                  ? 'border-racing/50 bg-racing text-white'
                                  : 'border-silver/20 bg-carbon text-racing group-hover:border-racing/50'
                              }`}
                            >
                              <SimulationIcon
                                icon={item.icon}
                                className="h-4 w-4"
                              />
                            </span>
                            <div className="min-w-0 flex-1">
                              <div className="flex items-center justify-between gap-2">
                                <p className="truncate text-xs font-semibold text-white">
                                  {title}
                                </p>
                                <ArrowUpRight className="h-3.5 w-3.5 shrink-0 text-silver/70 transition-colors group-hover:text-racing" />
                              </div>
                              <p className="mt-0.5 line-clamp-2 text-[11px] leading-snug text-silver">
                                {description}
                              </p>
                            </div>
                          </Link>
                        );
                      }

                      return (
                        <div
                          key={item.id}
                          role="menuitem"
                          aria-disabled="true"
                          className="flex cursor-not-allowed items-start gap-3 rounded-lg px-3 py-2.5 opacity-55"
                        >
                          <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-md border border-silver/15 bg-carbon/70 text-silver/70">
                            <SimulationIcon
                              icon={item.icon}
                              className="h-4 w-4"
                            />
                          </span>
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center justify-between gap-2">
                              <p className="truncate text-xs font-medium text-silver">
                                {title}
                              </p>
                              <span className="shrink-0 rounded border border-silver/20 bg-carbon px-1.5 py-0.5 font-mono text-[9px] uppercase tracking-wider text-silver">
                                {simHubDict.comingSoonBadge}
                              </span>
                            </div>
                            <p className="mt-0.5 line-clamp-1 text-[11px] text-silver/70">
                              {description}
                            </p>
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  {/* Footer Link to Hub */}
                  <div className="mt-2 border-t border-silver/15 pt-1.5">
                    <Link
                      href={simulatorHubHref}
                      role="menuitem"
                      onClick={() => setSimMenuOpen(false)}
                      className="flex items-center justify-between rounded-md px-3 py-1.5 font-mono text-[11px] font-medium text-silver transition-colors hover:bg-carbon/80 hover:text-white"
                    >
                      <span>{simHubDict.viewAll}</span>
                      <ArrowUpRight className="h-3.5 w-3.5" />
                    </Link>
                  </div>
                </div>
              </div>
            )}
          </div>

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

      {/* Mobile Slide-Down Drawer (direct link to /simulator Hub, no hover dropdown) */}
      {mobileMenuOpen && (
        <nav
          id="mobile-nav-drawer"
          aria-label="Mobile Navigation"
          className="border-t border-silver/15 bg-carbon/95 px-4 py-3 backdrop-blur-md md:hidden"
        >
          <div className="flex flex-col gap-1">
            {mobileNavItems.map((item) => {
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
