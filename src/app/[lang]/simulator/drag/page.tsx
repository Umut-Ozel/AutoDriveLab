import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ArrowLeft } from 'lucide-react';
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
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 sm:py-14 lg:px-8">
      <div className="mb-6">
        <Link
          href={`/${lang}/simulator`}
          className="inline-flex items-center gap-2 rounded-md border border-silver/20 bg-anthracite px-3.5 py-2 font-mono text-xs font-medium tracking-wide text-white transition-colors hover:border-silver/40 hover:bg-anthracite/80"
        >
          <ArrowLeft className="h-3.5 w-3.5 text-silver" />
          {dict.simulator.backToHub}
        </Link>
      </div>

      <div className="mb-8 border-b border-silver/15 pb-6">
        <p className="font-mono text-xs font-medium uppercase tracking-[0.2em] text-racing">
          {dict.simulator.dragPage.eyebrow}
        </p>
        <h1 className="mt-2 text-3xl font-semibold tracking-tight text-white sm:text-4xl">
          {dict.simulator.dragPage.title}
        </h1>
        <p className="mt-2 max-w-2xl text-sm text-silver">
          {dict.simulator.dragPage.subtitle}
        </p>
      </div>

      <DragSimulatorClient
        vehicles={vehicles}
        initialSlugA={initialSlugA}
        initialSlugB={initialSlugB}
        locale={lang}
        compareDict={dict.compare}
      />
    </div>
  );
}
