import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { i18n, isValidLocale } from '@/i18n/config';
import { getDictionary } from '@/i18n/get-dictionary';
import { vehicleRepository } from '@/lib/repositories';
import { CatalogClient } from '@/components/catalog/CatalogClient';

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
    title: dict.catalog.title,
    description: dict.catalog.subtitle,
  };
}

export default async function CatalogPage({
  params,
}: {
  params: Promise<{ lang: string }>;
}) {
  const { lang } = await params;

  if (!isValidLocale(lang)) {
    notFound();
  }

  const [dict, vehicles, brands] = await Promise.all([
    getDictionary(lang),
    vehicleRepository.getVehicles(),
    vehicleRepository.getBrands(),
  ]);

  return (
    <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 sm:py-16 lg:px-8">
      <div className="mb-10 border-b border-silver/15 pb-6">
        <p className="font-mono text-xs font-medium uppercase tracking-[0.2em] text-silver">
          {dict.catalog.eyebrow}
        </p>
        <h1 className="mt-2 text-3xl font-semibold tracking-tight text-white sm:text-4xl">
          {dict.catalog.title}
        </h1>
        <p className="mt-2 max-w-2xl text-sm text-silver">
          {dict.catalog.subtitle}
        </p>
      </div>

      <CatalogClient
        vehicles={vehicles}
        brands={brands}
        locale={lang}
        dict={dict.catalog}
        cardDict={dict.card}
      />
    </div>
  );
}
