'use client';

import { useEffect, useMemo, useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import {
  AlertTriangle,
  ArrowUpRight,
  ChevronDown,
  Gauge,
  LineChart,
  Pencil,
  RotateCcw,
  Sliders,
} from 'lucide-react';
import type { Locale } from '@/i18n/config';
import type { Dictionary } from '@/i18n/get-dictionary';
import {
  getPrimaryVehicleImage,
  type VehicleWithBrand,
} from '@/types/vehicle';
import {
  computeReferenceStops,
  getDefaultBrakingInputs,
  getFactoryBrakeType,
  getSurfaceMuPresetsForVehicle,
  runBrakingSimulation,
  type BrakeSystemType,
  type BrakingInputs,
  type SurfacePreset,
} from '@/lib/physics/braking';
import {
  decodeCustomDraft,
  encodeCustomDraft,
  useCustomVehicles,
  type CustomVehicleDraft,
} from '@/lib/custom-vehicles';
import { slugifyFilenamePart } from '@/lib/telemetry-card';
import { StudioTelemetryPlaceholder } from '@/components/vehicle/StudioTelemetryPlaceholder';
import { BrakingCharts } from './BrakingCharts';
import { BrakingAssumptionsButton } from './BrakingAssumptionsButton';
import { SimulatorCockpitHeader } from './SimulatorCockpitHeader';
import { ShareTelemetryMenu } from './ShareTelemetryMenu';
import { CustomVehicleModal } from './CustomVehicleModal';
import { CustomVehicleThumbnail } from './CustomVehicleThumbnail';
import { InlineDeleteConfirm } from './InlineDeleteConfirm';
import { VehicleSelectOptions } from './VehicleSelectOptions';

interface BrakingShareParams {
  cv?: string;
  spd?: string;
  mu?: string;
  bt?: string;
  stops?: string;
  react?: string;
}

interface BrakingClientProps {
  vehicles: VehicleWithBrand[];
  initialSlug: string;
  initialShareParams?: BrakingShareParams;
  locale: Locale;
  dict: Dictionary['simulator'];
}

type NarrowDesktopPanel = 'chart' | 'dynamics';

const SPEED_PRESETS = [100, 200, 300] as const;

function parseNum(raw: string | undefined): number | null {
  if (!raw) return null;
  const n = Number(raw);
  return Number.isFinite(n) ? n : null;
}

export function BrakingClient({
  vehicles: catalogVehicles,
  initialSlug,
  initialShareParams,
  locale,
  dict,
}: BrakingClientProps) {
  const bDict = dict.braking;
  const router = useRouter();
  const pathname = usePathname();
  const numLocale = locale === 'tr' ? 'tr-TR' : 'en-US';
  const hpUnit = locale === 'tr' ? 'BG' : 'HP';

  const urlSharedDraft = useMemo(
    () => decodeCustomDraft(initialShareParams?.cv),
    [initialShareParams?.cv]
  );

  const {
    savedDrafts,
    mergedDrafts,
    customVehicles,
    allVehicles,
    upsertDraft,
    deleteDraft,
  } = useCustomVehicles(
    catalogVehicles,
    useMemo(() => (urlSharedDraft ? [urlSharedDraft] : []), [urlSharedDraft])
  );

  const [selectedSlug, setSelectedSlug] = useState(
    urlSharedDraft ? `custom-${urlSharedDraft.id}` : initialSlug
  );
  const [narrowPanel, setNarrowPanel] = useState<NarrowDesktopPanel>('chart');
  const [customModalOpen, setCustomModalOpen] = useState(false);
  const [editingDraft, setEditingDraft] = useState<CustomVehicleDraft | null>(null);

  useEffect(() => {
    if (!urlSharedDraft) {
      setSelectedSlug(initialSlug);
    }
  }, [initialSlug, urlSharedDraft]);

  const vehicle = useMemo(
    () => allVehicles.find((v) => v.slug === selectedSlug) ?? allVehicles[0],
    [allVehicles, selectedSlug]
  );

  const activeCustomDraft = useMemo(
    () =>
      vehicle.isCustom
        ? mergedDrafts.find((d) => `custom-${d.id}` === vehicle.slug) ?? null
        : null,
    [vehicle, mergedDrafts]
  );

  const defaults = useMemo(() => getDefaultBrakingInputs(vehicle), [vehicle]);
  const surfacePresets = useMemo(
    () => getSurfaceMuPresetsForVehicle(vehicle),
    [vehicle]
  );
  const factoryBrakeType = useMemo(
    () => getFactoryBrakeType(vehicle),
    [vehicle]
  );

  const [overrides, setOverrides] = useState<
    ({ slug: string } & BrakingInputs) | null
  >(() => {
    const spd = parseNum(initialShareParams?.spd);
    const mu = parseNum(initialShareParams?.mu);
    const bt =
      initialShareParams?.bt === 'steel' || initialShareParams?.bt === 'ccb'
        ? initialShareParams.bt
        : null;
    const stops = parseNum(initialShareParams?.stops);
    const react = parseNum(initialShareParams?.react);
    if (spd === null && mu === null && bt === null && stops === null && react === null) {
      return null;
    }
    return {
      slug: vehicle.slug,
      initialSpeedKmh: spd ?? defaults.initialSpeedKmh,
      surfaceMu: mu ?? defaults.surfaceMu,
      brakeType: bt ?? defaults.brakeType,
      consecutiveStops: stops ?? defaults.consecutiveStops,
      reactionTimeSec: react ?? defaults.reactionTimeSec,
    };
  });

  const activeInputs: BrakingInputs = useMemo(() => {
    if (overrides && overrides.slug === vehicle.slug) {
      return {
        initialSpeedKmh: overrides.initialSpeedKmh,
        surfaceMu: overrides.surfaceMu,
        brakeType: overrides.brakeType,
        consecutiveStops: overrides.consecutiveStops,
        reactionTimeSec: overrides.reactionTimeSec,
      };
    }
    return defaults;
  }, [overrides, vehicle.slug, defaults]);

  const updateInput = (patch: Partial<BrakingInputs>) => {
    setOverrides((prev) => {
      const base: BrakingInputs =
        prev && prev.slug === vehicle.slug
          ? {
              initialSpeedKmh: prev.initialSpeedKmh,
              surfaceMu: prev.surfaceMu,
              brakeType: prev.brakeType,
              consecutiveStops: prev.consecutiveStops,
              reactionTimeSec: prev.reactionTimeSec,
            }
          : defaults;
      return { slug: vehicle.slug, ...base, ...patch };
    });
  };

  const isModified =
    activeInputs.initialSpeedKmh !== defaults.initialSpeedKmh ||
    Math.abs(activeInputs.surfaceMu - defaults.surfaceMu) > 0.005 ||
    activeInputs.brakeType !== defaults.brakeType ||
    activeInputs.consecutiveStops !== defaults.consecutiveStops ||
    activeInputs.reactionTimeSec > 0.001;

  const speedBaseline = useMemo(
    () =>
      runBrakingSimulation(vehicle, {
        ...defaults,
        initialSpeedKmh: activeInputs.initialSpeedKmh,
      }),
    [vehicle, defaults, activeInputs.initialSpeedKmh]
  );

  const liveResult = useMemo(
    () => runBrakingSimulation(vehicle, activeInputs),
    [vehicle, activeInputs]
  );

  const referenceStops = useMemo(
    () => computeReferenceStops(vehicle, activeInputs),
    [vehicle, activeInputs]
  );

  const handleVehicleChange = (nextSlug: string) => {
    setSelectedSlug(nextSlug);
    setOverrides(null);
    const params = new URLSearchParams();
    params.set('vehicle', nextSlug);
    router.replace(`${pathname}?${params.toString()}`, { scroll: false });
  };

  const handleReset = () => setOverrides(null);

  const handleSaveCustom = (draft: CustomVehicleDraft) => {
    const created = upsertDraft(draft);
    setSelectedSlug(created.slug);
    setOverrides(null);
  };

  const handleDeleteCustom = (id: string) => {
    deleteDraft(id);
    const deletedSlug = `custom-${id}`;
    if (selectedSlug === deletedSlug || vehicle.slug === deletedSlug) {
      const fallbackSlug = (
        catalogVehicles.find((v) => v.is_featured) ?? catalogVehicles[0]
      ).slug;
      setSelectedSlug(fallbackSlug);
      setOverrides(null);
      router.replace(`${pathname}?vehicle=${fallbackSlug}`, { scroll: false });
    }
  };

  const formatNum = (val: number, decimals = 1) =>
    val.toLocaleString(numLocale, {
      minimumFractionDigits: decimals,
      maximumFractionDigits: decimals,
    });

  const distDiff = liveResult.totalDistanceM - speedBaseline.totalDistanceM;
  const showDistDelta = Math.abs(distDiff) >= 0.05;
  const distDeltaImproved = distDiff < 0;

  const activeSurfacePreset: SurfacePreset | null =
    Math.abs(activeInputs.surfaceMu - surfacePresets.dry) < 0.015
      ? 'dry'
      : Math.abs(activeInputs.surfaceMu - surfacePresets.wet) < 0.015
        ? 'wet'
        : Math.abs(activeInputs.surfaceMu - surfacePresets.snow) < 0.015
          ? 'snow'
          : null;

  const coverImage = getPrimaryVehicleImage(vehicle);
  const brakeTypeLabel = (bt: BrakeSystemType) =>
    bt === 'ccb' ? bDict.ccb : bDict.steel;
  const displayTitle = vehicle.isCustom
    ? vehicle.model
    : `${vehicle.brand.name} ${vehicle.model} ${vehicle.trim}`.trim();

  const buildShareUrl = () => {
    const origin =
      typeof window !== 'undefined'
        ? window.location.origin
        : 'https://autodrivelab.vercel.app';
    const params = new URLSearchParams();
    params.set('vehicle', vehicle.slug);
    if (activeCustomDraft) {
      params.set('cv', encodeCustomDraft(activeCustomDraft));
    }
    params.set('spd', String(activeInputs.initialSpeedKmh));
    params.set('mu', activeInputs.surfaceMu.toFixed(2));
    params.set('bt', activeInputs.brakeType);
    if (activeInputs.consecutiveStops > 1) {
      params.set('stops', String(activeInputs.consecutiveStops));
    }
    if (activeInputs.reactionTimeSec > 0) {
      params.set('react', activeInputs.reactionTimeSec.toFixed(2));
    }
    return `${origin}${pathname}?${params.toString()}`;
  };

  const buildCardPayload = () => {
    const fileSlug = vehicle.isCustom
      ? slugifyFilenamePart(vehicle.model)
      : vehicle.slug;
    return {
    locale,
    filename: `autodrivelab-braking-${fileSlug}.png`,
    moduleTitle: bDict.title,
    vehicleTitle: displayTitle,
    vehicleSubtitle: `${liveResult.massKg} ${dict.units.kg} · ${brakeTypeLabel(activeInputs.brakeType)} · μ ${activeInputs.surfaceMu.toFixed(2)} · ${vehicle.specs.drivetrain}`,
    kpis: [
      {
        label: bDict.kpi.stoppingDistance,
        value: `${formatNum(liveResult.totalDistanceM, 1)} ${dict.units.m}`,
        subtext:
          liveResult.reactionDistanceM > 0
            ? `${bDict.kpi.reaction} ${formatNum(liveResult.reactionDistanceM, 1)}m + ${bDict.kpi.braking} ${formatNum(liveResult.brakingDistanceM, 1)}m`
            : `${activeInputs.initialSpeedKmh}–0 ${dict.units.kmh}`,
        accent: 'red' as const,
      },
      {
        label: bDict.kpi.stoppingTime,
        value: `${formatNum(liveResult.totalTimeSec, 2)} ${dict.units.sec}`,
        subtext: `${bDict.kpi.braking}: ${formatNum(liveResult.brakingTimeSec, 2)} ${dict.units.sec}`,
        accent: 'blue' as const,
      },
      {
        label: bDict.kpi.deceleration,
        value: `${formatNum(liveResult.avgDecelG, 2)} / ${formatNum(liveResult.peakDecelG, 2)} G`,
        subtext: `${formatNum(liveResult.avgDecelMs2, 1)} / ${formatNum(liveResult.peakDecelMs2, 1)} m/s²`,
        accent: 'emerald' as const,
      },
      {
        label: bDict.kpi.energyTemp,
        value: `${liveResult.peakRotorTempC}°C`,
        subtext: `${formatNum(liveResult.brakeEnergyMj, 2)} MJ · Fade −${formatNum(liveResult.fadeLossPct, 1)}%`,
        accent: liveResult.fadeSeverity === 'severe' ? ('red' as const) : ('amber' as const),
      },
    ],
    conditions: [
      `${activeInputs.initialSpeedKmh}–0 ${dict.units.kmh}`,
      `μ = ${activeInputs.surfaceMu.toFixed(2)}`,
      `${brakeTypeLabel(activeInputs.brakeType)} (${activeInputs.consecutiveStops}x)`,
      `${bDict.controls.reactionTime}: ${formatNum(activeInputs.reactionTimeSec, 2)} ${dict.units.sec}`,
    ],
    footerNote: dict.share.cardFooter,
  };
  };

  const dynamicsPanel = (
    <section className="flex h-full min-h-0 flex-col overflow-hidden rounded-xl border border-silver/15 bg-anthracite">
      <div className="flex shrink-0 items-center justify-between gap-2 border-b border-silver/15 px-3.5 py-2.5">
        <h3 className="font-mono text-[11px] font-semibold uppercase tracking-[0.16em] text-white">
          {bDict.dynamics.title}
        </h3>
        <span className="telemetry-num font-mono text-[10px] text-silver">
          μ {activeInputs.surfaceMu.toFixed(2)} · {brakeTypeLabel(activeInputs.brakeType)}
        </span>
      </div>

      <div className="gallery-scrollbar flex min-h-0 flex-1 flex-col justify-between gap-3 overflow-y-auto p-3.5">
        {/* 1. Longitudinal Weight Transfer */}
        <div className="space-y-2">
          <div className="flex items-center justify-between gap-2">
            <p className="font-mono text-[10px] font-semibold uppercase tracking-[0.14em] text-silver">
              {bDict.dynamics.weightTransfer}
            </p>
            <span className="telemetry-num font-mono text-[10px] font-semibold text-racing">
              +{formatNum(liveResult.weightTransferPct, 1)}% → {bDict.dynamics.front}
            </span>
          </div>

          <div className="space-y-1">
            <div className="flex justify-between font-mono text-[10px] text-silver">
              <span>
                {bDict.dynamics.staticLabel}: {bDict.dynamics.front}{' '}
                <strong className="text-white">{liveResult.staticFrontPct}%</strong>
              </span>
              <span>
                {bDict.dynamics.rear}{' '}
                <strong className="text-white">{liveResult.staticRearPct}%</strong>
              </span>
            </div>
            <div className="flex h-2 w-full overflow-hidden rounded-full bg-carbon">
              <div
                className="h-full bg-silver/60 transition-[width] duration-300"
                style={{ width: `${liveResult.staticFrontPct}%` }}
              />
              <div className="h-full flex-1 bg-silver/20" />
            </div>
          </div>

          <div className="space-y-1">
            <div className="flex justify-between font-mono text-[10px] text-silver">
              <span>
                {bDict.dynamics.brakingLabel}: {bDict.dynamics.front}{' '}
                <strong className="text-racing">
                  {formatNum(liveResult.dynamicFrontPct, 1)}%
                </strong>
              </span>
              <span>
                {bDict.dynamics.rear}{' '}
                <strong className="text-sky-300">
                  {formatNum(liveResult.dynamicRearPct, 1)}%
                </strong>
              </span>
            </div>
            <div className="flex h-2.5 w-full overflow-hidden rounded-full bg-carbon">
              <div
                className="h-full bg-racing shadow-[0_0_10px_rgba(220,38,38,0.45)] transition-[width] duration-300"
                style={{ width: `${liveResult.dynamicFrontPct}%` }}
              />
              <div className="h-full flex-1 bg-sky-400/50" />
            </div>
          </div>
        </div>

        {/* 2. Energy Dissipation Split */}
        <div className="space-y-1.5 border-t border-silver/10 pt-2.5">
          <div className="flex items-center justify-between gap-2">
            <p className="font-mono text-[10px] font-semibold uppercase tracking-[0.14em] text-silver">
              {bDict.dynamics.energySplit}
            </p>
            <span className="telemetry-num font-mono text-[10px] text-silver">
              {formatNum(liveResult.totalKineticEnergyMj, 2)} MJ
            </span>
          </div>

          <div className="flex h-2.5 w-full overflow-hidden rounded-full bg-carbon">
            <div
              className="h-full bg-amber-500 transition-[width] duration-300"
              style={{ width: `${liveResult.brakeEnergyPct}%` }}
            />
            <div
              className="h-full bg-sky-400 transition-[width] duration-300"
              style={{ width: `${liveResult.aeroEnergyPct}%` }}
            />
            <div
              className="h-full bg-violet-400/85 transition-[width] duration-300"
              style={{ width: `${liveResult.rollingEnergyPct}%` }}
            />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 font-mono text-[10px]">
            <span className="inline-flex items-center gap-1.5 text-silver">
              <span className="h-2 w-2 rounded-full bg-amber-500" />
              {bDict.dynamics.rotors}:{' '}
              <strong className="telemetry-num text-white">
                {formatNum(liveResult.brakeEnergyPct, 1)}%
              </strong>
            </span>
            <span className="inline-flex items-center gap-1.5 text-silver">
              <span className="h-2 w-2 rounded-full bg-sky-400" />
              {bDict.dynamics.aeroDrag}:{' '}
              <strong className="telemetry-num text-sky-300">
                {formatNum(liveResult.aeroEnergyPct, 1)}%
              </strong>
            </span>
            <span className="inline-flex items-center gap-1.5 text-silver">
              <span className="h-2 w-2 rounded-full bg-violet-400" />
              {bDict.dynamics.rolling}:{' '}
              <strong className="telemetry-num text-violet-300">
                {formatNum(liveResult.rollingEnergyPct, 1)}%
              </strong>
            </span>
          </div>
        </div>

        {/* 3. Quick Reference Table */}
        <div className="border-t border-silver/10 pt-2.5">
          <p className="mb-1.5 font-mono text-[10px] font-semibold uppercase tracking-[0.14em] text-silver">
            {bDict.dynamics.refTableTitle}
          </p>
          <div className="overflow-hidden rounded-lg border border-silver/15 bg-carbon/50">
            <table className="w-full text-left font-mono text-[11px]">
              <thead>
                <tr className="border-b border-silver/15 text-[9.5px] uppercase tracking-[0.12em] text-silver">
                  <th className="px-2.5 py-1.5 font-medium">
                    {bDict.dynamics.speedCol}
                  </th>
                  <th className="px-2 py-1.5 text-right font-medium">
                    {bDict.dynamics.brakeDistCol}
                  </th>
                  <th className="px-2 py-1.5 text-right font-medium">
                    {bDict.dynamics.totalDistCol}
                  </th>
                  <th className="px-2.5 py-1.5 text-right font-medium">
                    {bDict.dynamics.timeCol}
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-silver/10">
                {referenceStops.map((row) => {
                  const isCurrent = row.speedKmh === activeInputs.initialSpeedKmh;
                  return (
                    <tr
                      key={row.speedKmh}
                      className={isCurrent ? 'bg-racing/10' : ''}
                    >
                      <td className="telemetry-num px-2.5 py-1.5 font-semibold text-white">
                        {row.speedKmh}–0 {dict.units.kmh}
                      </td>
                      <td className="telemetry-num px-2 py-1.5 text-right text-silver">
                        {formatNum(row.brakingDistanceM, 1)} {dict.units.m}
                      </td>
                      <td className="telemetry-num px-2 py-1.5 text-right font-semibold text-white">
                        {formatNum(row.totalDistanceM, 1)} {dict.units.m}
                      </td>
                      <td className="telemetry-num px-2.5 py-1.5 text-right text-silver">
                        {formatNum(row.totalTimeSec, 2)} {dict.units.sec}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </section>
  );

  return (
    <>
      <SimulatorCockpitHeader
        locale={locale}
        backLabel={dict.backToHub}
        title={bDict.title}
        physicsBadge={dict.physicsBadge}
        rightSlot={
          <>
            <ShareTelemetryMenu
              dict={dict.share}
              buildShareUrl={buildShareUrl}
              buildCardPayload={buildCardPayload}
            />
            <BrakingAssumptionsButton dict={bDict.assumptions} />
          </>
        }
      />

      <div className="lg:min-h-0 lg:flex-1">
        <div className="flex flex-col gap-5 lg:grid lg:h-full lg:min-h-0 lg:grid-cols-[336px_minmax(0,1fr)] lg:gap-4 xl:grid-cols-[352px_minmax(0,1fr)]">
          {/* LEFT COLUMN */}
          <aside className="gallery-scrollbar flex flex-col gap-2 lg:min-h-0 lg:overflow-y-auto lg:pr-0.5">
            <div className="rounded-xl border border-silver/15 bg-anthracite p-2.5">
              <div className="flex items-center justify-between gap-2">
                <label
                  htmlFor="brake-vehicle-select"
                  className="font-mono text-[10px] font-medium uppercase tracking-[0.16em] text-silver"
                >
                  {dict.selectVehicle}
                </label>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setEditingDraft(null);
                      setCustomModalOpen(true);
                    }}
                    className="rounded border border-racing/45 bg-racing/15 px-1.5 py-0.5 font-mono text-[9.5px] font-semibold text-racing transition-colors hover:bg-racing hover:text-white"
                  >
                    {dict.customVehicle.addButton}
                  </button>
                  {vehicle.isCustom && activeCustomDraft ? (
                    <div className="inline-flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => {
                          setEditingDraft(activeCustomDraft);
                          setCustomModalOpen(true);
                        }}
                        className="inline-flex items-center gap-1 font-mono text-[10px] text-sky-300 transition-colors hover:text-white"
                      >
                        <Pencil className="h-3 w-3" />
                        {dict.customVehicle.editAction}
                      </button>
                      <InlineDeleteConfirm
                        key={activeCustomDraft.id}
                        onConfirm={() => handleDeleteCustom(activeCustomDraft.id)}
                        title={dict.customVehicle.deleteVehicle}
                        confirmLabel={dict.customVehicle.confirmYes}
                        cancelLabel={dict.customVehicle.cancel}
                      />
                    </div>
                  ) : (
                    <Link
                      href={`/${locale}/catalog/${vehicle.slug}`}
                      className="inline-flex items-center gap-1 font-mono text-[10px] text-silver transition-colors hover:text-white"
                    >
                      {dict.inspectDetail}
                      <ArrowUpRight className="h-3 w-3" />
                    </Link>
                  )}
                </div>
              </div>

              <div className="relative mt-1.5">
                <select
                  id="brake-vehicle-select"
                  value={vehicle.slug}
                  onChange={(e) => handleVehicleChange(e.target.value)}
                  className="min-h-[32px] w-full appearance-none rounded-md border border-silver/20 bg-carbon py-1 pl-2.5 pr-7 text-xs font-medium text-white transition-colors focus:border-racing focus:outline-none"
                >
                  <VehicleSelectOptions
                    customVehicles={customVehicles}
                    catalogVehicles={catalogVehicles}
                    customGroupLabel={dict.customVehicle.savedGroup}
                    catalogGroupLabel={dict.customVehicle.catalogGroup}
                    powerUnit={hpUnit}
                  />
                </select>
                <ChevronDown
                  className="pointer-events-none absolute right-2 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-silver"
                  aria-hidden="true"
                />
              </div>

              <div className="mt-2 flex items-center gap-2.5 rounded-lg border border-silver/15 bg-carbon/60 p-1.5">
                <div className="relative aspect-[16/10] w-16 shrink-0 overflow-hidden rounded border border-silver/15 bg-carbon">
                  {coverImage ? (
                    <Image
                      src={coverImage}
                      alt={displayTitle}
                      fill
                      sizes="64px"
                      className="object-cover"
                    />
                  ) : vehicle.isCustom ? (
                    <CustomVehicleThumbnail vehicle={vehicle} />
                  ) : (
                    <StudioTelemetryPlaceholder vehicle={vehicle} variant="card" />
                  )}
                </div>

                <div className="min-w-0 flex-1">
                  <p className="truncate text-xs font-semibold text-white">
                    {displayTitle}
                  </p>
                  <div className="telemetry-num mt-1 flex flex-wrap items-center gap-1 font-mono text-[9.5px]">
                    <span className="rounded bg-anthracite px-1.5 py-0.5 font-semibold text-white">
                      {liveResult.massKg} {dict.units.kg}
                    </span>
                    <span className="rounded bg-anthracite px-1.5 py-0.5 text-silver">
                      {brakeTypeLabel(factoryBrakeType)}
                    </span>
                  </div>
                </div>
              </div>
            </div>

            {/* 4 Braking Controls */}
            <div className="flex flex-col rounded-xl border border-silver/15 bg-anthracite px-3 py-2.5">
              <div className="flex items-center justify-between gap-2 border-b border-silver/15 pb-2">
                <div className="flex items-center gap-1.5">
                  <Sliders className="h-3.5 w-3.5 text-racing" />
                  <h2 className="font-mono text-[10.5px] font-semibold uppercase tracking-[0.16em] text-white">
                    {dict.controlsTitle}
                  </h2>
                </div>

                <button
                  type="button"
                  onClick={handleReset}
                  disabled={!isModified}
                  title={dict.resetFactory}
                  className={`inline-flex shrink-0 items-center gap-1 rounded px-2 py-0.5 font-mono text-[10px] font-medium transition-colors ${
                    isModified
                      ? 'border border-racing bg-racing text-white hover:bg-racing-hover'
                      : 'cursor-not-allowed border border-silver/15 bg-carbon text-silver/45'
                  }`}
                >
                  <RotateCcw className="h-3 w-3" />
                  <span>{dict.factoryLabel}</span>
                </button>
              </div>

              <div className="divide-y divide-silver/10">
                <div className="space-y-1.5 py-2">
                  <div className="flex items-center justify-between gap-2">
                    <label
                      htmlFor="brake-initial-speed"
                      className="text-[11px] font-medium text-silver"
                    >
                      {bDict.controls.initialSpeed}
                    </label>
                    <span className="telemetry-num font-mono text-[11px] font-semibold text-white">
                      {activeInputs.initialSpeedKmh} {dict.units.kmh}
                    </span>
                  </div>
                  <input
                    id="brake-initial-speed"
                    type="range"
                    min={60}
                    max={320}
                    step={5}
                    value={activeInputs.initialSpeedKmh}
                    onChange={(e) =>
                      updateInput({ initialSpeedKmh: Number(e.target.value) })
                    }
                    className="h-1.5 w-full cursor-pointer appearance-none rounded-lg bg-silver/25 accent-racing"
                  />
                  <div className="flex items-center gap-1">
                    {SPEED_PRESETS.map((spd) => (
                      <button
                        key={spd}
                        type="button"
                        onClick={() => updateInput({ initialSpeedKmh: spd })}
                        className={`flex-1 rounded py-0.5 font-mono text-[10px] font-medium transition-colors ${
                          activeInputs.initialSpeedKmh === spd
                            ? 'bg-racing text-white'
                            : 'border border-silver/15 bg-carbon text-silver hover:text-white'
                        }`}
                      >
                        {spd}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="space-y-1.5 py-2">
                  <div className="flex items-center justify-between gap-2">
                    <label
                      htmlFor="brake-surface-mu"
                      className="text-[11px] font-medium text-silver"
                    >
                      {bDict.controls.surfaceGrip}
                    </label>
                    <span className="telemetry-num font-mono text-[11px] font-semibold text-white">
                      μ = {activeInputs.surfaceMu.toFixed(2)}
                    </span>
                  </div>
                  <input
                    id="brake-surface-mu"
                    type="range"
                    min={0.25}
                    max={1.3}
                    step={0.01}
                    value={activeInputs.surfaceMu}
                    onChange={(e) =>
                      updateInput({ surfaceMu: Number(e.target.value) })
                    }
                    className="h-1.5 w-full cursor-pointer appearance-none rounded-lg bg-silver/25 accent-racing"
                  />
                  <div className="flex items-center gap-1">
                    {(
                      [
                        { key: 'dry', label: bDict.controls.dry },
                        { key: 'wet', label: bDict.controls.wet },
                        { key: 'snow', label: bDict.controls.snow },
                      ] as const
                    ).map((preset) => (
                      <button
                        key={preset.key}
                        type="button"
                        onClick={() =>
                          updateInput({ surfaceMu: surfacePresets[preset.key] })
                        }
                        className={`flex-1 rounded py-0.5 font-mono text-[10px] font-medium transition-colors ${
                          activeSurfacePreset === preset.key
                            ? 'bg-racing text-white'
                            : 'border border-silver/15 bg-carbon text-silver hover:text-white'
                        }`}
                      >
                        {preset.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="space-y-1.5 py-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-medium text-silver">
                      {bDict.controls.brakeSystem}
                    </span>
                    <div className="inline-flex rounded border border-silver/20 bg-carbon p-0.5">
                      {(['steel', 'ccb'] as const).map((bt) => (
                        <button
                          key={bt}
                          type="button"
                          onClick={() => updateInput({ brakeType: bt })}
                          className={`rounded px-2 py-0.5 font-mono text-[10px] font-medium transition-colors ${
                            activeInputs.brakeType === bt
                              ? 'bg-racing text-white'
                              : 'text-silver hover:text-white'
                          }`}
                        >
                          {brakeTypeLabel(bt)}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="flex items-center justify-between gap-2 pt-0.5">
                    <label
                      htmlFor="brake-consecutive"
                      className="text-[11px] font-medium text-silver"
                    >
                      {bDict.controls.consecutiveStops}
                    </label>
                    <span className="telemetry-num font-mono text-[11px] font-semibold text-white">
                      {activeInputs.consecutiveStops}x
                    </span>
                  </div>
                  <input
                    id="brake-consecutive"
                    type="range"
                    min={1}
                    max={5}
                    step={1}
                    value={activeInputs.consecutiveStops}
                    onChange={(e) =>
                      updateInput({ consecutiveStops: Number(e.target.value) })
                    }
                    className="h-1.5 w-full cursor-pointer appearance-none rounded-lg bg-silver/25 accent-racing"
                  />
                </div>

                <div className="space-y-1 pt-2 pb-0.5">
                  <div className="flex items-center justify-between gap-2">
                    <label
                      htmlFor="brake-reaction-time"
                      className="text-[11px] font-medium text-silver"
                    >
                      {bDict.controls.reactionTime}
                    </label>
                    <span className="telemetry-num font-mono text-[11px] font-semibold text-white">
                      {formatNum(activeInputs.reactionTimeSec, 2)} {dict.units.sec}
                      {activeInputs.reactionTimeSec === 0 && (
                        <span className="ml-1 text-[9.5px] font-normal text-silver">
                          ({bDict.controls.testMode})
                        </span>
                      )}
                    </span>
                  </div>
                  <input
                    id="brake-reaction-time"
                    type="range"
                    min={0}
                    max={1.2}
                    step={0.05}
                    value={activeInputs.reactionTimeSec}
                    onChange={(e) =>
                      updateInput({ reactionTimeSec: Number(e.target.value) })
                    }
                    className="h-1.5 w-full cursor-pointer appearance-none rounded-lg bg-silver/25 accent-racing"
                  />
                </div>
              </div>
            </div>
          </aside>

          {/* RIGHT COLUMN */}
          <div className="flex min-w-0 flex-col gap-3 lg:h-full lg:min-h-0">
            <section
              aria-label="Braking KPIs"
              className="grid shrink-0 grid-cols-2 gap-2.5 sm:grid-cols-4"
            >
              <div className="flex flex-col justify-between rounded-xl border border-silver/15 bg-anthracite px-3.5 py-2.5">
                <div className="flex items-center justify-between gap-1.5">
                  <p className="truncate font-mono text-[9.5px] font-medium uppercase tracking-[0.14em] text-silver">
                    {bDict.kpi.stoppingDistance}
                  </p>
                  {showDistDelta && (
                    <span
                      className={`telemetry-num shrink-0 rounded px-1.5 py-0.5 font-mono text-[10px] font-semibold ${
                        distDeltaImproved
                          ? 'bg-emerald-500/15 text-emerald-400'
                          : 'bg-racing/20 text-red-400'
                      }`}
                    >
                      {distDiff > 0 ? '+' : '−'}
                      {formatNum(Math.abs(distDiff), 1)} {dict.units.m}
                    </span>
                  )}
                </div>
                <div className="mt-1.5 flex items-baseline gap-1">
                  <span className="telemetry-num font-mono text-xl font-semibold text-white xl:text-2xl">
                    {formatNum(liveResult.totalDistanceM, 1)}
                  </span>
                  <span className="font-mono text-[11px] text-silver">
                    {dict.units.m}
                  </span>
                </div>
                <p className="telemetry-num mt-1 truncate font-mono text-[10px] text-silver/80">
                  {liveResult.reactionDistanceM > 0
                    ? `${bDict.kpi.reaction} ${formatNum(liveResult.reactionDistanceM, 1)}m + ${bDict.kpi.braking} ${formatNum(liveResult.brakingDistanceM, 1)}m`
                    : `${activeInputs.initialSpeedKmh}–0 ${dict.units.kmh}`}
                </p>
              </div>

              <div className="flex flex-col justify-between rounded-xl border border-silver/15 bg-anthracite px-3.5 py-2.5">
                <p className="truncate font-mono text-[9.5px] font-medium uppercase tracking-[0.14em] text-silver">
                  {bDict.kpi.stoppingTime}
                </p>
                <div className="mt-1.5 flex items-baseline gap-1">
                  <span className="telemetry-num font-mono text-xl font-semibold text-white xl:text-2xl">
                    {formatNum(liveResult.totalTimeSec, 2)}
                  </span>
                  <span className="font-mono text-[11px] text-silver">
                    {dict.units.sec}
                  </span>
                </div>
                <p className="telemetry-num mt-1 truncate font-mono text-[10px] text-silver/80">
                  {liveResult.reactionTimeSec > 0
                    ? `${bDict.kpi.reaction} ${formatNum(liveResult.reactionTimeSec, 2)}${dict.units.sec} + ${bDict.kpi.braking} ${formatNum(liveResult.brakingTimeSec, 2)}${dict.units.sec}`
                    : `${bDict.kpi.braking}: ${formatNum(liveResult.brakingTimeSec, 2)} ${dict.units.sec}`}
                </p>
              </div>

              <div className="flex flex-col justify-between rounded-xl border border-silver/15 bg-anthracite px-3.5 py-2.5">
                <p className="truncate font-mono text-[9.5px] font-medium uppercase tracking-[0.14em] text-silver">
                  {bDict.kpi.deceleration}
                </p>
                <div className="mt-1.5 flex items-baseline gap-1.5">
                  <span className="telemetry-num font-mono text-xl font-semibold text-white xl:text-2xl">
                    {formatNum(liveResult.avgDecelG, 2)}
                  </span>
                  <span className="telemetry-num font-mono text-[11px] text-sky-300">
                    / {formatNum(liveResult.peakDecelG, 2)} G
                  </span>
                </div>
                <p className="telemetry-num mt-1 truncate font-mono text-[10px] text-silver/80">
                  {formatNum(liveResult.avgDecelMs2, 1)} / {formatNum(liveResult.peakDecelMs2, 1)} m/s²
                </p>
              </div>

              <div className="flex flex-col justify-between rounded-xl border border-silver/15 bg-anthracite px-3.5 py-2.5">
                <div className="flex items-center justify-between gap-1.5">
                  <p className="truncate font-mono text-[9.5px] font-medium uppercase tracking-[0.14em] text-silver">
                    {bDict.kpi.energyTemp}
                  </p>
                  {liveResult.fadeSeverity !== 'none' && (
                    <span
                      className={`inline-flex shrink-0 items-center gap-1 rounded px-1.5 py-0.5 font-mono text-[9.5px] font-semibold ${
                        liveResult.fadeSeverity === 'severe'
                          ? 'bg-racing/25 text-red-400'
                          : 'bg-amber-500/20 text-amber-300'
                      }`}
                    >
                      <AlertTriangle className="h-2.5 w-2.5" />
                      −{formatNum(liveResult.fadeLossPct, 0)}%
                    </span>
                  )}
                </div>
                <div className="mt-1.5 flex items-baseline gap-1.5">
                  <span className="telemetry-num font-mono text-xl font-semibold text-white xl:text-2xl">
                    {liveResult.peakRotorTempC}°C
                  </span>
                  <span className="telemetry-num font-mono text-[11px] text-silver">
                    {formatNum(liveResult.brakeEnergyMj, 2)} MJ
                  </span>
                </div>
                <p className="mt-1 truncate font-mono text-[10px] text-silver/80">
                  {liveResult.fadeSeverity === 'severe'
                    ? bDict.kpi.fadeSevere
                    : liveResult.fadeSeverity === 'moderate'
                      ? bDict.kpi.fadeModerate
                      : `${brakeTypeLabel(activeInputs.brakeType)} · ${activeInputs.consecutiveStops}x`}
                </p>
              </div>
            </section>

            {/* Narrow Desktop Switcher */}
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
                onClick={() => setNarrowPanel('dynamics')}
                className={`inline-flex items-center gap-1.5 rounded px-3 py-1 font-mono text-[11px] font-medium transition-colors ${
                  narrowPanel === 'dynamics'
                    ? 'bg-racing text-white'
                    : 'text-silver hover:text-white'
                }`}
              >
                <Gauge className="h-3.5 w-3.5" />
                {bDict.charts.dynamicsTab}
              </button>
            </div>

            <div className="flex flex-col gap-4 lg:min-h-0 lg:flex-1 xl:grid xl:grid-cols-[minmax(0,58fr)_minmax(0,42fr)] xl:gap-3">
              <div
                className={`min-h-0 ${
                  narrowPanel === 'chart' ? 'block' : 'block lg:hidden xl:block'
                } lg:h-full`}
              >
                <BrakingCharts result={liveResult} locale={locale} dict={dict} />
              </div>

              <div
                className={`min-h-0 ${
                  narrowPanel === 'dynamics' ? 'block' : 'block lg:hidden xl:block'
                } lg:h-full`}
              >
                {dynamicsPanel}
              </div>
            </div>
          </div>
        </div>
      </div>

      <CustomVehicleModal
        open={customModalOpen}
        onClose={() => setCustomModalOpen(false)}
        catalogVehicles={catalogVehicles}
        savedDrafts={savedDrafts}
        initialEditDraft={editingDraft}
        dict={dict.customVehicle}
        powerUnit={hpUnit}
        onSave={handleSaveCustom}
        onDelete={handleDeleteCustom}
      />
    </>
  );
}
