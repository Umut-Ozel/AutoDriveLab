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

interface VehicleCardProps {
  vehicle: VehicleWithBrand;
  locale: Locale;
  dict: Dictionary['card'];
}

export function VehicleCard({ vehicle, locale, dict }: VehicleCardProps) {
  return (
    <Link
      href={`/${locale}/catalog/${vehicle.slug}`}
      className="group flex flex-col overflow-hidden rounded-lg border border-silver/15 bg-anthracite transition-all duration-300 hover:-translate-y-0.5 hover:border-silver/35"
    >
      {/* Vehicle Studio Visual */}
      <div className="relative aspect-[16/10] w-full overflow-hidden bg-carbon">
        <Image
          src={getPrimaryVehicleImage(vehicle)}
          alt={`${vehicle.brand.name} ${vehicle.model} ${vehicle.trim}`}
          fill
          sizes="(max-width: 768px) 100vw, (max-width: 1200px) 50vw, 33vw"
          className="object-cover transition-transform duration-500 group-hover:scale-[1.03]"
        />
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-anthracite via-transparent to-transparent opacity-80" />
        <div className="absolute left-3.5 top-3.5 flex items-center gap-2">
          <Badge>{vehicle.year}</Badge>
          <Badge>{vehicle.specs.drivetrain}</Badge>
        </div>
      </div>

      {/* Header & Tagline */}
      <div className="flex flex-1 flex-col p-5">
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="font-mono text-[11px] font-medium uppercase tracking-[0.18em] text-silver">
              {vehicle.brand.name}
            </p>
            <h3 className="mt-1 text-lg font-semibold tracking-tight text-white">
              {vehicle.model}{' '}
              <span className="font-normal text-silver">{vehicle.trim}</span>
            </h3>
          </div>
          <span className="mt-1 flex h-8 w-8 shrink-0 items-center justify-center rounded border border-silver/15 bg-carbon text-silver transition-colors group-hover:border-silver/35 group-hover:text-white">
            <ArrowUpRight className="h-4 w-4" />
          </span>
        </div>

        <p className="mt-2.5 line-clamp-2 text-xs leading-relaxed text-silver">
          {getLocalizedText(vehicle.tagline, locale)}
        </p>

        {/* Cockpit Telemetry Row */}
        <div className="mt-5 grid grid-cols-3 divide-x divide-silver/15 rounded-md border border-silver/15 bg-carbon/70 py-3">
          <div className="px-3 text-center">
            <p className="telemetry-num font-mono text-sm font-semibold text-white">
              {vehicle.horsepower}
            </p>
            <p className="mt-0.5 font-mono text-[10px] uppercase tracking-wider text-silver">
              {dict.hp}
            </p>
          </div>

          <div className="px-3 text-center">
            <p className="telemetry-num font-mono text-sm font-semibold text-white">
              {vehicle.torque_nm}
            </p>
            <p className="mt-0.5 font-mono text-[10px] uppercase tracking-wider text-silver">
              {dict.torque}
            </p>
          </div>

          <div className="px-3 text-center">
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
        </div>
      </div>
    </Link>
  );
}
