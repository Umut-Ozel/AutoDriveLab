import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ArrowUpRight, Calendar, MapPin } from 'lucide-react';
import { i18n, isValidLocale } from '@/i18n/config';
import { getDictionary } from '@/i18n/get-dictionary';
import { vehicleRepository } from '@/lib/repositories';
import { getBrandHeritage } from '@/data/brand-heritage';
import { getLocalizedText } from '@/types/vehicle';
import { Badge } from '@/components/ui/Badge';

export const revalidate = 60;

export async function generateMetadata({
  params,
}: {
  params: Promise<{ lang: string }>;
}): Promise<Metadata> {
  const { lang } = await params;
  const locale = isValidLocale(lang) ? lang : i18n.defaultLocale;
  const dict = await getDictionary(locale);

  return {
    title: dict.brands.title,
    description: dict.brands.subtitle,
  };
}

export default async function BrandsPage({
  params,
}: {
  params: Promise<{ lang: string }>;
}) {
  const { lang } = await params;

  if (!isValidLocale(lang)) {
    notFound();
  }

  const [dict, brands, vehicles] = await Promise.all([
    getDictionary(lang),
    vehicleRepository.getBrands(),
    vehicleRepository.getVehicles(),
  ]);

  const vehicleCountByBrand = new Map<string, number>();
  for (const v of vehicles) {
    vehicleCountByBrand.set(
      v.brand.slug,
      (vehicleCountByBrand.get(v.brand.slug) ?? 0) + 1
    );
  }

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 sm:py-14 lg:px-8">
      <div className="mb-10 border-b border-silver/15 pb-6">
        <p className="font-mono text-xs font-medium uppercase tracking-[0.2em] text-silver">
          {dict.brands.eyebrow}
        </p>
        <h1 className="mt-2 text-3xl font-semibold tracking-tight text-white sm:text-4xl">
          {dict.brands.title}
        </h1>
        <p className="mt-2 max-w-2xl text-sm text-silver">
          {dict.brands.subtitle}
        </p>
      </div>

      <div className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
        {brands.map((brand) => {
          const heritage = getBrandHeritage(brand);
          const count = vehicleCountByBrand.get(brand.slug) ?? 0;

          return (
            <Link
              key={brand.id}
              href={`/${lang}/brands/${brand.slug}`}
              className="group flex flex-col justify-between rounded-xl border border-silver/15 bg-anthracite p-6 transition-all duration-300 hover:-translate-y-0.5 hover:border-silver/35"
            >
              <div>
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge>{getLocalizedText(brand.country, lang)}</Badge>
                      <Badge>{heritage.foundedYear}</Badge>
                    </div>
                    <h2 className="mt-4 text-2xl font-semibold tracking-tight text-white">
                      {brand.name}
                    </h2>
                  </div>

                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md border border-silver/15 bg-carbon text-silver transition-colors group-hover:border-silver/40 group-hover:text-white">
                    <ArrowUpRight className="h-4 w-4" />
                  </span>
                </div>

                <p className="mt-3 text-xs font-medium leading-relaxed text-white/90">
                  {getLocalizedText(heritage.motto, lang)}
                </p>
                <p className="mt-2 line-clamp-3 text-xs leading-relaxed text-silver">
                  {getLocalizedText(heritage.summary, lang)}
                </p>
              </div>

              <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-silver/15 pt-4 font-mono text-[11px] text-silver">
                <span className="inline-flex items-center gap-1.5">
                  <MapPin className="h-3.5 w-3.5 text-silver/80" />
                  {getLocalizedText(heritage.headquarters, lang)}
                </span>

                <span className="inline-flex items-center gap-1.5 text-white">
                  <Calendar className="h-3.5 w-3.5 text-racing" />
                  <span className="telemetry-num font-semibold">{count}</span>{' '}
                  <span className="text-silver">{dict.brands.modelsInCatalog}</span>
                </span>
              </div>
            </Link>
          );
        })}
      </div>
    </div>
  );
}
