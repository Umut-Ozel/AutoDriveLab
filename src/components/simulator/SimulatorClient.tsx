'use client';

import { useEffect, useMemo, useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import {
  ArrowUpRight,
  ChevronDown,
  LineChart,
  RotateCcw,
  Sliders,
  Table2,
} from 'lucide-react';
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
import { StudioTelemetryPlaceholder } from '@/components/vehicle/StudioTelemetryPlaceholder';
import { SimulatorCharts } from './SimulatorCharts';

interface SimulatorClientProps {
  vehicles: VehicleWithBrand[];
  initialSlug: string;
  locale: Locale;
  dict: Dictionary['simulator'];
}

type NarrowDesktopPanel = 'chart' | 'table';

export function SimulatorClient({
  vehicles,
  initialSlug,
  locale,
  dict,
}: SimulatorClientProps) {
  const router = useRouter();
  const pathname = usePathname();
  const numLocale = locale === 'tr' ? 'tr-TR' : 'en-US';
  const hpUnit = locale === 'tr' ? 'BG' : 'HP';

  const [selectedSlug, setSelectedSlug] = useState(initialSlug);
  const [narrowPanel, setNarrowPanel] = useState<NarrowDesktopPanel>('chart');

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

  // 4-card single-row KPI bar: 0-100, 0-200 (+100-200 subtext), 400m (+trap), Top Speed
  const kpiCards = [
    {
      label: dict.metrics.zeroTo100,
      value: formatTime(liveResult.zeroTo100Sec),
      unit: liveResult.zeroTo100Sec !== null ? dict.units.sec : '',
      subtext: undefined as string | undefined,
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
      subtext:
        liveResult.hundredTo200Sec !== null
          ? `100–200: ${formatTime(liveResult.hundredTo200Sec)} ${dict.units.sec}`
          : undefined,
      delta: formatDelta(
        liveResult.zeroTo200Sec,
        factoryResult.zeroTo200Sec,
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
  const coverImage = getPrimaryVehicleImage(vehicle);

  const gearTableSection = (
    <section className="flex h-full min-h-0 flex-col overflow-hidden rounded-xl border border-silver/15 bg-anthracite">
      <div className="flex shrink-0 items-center justify-between gap-2 border-b border-silver/15 px-3.5 py-2.5">
        <h3 className="font-mono text-[11px] font-semibold uppercase tracking-[0.16em] text-white">
          {dict.gearTable.title}
        </h3>
        <span className="telemetry-num font-mono text-[10px] text-silver">
          {liveResult.gearTable.length}G · {liveResult.redlineRpm.toLocaleString(numLocale)} RPM
        </span>
      </div>

      <div className="gallery-scrollbar min-h-0 flex-1 overflow-auto">
        <table className="w-full min-w-[380px] text-left font-mono text-[11px]">
          <thead className="sticky top-0 z-10 bg-carbon/95 backdrop-blur-sm">
            <tr className="border-b border-silver/15 text-[9.5px] uppercase tracking-[0.12em] text-silver">
              <th className="px-2.5 py-2 font-medium">{dict.gearTable.gear}</th>
              <th className="px-2 py-2 font-medium">{dict.gearTable.ratio}</th>
              <th className="px-2 py-2 font-medium">{dict.gearTable.overall}</th>
              <th className="px-2 py-2 font-medium">{dict.gearTable.shiftSpeed}</th>
              <th className="px-2 py-2 font-medium">{dict.gearTable.redlineSpeed}</th>
              <th className="px-2.5 py-2 text-right font-medium">{dict.gearTable.rpmDrop}</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-silver/10">
            {liveResult.gearTable.map((row) => (
              <tr
                key={row.gear}
                className="transition-colors hover:bg-carbon/45"
              >
                <td className="px-2.5 py-2 font-semibold text-white">
                  G{row.gear}
                </td>
                <td className="telemetry-num px-2 py-2 text-silver">
                  {row.ratio.toFixed(2)}
                </td>
                <td className="telemetry-num px-2 py-2 text-silver">
                  {row.overallRatio.toFixed(2)}
                </td>
                <td className="telemetry-num px-2 py-2 font-medium text-white">
                  {row.shiftSpeedKmh !== null
                    ? `${row.shiftSpeedKmh} ${dict.units.kmh}`
                    : '—'}
                </td>
                <td className="telemetry-num px-2 py-2 text-silver">
                  {row.redlineSpeedKmh} {dict.units.kmh}
                </td>
                <td className="telemetry-num px-2.5 py-2 text-right text-silver">
                  {row.dropRpm !== null
                    ? row.dropRpm.toLocaleString(numLocale)
                    : '—'}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );

  return (
    <div className="flex flex-col gap-5 lg:grid lg:h-full lg:min-h-0 lg:grid-cols-[336px_minmax(0,1fr)] lg:gap-4 xl:grid-cols-[352px_minmax(0,1fr)]">
      {/* LEFT COLUMN: Fixed-Width Control Panel (independently scrollable if needed on lg+) */}
      <aside className="gallery-scrollbar flex flex-col gap-3.5 lg:min-h-0 lg:overflow-y-auto lg:pr-1">
        {/* Compact Vehicle Selector + Mini Preview Card */}
        <div className="rounded-xl border border-silver/15 bg-anthracite p-3.5">
          <div className="flex items-center justify-between gap-2">
            <label
              htmlFor="sim-vehicle-select"
              className="font-mono text-[10px] font-medium uppercase tracking-[0.18em] text-silver"
            >
              {dict.selectVehicle}
            </label>
            <Link
              href={`/${locale}/catalog/${vehicle.slug}`}
              className="inline-flex items-center gap-1 font-mono text-[10px] text-silver transition-colors hover:text-white"
            >
              {dict.inspectDetail}
              <ArrowUpRight className="h-3 w-3" />
            </Link>
          </div>

          <div className="relative mt-2">
            <select
              id="sim-vehicle-select"
              value={vehicle.slug}
              onChange={(e) => handleVehicleChange(e.target.value)}
              className="min-h-[38px] w-full appearance-none rounded-md border border-silver/20 bg-carbon py-1.5 pl-3 pr-8 text-xs font-medium text-white transition-colors focus:border-racing focus:outline-none sm:text-sm"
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
              className="pointer-events-none absolute right-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-silver"
              aria-hidden="true"
            />
          </div>

          {/* Compact Vehicle Summary Strip */}
          <div className="mt-3 flex items-center gap-3 rounded-lg border border-silver/15 bg-carbon/60 p-2">
            <div className="relative aspect-[16/10] w-24 shrink-0 overflow-hidden rounded border border-silver/15 bg-carbon">
              {coverImage ? (
                <Image
                  src={coverImage}
                  alt={`${vehicle.brand.name} ${vehicle.model} ${vehicle.trim}`}
                  fill
                  sizes="96px"
                  className="object-cover"
                />
              ) : (
                <StudioTelemetryPlaceholder vehicle={vehicle} variant="card" />
              )}
            </div>

            <div className="min-w-0 flex-1">
              <p className="truncate font-mono text-[10px] uppercase tracking-[0.14em] text-silver">
                {vehicle.brand.name}
              </p>
              <p className="truncate text-xs font-semibold text-white">
                {vehicle.model}{' '}
                <span className="font-normal text-silver">{vehicle.trim}</span>
              </p>
              <div className="telemetry-num mt-1.5 flex flex-wrap items-center gap-1.5 font-mono text-[10px]">
                <span className="rounded bg-anthracite px-1.5 py-0.5 font-semibold text-white">
                  {vehicle.horsepower} {hpUnit}
                </span>
                <span className="rounded bg-anthracite px-1.5 py-0.5 text-silver">
                  {vehicle.torque_nm} Nm
                </span>
                <span className="rounded bg-anthracite px-1.5 py-0.5 text-silver">
                  {factoryDefaults.massKg} {dict.units.kg}
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* Sandbox Engineering Controls */}
        <div className="flex flex-col rounded-xl border border-silver/15 bg-anthracite p-3.5">
          <div className="flex items-center justify-between gap-2 border-b border-silver/15 pb-2.5">
            <div className="flex items-center gap-1.5">
              <Sliders className="h-3.5 w-3.5 text-racing" />
              <h2 className="font-mono text-[11px] font-semibold uppercase tracking-[0.15em] text-white">
                {dict.controlsTitle}
              </h2>
            </div>

            <button
              type="button"
              onClick={handleReset}
              disabled={!isModified}
              title={dict.resetFactory}
              className={`inline-flex items-center gap-1 rounded px-2 py-1 font-mono text-[10px] font-medium transition-colors ${
                isModified
                  ? 'border border-racing bg-racing text-white hover:bg-racing-hover'
                  : 'cursor-not-allowed border border-silver/15 bg-carbon text-silver/45'
              }`}
            >
              <RotateCcw className="h-3 w-3" />
              <span className="hidden sm:inline">{dict.factoryLabel}</span>
            </button>
          </div>

          <div className="mt-3 space-y-2.5">
            {/* Slider 1: Final Drive */}
            <div className="space-y-1.5 rounded-lg border border-silver/15 bg-carbon/55 p-2.5">
              <div className="flex items-center justify-between gap-2">
                <label
                  htmlFor="slider-final-drive"
                  className="text-[11px] font-medium text-silver"
                >
                  {dict.sliders.finalDrive}
                </label>
                <span className="telemetry-num font-mono text-[11px] font-semibold text-white">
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
              <div className="flex justify-between font-mono text-[9.5px] text-silver/70">
                <span>80%</span>
                <span>
                  {dict.factoryLabel}: {factoryDefaults.profile.finalDrive.toFixed(2)}
                </span>
                <span>125%</span>
              </div>
            </div>

            {/* Slider 2: Weight / Ballast */}
            <div className="space-y-1.5 rounded-lg border border-silver/15 bg-carbon/55 p-2.5">
              <div className="flex items-center justify-between gap-2">
                <label
                  htmlFor="slider-weight"
                  className="text-[11px] font-medium text-silver"
                >
                  {dict.sliders.weight}
                </label>
                <span className="telemetry-num font-mono text-[11px] font-semibold text-white">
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
              <div className="flex justify-between font-mono text-[9.5px] text-silver/70">
                <span>-200 {dict.units.kg}</span>
                <span>
                  {dict.factoryLabel}: {factoryDefaults.massKg} {dict.units.kg}
                </span>
                <span>+300 {dict.units.kg}</span>
              </div>
            </div>

            {/* Slider 3: Shift RPM */}
            <div className="space-y-1.5 rounded-lg border border-silver/15 bg-carbon/55 p-2.5">
              <div className="flex items-center justify-between gap-2">
                <label
                  htmlFor="slider-shift-rpm"
                  className="text-[11px] font-medium text-silver"
                >
                  {dict.sliders.shiftRpm}
                </label>
                <span className="telemetry-num font-mono text-[11px] font-semibold text-white">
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
              <div className="flex justify-between font-mono text-[9.5px] text-silver/70">
                <span>{factoryDefaults.minShiftRpm}</span>
                <span>
                  {dict.factoryLabel}: {factoryDefaults.shiftRpm}
                </span>
                <span>{factoryDefaults.redlineRpm}</span>
              </div>
            </div>

            {/* Slider 4: Aerodynamic Drag Cd */}
            <div className="space-y-1.5 rounded-lg border border-silver/15 bg-carbon/55 p-2.5">
              <div className="flex items-center justify-between gap-2">
                <label
                  htmlFor="slider-cd"
                  className="text-[11px] font-medium text-silver"
                >
                  {dict.sliders.cd}
                </label>
                <span className="telemetry-num font-mono text-[11px] font-semibold text-white">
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
              <div className="flex justify-between font-mono text-[9.5px] text-silver/70">
                <span>0.20</span>
                <span>
                  {dict.factoryLabel}: {factoryDefaults.cd.toFixed(2)}
                </span>
                <span>0.48</span>
              </div>
            </div>
          </div>

          {/* Full Reset CTA at bottom of control panel */}
          <button
            type="button"
            onClick={handleReset}
            disabled={!isModified}
            className={`mt-3 inline-flex min-h-[36px] w-full items-center justify-center gap-1.5 rounded-md px-3 py-1.5 font-mono text-[11px] font-medium transition-colors ${
              isModified
                ? 'border border-racing bg-racing text-white hover:bg-racing-hover'
                : 'cursor-not-allowed border border-silver/15 bg-carbon text-silver/45'
            }`}
          >
            <RotateCcw className="h-3.5 w-3.5" />
            {dict.resetFactory}
          </button>
        </div>
      </aside>

      {/* RIGHT COLUMN: Live Telemetry Area (KPI Bar + Chart & Gear Table) */}
      <div className="flex min-w-0 flex-col gap-3 lg:h-full lg:min-h-0">
        {/* Top Strip: 4-Card Single-Row Compact KPI Bar */}
        <section
          aria-label="Key Performance Telemetry"
          className="grid shrink-0 grid-cols-2 gap-2.5 sm:grid-cols-4"
        >
          {kpiCards.map((card) => (
            <div
              key={card.label}
              className="flex flex-col justify-between rounded-xl border border-silver/15 bg-anthracite px-3.5 py-2.5"
            >
              <div className="flex items-center justify-between gap-1.5">
                <p className="truncate font-mono text-[9.5px] font-medium uppercase tracking-[0.14em] text-silver">
                  {card.label}
                </p>
                {card.delta && (
                  <span
                    className={`telemetry-num shrink-0 rounded px-1.5 py-0.5 font-mono text-[10px] font-semibold ${
                      card.delta.isImprovement
                        ? 'bg-emerald-500/15 text-emerald-400'
                        : 'bg-racing/20 text-red-400'
                    }`}
                  >
                    {card.delta.text}
                  </span>
                )}
              </div>

              <div className="mt-1.5 flex items-baseline gap-1">
                <span className="telemetry-num font-mono text-xl font-semibold text-white xl:text-2xl">
                  {card.value}
                </span>
                {card.unit && (
                  <span className="font-mono text-[11px] text-silver">
                    {card.unit}
                  </span>
                )}
              </div>

              {card.subtext && (
                <p className="telemetry-num mt-1 truncate font-mono text-[10px] text-silver/80">
                  {card.subtext}
                </p>
              )}
            </div>
          ))}
        </section>

        {/* Narrow Desktop Switcher (lg to xl only) to prevent cramping */}
        <div className="hidden shrink-0 items-center gap-1 self-start rounded-md border border-silver/20 bg-anthracite p-1 lg:inline-flex xl:hidden">
          <button
            type="button"
            onClick={() => setNarrowPanel('chart')}
            className={`inline-flex items-center gap-1.5 rounded px-3 py-1 font-mono text-[11px] font-medium transition-colors ${
              narrowPanel === 'chart'
                ? 'bg-racing text-white'
                : 'text-silver hover:text-white'
            }`}
          >
            <LineChart className="h-3.5 w-3.5" />
            {dict.charts.chartTab}
          </button>
          <button
            type="button"
            onClick={() => setNarrowPanel('table')}
            className={`inline-flex items-center gap-1.5 rounded px-3 py-1 font-mono text-[11px] font-medium transition-colors ${
              narrowPanel === 'table'
                ? 'bg-racing text-white'
                : 'text-silver hover:text-white'
            }`}
          >
            <Table2 className="h-3.5 w-3.5" />
            {dict.gearTable.title}
          </button>
        </div>

        {/* Main Telemetry Body:
            - < lg: stacked vertically (chart + table both visible)
            - lg..xl: single-click toggle between chart & table (zero cramping)
            - xl+: horizontal 58% / 42% split (chart left, gear table right) */}
        <div className="flex flex-col gap-4 lg:min-h-0 lg:flex-1 xl:grid xl:grid-cols-[minmax(0,58fr)_minmax(0,42fr)] xl:gap-3">
          <div
            className={`min-h-0 ${
              narrowPanel === 'chart' ? 'block' : 'block lg:hidden xl:block'
            } lg:h-full`}
          >
            <SimulatorCharts
              result={liveResult}
              locale={locale}
              dict={dict}
              compact
            />
          </div>

          <div
            className={`min-h-0 ${
              narrowPanel === 'table' ? 'block' : 'block lg:hidden xl:block'
            } lg:h-full`}
          >
            {gearTableSection}
          </div>
        </div>
      </div>
    </div>
  );
}
