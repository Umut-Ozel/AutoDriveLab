import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { Activity, ArrowLeft } from 'lucide-react';
import { i18n, isValidLocale } from '@/i18n/config';
import { getDictionary } from '@/i18n/get-dictionary';
import { vehicleRepository } from '@/lib/repositories';
import { DragSimulatorClient } from '@/components/simulator/DragSimulatorClient';

export const dynamic = 'force-dynamic';

export async function generateMetadata({
  params,
}: {
  params: Promise<{ lang: string }>;
}): Promise<Metadata> {
  const { lang } = await params;
  const locale = isValidLocale(lang) ? lang : i18n.defaultLocale;
  const dict = await getDictionary(locale);

  return {
    title: dict.simulator.dragPage.title,
    description: dict.simulator.dragPage.subtitle,
  };
}

function getQueryParam(
  value: string | string[] | undefined
): string | undefined {
  if (Array.isArray(value)) return value[0];
  return value;
}

export default async function DragSimulatorPage({
  params,
  searchParams,
}: {
  params: Promise<{ lang: string }>;
  searchParams: Promise<{ a?: string | string[]; b?: string | string[] }>;
}) {
  const { lang } = await params;

  if (!isValidLocale(lang)) {
    notFound();
  }

  const [dict, vehicles, resolvedSearchParams] = await Promise.all([
    getDictionary(lang),
    vehicleRepository.getVehicles(),
    searchParams,
  ]);

  if (vehicles.length < 2) {
    notFound();
  }

  const featured = vehicles.filter((v) => v.is_featured);
  const defaultPool = featured.length >= 2 ? featured : vehicles;
  const validSlugs = new Set(vehicles.map((v) => v.slug));

  const paramA = getQueryParam(resolvedSearchParams.a);
  const paramB = getQueryParam(resolvedSearchParams.b);

  const initialSlugA =
    paramA && validSlugs.has(paramA) ? paramA : defaultPool[0].slug;

  let initialSlugB: string;
  if (paramB && validSlugs.has(paramB)) {
    initialSlugB = paramB;
  } else {
    const fallbackB =
      defaultPool.find((v) => v.slug !== initialSlugA) ??
      vehicles.find((v) => v.slug !== initialSlugA) ??
      vehicles[1];
    initialSlugB = fallbackB.slug;
  }

  return (
    <div className="mx-auto w-full max-w-[1600px] px-4 py-6 sm:px-6 lg:flex lg:h-[calc(100dvh-65px)] lg:flex-col lg:overflow-hidden lg:py-3">
      {/* Compact Cockpit Header Bar (identical to /simulator/acceleration) */}
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2.5 border-b border-silver/15 pb-3 lg:mb-3 lg:shrink-0 lg:pb-2.5">
        <div className="flex min-w-0 flex-wrap items-center gap-3">
          <Link
            href={`/${lang}/simulator`}
            className="inline-flex items-center gap-1.5 rounded-md border border-silver/20 bg-anthracite px-3 py-1.5 font-mono text-[11px] font-medium tracking-wide text-white transition-colors hover:border-silver/40 hover:bg-anthracite/80"
          >
            <ArrowLeft className="h-3.5 w-3.5 text-silver" />
            {dict.simulator.backToHub}
          </Link>

          <h1 className="truncate text-lg font-semibold tracking-tight text-white sm:text-xl">
            {dict.simulator.dragPage.title}
          </h1>
        </div>

        <span className="hidden items-center gap-1.5 rounded border border-silver/20 bg-anthracite px-2.5 py-1 font-mono text-[10px] font-medium text-silver sm:inline-flex">
          <Activity className="h-3 w-3 text-racing" />
          {dict.simulator.physicsBadge}
        </span>
      </div>

      {/* Single-Screen Cockpit Workspace on lg+, Natural Vertical Flow on < lg */}
      <div className="lg:min-h-0 lg:flex-1">
        <DragSimulatorClient
          vehicles={vehicles}
          initialSlugA={initialSlugA}
          initialSlugB={initialSlugB}
          locale={lang}
          compareDict={dict.compare}
        />
      </div>
    </div>
  );
}
