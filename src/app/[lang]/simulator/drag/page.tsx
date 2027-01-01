import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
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
  searchParams: Promise<{
    a?: string | string[];
    b?: string | string[];
    cva?: string | string[];
    cvb?: string | string[];
    dist?: string | string[];
  }>;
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
    paramA && (validSlugs.has(paramA) || paramA.startsWith('custom-'))
      ? paramA
      : defaultPool[0].slug;

  let initialSlugB: string;
  if (paramB && (validSlugs.has(paramB) || paramB.startsWith('custom-'))) {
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
      <DragSimulatorClient
        vehicles={vehicles}
        initialSlugA={initialSlugA}
        initialSlugB={initialSlugB}
        initialShareParams={{
          cva: getQueryParam(resolvedSearchParams.cva),
          cvb: getQueryParam(resolvedSearchParams.cvb),
          dist: getQueryParam(resolvedSearchParams.dist),
        }}
        locale={lang}
        compareDict={dict.compare}
        simulatorDict={dict.simulator}
      />
    </div>
  );
}
