'use client';

import { useEffect, useMemo, useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { ArrowUpRight, ChevronDown, RotateCcw, Sliders } from 'lucide-react';
import type { Locale } from '@/i18n/config';
import type { Dictionary } from '@/i18n/get-dictionary';
import {
  getPrimaryVehicleImage,
  type VehicleWithBrand,
} from '@/types/vehicle';
import {
  getFactoryDrivetrainProfile,
  runAccelerationSimulation,
} from '@/lib/engineering/simulation';
import { getEngineCurve } from '@/lib/engineering/dyno';
import { Badge } from '@/components/ui/Badge';
import { StudioTelemetryPlaceholder } from '@/components/vehicle/StudioTelemetryPlaceholder';
import { SimulatorCharts } from './SimulatorCharts';

interface SimulatorClientProps {
  vehicles: VehicleWithBrand[];
  initialSlug: string;
  locale: Locale;
  dict: Dictionary['simulator'];
}

export function SimulatorClient({
  vehicles,
  initialSlug,
  locale,
  dict,
}: SimulatorClientProps) {
  const router = useRouter();
  const pathname = usePathname();
  const numLocale = locale === 'tr' ? 'tr-TR' : 'en-US';

  const [selectedSlug, setSelectedSlug] = useState(initialSlug);

  useEffect(() => {
    setSelectedSlug(initialSlug);
  }, [initialSlug]);

  const vehicle = useMemo(
    () => vehicles.find((v) => v.slug === selectedSlug) ?? vehicles[0],
    [vehicles, selectedSlug]
  );

  // Factory defaults for the currently selected vehicle
  const factoryDefaults = useMemo(() => {
    const profile = getFactoryDrivetrainProfile(vehicle);
    const curve = getEngineCurve(vehicle);
    const shiftRpm = curve.redlineRpm;
    const minShiftRpm = Math.round((curve.redlineRpm * 0.65) / 100) * 100;

    return {
      profile,
      redlineRpm: curve.redlineRpm,
      minShiftRpm,
      massKg: vehicle.specs?.weight_kg ?? 1500,
      shiftRpm,
      cd: profile.cd,
    };
  }, [vehicle]);

  // Vehicle-keyed sandbox overrides so switching vehicles synchronously resets
  // sliders with zero stale-state frames from the previous vehicle.
  const [sliderOverrides, setSliderOverrides] = useState<{
    slug: string;
    finalDrivePct: number;
    ballastKg: number;
    shiftRpm: number;
    cd: number;
  } | null>(null);

  const activeOverrides =
    sliderOverrides && sliderOverrides.slug === vehicle.slug
      ? sliderOverrides
      : null;

  const finalDrivePct = activeOverrides?.finalDrivePct ?? 100;
  const ballastKg = activeOverrides?.ballastKg ?? 0;
  const shiftRpm = activeOverrides?.shiftRpm ?? factoryDefaults.shiftRpm;
  const cd = activeOverrides?.cd ?? factoryDefaults.cd;

  const updateSlider = (
    patch: Partial<{
      finalDrivePct: number;
      ballastKg: number;
      shiftRpm: number;
      cd: number;
    }>
  ) => {
    setSliderOverrides((prev) => {
      const base =
        prev && prev.slug === vehicle.slug
          ? prev
          : {
              slug: vehicle.slug,
              finalDrivePct: 100,
              ballastKg: 0,
              shiftRpm: factoryDefaults.shiftRpm,
              cd: factoryDefaults.cd,
            };
      return { ...base, ...patch };
    });
  };

  const isModified =
    finalDrivePct !== 100 ||
    ballastKg !== 0 ||
    shiftRpm !== factoryDefaults.shiftRpm ||
    Math.abs(cd - factoryDefaults.cd) > 0.001;

  const handleVehicleChange = (nextSlug: string) => {
    setSelectedSlug(nextSlug);
    setSliderOverrides(null);
    const params = new URLSearchParams();
    params.set('vehicle', nextSlug);
    router.replace(`${pathname}?${params.toString()}`, { scroll: false });
  };

  const handleReset = () => {
    setSliderOverrides(null);
  };

  // Factory Baseline Simulation
  const factoryResult = useMemo(
    () => runAccelerationSimulation(vehicle),
    [vehicle]
  );

  // Active (Live) Simulation
  const liveResult = useMemo(
    () =>
      isModified
        ? runAccelerationSimulation(vehicle, {
            finalDriveMultiplier: finalDrivePct / 100,
            massKg: factoryDefaults.massKg + ballastKg,
            shiftRpm,
            cd,
          })
        : factoryResult,
    [
      isModified,
      factoryResult,
      vehicle,
      finalDrivePct,
      factoryDefaults.massKg,
      ballastKg,
      shiftRpm,
      cd,
    ]
  );

  const formatTime = (val: number | null) =>
    val !== null
      ? val.toLocaleString(numLocale, {
          minimumFractionDigits: 2,
          maximumFractionDigits: 2,
        })
      : '—';

  const formatDelta = (
    live: number | null,
    base: number | null,
    unit: string,
    lowerIsBetter: boolean,
    decimals = 2
  ) => {
    if (!isModified || live === null || base === null) return null;
    const diff = live - base;
    const threshold = decimals === 0 ? 0.5 : 0.005;
    if (Math.abs(diff) < threshold) return null;

    const isImprovement = lowerIsBetter ? diff < 0 : diff > 0;
    const sign = diff > 0 ? '+' : '−';
    const text = `${sign}${Math.abs(diff).toLocaleString(numLocale, {
      minimumFractionDigits: decimals,
      maximumFractionDigits: decimals,
    })} ${unit}`;

    return { text, isImprovement };
  };

  const kpiCards = [
    {
      label: dict.metrics.zeroTo100,
      value: formatTime(liveResult.zeroTo100Sec),
      unit: liveResult.zeroTo100Sec !== null ? dict.units.sec : '',
      delta: formatDelta(
        liveResult.zeroTo100Sec,
        factoryResult.zeroTo100Sec,
        dict.units.sec,
        true,
        2
      ),
    },
    {
      label: dict.metrics.zeroTo200,
      value: formatTime(liveResult.zeroTo200Sec),
      unit: liveResult.zeroTo200Sec !== null ? dict.units.sec : '',
      delta: formatDelta(
        liveResult.zeroTo200Sec,
        factoryResult.zeroTo200Sec,
        dict.units.sec,
        true,
        2
      ),
    },
    {
      label: dict.metrics.hundredTo200,
      value: formatTime(liveResult.hundredTo200Sec),
      unit: liveResult.hundredTo200Sec !== null ? dict.units.sec : '',
      delta: formatDelta(
        liveResult.hundredTo200Sec,
        factoryResult.hundredTo200Sec,
        dict.units.sec,
        true,
        2
      ),
    },
    {
      label: dict.metrics.quarterMile,
      value: formatTime(liveResult.quarterMileSec),
      unit: liveResult.quarterMileSec !== null ? dict.units.sec : '',
      subtext:
        liveResult.quarterMileTrapKmh !== null
          ? `${dict.metrics.trapSpeed}: ${Math.round(liveResult.quarterMileTrapKmh)} ${dict.units.kmh}`
          : undefined,
      delta: formatDelta(
        liveResult.quarterMileSec,
        factoryResult.quarterMileSec,
        dict.units.sec,
        true,
        2
      ),
    },
    {
      label: dict.metrics.topSpeed,
      value: liveResult.theoreticalTopSpeedKmh.toLocaleString(numLocale),
      unit: dict.units.kmh,
      subtext:
        liveResult.topSpeedLimiter === 'redline'
          ? dict.metrics.redlineLimited
          : dict.metrics.aeroLimited,
      delta: formatDelta(
        liveResult.theoreticalTopSpeedKmh,
        factoryResult.theoreticalTopSpeedKmh,
        dict.units.kmh,
        false,
        0
      ),
    },
  ];

  const effectiveFinalDrive = liveResult.effectiveFinalDrive;
  const effectiveWeight = liveResult.effectiveMassKg;

  return (
    <div className="space-y-8">
      {/* Top Bar: Vehicle Selector + Compact Preview */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="flex flex-col justify-between rounded-xl border border-silver/15 bg-anthracite p-5 lg:col-span-5">
          <div>
            <div className="flex items-center justify-between gap-2">
              <label
                htmlFor="sim-vehicle-select"
                className="font-mono text-[11px] font-medium uppercase tracking-[0.18em] text-silver"
              >
                {dict.selectVehicle}
              </label>
              <Link
                href={`/${locale}/catalog/${vehicle.slug}`}
                className="inline-flex items-center gap-1 font-mono text-[11px] text-silver transition-colors hover:text-white"
              >
                {dict.inspectDetail}
                <ArrowUpRight className="h-3.5 w-3.5" />
              </Link>
            </div>

            <div className="relative mt-2.5">
              <select
                id="sim-vehicle-select"
                value={vehicle.slug}
                onChange={(e) => handleVehicleChange(e.target.value)}
                className="min-h-[44px] w-full appearance-none rounded-md border border-silver/20 bg-carbon py-2.5 pl-3.5 pr-9 text-sm font-medium text-white transition-colors focus:border-racing focus:outline-none"
              >
                {vehicles.map((item) => (
                  <option
                    key={item.id}
                    value={item.slug}
                    className="bg-carbon text-white"
                  >
                    {item.brand.name} {item.model} {item.trim} ({item.year})
                  </option>
                ))}
              </select>
              <ChevronDown
                className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-silver"
                aria-hidden="true"
              />
            </div>

            <div className="relative mt-4 aspect-[16/9] w-full overflow-hidden rounded-lg border border-silver/15 bg-carbon">
              {getPrimaryVehicleImage(vehicle) ? (
                <Image
                  src={getPrimaryVehicleImage(vehicle)!}
                  alt={`${vehicle.brand.name} ${vehicle.model} ${vehicle.trim}`}
                  fill
                  sizes="(max-width: 1024px) 100vw, 40vw"
                  className="object-cover"
                />
              ) : (
                <StudioTelemetryPlaceholder vehicle={vehicle} variant="card" />
              )}
              <div className="absolute left-2.5 top-2.5 flex flex-wrap gap-1.5">
                <Badge>{vehicle.horsepower} PS</Badge>
                <Badge>{vehicle.torque_nm} Nm</Badge>
                {vehicle.specs?.drivetrain && (
                  <Badge>{vehicle.specs.drivetrain}</Badge>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* Sandbox Engineering Controls */}
        <div className="rounded-xl border border-silver/15 bg-anthracite p-5 lg:col-span-7">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-silver/15 pb-4">
            <div className="flex items-center gap-2">
              <Sliders className="h-4 w-4 text-racing" />
              <h2 className="font-mono text-xs font-semibold uppercase tracking-[0.18em] text-white">
                {dict.controlsTitle}
              </h2>
            </div>

            <button
              type="button"
              onClick={handleReset}
              disabled={!isModified}
              className={`inline-flex min-h-[38px] items-center gap-1.5 rounded-md px-3 py-1.5 font-mono text-[11px] font-medium transition-colors ${
                isModified
                  ? 'border border-racing bg-racing text-white hover:bg-racing-hover'
                  : 'cursor-not-allowed border border-silver/15 bg-carbon text-silver/50'
              }`}
            >
              <RotateCcw className="h-3.5 w-3.5" />
              {dict.resetFactory}
            </button>
          </div>

          <div className="mt-5 grid grid-cols-1 gap-5 sm:grid-cols-2">
            {/* Slider 1: Final Drive */}
            <div className="space-y-2 rounded-lg border border-silver/15 bg-carbon/50 p-3.5">
              <div className="flex items-center justify-between gap-2">
                <label
                  htmlFor="slider-final-drive"
                  className="text-xs font-medium text-silver"
                >
                  {dict.sliders.finalDrive}
                </label>
                <span className="telemetry-num font-mono text-xs font-semibold text-white">
                  {effectiveFinalDrive.toFixed(2)}{' '}
                  <span className="text-silver">({finalDrivePct}%)</span>
                </span>
              </div>
              <input
                id="slider-final-drive"
                type="range"
                min={80}
                max={125}
                step={1}
                value={finalDrivePct}
                onChange={(e) =>
                  updateSlider({ finalDrivePct: Number(e.target.value) })
                }
                className="h-1.5 w-full cursor-pointer appearance-none rounded-lg bg-silver/25 accent-racing"
              />
              <div className="flex justify-between font-mono text-[10px] text-silver/70">
                <span>80%</span>
                <span>
                  {dict.factoryLabel}: {factoryDefaults.profile.finalDrive.toFixed(2)}
                </span>
                <span>125%</span>
              </div>
            </div>

            {/* Slider 2: Weight / Ballast */}
            <div className="space-y-2 rounded-lg border border-silver/15 bg-carbon/50 p-3.5">
              <div className="flex items-center justify-between gap-2">
                <label
                  htmlFor="slider-weight"
                  className="text-xs font-medium text-silver"
                >
                  {dict.sliders.weight}
                </label>
                <span className="telemetry-num font-mono text-xs font-semibold text-white">
                  {effectiveWeight.toLocaleString(numLocale)} {dict.units.kg}
                  {ballastKg !== 0 && (
                    <span className="ml-1 text-silver">
                      ({ballastKg > 0 ? `+${ballastKg}` : ballastKg})
                    </span>
                  )}
                </span>
              </div>
              <input
                id="slider-weight"
                type="range"
                min={-200}
                max={300}
                step={10}
                value={ballastKg}
                onChange={(e) =>
                  updateSlider({ ballastKg: Number(e.target.value) })
                }
                className="h-1.5 w-full cursor-pointer appearance-none rounded-lg bg-silver/25 accent-racing"
              />
              <div className="flex justify-between font-mono text-[10px] text-silver/70">
                <span>-200 {dict.units.kg}</span>
                <span>
                  {dict.factoryLabel}: {factoryDefaults.massKg} {dict.units.kg}
                </span>
                <span>+300 {dict.units.kg}</span>
              </div>
            </div>

            {/* Slider 3: Shift RPM */}
            <div className="space-y-2 rounded-lg border border-silver/15 bg-carbon/50 p-3.5">
              <div className="flex items-center justify-between gap-2">
                <label
                  htmlFor="slider-shift-rpm"
                  className="text-xs font-medium text-silver"
                >
                  {dict.sliders.shiftRpm}
                </label>
                <span className="telemetry-num font-mono text-xs font-semibold text-white">
                  {shiftRpm.toLocaleString(numLocale)} RPM
                </span>
              </div>
              <input
                id="slider-shift-rpm"
                type="range"
                min={factoryDefaults.minShiftRpm}
                max={factoryDefaults.redlineRpm}
                step={100}
                value={shiftRpm}
                onChange={(e) =>
                  updateSlider({ shiftRpm: Number(e.target.value) })
                }
                className="h-1.5 w-full cursor-pointer appearance-none rounded-lg bg-silver/25 accent-racing"
              />
              <div className="flex justify-between font-mono text-[10px] text-silver/70">
                <span>{factoryDefaults.minShiftRpm}</span>
                <span>
                  {dict.factoryLabel}: {factoryDefaults.shiftRpm}
                </span>
                <span>{factoryDefaults.redlineRpm}</span>
              </div>
            </div>

            {/* Slider 4: Aerodynamic Drag Cd */}
            <div className="space-y-2 rounded-lg border border-silver/15 bg-carbon/50 p-3.5">
              <div className="flex items-center justify-between gap-2">
                <label
                  htmlFor="slider-cd"
                  className="text-xs font-medium text-silver"
                >
                  {dict.sliders.cd}
                </label>
                <span className="telemetry-num font-mono text-xs font-semibold text-white">
                  {cd.toFixed(2)}
                </span>
              </div>
              <input
                id="slider-cd"
                type="range"
                min={0.2}
                max={0.48}
                step={0.01}
                value={cd}
                onChange={(e) => updateSlider({ cd: Number(e.target.value) })}
                className="h-1.5 w-full cursor-pointer appearance-none rounded-lg bg-silver/25 accent-racing"
              />
              <div className="flex justify-between font-mono text-[10px] text-silver/70">
                <span>0.20</span>
                <span>
                  {dict.factoryLabel}: {factoryDefaults.cd.toFixed(2)}
                </span>
                <span>0.48</span>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Telemetry KPI Strip with Factory Delta Badges */}
      <section className="grid grid-cols-2 gap-3.5 sm:grid-cols-3 lg:grid-cols-5">
        {kpiCards.map((card) => (
          <div
            key={card.label}
            className="flex flex-col justify-between rounded-xl border border-silver/15 bg-anthracite p-4"
          >
            <p className="font-mono text-[10px] font-medium uppercase tracking-[0.16em] text-silver">
              {card.label}
            </p>

            <div className="mt-2.5 flex flex-wrap items-baseline gap-1.5">
              <span className="telemetry-num font-mono text-2xl font-semibold text-white">
                {card.value}
              </span>
              {card.unit && (
                <span className="font-mono text-xs text-silver">
                  {card.unit}
                </span>
              )}
            </div>

            <div className="mt-2 flex min-h-[20px] flex-wrap items-center gap-2">
              {card.delta && (
                <span
                  className={`telemetry-num rounded px-1.5 py-0.5 font-mono text-[11px] font-semibold ${
                    card.delta.isImprovement
                      ? 'bg-emerald-500/15 text-emerald-400'
                      : 'bg-racing/20 text-red-400'
                  }`}
                >
                  {card.delta.text}
                </span>
              )}
              {card.subtext && (
                <span className="font-mono text-[10px] text-silver/80">
                  {card.subtext}
                </span>
              )}
            </div>
          </div>
        ))}
      </section>

      {/* Interactive SVG Charts */}
      <SimulatorCharts result={liveResult} locale={locale} dict={dict} />

      {/* Compact Gear Ratio Table */}
      <section className="overflow-hidden rounded-xl border border-silver/15 bg-anthracite">
        <div className="border-b border-silver/15 px-5 py-4">
          <h3 className="font-mono text-xs font-semibold uppercase tracking-[0.18em] text-white">
            {dict.gearTable.title}
          </h3>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[460px] text-left font-mono text-xs">
            <thead>
              <tr className="border-b border-silver/15 bg-carbon/60 text-[10px] uppercase tracking-[0.15em] text-silver">
                <th className="px-4 py-3 font-medium">{dict.gearTable.gear}</th>
                <th className="px-4 py-3 font-medium">{dict.gearTable.ratio}</th>
                <th className="px-4 py-3 font-medium">
                  {dict.gearTable.overall}
                </th>
                <th className="px-4 py-3 font-medium">
                  {dict.gearTable.shiftSpeed}
                </th>
                <th className="px-4 py-3 font-medium">
                  {dict.gearTable.redlineSpeed}
                </th>
                <th className="px-4 py-3 font-medium">
                  {dict.gearTable.rpmDrop}
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-silver/10">
              {liveResult.gearTable.map((row) => (
                <tr
                  key={row.gear}
                  className="transition-colors hover:bg-carbon/40"
                >
                  <td className="px-4 py-3 font-semibold text-white">
                    G{row.gear}
                  </td>
                  <td className="telemetry-num px-4 py-3 text-silver">
                    {row.ratio.toFixed(2)}:1
                  </td>
                  <td className="telemetry-num px-4 py-3 text-silver">
                    {row.overallRatio.toFixed(2)}:1
                  </td>
                  <td className="telemetry-num px-4 py-3 text-white">
                    {row.shiftSpeedKmh !== null
                      ? `${row.shiftSpeedKmh} ${dict.units.kmh}`
                      : '—'}
                  </td>
                  <td className="telemetry-num px-4 py-3 text-silver">
                    {row.redlineSpeedKmh} {dict.units.kmh}
                  </td>
                  <td className="telemetry-num px-4 py-3 text-silver">
                    {row.dropRpm !== null
                      ? `${row.dropRpm.toLocaleString(numLocale)} RPM`
                      : '—'}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
