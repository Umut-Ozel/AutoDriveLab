import Image from 'next/image';
import Link from 'next/link';
import { ArrowUpRight } from 'lucide-react';
import type { Locale } from '@/i18n/config';
import type { Dictionary } from '@/i18n/get-dictionary';
import {
  getLocalizedText,
  getPrimaryVehicleImage,
  type VehicleWithBrand,
} from '@/types/vehicle';
import { Badge } from '@/components/ui/Badge';
import { StudioTelemetryPlaceholder } from '@/components/vehicle/StudioTelemetryPlaceholder';

interface VehicleCardProps {
  vehicle: VehicleWithBrand;
  locale: Locale;
  dict: Dictionary['card'];
}

export function VehicleCard({ vehicle, locale, dict }: VehicleCardProps) {
  const detailHref = `/${locale}/catalog/${vehicle.slug}`;
  const brandHref = `/${locale}/brands/${vehicle.brand.slug}`;
  const primaryImage = getPrimaryVehicleImage(vehicle);

  return (
    <article className="group flex flex-col overflow-hidden rounded-lg border border-silver/15 bg-anthracite transition-all duration-300 hover:-translate-y-0.5 hover:border-silver/35">
      {/* Vehicle Studio Visual */}
      <Link
        href={detailHref}
        className="relative aspect-[16/10] w-full overflow-hidden bg-carbon"
      >
        {primaryImage ? (
          <>
            <Image
              src={primaryImage}
              alt={`${vehicle.brand.name} ${vehicle.model} ${vehicle.trim}`}
              fill
              sizes="(max-width: 768px) 100vw, (max-width: 1200px) 50vw, 33vw"
              className="object-cover transition-transform duration-500 group-hover:scale-[1.03]"
            />
            <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-anthracite via-transparent to-transparent opacity-80" />
          </>
        ) : (
          <StudioTelemetryPlaceholder vehicle={vehicle} variant="card" />
        )}
        <div className="absolute left-3.5 top-3.5 flex items-center gap-2">
          <Badge>{vehicle.year}</Badge>
          <Badge>{vehicle.specs.drivetrain}</Badge>
        </div>
      </Link>

      {/* Header & Tagline */}
      <div className="flex flex-1 flex-col p-5">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <Link
              href={brandHref}
              className="inline-block font-mono text-[11px] font-medium uppercase tracking-[0.18em] text-silver transition-colors hover:text-white"
            >
              {vehicle.brand.name}
            </Link>
            <h3 className="mt-1 text-lg font-semibold tracking-tight text-white">
              <Link
                href={detailHref}
                className="transition-colors hover:text-white/90"
              >
                {vehicle.model}{' '}
                <span className="font-normal text-silver">{vehicle.trim}</span>
              </Link>
            </h3>
          </div>
          <Link
            href={detailHref}
            aria-label={`${vehicle.brand.name} ${vehicle.model}`}
            className="mt-1 flex h-9 w-9 shrink-0 items-center justify-center rounded border border-silver/15 bg-carbon text-silver transition-colors group-hover:border-silver/35 group-hover:text-white"
          >
            <ArrowUpRight className="h-4 w-4" />
          </Link>
        </div>

        <p className="mt-2.5 line-clamp-2 text-xs leading-relaxed text-silver">
          {getLocalizedText(vehicle.tagline, locale)}
        </p>

        {/* Cockpit Telemetry Row */}
        <Link
          href={detailHref}
          className="mt-5 grid grid-cols-3 divide-x divide-silver/15 rounded-md border border-silver/15 bg-carbon/70 py-3"
        >
          <div className="px-2 text-center sm:px-3">
            <p className="telemetry-num font-mono text-sm font-semibold text-white">
              {vehicle.horsepower}
            </p>
            <p className="mt-0.5 font-mono text-[10px] uppercase tracking-wider text-silver">
              {dict.hp}
            </p>
          </div>

          <div className="px-2 text-center sm:px-3">
            <p className="telemetry-num font-mono text-sm font-semibold text-white">
              {vehicle.torque_nm}
            </p>
            <p className="mt-0.5 font-mono text-[10px] uppercase tracking-wider text-silver">
              {dict.torque}
            </p>
          </div>

          <div className="px-2 text-center sm:px-3">
            <p className="telemetry-num font-mono text-sm font-semibold text-white">
              {vehicle.zero_to_hundred_sec.toFixed(1)}
              <span className="text-xs font-normal text-silver">
                {dict.seconds}
              </span>
            </p>
            <p className="mt-0.5 font-mono text-[10px] uppercase tracking-wider text-silver">
              {dict.zeroToHundred}
            </p>
          </div>
        </Link>
      </div>
    </article>
  );
}
