import Link from 'next/link';
import { ArrowRight, Disc, Flag, Gauge, Wind } from 'lucide-react';
import type { Locale } from '@/i18n/config';
import type { Dictionary } from '@/i18n/get-dictionary';

interface SimulatorsShowcaseProps {
  locale: Locale;
  dict: Dictionary['home']['simulators'];
}

export function SimulatorsShowcase({ locale, dict }: SimulatorsShowcaseProps) {
  const modules = [
    {
      key: 'acceleration',
      href: `/${locale}/simulator/acceleration`,
      icon: Gauge,
      accent: 'text-racing border-racing/30 bg-racing/10',
      data: dict.items.acceleration,
    },
    {
      key: 'drag',
      href: `/${locale}/simulator/drag`,
      icon: Flag,
      accent: 'text-amber-400 border-amber-400/30 bg-amber-400/10',
      data: dict.items.drag,
    },
    {
      key: 'braking',
      href: `/${locale}/simulator/braking`,
      icon: Disc,
      accent: 'text-rose-400 border-rose-400/30 bg-rose-400/10',
      data: dict.items.braking,
    },
    {
      key: 'aero',
      href: `/${locale}/simulator/aero`,
      icon: Wind,
      accent: 'text-sky-400 border-sky-400/30 bg-sky-400/10',
      data: dict.items.aero,
    },
  ] as const;

  return (
    <section className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8 lg:py-16">
      <div className="border-b border-silver/15 pb-5">
        <p className="font-mono text-[11px] font-medium uppercase tracking-[0.2em] text-racing">
          {dict.eyebrow}
        </p>
        <h2 className="mt-1.5 text-2xl font-semibold tracking-tight text-white sm:text-3xl">
          {dict.title}
        </h2>
        <p className="mt-1.5 max-w-2xl text-sm text-silver">{dict.subtitle}</p>
      </div>

      <div className="mt-7 grid grid-cols-1 gap-4 md:grid-cols-2">
        {modules.map(({ key, href, icon: Icon, accent, data }) => (
          <Link
            key={key}
            href={href}
            className="group flex flex-col justify-between rounded-xl border border-silver/15 bg-anthracite p-5 transition-colors hover:border-racing/60 hover:bg-anthracite/90"
          >
            <div>
              <div className="flex items-start justify-between gap-3">
                <div
                  className={`inline-flex h-10 w-10 items-center justify-center rounded-lg border ${accent}`}
                >
                  <Icon className="h-5 w-5" />
                </div>
                <ArrowRight className="h-4 w-4 text-silver transition-transform duration-200 group-hover:translate-x-1 group-hover:text-white" />
              </div>

              <h3 className="mt-4 text-lg font-semibold text-white">
                {data.title}
              </h3>
              <p className="mt-1.5 text-sm leading-relaxed text-silver">
                {data.description}
              </p>
            </div>

            <div className="mt-5 flex flex-wrap items-center justify-between gap-2 border-t border-silver/10 pt-3.5">
              <div className="flex flex-wrap items-center gap-1.5">
                {data.tags.map((tag) => (
                  <span
                    key={tag}
                    className="rounded border border-silver/15 bg-carbon px-2 py-0.5 font-mono text-[10px] text-silver"
                  >
                    {tag}
                  </span>
                ))}
              </div>
              <span className="font-mono text-[10.5px] font-medium text-white group-hover:text-racing">
                {dict.launchCta} →
              </span>
            </div>
          </Link>
        ))}
      </div>
    </section>
  );
}
