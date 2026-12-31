import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ArrowLeft, Calendar, Flag, MapPin } from 'lucide-react';
import { i18n, isValidLocale } from '@/i18n/config';
import { getDictionary } from '@/i18n/get-dictionary';
import { vehicleRepository } from '@/lib/repositories';
import { getBrandHeritage } from '@/data/brand-heritage';
import { getLocalizedText } from '@/types/vehicle';
import { Badge } from '@/components/ui/Badge';
import { VehicleCard } from '@/components/catalog/VehicleCard';

export const revalidate = 60;

export async function generateStaticParams() {
  const brands = await vehicleRepository.getBrands();
  return i18n.locales.flatMap((lang) =>
    brands.map((brand) => ({
      lang,
      slug: brand.slug,
    }))
  );
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ lang: string; slug: string }>;
}): Promise<Metadata> {
  const { lang, slug } = await params;
  const locale = isValidLocale(lang) ? lang : i18n.defaultLocale;
  const brands = await vehicleRepository.getBrands();
  const brand = brands.find((b) => b.slug === slug);

  if (!brand) {
    return { title: { absolute: 'AutoDriveLab' } };
  }

  const heritage = getBrandHeritage(brand);
  return {
    title: `${brand.name} (${heritage.foundedYear})`,
    description: getLocalizedText(heritage.summary, locale),
  };
}

export default async function BrandDetailPage({
  params,
}: {
  params: Promise<{ lang: string; slug: string }>;
}) {
  const { lang, slug } = await params;

  if (!isValidLocale(lang)) {
    notFound();
  }

  const [dict, brands, brandVehicles] = await Promise.all([
    getDictionary(lang),
    vehicleRepository.getBrands(),
    vehicleRepository.getVehicles({ brandSlug: slug }),
  ]);

  const brand = brands.find((b) => b.slug === slug);

  if (!brand) {
    notFound();
  }

  const heritage = getBrandHeritage(brand);

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 sm:py-14 lg:px-8">
      {/* Back to Brands */}
      <Link
        href={`/${lang}/brands`}
        className="inline-flex min-h-[40px] items-center gap-2 rounded-md border border-silver/20 bg-anthracite px-4 py-2 font-mono text-xs font-medium tracking-wide text-white transition-colors hover:border-silver/40 hover:bg-anthracite/80"
      >
        <ArrowLeft className="h-4 w-4 text-silver" />
        {dict.brands.backToBrands}
      </Link>

      {/* Brand Hero & Heritage Overview */}
      <section className="mt-8 rounded-xl border border-silver/15 bg-anthracite p-6 sm:p-8 lg:p-10">
        <div className="flex flex-wrap items-center gap-2">
          <Badge>{getLocalizedText(brand.country, lang)}</Badge>
          <Badge>
            {dict.brands.founded}: {heritage.foundedYear}
          </Badge>
          <Badge>
            {brandVehicles.length} {dict.brands.modelsInCatalog}
          </Badge>
        </div>

        <h1 className="mt-5 text-3xl font-semibold tracking-tight text-white sm:text-5xl">
          {brand.name}
        </h1>

        <p className="mt-3 max-w-3xl text-base font-medium text-white/90 sm:text-lg">
          {getLocalizedText(heritage.motto, lang)}
        </p>

        <div className="mt-6 flex flex-wrap items-center gap-x-6 gap-y-2 border-y border-silver/15 py-4 font-mono text-xs text-silver">
          <span className="inline-flex items-center gap-2">
            <MapPin className="h-4 w-4 text-racing" />
            <span>
              {dict.brands.headquarters}:{' '}
              <strong className="font-medium text-white">
                {getLocalizedText(heritage.headquarters, lang)}
              </strong>
            </span>
          </span>

          <span className="inline-flex items-center gap-2">
            <Calendar className="h-4 w-4 text-racing" />
            <span>
              {dict.brands.founded}:{' '}
              <strong className="telemetry-num font-medium text-white">
                {heritage.foundedYear}
              </strong>
            </span>
          </span>
        </div>

        <div className="mt-6">
          <p className="font-mono text-[11px] font-medium uppercase tracking-[0.2em] text-silver">
            {dict.brands.historyTitle}
          </p>
          <p className="mt-3 max-w-4xl text-sm leading-relaxed text-silver sm:text-base">
            {getLocalizedText(heritage.history, lang)}
          </p>
        </div>
      </section>

      {/* Iconic Engineering Milestones */}
      {heritage.milestones.length > 0 && (
        <section className="mt-12" aria-label={dict.brands.milestonesTitle}>
          <div className="flex items-center gap-3 border-b border-silver/15 pb-4">
            <Flag className="h-4 w-4 text-racing" />
            <h2 className="font-mono text-xs font-semibold uppercase tracking-[0.2em] text-white">
              {dict.brands.milestonesTitle}
            </h2>
          </div>

          <div className="mt-6 grid grid-cols-1 gap-4 md:grid-cols-2">
            {heritage.milestones.map((milestone) => (
              <div
                key={milestone.year}
                className="relative overflow-hidden rounded-xl border border-silver/15 bg-anthracite p-5 sm:p-6"
              >
                <div className="flex items-center gap-3">
                  <span className="telemetry-num inline-flex items-center rounded bg-racing/15 px-2.5 py-1 font-mono text-xs font-semibold text-racing">
                    {milestone.year}
                  </span>
                  <div className="h-px flex-1 bg-silver/15" aria-hidden="true" />
                </div>

                <h3 className="mt-4 text-base font-semibold tracking-tight text-white">
                  {getLocalizedText(milestone.title, lang)}
                </h3>
                <p className="mt-2 text-xs leading-relaxed text-silver sm:text-sm">
                  {getLocalizedText(milestone.description, lang)}
                </p>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Brand Catalog Vehicles */}
      <section className="mt-12" aria-label={dict.brands.vehiclesTitle}>
        <div className="border-b border-silver/15 pb-4">
          <p className="font-mono text-xs font-semibold uppercase tracking-[0.2em] text-white">
            {dict.brands.vehiclesTitle} ({brandVehicles.length})
          </p>
        </div>

        {brandVehicles.length > 0 ? (
          <div className="mt-6 grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
            {brandVehicles.map((vehicle) => (
              <VehicleCard
                key={vehicle.id}
                vehicle={vehicle}
                locale={lang}
                dict={dict.card}
              />
            ))}
          </div>
        ) : (
          <div className="mt-6 rounded-xl border border-silver/15 bg-anthracite p-8 text-center">
            <p className="text-sm text-silver">{dict.brands.noVehicles}</p>
          </div>
        )}
      </section>
    </div>
  );
}
