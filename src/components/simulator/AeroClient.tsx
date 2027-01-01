'use client';

import { useEffect, useMemo, useState } from 'react';
import dynamic from 'next/dynamic';
import Image from 'next/image';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import {
  ArrowUpRight,
  ChevronDown,
  Gauge,
  LineChart,
  Pencil,
  RotateCcw,
  Sliders,
  Wind,
} from 'lucide-react';
import type { Locale } from '@/i18n/config';
import type { Dictionary } from '@/i18n/get-dictionary';
import {
  getPrimaryVehicleImage,
  type VehicleWithBrand,
} from '@/types/vehicle';
import {
  AERO_PACKAGE_MODIFIERS,
  getDefaultAeroInputs,
  runAeroSimulation,
  type AeroInputs,
  type AeroPackage,
} from '@/lib/physics/aero';
import {
  decodeCustomDraft,
  encodeCustomDraft,
  useCustomVehicles,
  type CustomVehicleDraft,
} from '@/lib/custom-vehicles';
import { slugifyFilenamePart } from '@/lib/telemetry-card';
import { StudioTelemetryPlaceholder } from '@/components/vehicle/StudioTelemetryPlaceholder';
import { AeroCharts } from './AeroCharts';
import { AeroAssumptionsButton } from './AeroAssumptionsButton';
import { SimulatorCockpitHeader } from './SimulatorCockpitHeader';
import { ShareTelemetryMenu } from './ShareTelemetryMenu';
import { CustomVehicleModal } from './CustomVehicleModal';
import { CustomVehicleThumbnail } from './CustomVehicleThumbnail';
import { InlineDeleteConfirm } from './InlineDeleteConfirm';
import { VehicleSelectOptions } from './VehicleSelectOptions';

const AeroTunnel3D = dynamic(
  () => import('./AeroTunnel3D').then((m) => m.AeroTunnel3D),
  {
    ssr: false,
    loading: () => (
      <div className="flex h-full min-h-[290px] w-full items-center justify-center bg-[#0B0B0D] font-mono text-xs text-silver">
        3D WebGL...
      </div>
    ),
  }
);

interface AeroShareParams {
  cv?: string;
  spd?: string;
  pkg?: string;
  cd?: string;
  wind?: string;
  alt?: string;
}

interface AeroClientProps {
  vehicles: VehicleWithBrand[];
  initialSlug: string;
  initialShareParams?: AeroShareParams;
  locale: Locale;
  dict: Dictionary['simulator'];
}

type MainVisualTab = 'tunnel' | 'chart';
type NarrowDesktopPanel = 'visual' | 'analysis';

function parseNum(raw: string | undefined): number | null {
  if (!raw) return null;
  const n = Number(raw);
  return Number.isFinite(n) ? n : null;
}

function parseAeroPackage(raw: string | undefined): AeroPackage | null {
  if (raw === 'low_drag' || raw === 'factory' || raw === 'high_downforce') {
    return raw;
  }
  return null;
}

export function AeroClient({
  vehicles: catalogVehicles,
  initialSlug,
  initialShareParams,
  locale,
  dict,
}: AeroClientProps) {
  const aDict = dict.aero;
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
  const [visualTab, setVisualTab] = useState<MainVisualTab>('tunnel');
  const [narrowPanel, setNarrowPanel] = useState<NarrowDesktopPanel>('visual');
  const [pinnedToVmax, setPinnedToVmax] = useState(
    initialShareParams?.spd === 'vmax'
  );
  const [customModalOpen, setCustomModalOpen] = useState(false);
  const [editingDraft, setEditingDraft] = useState<CustomVehicleDraft | null>(
    null
  );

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

  const defaults = useMemo(() => getDefaultAeroInputs(vehicle), [vehicle]);

  const [overrides, setOverrides] = useState<
    ({ slug: string } & AeroInputs) | null
  >(() => {
    const spd = parseNum(initialShareParams?.spd);
    const pkg = parseAeroPackage(initialShareParams?.pkg);
    const cd = parseNum(initialShareParams?.cd);
    const wind = parseNum(initialShareParams?.wind);
    const alt = parseNum(initialShareParams?.alt);
    if (
      spd === null &&
      pkg === null &&
      cd === null &&
      wind === null &&
      alt === null
    ) {
      return null;
    }
    return {
      slug: vehicle.slug,
      testSpeedKmh: spd ?? defaults.testSpeedKmh,
      aeroPackage: pkg ?? defaults.aeroPackage,
      cd: cd ?? defaults.cd,
      windSpeedKmh: wind ?? defaults.windSpeedKmh,
      altitudeM: alt ?? defaults.altitudeM,
    };
  });

  const activeInputs: AeroInputs = useMemo(() => {
    if (overrides && overrides.slug === vehicle.slug) {
      return {
        testSpeedKmh: overrides.testSpeedKmh,
        aeroPackage: overrides.aeroPackage,
        cd: overrides.cd,
        windSpeedKmh: overrides.windSpeedKmh,
        altitudeM: overrides.altitudeM,
      };
    }
    return defaults;
  }, [overrides, vehicle.slug, defaults]);

  const updateInput = (patch: Partial<AeroInputs>) => {
    setOverrides((prev) => {
      const base: AeroInputs =
        prev && prev.slug === vehicle.slug
          ? {
              testSpeedKmh: prev.testSpeedKmh,
              aeroPackage: prev.aeroPackage,
              cd: prev.cd,
              windSpeedKmh: prev.windSpeedKmh,
              altitudeM: prev.altitudeM,
            }
          : defaults;
      return { slug: vehicle.slug, ...base, ...patch };
    });
  };

  const handleSelectPackage = (pkg: AeroPackage) => {
    const mod = AERO_PACKAGE_MODIFIERS[pkg];
    const nextCd =
      Math.round(Math.max(0.18, Math.min(0.6, defaults.cd + mod.cdDelta)) * 100) /
      100;
    updateInput({ aeroPackage: pkg, cd: nextCd });
  };

  const isModified =
    activeInputs.testSpeedKmh !== defaults.testSpeedKmh ||
    activeInputs.aeroPackage !== defaults.aeroPackage ||
    Math.abs(activeInputs.cd - defaults.cd) > 0.002 ||
    activeInputs.windSpeedKmh !== 0 ||
    activeInputs.altitudeM !== 0;

  // Solve Vmax first for current aero/wind/altitude so Vmax-pinned speed tracks live changes
  const baseResult = useMemo(
    () => runAeroSimulation(vehicle, activeInputs),
    [vehicle, activeInputs]
  );

  const effectiveSpeedKmh = pinnedToVmax
    ? Math.min(380, Math.max(60, Math.round(baseResult.vmaxKmh)))
    : activeInputs.testSpeedKmh;

  const liveResult = useMemo(
    () =>
      pinnedToVmax && Math.abs(effectiveSpeedKmh - activeInputs.testSpeedKmh) > 0.1
        ? runAeroSimulation(vehicle, {
            ...activeInputs,
            testSpeedKmh: effectiveSpeedKmh,
          })
        : baseResult,
    [pinnedToVmax, effectiveSpeedKmh, activeInputs, vehicle, baseResult]
  );

  const isAtVmax =
    pinnedToVmax || Math.abs(effectiveSpeedKmh - liveResult.vmaxKmh) <= 0.6;

  const handleVehicleChange = (nextSlug: string) => {
    setSelectedSlug(nextSlug);
    setOverrides(null);
    setPinnedToVmax(false);
    const params = new URLSearchParams();
    params.set('vehicle', nextSlug);
    router.replace(`${pathname}?${params.toString()}`, { scroll: false });
  };

  const handleReset = () => {
    setOverrides(null);
    setPinnedToVmax(false);
  };

  const handleSaveCustom = (draft: CustomVehicleDraft) => {
    const created = upsertDraft(draft);
    setSelectedSlug(created.slug);
    setOverrides(null);
    setPinnedToVmax(false);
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
      setPinnedToVmax(false);
      router.replace(`${pathname}?vehicle=${fallbackSlug}`, { scroll: false });
    }
  };

  const formatNum = (val: number, decimals = 1) =>
    val.toLocaleString(numLocale, {
      minimumFractionDigits: decimals,
      maximumFractionDigits: decimals,
    });

  const hasSpecTopSpeed = liveResult.specTopSpeedKmh !== null;
  const baselineVmax = hasSpecTopSpeed
    ? liveResult.specTopSpeedKmh!
    : liveResult.factoryVmaxKmh;
  const baselineLabel = hasSpecTopSpeed
    ? aDict.kpi.specLabel
    : aDict.kpi.stockSimLabel;
  const baselineFormatted = formatNum(
    baselineVmax,
    hasSpecTopSpeed && Number.isInteger(baselineVmax) ? 0 : 1
  );
  const vmaxDiff = Math.round((liveResult.vmaxKmh - baselineVmax) * 10) / 10;
  const showVmaxDelta = Math.abs(vmaxDiff) >= 0.5;

  const windStateLabel =
    activeInputs.windSpeedKmh > 0
      ? aDict.controls.headwind
      : activeInputs.windSpeedKmh < 0
        ? aDict.controls.tailwind
        : aDict.controls.calm;

  const packageLabel =
    activeInputs.aeroPackage === 'low_drag'
      ? aDict.controls.lowDrag
      : activeInputs.aeroPackage === 'high_downforce'
        ? aDict.controls.highDownforce
        : aDict.controls.factory;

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
    params.set('spd', pinnedToVmax ? 'vmax' : String(Math.round(effectiveSpeedKmh)));
    if (activeInputs.aeroPackage !== 'factory') {
      params.set('pkg', activeInputs.aeroPackage);
    }
    if (Math.abs(activeInputs.cd - defaults.cd) > 0.002) {
      params.set('cd', activeInputs.cd.toFixed(2));
    }
    if (activeInputs.windSpeedKmh !== 0) {
      params.set('wind', String(activeInputs.windSpeedKmh));
    }
    if (activeInputs.altitudeM !== 0) {
      params.set('alt', String(activeInputs.altitudeM));
    }
    return `${origin}${pathname}?${params.toString()}`;
  };

  const buildCardPayload = () => {
    const fileSlug = vehicle.isCustom
      ? slugifyFilenamePart(vehicle.model)
      : vehicle.slug;
    return {
    locale,
    filename: `autodrivelab-aero-${fileSlug}.png`,
    moduleTitle: aDict.title,
    vehicleTitle: displayTitle,
    vehicleSubtitle: `Cd ${liveResult.effectiveCd.toFixed(2)} · A ${liveResult.frontalAreaM2.toFixed(2)} m² · Cd·A ${liveResult.cdAreaM2.toFixed(2)} m² · ${vehicle.horsepower} ${hpUnit}`,
    kpis: [
      {
        label: aDict.kpi.topSpeed,
        value: `${formatNum(liveResult.vmaxKmh, 1)} ${dict.units.kmh}`,
        subtext: `${baselineLabel}: ${baselineFormatted} ${dict.units.kmh}`,
        accent: 'red' as const,
      },
      {
        label: aDict.kpi.drag,
        value: `${Math.round(liveResult.atTestSpeed.dragForceN).toLocaleString(numLocale)} N`,
        subtext: `${formatNum(liveResult.atTestSpeed.aeroPowerHp, 1)} ${hpUnit} @ ${Math.round(effectiveSpeedKmh)} ${dict.units.kmh}`,
        accent: 'amber' as const,
      },
      {
        label: aDict.kpi.downforce,
        value: `${formatNum(liveResult.atTestSpeed.downforceKgf, 1)} kgf`,
        subtext: `${Math.round(liveResult.atTestSpeed.downforceN).toLocaleString(numLocale)} N · ${liveResult.frontDownforcePct}/${liveResult.rearDownforcePct}%`,
        accent: 'blue' as const,
      },
      {
        label: aDict.kpi.powerUsage,
        value: `${formatNum(liveResult.powerUsagePct, 0)}%`,
        subtext: `${Math.round(liveResult.atTestSpeed.totalRequiredPowerHp)} / ${liveResult.wheelPowerHp} ${hpUnit}`,
        accent:
          liveResult.powerUsagePct > 100
            ? ('red' as const)
            : ('emerald' as const),
      },
    ],
    conditions: [
      `${Math.round(effectiveSpeedKmh)} ${dict.units.kmh}`,
      `${packageLabel} (Cd ${liveResult.effectiveCd.toFixed(2)})`,
      `${aDict.controls.wind}: ${activeInputs.windSpeedKmh > 0 ? `+${activeInputs.windSpeedKmh}` : activeInputs.windSpeedKmh} ${dict.units.kmh}`,
      `${aDict.controls.altitude}: ${activeInputs.altitudeM} m (ρ ${liveResult.airDensityKgM3.toFixed(3)})`,
    ],
    footerNote: dict.share.cardFooter,
  };
  };

  const coverImage = getPrimaryVehicleImage(vehicle);
  const clampedUsageBarPct = Math.min(100, Math.max(0, liveResult.powerUsagePct));
  const exceedsVmax = liveResult.powerUsagePct > 100;

  const analysisPanel = (
    <section className="flex h-full min-h-0 flex-col overflow-hidden rounded-xl border border-silver/15 bg-anthracite">
      <div className="flex shrink-0 items-center justify-between gap-2 border-b border-silver/15 px-3.5 py-2.5">
        <h3 className="font-mono text-[11px] font-semibold uppercase tracking-[0.16em] text-white">
          {aDict.analysis.title}
        </h3>
        <span className="telemetry-num font-mono text-[10px] text-silver">
          Cd {liveResult.effectiveCd.toFixed(2)} · Cl {liveResult.effectiveCl.toFixed(2)}
        </span>
      </div>

      <div className="gallery-scrollbar flex min-h-0 flex-1 flex-col justify-between gap-3 overflow-y-auto p-3.5">
        {/* 1. Power Distribution Bar (Exact 100.0%) */}
        <div className="space-y-1.5">
          <div className="flex items-center justify-between gap-2">
            <p className="font-mono text-[10px] font-semibold uppercase tracking-[0.14em] text-silver">
              {aDict.analysis.powerSplit} ({Math.round(effectiveSpeedKmh)} {dict.units.kmh})
            </p>
            <span className="telemetry-num font-mono text-[10px] text-white">
              {liveResult.wheelPowerHp} {hpUnit}
            </span>
          </div>

          <div className="flex h-2.5 w-full overflow-hidden rounded-full bg-carbon">
            <div
              className="h-full bg-racing transition-[width] duration-300"
              style={{ width: `${liveResult.aeroPowerPct}%` }}
            />
            <div
              className="h-full bg-violet-400 transition-[width] duration-300"
              style={{ width: `${liveResult.rollingPowerPct}%` }}
            />
            <div
              className="h-full bg-emerald-400/80 transition-[width] duration-300"
              style={{ width: `${liveResult.reservePowerPct}%` }}
            />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-x-2.5 gap-y-1 font-mono text-[10px]">
            <span className="inline-flex items-center gap-1.5 text-silver">
              <span className="h-2 w-2 rounded-full bg-racing" />
              {aDict.analysis.aeroShare}:{' '}
              <strong className="telemetry-num text-white">
                {formatNum(liveResult.aeroPowerPct, 1)}%
              </strong>
            </span>
            <span className="inline-flex items-center gap-1.5 text-silver">
              <span className="h-2 w-2 rounded-full bg-violet-400" />
              {aDict.analysis.rollingShare}:{' '}
              <strong className="telemetry-num text-violet-300">
                {formatNum(liveResult.rollingPowerPct, 1)}%
              </strong>
            </span>
            <span className="inline-flex items-center gap-1.5 text-silver">
              <span className="h-2 w-2 rounded-full bg-emerald-400" />
              {aDict.analysis.reserveShare}:{' '}
              <strong className="telemetry-num text-emerald-300">
                {formatNum(liveResult.reservePowerPct, 1)}%
              </strong>
            </span>
          </div>
        </div>

        {/* 2. Atmosphere & Flow Summary */}
        <div className="border-t border-silver/10 pt-2.5">
          <p className="mb-1.5 font-mono text-[10px] font-semibold uppercase tracking-[0.14em] text-silver">
            {aDict.analysis.atmosphereTitle}
          </p>
          <div className="grid grid-cols-3 gap-2">
            <div className="rounded-lg border border-silver/15 bg-carbon/60 px-2.5 py-2">
              <p className="truncate font-mono text-[9px] uppercase tracking-wider text-silver">
                {aDict.analysis.airDensity.replace('(ρ)', '').trim()}{' '}
                <span className="normal-case">(ρ)</span>
              </p>
              <p className="telemetry-num mt-0.5 font-mono text-xs font-semibold text-white">
                {liveResult.airDensityKgM3.toFixed(3)}
                <span className="ml-1 text-[9.5px] font-normal text-silver">kg/m³</span>
              </p>
            </div>
            <div className="rounded-lg border border-silver/15 bg-carbon/60 px-2.5 py-2">
              <p className="truncate font-mono text-[9px] uppercase tracking-wider text-silver">
                {aDict.analysis.relativeAirSpeed}
              </p>
              <p className="telemetry-num mt-0.5 font-mono text-xs font-semibold text-sky-300">
                {Math.round(liveResult.atTestSpeed.relativeAirSpeedKmh)}
                <span className="ml-1 text-[9.5px] font-normal text-silver">
                  {dict.units.kmh}
                </span>
              </p>
            </div>
            <div className="rounded-lg border border-silver/15 bg-carbon/60 px-2.5 py-2">
              <p className="truncate font-mono text-[9px] uppercase tracking-wider text-silver">
                {aDict.analysis.cdArea}
              </p>
              <p className="telemetry-num mt-0.5 font-mono text-xs font-semibold text-white">
                {liveResult.cdAreaM2.toFixed(3)}
                <span className="ml-1 text-[9.5px] font-normal text-silver">m²</span>
              </p>
            </div>
          </div>
        </div>

        {/* 3. Quick Reference Table (100 / 200 / 300 km/h) */}
        <div className="border-t border-silver/10 pt-2.5">
          <p className="mb-1.5 font-mono text-[10px] font-semibold uppercase tracking-[0.14em] text-silver">
            {aDict.analysis.refTableTitle}
          </p>
          <div className="overflow-hidden rounded-lg border border-silver/15 bg-carbon/50">
            <table className="w-full text-left font-mono text-[11px]">
              <thead>
                <tr className="border-b border-silver/15 text-[9.5px] uppercase tracking-[0.12em] text-silver">
                  <th className="px-2.5 py-1.5 font-medium">
                    {aDict.analysis.speedCol}
                  </th>
                  <th className="px-2 py-1.5 text-right font-medium">
                    {aDict.analysis.dragCol}
                  </th>
                  <th className="px-2 py-1.5 text-right font-medium">
                    {aDict.analysis.powerCol}
                  </th>
                  <th className="px-2.5 py-1.5 text-right font-medium">
                    {aDict.analysis.downforceCol}
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-silver/10">
                {liveResult.referenceRows.map((row) => {
                  const isCurrent = Math.round(activeInputs.testSpeedKmh) === row.speedKmh;
                  return (
                    <tr
                      key={row.speedKmh}
                      className={isCurrent ? 'bg-racing/10' : ''}
                    >
                      <td className="telemetry-num px-2.5 py-1.5 font-semibold text-white">
                        {row.speedKmh} {dict.units.kmh}
                      </td>
                      <td className="telemetry-num px-2 py-1.5 text-right text-silver">
                        {Math.round(row.dragForceN).toLocaleString(numLocale)} N
                      </td>
                      <td className="telemetry-num px-2 py-1.5 text-right font-semibold text-white">
                        {formatNum(row.totalRequiredPowerHp, 1)} {hpUnit}
                      </td>
                      <td className="telemetry-num px-2.5 py-1.5 text-right text-sky-300">
                        {formatNum(row.downforceKgf, 1)} kgf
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
        title={aDict.title}
        backLabel={dict.backToHub}
        physicsBadge={dict.physicsBadge}
        rightSlot={
          <>
            <ShareTelemetryMenu
              dict={dict.share}
              buildShareUrl={buildShareUrl}
              buildCardPayload={buildCardPayload}
            />
            <AeroAssumptionsButton dict={aDict.assumptions} />
          </>
        }
      />

      <div className="lg:min-h-0 lg:flex-1">
        <div className="flex flex-col gap-5 lg:grid lg:h-full lg:min-h-0 lg:grid-cols-[336px_minmax(0,1fr)] lg:gap-4 xl:grid-cols-[352px_minmax(0,1fr)]">
          {/* LEFT COLUMN: Compact Control Panel */}
          <aside className="gallery-scrollbar flex flex-col gap-2 lg:min-h-0 lg:overflow-y-auto lg:pr-0.5">
            {/* Compact Vehicle Selector + Preview Card */}
            <div className="rounded-xl border border-silver/15 bg-anthracite p-2.5">
              <div className="flex items-center justify-between gap-2">
                <label
                  htmlFor="aero-vehicle-select"
                  className="font-mono text-[10px] font-medium uppercase tracking-[0.16em] text-silver"
                >
                  {dict.selectVehicle}
                </label>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      setEditingDraft(null);
                      setCustomModalOpen(true);
                    }}
                    className="inline-flex items-center gap-1 rounded border border-racing/45 bg-racing/15 px-1.5 py-0.5 font-mono text-[9.5px] font-semibold text-white transition-colors hover:bg-racing"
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
                        title={dict.customVehicle.editAction}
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
                  id="aero-vehicle-select"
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
                      Cd {liveResult.effectiveCd.toFixed(2)}
                    </span>
                    <span className="rounded bg-anthracite px-1.5 py-0.5 text-silver">
                      A {liveResult.frontalAreaM2.toFixed(2)}m²
                    </span>
                    <span className="rounded bg-anthracite px-1.5 py-0.5 text-sky-300">
                      Cd·A {liveResult.cdAreaM2.toFixed(2)}
                    </span>
                  </div>
                </div>
              </div>
            </div>

        {/* Hairline-Divided 4 Aero Controls */}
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
            {/* Control 1: Test Speed (60-380 km/h) + 100 / 200 / Vmax */}
            <div className="space-y-1.5 py-2">
              <div className="flex items-center justify-between gap-2">
                <label
                  htmlFor="aero-test-speed"
                  className="text-[11px] font-medium text-silver"
                >
                  {aDict.controls.testSpeed}
                </label>
                <span className="telemetry-num font-mono text-[11px] font-semibold text-white">
                  {Math.round(effectiveSpeedKmh)} {dict.units.kmh}
                </span>
              </div>
              <input
                id="aero-test-speed"
                type="range"
                min={60}
                max={380}
                step={2}
                value={effectiveSpeedKmh}
                onChange={(e) => {
                  setPinnedToVmax(false);
                  updateInput({ testSpeedKmh: Number(e.target.value) });
                }}
                className="h-1.5 w-full cursor-pointer appearance-none rounded-lg bg-silver/25 accent-racing"
              />
              <div className="flex items-center gap-1">
                {[100, 200].map((spd) => (
                  <button
                    key={spd}
                    type="button"
                    onClick={() => {
                      setPinnedToVmax(false);
                      updateInput({ testSpeedKmh: spd });
                    }}
                    className={`flex-1 rounded py-0.5 font-mono text-[10px] font-medium transition-colors ${
                      !pinnedToVmax && Math.round(effectiveSpeedKmh) === spd
                        ? 'bg-racing text-white'
                        : 'border border-silver/15 bg-carbon text-silver hover:text-white'
                    }`}
                  >
                    {spd}
                  </button>
                ))}
                <button
                  type="button"
                  onClick={() => {
                    setPinnedToVmax(true);
                    updateInput({
                      testSpeedKmh: Math.min(380, Math.max(60, Math.round(liveResult.vmaxKmh))),
                    });
                  }}
                  className={`flex-1 rounded py-0.5 font-mono text-[10px] font-semibold transition-colors ${
                    isAtVmax
                      ? 'bg-sky-500 text-carbon'
                      : 'border border-sky-400/35 bg-carbon text-sky-300 hover:bg-sky-400/15'
                  }`}
                >
                  Vmax
                </button>
              </div>
            </div>

            {/* Control 2: Aero Package + Fine Cd Slider */}
            <div className="space-y-1.5 py-2">
              <div className="flex items-center justify-between gap-2">
                <label
                  htmlFor="aero-cd-slider"
                  className="text-[11px] font-medium text-silver"
                >
                  {aDict.controls.cdLabel}
                </label>
                <span className="telemetry-num font-mono text-[11px] font-semibold text-white">
                  {activeInputs.cd.toFixed(2)}
                </span>
              </div>
              <div className="grid grid-cols-3 gap-1">
                {(
                  [
                    { id: 'low_drag', label: aDict.controls.lowDrag },
                    { id: 'factory', label: aDict.controls.factory },
                    { id: 'high_downforce', label: aDict.controls.highDownforce },
                  ] as const
                ).map((pkg) => (
                  <button
                    key={pkg.id}
                    type="button"
                    onClick={() => handleSelectPackage(pkg.id)}
                    className={`truncate rounded px-1 py-0.5 font-mono text-[9.5px] font-medium transition-colors ${
                      activeInputs.aeroPackage === pkg.id
                        ? 'bg-racing text-white'
                        : 'border border-silver/15 bg-carbon text-silver hover:text-white'
                    }`}
                  >
                    {pkg.label}
                  </button>
                ))}
              </div>
              <input
                id="aero-cd-slider"
                type="range"
                min={0.18}
                max={0.55}
                step={0.01}
                value={activeInputs.cd}
                onChange={(e) => updateInput({ cd: Number(e.target.value) })}
                className="h-1.5 w-full cursor-pointer appearance-none rounded-lg bg-silver/25 accent-racing"
              />
            </div>

            {/* Control 3: Wind (-40..+40 km/h) */}
            <div className="space-y-1 py-2">
              <div className="flex items-center justify-between gap-2">
                <label
                  htmlFor="aero-wind-slider"
                  className="text-[11px] font-medium text-silver"
                >
                  {aDict.controls.wind}
                </label>
                <span className="telemetry-num font-mono text-[11px] font-semibold text-white">
                  {activeInputs.windSpeedKmh > 0
                    ? `+${activeInputs.windSpeedKmh}`
                    : activeInputs.windSpeedKmh}{' '}
                  {dict.units.kmh}
                  <span className="ml-1 text-[9.5px] font-normal text-silver">
                    ({windStateLabel})
                  </span>
                </span>
              </div>
              <input
                id="aero-wind-slider"
                type="range"
                min={-40}
                max={40}
                step={2}
                value={activeInputs.windSpeedKmh}
                onChange={(e) =>
                  updateInput({ windSpeedKmh: Number(e.target.value) })
                }
                className="h-1.5 w-full cursor-pointer appearance-none rounded-lg bg-silver/25 accent-racing"
              />
            </div>

            {/* Control 4: Altitude (0-2500 m) + live ρ */}
            <div className="space-y-1 pt-2 pb-0.5">
              <div className="flex items-center justify-between gap-2">
                <label
                  htmlFor="aero-altitude-slider"
                  className="text-[11px] font-medium text-silver"
                >
                  {aDict.controls.altitude}
                </label>
                <span className="telemetry-num font-mono text-[11px] font-semibold text-white">
                  {activeInputs.altitudeM.toLocaleString(numLocale)} {dict.units.m}
                  <span className="ml-1.5 text-[9.5px] font-normal text-sky-300">
                    ρ {liveResult.airDensityKgM3.toFixed(3)}
                  </span>
                </span>
              </div>
              <input
                id="aero-altitude-slider"
                type="range"
                min={0}
                max={2500}
                step={50}
                value={activeInputs.altitudeM}
                onChange={(e) =>
                  updateInput({ altitudeM: Number(e.target.value) })
                }
                className="h-1.5 w-full cursor-pointer appearance-none rounded-lg bg-silver/25 accent-racing"
              />
            </div>
          </div>
        </div>
      </aside>

      {/* RIGHT COLUMN: Live Telemetry Area */}
      <div className="flex min-w-0 flex-col gap-3 lg:h-full lg:min-h-0">
        {/* Top Strip: 4-Card Single-Row Compact KPI Bar */}
        <section
          aria-label="Aerodynamics KPIs"
          className="grid shrink-0 grid-cols-2 gap-2.5 sm:grid-cols-4"
        >
          {/* KPI 1: True Aerodynamic Top Speed */}
          <div className="flex flex-col justify-between rounded-xl border border-silver/15 bg-anthracite px-3.5 py-2.5">
            <div className="flex items-center justify-between gap-1.5">
              <p className="truncate font-mono text-[9.5px] font-medium uppercase tracking-[0.14em] text-silver">
                {aDict.kpi.topSpeed}
              </p>
              {showVmaxDelta && (
                <span
                  className={`telemetry-num shrink-0 rounded px-1.5 py-0.5 font-mono text-[10px] font-semibold ${
                    vmaxDiff > 0
                      ? 'bg-emerald-500/15 text-emerald-400'
                      : 'bg-racing/20 text-red-400'
                  }`}
                >
                  {vmaxDiff > 0 ? '+' : '−'}
                  {formatNum(Math.abs(vmaxDiff), 1)}
                </span>
              )}
            </div>
            <div className="mt-1.5 flex items-baseline gap-1">
              <span className="telemetry-num font-mono text-xl font-semibold text-white xl:text-2xl">
                {formatNum(liveResult.vmaxKmh, 1)}
              </span>
              <span className="font-mono text-[11px] text-silver">
                {dict.units.kmh}
              </span>
            </div>
            <p className="telemetry-num mt-1 truncate font-mono text-[10px] text-silver/80">
              {baselineLabel}: {baselineFormatted} {dict.units.kmh}
            </p>
          </div>

          {/* KPI 2: Aero Drag */}
          <div className="flex flex-col justify-between rounded-xl border border-silver/15 bg-anthracite px-3.5 py-2.5">
            <p className="truncate font-mono text-[9.5px] font-medium uppercase tracking-[0.14em] text-silver">
              {aDict.kpi.drag}
            </p>
            <div className="mt-1.5 flex items-baseline gap-1">
              <span className="telemetry-num font-mono text-xl font-semibold text-white xl:text-2xl">
                {Math.round(liveResult.atTestSpeed.dragForceN).toLocaleString(numLocale)}
              </span>
              <span className="font-mono text-[11px] text-silver">N</span>
            </div>
            <p className="telemetry-num mt-1 truncate font-mono text-[10px] text-racing">
              {formatNum(liveResult.atTestSpeed.aeroPowerHp, 1)} {hpUnit} @{' '}
              {Math.round(effectiveSpeedKmh)} {dict.units.kmh}
            </p>
          </div>

          {/* KPI 3: Downforce */}
          <div className="flex flex-col justify-between rounded-xl border border-silver/15 bg-anthracite px-3.5 py-2.5">
            <p className="truncate font-mono text-[9.5px] font-medium uppercase tracking-[0.14em] text-silver">
              {aDict.kpi.downforce}
            </p>
            <div className="mt-1.5 flex items-baseline gap-1.5">
              <span className="telemetry-num font-mono text-xl font-semibold text-white xl:text-2xl">
                {formatNum(liveResult.atTestSpeed.downforceKgf, 1)}
              </span>
              <span className="font-mono text-[11px] text-sky-300">kgf</span>
            </div>
            <p className="telemetry-num mt-1 truncate font-mono text-[10px] text-silver/80">
              {Math.round(liveResult.atTestSpeed.downforceN).toLocaleString(numLocale)} N ·{' '}
              {aDict.kpi.frontRear} {liveResult.frontDownforcePct}/{liveResult.rearDownforcePct}%
            </p>
          </div>

          {/* KPI 4: Power Usage */}
          <div className="flex flex-col justify-between rounded-xl border border-silver/15 bg-anthracite px-3.5 py-2.5">
            <div className="flex items-center justify-between gap-1.5">
              <p className="truncate font-mono text-[9.5px] font-medium uppercase tracking-[0.14em] text-silver">
                {aDict.kpi.powerUsage}
              </p>
              <span
                className={`telemetry-num shrink-0 rounded px-1.5 py-0.5 font-mono text-[10px] font-semibold ${
                  exceedsVmax
                    ? 'bg-racing/25 text-red-400'
                    : 'bg-carbon text-white'
                }`}
              >
                {formatNum(liveResult.powerUsagePct, 0)}%
              </span>
            </div>
            <div className="mt-1.5 flex items-baseline gap-1">
              <span className="telemetry-num font-mono text-lg font-semibold text-white xl:text-xl">
                {Math.round(liveResult.atTestSpeed.totalRequiredPowerHp)}
              </span>
              <span className="telemetry-num font-mono text-[11px] text-silver">
                / {liveResult.wheelPowerHp} {hpUnit}
              </span>
            </div>
            <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-carbon">
              <div
                className={`h-full rounded-full transition-[width] duration-300 ${
                  exceedsVmax ? 'bg-racing' : 'bg-sky-400'
                }`}
                style={{ width: `${clampedUsageBarPct}%` }}
              />
            </div>
          </div>
        </section>

        {/* Narrow Desktop Switcher (lg to xl only) */}
        <div className="hidden shrink-0 items-center gap-1 self-start rounded-md border border-silver/20 bg-anthracite p-1 lg:inline-flex xl:hidden">
          <button
            type="button"
            onClick={() => setNarrowPanel('visual')}
            className={`inline-flex items-center gap-1.5 rounded px-3 py-1 font-mono text-[11px] font-medium transition-colors ${
              narrowPanel === 'visual'
                ? 'bg-racing text-white'
                : 'text-silver hover:text-white'
            }`}
          >
            <Wind className="h-3.5 w-3.5" />
            {aDict.views.tunnelTab}
          </button>
          <button
            type="button"
            onClick={() => setNarrowPanel('analysis')}
            className={`inline-flex items-center gap-1.5 rounded px-3 py-1 font-mono text-[11px] font-medium transition-colors ${
              narrowPanel === 'analysis'
                ? 'bg-racing text-white'
                : 'text-silver hover:text-white'
            }`}
          >
            <Gauge className="h-3.5 w-3.5" />
            {aDict.views.analysisTab}
          </button>
        </div>

        {/* Main Body: xl+ 58% / 42% split, lg..xl toggle, < lg stacked */}
        <div className="flex flex-col gap-4 lg:min-h-0 lg:flex-1 xl:grid xl:grid-cols-[minmax(0,58fr)_minmax(0,42fr)] xl:gap-3">
          {/* Left (~58%): 2-Tab Visual Card (3D Tunnel | 2D Power Balance Chart) */}
          <section
            className={`min-h-0 overflow-hidden rounded-xl border border-silver/15 bg-anthracite ${
              narrowPanel === 'visual'
                ? 'flex flex-col'
                : 'flex flex-col lg:hidden xl:flex'
            } lg:h-full`}
          >
            <div className="flex shrink-0 items-center border-b border-silver/15 px-3 py-2">
              <div
                className="inline-flex max-w-full flex-nowrap items-center gap-1 overflow-x-auto rounded-md border border-silver/20 bg-carbon p-0.5"
                role="tablist"
                aria-label="Aero visual views"
              >
                <button
                  type="button"
                  role="tab"
                  aria-selected={visualTab === 'tunnel'}
                  onClick={() => setVisualTab('tunnel')}
                  className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded px-2.5 py-1 font-mono text-[11px] font-medium tracking-wide transition-colors ${
                    visualTab === 'tunnel'
                      ? 'bg-racing text-white'
                      : 'text-silver hover:text-white'
                  }`}
                >
                  <Wind className="h-3 w-3" />
                  {aDict.views.tunnelTab}
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={visualTab === 'chart'}
                  onClick={() => setVisualTab('chart')}
                  className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded px-2.5 py-1 font-mono text-[11px] font-medium tracking-wide transition-colors ${
                    visualTab === 'chart'
                      ? 'bg-racing text-white'
                      : 'text-silver hover:text-white'
                  }`}
                >
                  <LineChart className="h-3 w-3" />
                  {aDict.views.chartTab}
                </button>
              </div>
            </div>

            <div className="min-h-0 flex-1">
              {visualTab === 'tunnel' ? (
                <AeroTunnel3D
                  result={liveResult}
                  dict={aDict.views}
                  speedUnit={dict.units.kmh}
                />
              ) : (
                <AeroCharts result={liveResult} locale={locale} dict={dict} />
              )}
            </div>
          </section>

          {/* Right (~42%): Aerodynamic Analysis Panel */}
          <div
            className={`min-h-0 ${
              narrowPanel === 'analysis' ? 'block' : 'block lg:hidden xl:block'
            } lg:h-full`}
          >
            {analysisPanel}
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
