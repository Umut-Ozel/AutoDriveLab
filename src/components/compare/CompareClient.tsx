'use client';

import { useEffect, useMemo, useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { ArrowLeftRight, ArrowUpRight, ChevronDown, Trophy } from 'lucide-react';
import type { Locale } from '@/i18n/config';
import type { Dictionary } from '@/i18n/get-dictionary';
import {
  getLocalizedText,
  getPrimaryVehicleImage,
  type VehicleWithBrand,
} from '@/types/vehicle';
import {
  compareNumericMetric,
  extractVehicleMetrics,
  formatMetricNumber,
  formatSignedDelta,
  type MetricDirection,
} from '@/lib/compare-metrics';
import { Badge } from '@/components/ui/Badge';
import { StudioTelemetryPlaceholder } from '@/components/vehicle/StudioTelemetryPlaceholder';
import { SimulationLab } from './simulation-lab/SimulationLab';

interface CompareClientProps {
  vehicles: VehicleWithBrand[];
  initialSlugA: string;
  initialSlugB: string;
  locale: Locale;
  dict: Dictionary['compare'];
  detailDict: Dictionary['detail'];
}

interface NumericMetricRowConfig {
  id: string;
  label: string;
  valueA: number | null;
  valueB: number | null;
  unit: string;
  direction: MetricDirection;
  decimals?: number;
}

interface TextMetricRowConfig {
  id: string;
  label: string;
  valueA: string;
  valueB: string;
}

export function CompareClient({
  vehicles,
  initialSlugA,
  initialSlugB,
  locale,
  dict,
  detailDict,
}: CompareClientProps) {
  const router = useRouter();
  const pathname = usePathname();

  const [slugA, setSlugA] = useState(initialSlugA);
  const [slugB, setSlugB] = useState(initialSlugB);

  useEffect(() => {
    setSlugA(initialSlugA);
    setSlugB(initialSlugB);
  }, [initialSlugA, initialSlugB]);

  const vehicleMap = useMemo(
    () => new Map(vehicles.map((v) => [v.slug, v])),
    [vehicles]
  );

  const vehicleA = vehicleMap.get(slugA) ?? vehicles[0];
  const vehicleB = vehicleMap.get(slugB) ?? vehicles[1] ?? vehicles[0];

  const syncUrl = (nextA: string, nextB: string) => {
    const params = new URLSearchParams();
    params.set('a', nextA);
    params.set('b', nextB);
    router.replace(`${pathname}?${params.toString()}`, { scroll: false });
  };

  const handleChangeA = (nextSlug: string) => {
    setSlugA(nextSlug);
    syncUrl(nextSlug, slugB);
  };

  const handleChangeB = (nextSlug: string) => {
    setSlugB(nextSlug);
    syncUrl(slugA, nextSlug);
  };

  const handleSwap = () => {
    const nextA = vehicleB.slug;
    const nextB = vehicleA.slug;
    setSlugA(nextA);
    setSlugB(nextB);
    syncUrl(nextA, nextB);
  };

  const metricsA = useMemo(() => extractVehicleMetrics(vehicleA), [vehicleA]);
  const metricsB = useMemo(() => extractVehicleMetrics(vehicleB), [vehicleB]);

  const identityRows: TextMetricRowConfig[] = [
    {
      id: 'brandModel',
      label: dict.metrics.brandModel,
      valueA: `${vehicleA.brand.name} ${vehicleA.model} ${vehicleA.trim}`,
      valueB: `${vehicleB.brand.name} ${vehicleB.model} ${vehicleB.trim}`,
    },
    {
      id: 'year',
      label: dict.metrics.year,
      valueA: vehicleA.year ? String(vehicleA.year) : '—',
      valueB: vehicleB.year ? String(vehicleB.year) : '—',
    },
    {
      id: 'bodyType',
      label: dict.metrics.bodyType,
      valueA: detailDict.bodyTypes[vehicleA.body_type] ?? '—',
      valueB: detailDict.bodyTypes[vehicleB.body_type] ?? '—',
    },
    {
      id: 'engine',
      label: dict.metrics.engine,
      valueA: vehicleA.specs?.engine
        ? getLocalizedText(vehicleA.specs.engine, locale)
        : '—',
      valueB: vehicleB.specs?.engine
        ? getLocalizedText(vehicleB.specs.engine, locale)
        : '—',
    },
    {
      id: 'transmission',
      label: dict.metrics.transmission,
      valueA: vehicleA.specs?.transmission
        ? getLocalizedText(vehicleA.specs.transmission, locale)
        : '—',
      valueB: vehicleB.specs?.transmission
        ? getLocalizedText(vehicleB.specs.transmission, locale)
        : '—',
    },
    {
      id: 'drivetrain',
      label: dict.metrics.drivetrain,
      valueA: vehicleA.specs?.drivetrain
        ? detailDict.drivetrains[vehicleA.specs.drivetrain]
        : '—',
      valueB: vehicleB.specs?.drivetrain
        ? detailDict.drivetrains[vehicleB.specs.drivetrain]
        : '—',
    },
    {
      id: 'fuelType',
      label: dict.metrics.fuelType,
      valueA: vehicleA.specs?.fuel_type
        ? detailDict.fuelTypes[vehicleA.specs.fuel_type]
        : '—',
      valueB: vehicleB.specs?.fuel_type
        ? detailDict.fuelTypes[vehicleB.specs.fuel_type]
        : '—',
    },
  ];

  const performanceRows: NumericMetricRowConfig[] = [
    {
      id: 'horsepower',
      label: dict.metrics.horsepower,
      valueA: metricsA.horsepower,
      valueB: metricsB.horsepower,
      unit: dict.units.hp,
      direction: 'higher',
      decimals: 0,
    },
    {
      id: 'torque',
      label: dict.metrics.torque,
      valueA: metricsA.torqueNm,
      valueB: metricsB.torqueNm,
      unit: dict.units.nm,
      direction: 'higher',
      decimals: 0,
    },
    {
      id: 'zeroToHundred',
      label: dict.metrics.zeroToHundred,
      valueA: metricsA.zeroToHundredSec,
      valueB: metricsB.zeroToHundredSec,
      unit: dict.units.sec,
      direction: 'lower',
      decimals: 1,
    },
    {
      id: 'topSpeed',
      label: dict.metrics.topSpeed,
      valueA: metricsA.topSpeedKmh,
      valueB: metricsB.topSpeedKmh,
      unit: dict.units.kmh,
      direction: 'higher',
      decimals: 0,
    },
    {
      id: 'weight',
      label: dict.metrics.weight,
      valueA: metricsA.weightKg,
      valueB: metricsB.weightKg,
      unit: dict.units.kg,
      direction: 'lower',
      decimals: 0,
    },
  ];

  const engineeringRows: NumericMetricRowConfig[] = [
    {
      id: 'powerToWeight',
      label: dict.metrics.powerToWeight,
      valueA: metricsA.powerToWeight,
      valueB: metricsB.powerToWeight,
      unit: dict.units.hpPerTon,
      direction: 'higher',
      decimals: 0,
    },
    {
      id: 'weightToPower',
      label: dict.metrics.weightToPower,
      valueA: metricsA.weightToPower,
      valueB: metricsB.weightToPower,
      unit: dict.units.kgPerHp,
      direction: 'lower',
      decimals: 2,
    },
    {
      id: 'torqueToWeight',
      label: dict.metrics.torqueToWeight,
      valueA: metricsA.torqueToWeight,
      valueB: metricsB.torqueToWeight,
      unit: dict.units.nmPerTon,
      direction: 'higher',
      decimals: 0,
    },
  ];

  return (
    <div className="space-y-10">
      {/* VS Selector Header */}
      <section
        aria-label={dict.title}
        className="grid grid-cols-1 items-stretch gap-4 md:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] md:items-center md:gap-5"
      >
        <VehicleSelectorCard
          accent="a"
          slotLabel={dict.vehicleA}
          vehicle={vehicleA}
          vehicles={vehicles}
          locale={locale}
          inspectLabel={dict.inspectDetail}
          onChange={handleChangeA}
        />

        {/* Centered VS + Swap Control */}
        <div className="flex flex-row items-center justify-center gap-3 py-1 md:flex-col">
          <span className="font-mono text-xs font-semibold uppercase tracking-[0.25em] text-silver">
            VS
          </span>
          <button
            type="button"
            onClick={handleSwap}
            aria-label={dict.swap}
            title={dict.swap}
            className="inline-flex items-center gap-2 rounded-md border border-racing bg-racing px-3.5 py-2 font-mono text-xs font-medium text-white shadow-[0_0_20px_rgba(220,38,38,0.22)] transition-transform duration-200 hover:bg-racing-hover active:scale-95 motion-reduce:transition-none focus:outline-none focus-visible:ring-2 focus-visible:ring-racing focus-visible:ring-offset-2 focus-visible:ring-offset-carbon md:h-11 md:w-11 md:justify-center md:rounded-full md:p-0"
          >
            <ArrowLeftRight className="h-4 w-4 shrink-0" />
            <span className="md:hidden">{dict.swap}</span>
          </button>
        </div>

        <VehicleSelectorCard
          accent="b"
          slotLabel={dict.vehicleB}
          vehicle={vehicleB}
          vehicles={vehicles}
          locale={locale}
          inspectLabel={dict.inspectDetail}
          onChange={handleChangeB}
        />
      </section>

      {/* Modular Simulation Lab (Drag Strip + Acceleration & Dyno Telemetry) */}
      <SimulationLab
        vehicleA={vehicleA}
        vehicleB={vehicleB}
        locale={locale}
        dict={dict}
      />

      {/* Section 1: Performance & Weight (Numeric Bars) */}
      <section aria-label={dict.sections.performance} className="space-y-4">
        <SectionHeader title={dict.sections.performance} />
        <div className="divide-y divide-silver/15 overflow-hidden rounded-xl border border-silver/15 bg-anthracite">
          {performanceRows.map((row) => (
            <NumericComparisonRow
              key={row.id}
              row={row}
              locale={locale}
              dict={dict}
            />
          ))}
        </div>
      </section>

      {/* Section 2: Derived Engineering Metrics */}
      <section aria-label={dict.sections.engineering} className="space-y-4">
        <SectionHeader title={dict.sections.engineering} />
        <div className="divide-y divide-silver/15 overflow-hidden rounded-xl border border-silver/15 bg-anthracite">
          {engineeringRows.map((row) => (
            <NumericComparisonRow
              key={row.id}
              row={row}
              locale={locale}
              dict={dict}
            />
          ))}
        </div>
      </section>

      {/* Section 3: Identity & Powertrain */}
      <section aria-label={dict.sections.identity} className="space-y-4">
        <SectionHeader title={dict.sections.identity} />
        <div className="divide-y divide-silver/15 overflow-hidden rounded-xl border border-silver/15 bg-anthracite">
          {identityRows.map((row) => (
            <div
              key={row.id}
              className="grid grid-cols-1 gap-2 px-4 py-4 sm:px-6 md:grid-cols-[minmax(0,1fr)_190px_minmax(0,1fr)] md:items-center md:gap-6"
            >
              {/* Mobile label */}
              <p className="font-mono text-[11px] uppercase tracking-[0.16em] text-silver md:hidden">
                {row.label}
              </p>

              {/* Mobile 2-col values / Desktop split */}
              <div className="grid grid-cols-2 gap-3 md:contents">
                <p className="min-w-0 break-words text-xs font-medium text-white sm:text-sm md:text-right">
                  {row.valueA}
                </p>

                <p className="hidden text-center font-mono text-[11px] uppercase tracking-[0.16em] text-silver md:block">
                  {row.label}
                </p>

                <p className="min-w-0 break-words text-right text-xs font-medium text-white sm:text-sm md:text-left">
                  {row.valueB}
                </p>
              </div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}

function SectionHeader({ title }: { title: string }) {
  return (
    <div className="flex items-center gap-3 border-b border-silver/15 pb-3">
      <span className="h-2 w-2 rounded-full bg-racing" aria-hidden="true" />
      <h2 className="font-mono text-xs font-semibold uppercase tracking-[0.2em] text-white">
        {title}
      </h2>
    </div>
  );
}

interface VehicleSelectorCardProps {
  accent: 'a' | 'b';
  slotLabel: string;
  vehicle: VehicleWithBrand;
  vehicles: VehicleWithBrand[];
  locale: Locale;
  inspectLabel: string;
  onChange: (slug: string) => void;
}

function VehicleSelectorCard({
  accent,
  slotLabel,
  vehicle,
  vehicles,
  locale,
  inspectLabel,
  onChange,
}: VehicleSelectorCardProps) {
  const isRed = accent === 'a';

  return (
    <div className="flex min-w-0 flex-col overflow-hidden rounded-xl border border-silver/15 bg-anthracite">
      {/* Dropdown Selector Bar */}
      <div className="border-b border-silver/15 bg-carbon/60 p-3.5 sm:p-4">
        <div className="mb-1.5 flex items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1.5 font-mono text-[10px] font-medium uppercase tracking-[0.2em] text-silver">
            <span
              className={`h-2 w-2 rounded-full ${isRed ? 'bg-racing' : 'bg-sky-400'}`}
              aria-hidden="true"
            />
            {slotLabel}
          </span>
          <Link
            href={`/${locale}/catalog/${vehicle.slug}`}
            className="inline-flex items-center gap-1 font-mono text-[11px] text-silver transition-colors hover:text-white"
          >
            {inspectLabel}
            <ArrowUpRight className="h-3.5 w-3.5" />
          </Link>
        </div>

        <div className="relative">
          <select
            aria-label={slotLabel}
            value={vehicle.slug}
            onChange={(e) => onChange(e.target.value)}
            className={`w-full appearance-none rounded-md border border-silver/20 bg-carbon py-2.5 pl-3 pr-9 text-sm font-medium text-white transition-colors focus:outline-none ${
              isRed ? 'focus:border-racing' : 'focus:border-sky-400'
            }`}
          >
            {vehicles.map((item) => (
              <option key={item.id} value={item.slug} className="bg-carbon text-white">
                {item.brand.name} {item.model} {item.trim} ({item.year})
              </option>
            ))}
          </select>
          <ChevronDown
            className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-silver"
            aria-hidden="true"
          />
        </div>
      </div>

      {/* Cover Image */}
      <Link
        key={vehicle.slug}
        href={`/${locale}/catalog/${vehicle.slug}`}
        className="animate-telemetry-in group relative aspect-[16/10] w-full overflow-hidden bg-carbon"
      >
        {getPrimaryVehicleImage(vehicle) ? (
          <>
            <Image
              src={getPrimaryVehicleImage(vehicle)!}
              alt={`${vehicle.brand.name} ${vehicle.model} ${vehicle.trim}`}
              fill
              sizes="(max-width: 768px) 100vw, 45vw"
              className="object-cover transition-transform duration-500 group-hover:scale-[1.03]"
            />
            <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-anthracite via-transparent to-transparent opacity-80" />
          </>
        ) : (
          <StudioTelemetryPlaceholder vehicle={vehicle} variant="card" />
        )}
        <div className="absolute left-3 top-3 flex items-center gap-1.5">
          <Badge>{vehicle.year}</Badge>
          {vehicle.specs?.drivetrain && <Badge>{vehicle.specs.drivetrain}</Badge>}
        </div>
      </Link>

      {/* Summary Footer */}
      <div className="p-4">
        <p className="font-mono text-[11px] uppercase tracking-[0.18em] text-silver">
          {vehicle.brand.name}
        </p>
        <h3 className="mt-0.5 truncate text-base font-semibold text-white sm:text-lg">
          {vehicle.model}{' '}
          <span className="font-normal text-silver">{vehicle.trim}</span>
        </h3>
      </div>
    </div>
  );
}

interface NumericComparisonRowProps {
  row: NumericMetricRowConfig;
  locale: Locale;
  dict: Dictionary['compare'];
}

function NumericComparisonRow({
  row,
  locale,
  dict,
}: NumericComparisonRowProps) {
  const decimals = row.decimals ?? 0;
  const comparison = compareNumericMetric(
    row.valueA,
    row.valueB,
    row.direction,
    decimals
  );

  const formattedA = formatMetricNumber(row.valueA, locale, decimals);
  const formattedB = formatMetricNumber(row.valueB, locale, decimals);
  const deltaText = formatSignedDelta(
    comparison.signedAdvantage,
    row.unit,
    locale,
    decimals
  );

  const aWins = comparison.winner === 'a';
  const bWins = comparison.winner === 'b';
  const isTie = comparison.winner === 'tie';

  const directionHint =
    row.direction === 'higher' ? dict.higherBetter : dict.lowerBetter;

  return (
    <div className="px-4 py-4 sm:px-6 sm:py-5">
      {/* Mobile Header: Metric Label + Delta/Tie */}
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2 md:hidden">
        <div>
          <p className="font-mono text-xs font-medium uppercase tracking-[0.14em] text-white">
            {row.label}
          </p>
          <p className="text-[11px] text-silver/80">{directionHint}</p>
        </div>

        {isTie ? (
          <span className="rounded border border-silver/20 bg-carbon px-2 py-0.5 font-mono text-[11px] text-silver">
            {dict.tie}
          </span>
        ) : deltaText ? (
          <span className="telemetry-num rounded border border-racing/40 bg-racing/15 px-2 py-0.5 font-mono text-[11px] font-medium text-white">
            {deltaText}
          </span>
        ) : null}
      </div>

      {/* Responsive Grid: 2 cols on mobile, 3 symmetric cols on desktop */}
      <div className="grid grid-cols-2 items-center gap-3 md:grid-cols-[minmax(0,1fr)_210px_minmax(0,1fr)] md:gap-6">
        {/* Side A */}
        <div className="min-w-0 space-y-2">
          <div className="flex items-baseline justify-between gap-1.5 md:justify-end">
            {aWins && (
              <span className="inline-flex items-center gap-1 rounded bg-racing/15 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-racing">
                <Trophy className="h-3 w-3" />
                {deltaText && <span className="hidden md:inline">{deltaText}</span>}
              </span>
            )}
            <p
              className={`telemetry-num font-mono text-sm font-semibold sm:text-base ${
                aWins ? 'text-white' : 'text-silver'
              }`}
            >
              {formattedA}
              {row.valueA !== null && (
                <span className="ml-1 text-xs font-normal text-silver">
                  {row.unit}
                </span>
              )}
            </p>
          </div>

          {/* Progress Bar A (fills right-to-left on desktop for symmetric VS feel) */}
          <div className="flex h-2 w-full overflow-hidden rounded-full bg-carbon md:justify-end">
            <div
              className={`h-full rounded-full transition-[width,background-color] duration-500 ease-out motion-reduce:transition-none ${
                aWins
                  ? 'bg-racing shadow-[0_0_10px_rgba(220,38,38,0.45)]'
                  : isTie
                    ? 'bg-silver/50'
                    : 'bg-silver/30'
              }`}
              style={{ width: `${comparison.percentA}%` }}
            />
          </div>
        </div>

        {/* Center Label (Desktop only) */}
        <div className="hidden flex-col items-center text-center md:flex">
          <p className="font-mono text-xs font-medium uppercase tracking-[0.14em] text-white">
            {row.label}
          </p>
          <p className="mt-0.5 text-[11px] text-silver/75">{directionHint}</p>
          {isTie && (
            <span className="mt-1.5 rounded border border-silver/20 bg-carbon px-2 py-0.5 font-mono text-[10px] uppercase tracking-wider text-silver">
              {dict.tie}
            </span>
          )}
        </div>

        {/* Side B */}
        <div className="min-w-0 space-y-2">
          <div className="flex items-baseline justify-between gap-1.5 md:justify-start">
            <p
              className={`telemetry-num font-mono text-sm font-semibold sm:text-base ${
                bWins ? 'text-white' : 'text-silver'
              }`}
            >
              {formattedB}
              {row.valueB !== null && (
                <span className="ml-1 text-xs font-normal text-silver">
                  {row.unit}
                </span>
              )}
            </p>
            {bWins && (
              <span className="inline-flex items-center gap-1 rounded bg-sky-400/15 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-sky-300">
                <Trophy className="h-3 w-3" />
                {deltaText && <span className="hidden md:inline">{deltaText}</span>}
              </span>
            )}
          </div>

          {/* Progress Bar B */}
          <div className="flex h-2 w-full overflow-hidden rounded-full bg-carbon">
            <div
              className={`h-full rounded-full transition-[width,background-color] duration-500 ease-out motion-reduce:transition-none ${
                bWins
                  ? 'bg-sky-400 shadow-[0_0_10px_rgba(56,189,248,0.45)]'
                  : isTie
                    ? 'bg-silver/50'
                    : 'bg-silver/30'
              }`}
              style={{ width: `${comparison.percentB}%` }}
            />
          </div>
        </div>
      </div>
    </div>
  );
}
