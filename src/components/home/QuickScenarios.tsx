import Link from 'next/link';
import { ArrowUpRight, Flame, Flag, Wind } from 'lucide-react';
import type { Locale } from '@/i18n/config';
import type { Dictionary } from '@/i18n/get-dictionary';

interface QuickScenariosProps {
  locale: Locale;
  dict: Dictionary['home']['scenarios'];
  dragPairLabel: string;
  dragHref: string;
  brakeVehicleLabel: string;
  brakeHref: string;
  aeroVehicleLabel: string;
  aeroHref: string;
}

export function QuickScenarios({
  dict,
  dragPairLabel,
  dragHref,
  brakeVehicleLabel,
  brakeHref,
  aeroVehicleLabel,
  aeroHref,
}: QuickScenariosProps) {
  const scenarios = [
    {
      id: 'drag-duel',
      href: dragHref,
      icon: Flag,
      badgeClass: 'border-amber-400/35 bg-amber-400/10 text-amber-300',
      badge: dict.items.dragDuel.badge,
      title: dict.items.dragDuel.title,
      description: dict.items.dragDuel.description,
      meta: dragPairLabel,
    },
    {
      id: 'thermal-brake',
      href: brakeHref,
      icon: Flame,
      badgeClass: 'border-racing/40 bg-racing/15 text-red-400',
      badge: dict.items.thermalBrake.badge,
      title: dict.items.thermalBrake.title,
      description: dict.items.thermalBrake.description,
      meta: brakeVehicleLabel,
    },
    {
      id: 'headwind-vmax',
      href: aeroHref,
      icon: Wind,
      badgeClass: 'border-sky-400/35 bg-sky-400/10 text-sky-300',
      badge: dict.items.headwindVmax.badge,
      title: dict.items.headwindVmax.title,
      description: dict.items.headwindVmax.description,
      meta: aeroVehicleLabel,
    },
  ];

  return (
    <section className="border-y border-silver/15 bg-anthracite/35">
      <div className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
        <div className="mb-7">
          <p className="font-mono text-[11px] font-medium uppercase tracking-[0.2em] text-silver">
            {dict.eyebrow}
          </p>
          <h2 className="mt-1.5 text-2xl font-semibold tracking-tight text-white sm:text-3xl">
            {dict.title}
          </h2>
          <p className="mt-1.5 max-w-2xl text-sm text-silver">{dict.subtitle}</p>
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          {scenarios.map((item) => {
            const Icon = item.icon;
            return (
              <Link
                key={item.id}
                href={item.href}
                className="group flex flex-col justify-between rounded-xl border border-silver/15 bg-carbon/85 p-5 transition-colors hover:border-silver/40 hover:bg-anthracite"
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span
                      className={`inline-flex items-center gap-1.5 rounded border px-2 py-0.5 font-mono text-[10px] font-semibold tracking-wider ${item.badgeClass}`}
                    >
                      <Icon className="h-3 w-3" />
                      {item.badge}
                    </span>
                    <ArrowUpRight className="h-4 w-4 text-silver transition-transform duration-200 group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-white" />
                  </div>

                  <h3 className="mt-4 text-base font-semibold text-white">
                    {item.title}
                  </h3>
                  <p className="mt-1.5 text-xs leading-relaxed text-silver sm:text-sm">
                    {item.description}
                  </p>
                </div>

                <div className="mt-5 flex items-center justify-between gap-2 border-t border-silver/10 pt-3 font-mono text-[10.5px]">
                  <span className="truncate text-silver">{item.meta}</span>
                  <span className="shrink-0 font-semibold text-white group-hover:text-racing">
                    {dict.launchCta} →
                  </span>
                </div>
              </Link>
            );
          })}
        </div>
      </div>
    </section>
  );
}
