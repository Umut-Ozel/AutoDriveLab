import Image from 'next/image';
import Link from 'next/link';
import { ArrowRight } from 'lucide-react';
import type { Locale } from '@/i18n/config';
import type { Dictionary } from '@/i18n/get-dictionary';
import {
  getPrimaryVehicleImage,
  type VehicleWithBrand,
} from '@/types/vehicle';
import { StudioTelemetryPlaceholder } from '@/components/vehicle/StudioTelemetryPlaceholder';

interface FeaturedVehiclesProps {
  vehicles: VehicleWithBrand[];
  locale: Locale;
  dict: Dictionary['featured'];
  cardDict: Dictionary['card'];
  units: Dictionary['simulator']['units'];
}

export function FeaturedVehicles({
  vehicles,
  locale,
  dict,
  cardDict,
  units,
}: FeaturedVehiclesProps) {
  const numLocale = locale === 'tr' ? 'tr-TR' : 'en-US';
  const hpUnit = locale === 'tr' ? 'BG' : 'HP';

  return (
    <section
      id="featured"
      className="mx-auto max-w-7xl px-4 pb-16 pt-6 sm:px-6 lg:px-8 lg:pb-20"
    >
      <div className="flex flex-col justify-between gap-3 border-b border-silver/15 pb-5 sm:flex-row sm:items-end">
        <div>
          <p className="font-mono text-[11px] font-medium uppercase tracking-[0.2em] text-silver">
            {dict.eyebrow}
          </p>
          <h2 className="mt-1.5 text-2xl font-semibold tracking-tight text-white sm:text-3xl">
            {dict.title}
          </h2>
          <p className="mt-1.5 max-w-2xl text-sm text-silver">{dict.subtitle}</p>
        </div>

        <Link
          href={`/${locale}/catalog`}
          className="inline-flex shrink-0 items-center gap-1.5 font-mono text-xs font-medium uppercase tracking-wider text-white transition-colors hover:text-racing"
        >
          {dict.viewAll}
          <ArrowRight className="h-4 w-4" />
        </Link>
      </div>

      <div className="mt-7 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {vehicles.slice(0, 4).map((vehicle) => {
          const cover = getPrimaryVehicleImage(vehicle);
          const zeroTo100 = vehicle.zero_to_hundred_sec.toLocaleString(numLocale, {
            minimumFractionDigits: 1,
            maximumFractionDigits: 1,
          });
          return (
            <Link
              key={vehicle.id}
              href={`/${locale}/catalog/${vehicle.slug}`}
              className="group overflow-hidden rounded-xl border border-silver/15 bg-anthracite transition-colors hover:border-silver/40"
            >
              <div className="relative aspect-[16/10] w-full overflow-hidden border-b border-silver/15 bg-carbon">
                {cover ? (
                  <Image
                    src={cover}
                    alt={`${vehicle.brand.name} ${vehicle.model} ${vehicle.trim}`}
                    fill
                    sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 25vw"
                    className="object-cover transition-transform duration-300 group-hover:scale-105"
                  />
                ) : (
                  <StudioTelemetryPlaceholder vehicle={vehicle} variant="card" />
                )}
              </div>

              <div className="p-3.5">
                <p className="font-mono text-[9.5px] uppercase tracking-[0.16em] text-silver">
                  {vehicle.brand.name}
                </p>
                <h3 className="mt-0.5 truncate text-sm font-semibold text-white">
                  {vehicle.model}{' '}
                  <span className="font-normal text-silver">{vehicle.trim}</span>
                </h3>

                <div className="mt-3 grid grid-cols-2 gap-1.5 border-t border-silver/10 pt-2.5 font-mono text-[10.5px]">
                  <div className="rounded bg-carbon/70 px-2 py-1">
                    <span className="telemetry-num font-semibold text-white">
                      {vehicle.horsepower} {hpUnit}
                    </span>
                  </div>
                  <div className="rounded bg-carbon/70 px-2 py-1 text-right">
                    <span className="telemetry-num font-semibold text-white">
                      {zeroTo100} {cardDict.seconds}
                    </span>
                  </div>
                  <div className="rounded bg-carbon/70 px-2 py-1">
                    <span className="telemetry-num text-silver">
                      {vehicle.specs.top_speed_kmh} {units.kmh}
                    </span>
                  </div>
                  <div className="rounded bg-carbon/70 px-2 py-1 text-right">
                    <span className="telemetry-num text-silver">
                      {vehicle.specs.weight_kg} {units.kg}
                    </span>
                  </div>
                </div>
              </div>
            </Link>
          );
        })}
      </div>
    </section>
  );
}
