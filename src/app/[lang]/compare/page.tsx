import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { i18n, isValidLocale } from '@/i18n/config';
import { getDictionary } from '@/i18n/get-dictionary';
import { vehicleRepository } from '@/lib/repositories';
import { CompareClient } from '@/components/compare/CompareClient';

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
    title: `${dict.compare.title} — oto-proje`,
    description: dict.compare.subtitle,
  };
}

function getQueryParam(value: string | string[] | undefined): string | undefined {
  if (Array.isArray(value)) return value[0];
  return value;
}

export default async function ComparePage({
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
    return (
      <div className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
        <div className="rounded-xl border border-silver/15 bg-anthracite p-10 text-center">
          <p className="text-sm text-silver">{dict.compare.notEnoughVehicles}</p>
        </div>
      </div>
    );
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
      <div className="mb-8 border-b border-silver/15 pb-6">
        <p className="font-mono text-xs font-medium uppercase tracking-[0.2em] text-silver">
          {dict.compare.eyebrow}
        </p>
        <h1 className="mt-2 text-3xl font-semibold tracking-tight text-white sm:text-4xl">
          {dict.compare.title}
        </h1>
        <p className="mt-2 max-w-2xl text-sm text-silver">
          {dict.compare.subtitle}
        </p>
      </div>

      <CompareClient
        vehicles={vehicles}
        initialSlugA={initialSlugA}
        initialSlugB={initialSlugB}
        locale={lang}
        dict={dict.compare}
        detailDict={dict.detail}
      />
    </div>
  );
}
