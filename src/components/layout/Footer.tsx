import type { Dictionary } from '@/i18n/get-dictionary';

interface FooterProps {
  dict: Dictionary['footer'];
}

export function Footer({ dict }: FooterProps) {
  const year = new Date().getFullYear();

  return (
    <footer className="border-t border-silver/15 bg-carbon">
      <div className="mx-auto flex max-w-7xl flex-col items-start justify-between gap-4 px-4 py-8 sm:flex-row sm:items-center sm:px-6 lg:px-8">
        <div>
          <p className="font-mono text-xs font-semibold uppercase tracking-[0.2em] text-white">
            oto-proje
          </p>
          <p className="mt-1 text-xs text-silver">{dict.tagline}</p>
        </div>
        <p className="font-mono text-xs text-silver/80">
          © {year} oto-proje. {dict.rights}
        </p>
      </div>
    </footer>
  );
}
