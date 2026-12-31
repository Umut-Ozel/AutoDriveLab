import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';
import { ArrowUpRight } from 'lucide-react';
import { i18n, isValidLocale } from '@/i18n/config';
import { getDictionary } from '@/i18n/get-dictionary';
import {
  getSimulationHref,
  SIMULATION_REGISTRY,
} from '@/lib/simulations';
import { getLocalizedText } from '@/types/vehicle';
import { SimulationIcon } from '@/components/simulator/SimulationIcon';

export async function generateMetadata({
  params,
}: {
  params: Promise<{ lang: string }>;
}): Promise<Metadata> {
  const { lang } = await params;
  const locale = isValidLocale(lang) ? lang : i18n.defaultLocale;
  const dict = await getDictionary(locale);

  return {
    title: dict.simulator.hub.title,
    description: dict.simulator.hub.subtitle,
  };
}

function getQueryParam(
  value: string | string[] | undefined
): string | undefined {
  if (Array.isArray(value)) return value[0];
  return value;
}

export default async function SimulationsHubPage({
  params,
  searchParams,
}: {
  params: Promise<{ lang: string }>;
  searchParams: Promise<{ vehicle?: string | string[] }>;
}) {
  const { lang } = await params;

  if (!isValidLocale(lang)) {
    notFound();
  }

  // Backward-compatibility: forward legacy `/simulator?vehicle=...` links to `/simulator/acceleration`
  const resolvedSearchParams = await searchParams;
  const legacyVehicle = getQueryParam(resolvedSearchParams.vehicle);
  if (legacyVehicle) {
    redirect(
      `/${lang}/simulator/acceleration?vehicle=${encodeURIComponent(legacyVehicle)}`
    );
  }

  const dict = await getDictionary(lang);
  const hubDict = dict.simulator.hub;

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 sm:py-14 lg:px-8">
      <div className="mb-10 border-b border-silver/15 pb-6">
        <p className="font-mono text-xs font-medium uppercase tracking-[0.2em] text-racing">
          {hubDict.eyebrow}
        </p>
        <h1 className="mt-2 text-3xl font-semibold tracking-tight text-white sm:text-4xl">
          {hubDict.title}
        </h1>
        <p className="mt-2 max-w-2xl text-sm text-silver">
          {hubDict.subtitle}
        </p>
      </div>

      <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
        {SIMULATION_REGISTRY.map((item) => {
          const isActive = item.status === 'active';
          const title = getLocalizedText(item.title, lang);
          const description = getLocalizedText(item.shortDescription, lang);
          const tag = getLocalizedText(item.tag, lang);

          if (isActive) {
            return (
              <Link
                key={item.id}
                href={getSimulationHref(item, lang)}
                className="group flex flex-col justify-between rounded-xl border border-silver/20 bg-anthracite p-6 transition-all duration-300 hover:-translate-y-0.5 hover:border-racing/60 hover:shadow-[0_0_28px_rgba(220,38,38,0.12)] motion-reduce:transition-none sm:p-7"
              >
                <div>
                  <div className="flex items-start justify-between gap-4">
                    <span className="flex h-11 w-11 items-center justify-center rounded-lg border border-racing/35 bg-racing/15 text-racing transition-colors group-hover:bg-racing group-hover:text-white">
                      <SimulationIcon icon={item.icon} className="h-5 w-5" />
                    </span>

                    <div className="flex items-center gap-2">
                      <span className="rounded border border-silver/20 bg-carbon px-2 py-0.5 font-mono text-[10px] uppercase tracking-wider text-silver">
                        {tag}
                      </span>
                      <span className="inline-flex items-center gap-1.5 rounded border border-emerald-500/35 bg-emerald-500/10 px-2 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-wider text-emerald-400">
                        <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
                        {hubDict.activeBadge}
                      </span>
                    </div>
                  </div>

                  <h2 className="mt-5 text-xl font-semibold tracking-tight text-white transition-colors group-hover:text-white">
                    {title}
                  </h2>
                  <p className="mt-2 text-sm leading-relaxed text-silver">
                    {description}
                  </p>
                </div>

                <div className="mt-6 flex items-center justify-between border-t border-silver/15 pt-4 font-mono text-xs font-medium text-white">
                  <span className="transition-colors group-hover:text-racing">
                    {hubDict.openModule}
                  </span>
                  <span className="flex h-8 w-8 items-center justify-center rounded-md border border-silver/20 bg-carbon text-silver transition-colors group-hover:border-racing/50 group-hover:text-white">
                    <ArrowUpRight className="h-4 w-4" />
                  </span>
                </div>
              </Link>
            );
          }

          return (
            <div
              key={item.id}
              aria-disabled="true"
              className="flex cursor-not-allowed flex-col justify-between rounded-xl border border-silver/10 bg-anthracite/55 p-6 opacity-70 sm:p-7"
            >
              <div>
                <div className="flex items-start justify-between gap-4">
                  <span className="flex h-11 w-11 items-center justify-center rounded-lg border border-silver/15 bg-carbon text-silver/70">
                    <SimulationIcon icon={item.icon} className="h-5 w-5" />
                  </span>

                  <div className="flex items-center gap-2">
                    <span className="rounded border border-silver/15 bg-carbon/80 px-2 py-0.5 font-mono text-[10px] uppercase tracking-wider text-silver/75">
                      {tag}
                    </span>
                    <span className="rounded border border-silver/20 bg-carbon px-2 py-0.5 font-mono text-[10px] font-medium uppercase tracking-wider text-silver">
                      {hubDict.comingSoonBadge}
                    </span>
                  </div>
                </div>

                <h2 className="mt-5 text-xl font-semibold tracking-tight text-white/80">
                  {title}
                </h2>
                <p className="mt-2 text-sm leading-relaxed text-silver/75">
                  {description}
                </p>
              </div>

              <div className="mt-6 flex items-center justify-between border-t border-silver/10 pt-4 font-mono text-xs text-silver/60">
                <span>{hubDict.comingSoonBadge}</span>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
