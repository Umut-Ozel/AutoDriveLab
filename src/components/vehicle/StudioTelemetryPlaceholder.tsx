import { Gauge } from 'lucide-react';
import type { VehicleWithBrand } from '@/types/vehicle';

interface StudioTelemetryPlaceholderProps {
  vehicle: Pick<
    VehicleWithBrand,
    'model' | 'trim' | 'year' | 'horsepower' | 'torque_nm' | 'zero_to_hundred_sec' | 'specs' | 'brand'
  >;
  variant?: 'card' | 'gallery';
}

export function StudioTelemetryPlaceholder({
  vehicle,
  variant = 'card',
}: StudioTelemetryPlaceholderProps) {
  const isGallery = variant === 'gallery';

  return (
    <div className="relative flex h-full w-full flex-col justify-between overflow-hidden bg-carbon bg-cockpit-grid p-4 sm:p-6">
      {/* Ambient cockpit red glow */}
      <div
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_78%_22%,rgba(220,38,38,0.16),rgba(11,11,13,0)_62%)]"
        aria-hidden="true"
      />

      {/* Top corner crosshair accents */}
      <div
        className="pointer-events-none absolute right-3.5 top-3.5 flex items-center gap-1.5 rounded border border-silver/15 bg-anthracite/85 px-2 py-0.5 backdrop-blur-sm"
        aria-hidden="true"
      >
        <span className="h-1.5 w-1.5 rounded-full bg-racing" />
        <span className="font-mono text-[9px] font-medium uppercase tracking-[0.18em] text-silver">
          STUDIO TELEMETRY
        </span>
      </div>

      {/* Spacer for top badges in card variant */}
      <div className="h-5" aria-hidden="true" />

      {/* Center Identity Block */}
      <div className="relative z-10 my-auto flex flex-col items-center text-center">
        <div
          className={`flex items-center justify-center rounded-lg border border-silver/15 bg-anthracite/90 ${
            isGallery ? 'h-12 w-12' : 'h-9 w-9'
          }`}
        >
          <Gauge
            className={`${isGallery ? 'h-6 w-6' : 'h-4 w-4'} text-racing`}
            strokeWidth={1.5}
          />
        </div>

        <p
          className={`mt-3 font-mono font-medium uppercase tracking-[0.22em] text-silver ${
            isGallery ? 'text-xs' : 'text-[10px]'
          }`}
        >
          {vehicle.brand.name}
        </p>

        <p
          className={`mt-1 max-w-[92%] truncate font-semibold tracking-tight text-white ${
            isGallery ? 'text-xl sm:text-2xl' : 'text-sm sm:text-base'
          }`}
        >
          {vehicle.model}{' '}
          <span className="font-normal text-silver">{vehicle.trim}</span>
        </p>

        {/* Technical summary pill strip */}
        <div
          className={`mt-3 flex flex-wrap items-center justify-center gap-x-2.5 gap-y-1 rounded-md border border-silver/15 bg-anthracite/80 px-3 py-1.5 font-mono text-silver backdrop-blur-sm ${
            isGallery ? 'text-xs' : 'text-[10px]'
          }`}
        >
          <span className="telemetry-num font-semibold text-white">
            {vehicle.horsepower} HP
          </span>
          <span className="text-silver/40">•</span>
          <span className="telemetry-num">{vehicle.torque_nm} Nm</span>
          <span className="text-silver/40">•</span>
          <span className="telemetry-num">
            {vehicle.zero_to_hundred_sec.toFixed(1)}s
          </span>
          {vehicle.specs?.drivetrain && (
            <>
              <span className="text-silver/40">•</span>
              <span className="text-racing">{vehicle.specs.drivetrain}</span>
            </>
          )}
        </div>
      </div>

      {/* Bottom subtle telemetry rule */}
      <div className="relative z-10 flex items-center justify-between border-t border-silver/10 pt-2 font-mono text-[9px] uppercase tracking-[0.18em] text-silver/65">
        <span className="telemetry-num">
          {vehicle.specs?.weight_kg ? `${vehicle.specs.weight_kg} KG` : vehicle.year}
        </span>
        <span className="telemetry-num">
          {vehicle.specs?.top_speed_kmh ? `${vehicle.specs.top_speed_kmh} KM/H` : 'ARCHIVED'}
        </span>
      </div>
    </div>
  );
}
