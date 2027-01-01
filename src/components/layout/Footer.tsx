'use client';

import { usePathname } from 'next/navigation';
import type { Dictionary } from '@/i18n/get-dictionary';

interface FooterProps {
  dict: Dictionary['footer'];
}

export function Footer({ dict }: FooterProps) {
  const pathname = usePathname();
  const year = new Date().getFullYear();
  const hideOnDesktopCockpit = Boolean(
    pathname?.includes('/simulator/acceleration') ||
      pathname?.includes('/simulator/drag') ||
      pathname?.includes('/simulator/braking') ||
      pathname?.includes('/simulator/aero')
  );

  return (
    <footer
      className={`border-t border-silver/15 bg-carbon ${
        hideOnDesktopCockpit ? 'lg:hidden' : ''
      }`}
    >
      <div className="mx-auto flex max-w-7xl flex-col items-start justify-between gap-4 px-4 py-8 sm:flex-row sm:items-center sm:px-6 lg:px-8">
        <div>
          <p className="flex items-center gap-1.5 font-mono text-xs font-semibold uppercase tracking-[0.2em] text-white">
            <span>AUTODRIVE</span>
            <span className="text-racing">LAB</span>
          </p>
          <p className="mt-1 text-xs text-silver">{dict.tagline}</p>
        </div>

        <div className="flex flex-wrap items-center gap-4">
          <p className="font-mono text-xs text-silver/80">
            © {year} AutoDriveLab. {dict.rights}
          </p>

          <span className="hidden h-3.5 w-px bg-silver/20 sm:inline-block" aria-hidden="true" />

          <a
            href="https://youtube.com/@autodrivelab"
            target="_blank"
            rel="noopener noreferrer"
            aria-label="AutoDriveLab YouTube"
            className="inline-flex items-center gap-1.5 rounded-md border border-silver/20 bg-anthracite px-2.5 py-1.5 font-mono text-[11px] font-medium text-silver transition-colors hover:border-racing/50 hover:text-white"
          >
            <svg
              className="h-3.5 w-3.5 text-racing"
              viewBox="0 0 24 24"
              fill="currentColor"
              aria-hidden="true"
            >
              <path d="M23.498 6.186a3.016 3.016 0 0 0-2.122-2.136C19.505 3.545 12 3.545 12 3.545s-7.505 0-9.377.505A3.017 3.017 0 0 0 .502 6.186C0 8.07 0 12 0 12s0 3.93.502 5.814a3.016 3.016 0 0 0 2.122 2.136c1.871.505 9.376.505 9.376.505s7.505 0 9.377-.505a3.015 3.015 0 0 0 2.122-2.136C24 15.93 24 12 24 12s0-3.93-.502-5.814ZM9.545 15.568V8.432L15.818 12l-6.273 3.568Z" />
            </svg>
            <span>YouTube</span>
          </a>
        </div>
      </div>
    </footer>
  );
}
