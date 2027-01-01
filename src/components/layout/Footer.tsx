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

          <div className="flex flex-wrap items-center gap-2">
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

            <a
              href="https://github.com/Umut-Ozel"
              target="_blank"
              rel="noopener noreferrer"
              aria-label="AutoDriveLab GitHub"
              className="inline-flex items-center gap-1.5 rounded-md border border-silver/20 bg-anthracite px-2.5 py-1.5 font-mono text-[11px] font-medium text-silver transition-colors hover:border-racing/50 hover:text-white"
            >
              <svg
                className="h-3.5 w-3.5"
                viewBox="0 0 24 24"
                fill="currentColor"
                aria-hidden="true"
              >
                <path d="M12 0.297C5.37 0.297 0 5.67 0 12.297c0 5.303 3.438 9.8 8.205 11.385.6.113.82-.258.82-.577 0-.285-.01-1.04-.015-2.04-3.338.724-4.042-1.61-4.042-1.61-.546-1.387-1.333-1.756-1.333-1.756-1.089-.745.083-.729.083-.729 1.205.084 1.839 1.237 1.839 1.237 1.07 1.834 2.807 1.304 3.492.997.107-.775.418-1.305.762-1.604-2.665-.305-5.467-1.334-5.467-5.931 0-1.311.469-2.381 1.236-3.221-.124-.303-.535-1.524.117-3.176 0 0 1.008-.322 3.301 1.23a11.509 11.509 0 0 1 3.003-.404c1.02.005 2.047.138 3.006.404 2.291-1.552 3.297-1.23 3.297-1.23.653 1.653.242 2.874.118 3.176.77.84 1.235 1.911 1.235 3.221 0 4.609-2.807 5.624-5.479 5.921.43.372.823 1.102.823 2.222 0 1.606-.015 2.896-.015 3.286 0 .315.216.694.825.576C20.565 22.092 24 17.592 24 12.297 24 5.67 18.627 0.297 12 0.297Z" />
              </svg>
              <span>GitHub</span>
            </a>

            <a
              href="https://www.linkedin.com/in/umut-ozel"
              target="_blank"
              rel="noopener noreferrer"
              aria-label="LinkedIn"
              className="inline-flex items-center gap-1.5 rounded-md border border-silver/20 bg-anthracite px-2.5 py-1.5 font-mono text-[11px] font-medium text-silver transition-colors hover:border-racing/50 hover:text-white"
            >
              <svg
                className="h-3.5 w-3.5"
                viewBox="0 0 24 24"
                fill="currentColor"
                aria-hidden="true"
              >
                <path d="M20.447 20.452h-3.554v-5.569c0-1.328-.027-3.037-1.852-3.037-1.853 0-2.136 1.445-2.136 2.939v5.667H9.351V9h3.414v1.561h.046c.477-.9 1.637-1.85 3.37-1.85 3.601 0 4.267 2.37 4.267 5.455v6.286ZM5.337 7.433a2.062 2.062 0 0 1-2.063-2.065 2.064 2.064 0 1 1 2.063 2.065Zm1.782 13.019H3.555V9h3.564v11.452ZM22.225 0H1.771C.792 0 0 .774 0 1.729v20.542C0 23.227.792 24 1.771 24h20.451C23.2 24 24 23.227 24 22.271V1.729C24 .774 23.2 0 22.222 0h.003Z" />
              </svg>
              <span>LinkedIn</span>
            </a>
          </div>
        </div>
      </div>
    </footer>
  );
}
