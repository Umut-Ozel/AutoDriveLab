import type { Locale } from '@/i18n/config';
import type { Dictionary } from '@/i18n/get-dictionary';
import { getLocalizedText, type VehicleWithBrand } from '@/types/vehicle';

interface TechnicalSpecsGridProps {
  vehicle: VehicleWithBrand;
  locale: Locale;
  dict: Dictionary['detail'];
}

export function TechnicalSpecsGrid({
  vehicle,
  locale,
  dict,
}: TechnicalSpecsGridProps) {
  const { specs } = vehicle;

  const powertrainRows = [
    {
      label: dict.labels.engine,
      value: getLocalizedText(specs.engine, locale),
    },
    {
      label: dict.labels.displacement,
      value: specs.displacement_cc
        ? `${specs.displacement_cc.toLocaleString(locale === 'tr' ? 'tr-TR' : 'en-US')} cc`
        : dict.notApplicable,
    },
    {
      label: dict.labels.transmission,
      value: getLocalizedText(specs.transmission, locale),
    },
    {
      label: dict.labels.drivetrain,
      value: dict.drivetrains[specs.drivetrain],
    },
    {
      label: dict.labels.fuelType,
      value: dict.fuelTypes[specs.fuel_type],
    },
    {
      label: dict.labels.origin,
      value: getLocalizedText(vehicle.brand.country, locale),
    },
  ];

  const chassisRows = [
    {
      label: dict.labels.bodyType,
      value: dict.bodyTypes[vehicle.body_type],
    },
    {
      label: dict.labels.weight,
      value: `${specs.weight_kg.toLocaleString(locale === 'tr' ? 'tr-TR' : 'en-US')} kg`,
    },
    {
      label: dict.labels.length,
      value: `${specs.dimensions_mm.length.toLocaleString(locale === 'tr' ? 'tr-TR' : 'en-US')} mm`,
    },
    {
      label: dict.labels.width,
      value: `${specs.dimensions_mm.width.toLocaleString(locale === 'tr' ? 'tr-TR' : 'en-US')} mm`,
    },
    {
      label: dict.labels.height,
      value: `${specs.dimensions_mm.height.toLocaleString(locale === 'tr' ? 'tr-TR' : 'en-US')} mm`,
    },
    {
      label: dict.labels.wheelbase,
      value: `${specs.dimensions_mm.wheelbase.toLocaleString(locale === 'tr' ? 'tr-TR' : 'en-US')} mm`,
    },
  ];

  return (
    <section aria-label={dict.specsTitle} className="space-y-6">
      <div className="border-b border-silver/15 pb-4">
        <p className="font-mono text-xs uppercase tracking-[0.2em] text-silver">
          {dict.specsTitle}
        </p>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* Powertrain Panel */}
        <div className="rounded-lg border border-silver/15 bg-anthracite p-6">
          <h3 className="font-mono text-xs font-semibold uppercase tracking-[0.18em] text-white">
            {dict.powertrain}
          </h3>
          <dl className="mt-5 divide-y divide-silver/15">
            {powertrainRows.map((row) => (
              <div
                key={row.label}
                className="flex flex-col justify-between gap-1 py-3.5 sm:flex-row sm:items-center"
              >
                <dt className="text-xs text-silver">{row.label}</dt>
                <dd className="telemetry-num font-mono text-sm font-medium text-white sm:text-right">
                  {row.value}
                </dd>
              </div>
            ))}
          </dl>
        </div>

        {/* Chassis & Dimensions Panel */}
        <div className="rounded-lg border border-silver/15 bg-anthracite p-6">
          <h3 className="font-mono text-xs font-semibold uppercase tracking-[0.18em] text-white">
            {dict.chassis}
          </h3>
          <dl className="mt-5 divide-y divide-silver/15">
            {chassisRows.map((row) => (
              <div
                key={row.label}
                className="flex flex-col justify-between gap-1 py-3.5 sm:flex-row sm:items-center"
              >
                <dt className="text-xs text-silver">{row.label}</dt>
                <dd className="telemetry-num font-mono text-sm font-medium text-white sm:text-right">
                  {row.value}
                </dd>
              </div>
            ))}
          </dl>
        </div>
      </div>
    </section>
  );
}
