import Link from 'next/link';
import { ArrowRight } from 'lucide-react';
import type { Locale } from '@/i18n/config';
import type { Dictionary } from '@/i18n/get-dictionary';
import type { VehicleWithBrand } from '@/types/vehicle';
import { VehicleCard } from '@/components/catalog/VehicleCard';

interface FeaturedVehiclesProps {
  vehicles: VehicleWithBrand[];
  locale: Locale;
  dict: Dictionary['featured'];
  cardDict: Dictionary['card'];
}

export function FeaturedVehicles({
  vehicles,
  locale,
  dict,
  cardDict,
}: FeaturedVehiclesProps) {
  return (
    <section id="featured" className="mx-auto max-w-7xl px-4 py-20 sm:px-6 lg:px-8">
      <div className="flex flex-col justify-between gap-4 border-b border-silver/15 pb-6 sm:flex-row sm:items-end">
        <div>
          <p className="font-mono text-xs font-medium uppercase tracking-[0.2em] text-silver">
            {dict.eyebrow}
          </p>
          <h2 className="mt-2 text-2xl font-semibold tracking-tight text-white sm:text-3xl">
            {dict.title}
          </h2>
          <p className="mt-2 max-w-2xl text-sm text-silver">{dict.subtitle}</p>
        </div>

        <Link
          href={`/${locale}/catalog`}
          className="inline-flex items-center gap-2 font-mono text-xs font-medium uppercase tracking-wider text-white transition-colors hover:text-silver"
        >
          {dict.viewAll}
          <ArrowRight className="h-4 w-4" />
        </Link>
      </div>

      <div className="mt-10 grid grid-cols-1 gap-6 md:grid-cols-2">
        {vehicles.map((vehicle) => (
          <VehicleCard
            key={vehicle.id}
            vehicle={vehicle}
            locale={locale}
            dict={cardDict}
          />
        ))}
      </div>
    </section>
  );
}
