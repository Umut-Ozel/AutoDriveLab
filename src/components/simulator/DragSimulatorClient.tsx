'use client';

import { useEffect, useMemo, useState } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { ArrowLeftRight, ChevronDown, Pencil } from 'lucide-react';
import type { Locale } from '@/i18n/config';
import type { Dictionary } from '@/i18n/get-dictionary';
import { getEngineCurve } from '@/lib/engineering/dyno';
import {
  getDistanceMilestone,
  runAccelerationSimulation,
  sampleSimulationAtTime,
} from '@/lib/engineering/simulation';
import {
  decodeCustomDraft,
  encodeCustomDraft,
  useCustomVehicles,
  type CustomVehicleDraft,
} from '@/lib/custom-vehicles';
import { slugifyFilenamePart } from '@/lib/telemetry-card';
import type { VehicleWithBrand } from '@/types/vehicle';
import { DragStripModule } from '@/components/compare/simulation-lab/DragStripModule';
import { SimulatorCockpitHeader } from './SimulatorCockpitHeader';
import { ShareTelemetryMenu } from './ShareTelemetryMenu';
import { CustomVehicleModal } from './CustomVehicleModal';
import { InlineDeleteConfirm } from './InlineDeleteConfirm';
import { VehicleSelectOptions } from './VehicleSelectOptions';

interface DragShareParams {
  cva?: string;
  cvb?: string;
  dist?: string;
}

interface DragSimulatorClientProps {
  vehicles: VehicleWithBrand[];
  initialSlugA: string;
  initialSlugB: string;
  initialShareParams?: DragShareParams;
  locale: Locale;
  compareDict: Dictionary['compare'];
  simulatorDict: Dictionary['simulator'];
}

export function DragSimulatorClient({
  vehicles: catalogVehicles,
  initialSlugA,
  initialSlugB,
  initialShareParams,
  locale,
  compareDict,
  simulatorDict,
}: DragSimulatorClientProps) {
  const router = useRouter();
  const pathname = usePathname();
  const numLocale = locale === 'tr' ? 'tr-TR' : 'en-US';
  const hpUnit = locale === 'tr' ? 'BG' : 'HP';
  const secUnit = simulatorDict.units.sec;
  const kmhUnit = simulatorDict.units.kmh;

  const urlDraftA = useMemo(
    () => decodeCustomDraft(initialShareParams?.cva),
    [initialShareParams?.cva]
  );
  const urlDraftB = useMemo(
    () => decodeCustomDraft(initialShareParams?.cvb),
    [initialShareParams?.cvb]
  );
  const urlSharedDrafts = useMemo(
    () => [urlDraftA, urlDraftB].filter((d): d is CustomVehicleDraft => d !== null),
    [urlDraftA, urlDraftB]
  );

  const {
    savedDrafts,
    mergedDrafts,
    customVehicles,
    allVehicles,
    upsertDraft,
    deleteDraft,
  } = useCustomVehicles(catalogVehicles, urlSharedDrafts);

  const [slugA, setSlugA] = useState(
    urlDraftA ? `custom-${urlDraftA.id}` : initialSlugA
  );
  const [slugB, setSlugB] = useState(
    urlDraftB ? `custom-${urlDraftB.id}` : initialSlugB
  );
  const [distance, setDistance] = useState<400 | 1000>(
    initialShareParams?.dist === '1000' ? 1000 : 400
  );
  const [customModalOpen, setCustomModalOpen] = useState(false);
  const [editingDraft, setEditingDraft] = useState<CustomVehicleDraft | null>(
    null
  );
  const [targetSlot, setTargetSlot] = useState<'a' | 'b'>('a');

  useEffect(() => {
    if (!urlDraftA) setSlugA(initialSlugA);
    if (!urlDraftB) setSlugB(initialSlugB);
  }, [initialSlugA, initialSlugB, urlDraftA, urlDraftB]);

  const vehicleMap = useMemo(
    () => new Map(allVehicles.map((v) => [v.slug, v])),
    [allVehicles]
  );

  const vehicleA = vehicleMap.get(slugA) ?? allVehicles[0];
  const vehicleB = vehicleMap.get(slugB) ?? allVehicles[1] ?? allVehicles[0];

  const draftA = useMemo(
    () =>
      vehicleA.isCustom
        ? mergedDrafts.find((d) => `custom-${d.id}` === vehicleA.slug) ?? null
        : null,
    [vehicleA, mergedDrafts]
  );
  const draftB = useMemo(
    () =>
      vehicleB.isCustom
        ? mergedDrafts.find((d) => `custom-${d.id}` === vehicleB.slug) ?? null
        : null,
    [vehicleB, mergedDrafts]
  );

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

  const handleSaveCustom = (draft: CustomVehicleDraft) => {
    const created = upsertDraft(draft);
    if (targetSlot === 'a') {
      setSlugA(created.slug);
    } else {
      setSlugB(created.slug);
    }
  };

  const handleDeleteCustom = (id: string) => {
    deleteDraft(id);
    const deletedSlug = `custom-${id}`;
    if (slugA === deletedSlug || slugB === deletedSlug) {
      const nextA =
        slugA === deletedSlug
          ? (
              catalogVehicles.find((v) => v.slug !== slugB) ??
              catalogVehicles[0]
            ).slug
          : slugA;
      const nextB =
        slugB === deletedSlug
          ? (
              catalogVehicles.find((v) => v.slug !== nextA) ??
              catalogVehicles[1] ??
              catalogVehicles[0]
            ).slug
          : slugB;
      setSlugA(nextA);
      setSlugB(nextB);
      router.replace(`${pathname}?a=${nextA}&b=${nextB}`, { scroll: false });
    }
  };

  const simA = useMemo(
    () => runAccelerationSimulation(vehicleA, { maxTimeSec: 36 }),
    [vehicleA]
  );
  const simB = useMemo(
    () => runAccelerationSimulation(vehicleB, { maxTimeSec: 36 }),
    [vehicleB]
  );
  const curveA = useMemo(() => getEngineCurve(vehicleA), [vehicleA]);
  const curveB = useMemo(() => getEngineCurve(vehicleB), [vehicleB]);

  const formatNum = (value: number | null, decimals = 2) => {
    if (value === null || !Number.isFinite(value)) return '—';
    return value.toLocaleString(numLocale, {
      minimumFractionDigits: decimals,
      maximumFractionDigits: decimals,
    });
  };

  const titleA = vehicleA.isCustom
    ? vehicleA.model
    : `${vehicleA.brand.name} ${vehicleA.model} ${vehicleA.trim}`.trim();
  const titleB = vehicleB.isCustom
    ? vehicleB.model
    : `${vehicleB.brand.name} ${vehicleB.model} ${vehicleB.trim}`.trim();

  const buildShareUrl = () => {
    const origin =
      typeof window !== 'undefined'
        ? window.location.origin
        : 'https://autodrivelab.vercel.app';
    const params = new URLSearchParams();
    params.set('a', vehicleA.slug);
    params.set('b', vehicleB.slug);
    if (draftA) {
      params.set('cva', encodeCustomDraft(draftA));
    }
    if (draftB) {
      params.set('cvb', encodeCustomDraft(draftB));
    }
    if (distance !== 400) {
      params.set('dist', String(distance));
    }
    return `${origin}${pathname}?${params.toString()}`;
  };

  const buildCardPayload = () => {
    const mA = getDistanceMilestone(simA, distance);
    const mB = getDistanceMilestone(simB, distance);
    const tA = mA?.timeSec ?? null;
    const tB = mB?.timeSec ?? null;
    const trapA = mA?.trapSpeedKmh ?? null;
    const trapB = mB?.trapSpeedKmh ?? null;
    const gapWord = locale === 'tr' ? 'fark' : 'gap';

    let outcomeWinner: 'a' | 'b' | 'tie' = 'tie';
    let winnerLabel = compareDict.simulationLab.drag.tieResult;
    let gapSubtext = `${distance}m`;
    if (tA !== null && (tB === null || tA < tB - 0.005)) {
      outcomeWinner = 'a';
      winnerLabel = titleA;
      const bPos = sampleSimulationAtTime(simB.timeSeries, tA);
      const timeGap = tB !== null ? tB - tA : 0;
      const distGap = Math.max(0, distance - bPos.distanceM);
      gapSubtext = `${formatNum(timeGap, 2)} ${secUnit} ${gapWord} · ${formatNum(distGap, 1)} m`;
    } else if (tB !== null && (tA === null || tB < tA - 0.005)) {
      outcomeWinner = 'b';
      winnerLabel = titleB;
      const aPos = sampleSimulationAtTime(simA.timeSeries, tB);
      const timeGap = tA !== null ? tA - tB : 0;
      const distGap = Math.max(0, distance - aPos.distanceM);
      gapSubtext = `${formatNum(timeGap, 2)} ${secUnit} ${gapWord} · ${formatNum(distGap, 1)} m`;
    }

    const aFaster100 =
      simA.zeroTo100Sec !== null &&
      simB.zeroTo100Sec !== null &&
      simA.zeroTo100Sec < simB.zeroTo100Sec - 0.005;
    const bFaster100 =
      simA.zeroTo100Sec !== null &&
      simB.zeroTo100Sec !== null &&
      simB.zeroTo100Sec < simA.zeroTo100Sec - 0.005;

    const aFasterDist =
      tA !== null && tB !== null && tA < tB - 0.005;
    const bFasterDist =
      tA !== null && tB !== null && tB < tA - 0.005;

    const aHigherTrap =
      trapA !== null && trapB !== null && trapA > trapB + 0.05;
    const bHigherTrap =
      trapA !== null && trapB !== null && trapB > trapA + 0.05;

    const fileSlugA = vehicleA.isCustom
      ? slugifyFilenamePart(vehicleA.model)
      : vehicleA.slug;
    const fileSlugB = vehicleB.isCustom
      ? slugifyFilenamePart(vehicleB.model)
      : vehicleB.slug;

    return {
      locale,
      filename: `autodrivelab-drag-${fileSlugA}-vs-${fileSlugB}.png`,
      moduleTitle: simulatorDict.dragPage.title,
      vehicleTitle: `${titleA}  vs  ${titleB}`,
      versusHeader: {
        leftTitle: titleA,
        rightTitle: titleB,
      },
      vehicleSubtitle: `${vehicleA.horsepower} ${hpUnit} / ${vehicleA.specs.weight_kg} ${simulatorDict.units.kg}  vs  ${vehicleB.horsepower} ${hpUnit} / ${vehicleB.specs.weight_kg} ${simulatorDict.units.kg}`,
      kpis: [
        {
          label: compareDict.simulationLab.drag.winner,
          value: winnerLabel,
          subtext: gapSubtext,
          accent:
            outcomeWinner === 'a'
              ? ('red' as const)
              : outcomeWinner === 'b'
                ? ('blue' as const)
                : ('emerald' as const),
          wrapValue: true,
        },
        {
          label: `0–100 ${kmhUnit}`,
          value: '',
          accent: 'red' as const,
          rows: [
            {
              label: 'A',
              value:
                simA.zeroTo100Sec !== null
                  ? `${formatNum(simA.zeroTo100Sec, 2)} ${secUnit}`
                  : '—',
              color: 'red' as const,
              highlight: aFaster100,
            },
            {
              label: 'B',
              value:
                simB.zeroTo100Sec !== null
                  ? `${formatNum(simB.zeroTo100Sec, 2)} ${secUnit}`
                  : '—',
              color: 'blue' as const,
              highlight: bFaster100,
            },
          ],
        },
        {
          label: `${distance}m`,
          value: '',
          accent: 'blue' as const,
          rows: [
            {
              label: 'A',
              value: tA !== null ? `${formatNum(tA, 2)} ${secUnit}` : '—',
              color: 'red' as const,
              highlight: aFasterDist,
            },
            {
              label: 'B',
              value: tB !== null ? `${formatNum(tB, 2)} ${secUnit}` : '—',
              color: 'blue' as const,
              highlight: bFasterDist,
            },
          ],
        },
        {
          label: compareDict.simulationLab.drag.trapSpeed,
          value: '',
          accent: 'amber' as const,
          rows: [
            {
              label: 'A',
              value: trapA !== null ? `${formatNum(trapA, 1)} ${kmhUnit}` : '—',
              color: 'red' as const,
              highlight: aHigherTrap,
            },
            {
              label: 'B',
              value: trapB !== null ? `${formatNum(trapB, 1)} ${kmhUnit}` : '—',
              color: 'blue' as const,
              highlight: bHigherTrap,
            },
          ],
        },
      ],
      conditions: [
        `${distance}m Drag`,
        `A: ${vehicleA.specs.drivetrain}`,
        `B: ${vehicleB.specs.drivetrain}`,
      ],
      footerNote: simulatorDict.share.cardFooter,
    };
  };

  return (
    <>
      <SimulatorCockpitHeader
        locale={locale}
        title={simulatorDict.dragPage.title}
        backLabel={simulatorDict.backToHub}
        physicsBadge={simulatorDict.physicsBadge}
        rightSlot={
          <ShareTelemetryMenu
            dict={simulatorDict.share}
            buildShareUrl={buildShareUrl}
            buildCardPayload={buildCardPayload}
          />
        }
      />

      <div className="lg:min-h-0 lg:flex-1">
        <div className="flex flex-col gap-4 lg:h-full lg:min-h-0 lg:gap-3">
          {/* Slim Single-Row Vehicle A / Swap / Vehicle B + Custom Vehicle Strip */}
          <div className="grid shrink-0 grid-cols-1 items-center gap-2.5 rounded-xl border border-silver/15 bg-anthracite px-3.5 py-2.5 md:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)_auto] md:gap-2.5">
            {/* Vehicle A */}
            <div className="flex min-w-0 items-center gap-2">
              <label
                htmlFor="drag-vehicle-a"
                className="inline-flex shrink-0 items-center gap-1.5 font-mono text-[10px] font-semibold uppercase tracking-[0.16em] text-silver"
              >
                <span className="h-2 w-2 rounded-full bg-racing" />
                <span className="hidden sm:inline">{compareDict.vehicleA}</span>
                <span className="sm:hidden">A</span>
              </label>
              <div className="relative min-w-0 flex-1">
                <select
                  id="drag-vehicle-a"
                  value={vehicleA.slug}
                  onChange={(e) => handleChangeA(e.target.value)}
                  className="min-h-[34px] w-full appearance-none rounded-md border border-silver/20 bg-carbon py-1 pl-3 pr-8 text-xs font-medium text-white transition-colors focus:border-racing focus:outline-none sm:text-sm"
                >
                  <VehicleSelectOptions
                    customVehicles={customVehicles}
                    catalogVehicles={catalogVehicles}
                    customGroupLabel={simulatorDict.customVehicle.savedGroup}
                    catalogGroupLabel={
                      simulatorDict.customVehicle.catalogGroup
                    }
                    powerUnit={hpUnit}
                  />
                </select>
                <ChevronDown
                  className="pointer-events-none absolute right-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-silver"
                  aria-hidden="true"
                />
              </div>
              {vehicleA.isCustom && draftA && (
                <div className="inline-flex shrink-0 items-center gap-1">
                  <button
                    type="button"
                    onClick={() => {
                      setTargetSlot('a');
                      setEditingDraft(draftA);
                      setCustomModalOpen(true);
                    }}
                    title={simulatorDict.customVehicle.editAction}
                    className="inline-flex h-[34px] w-[34px] shrink-0 items-center justify-center rounded-md border border-silver/20 bg-carbon text-silver transition-colors hover:border-silver/40 hover:text-white"
                  >
                    <Pencil className="h-3.5 w-3.5" />
                  </button>
                  <InlineDeleteConfirm
                    key={`del-a-${draftA.id}`}
                    boxed
                    onConfirm={() => handleDeleteCustom(draftA.id)}
                    title={simulatorDict.customVehicle.deleteVehicle}
                    confirmLabel={simulatorDict.customVehicle.confirmYes}
                    cancelLabel={simulatorDict.customVehicle.cancel}
                  />
                </div>
              )}
            </div>

            {/* Swap Button */}
            <div className="flex justify-center">
              <button
                type="button"
                onClick={handleSwap}
                aria-label={compareDict.swap}
                title={compareDict.swap}
                className="inline-flex h-[34px] items-center gap-2 rounded-md border border-racing bg-racing px-3 font-mono text-xs font-medium text-white shadow-[0_0_16px_rgba(220,38,38,0.22)] transition-transform duration-200 hover:bg-racing-hover active:scale-95 motion-reduce:transition-none md:w-[34px] md:justify-center md:rounded-full md:px-0"
              >
                <ArrowLeftRight className="h-3.5 w-3.5 shrink-0" />
                <span className="md:hidden">{compareDict.swap}</span>
              </button>
            </div>

            {/* Vehicle B */}
            <div className="flex min-w-0 items-center gap-2">
              <label
                htmlFor="drag-vehicle-b"
                className="inline-flex shrink-0 items-center gap-1.5 font-mono text-[10px] font-semibold uppercase tracking-[0.16em] text-silver"
              >
                <span className="h-2 w-2 rounded-full bg-sky-400" />
                <span className="hidden sm:inline">{compareDict.vehicleB}</span>
                <span className="sm:hidden">B</span>
              </label>
              <div className="relative min-w-0 flex-1">
                <select
                  id="drag-vehicle-b"
                  value={vehicleB.slug}
                  onChange={(e) => handleChangeB(e.target.value)}
                  className="min-h-[34px] w-full appearance-none rounded-md border border-silver/20 bg-carbon py-1 pl-3 pr-8 text-xs font-medium text-white transition-colors focus:border-sky-400 focus:outline-none sm:text-sm"
                >
                  <VehicleSelectOptions
                    customVehicles={customVehicles}
                    catalogVehicles={catalogVehicles}
                    customGroupLabel={simulatorDict.customVehicle.savedGroup}
                    catalogGroupLabel={
                      simulatorDict.customVehicle.catalogGroup
                    }
                    powerUnit={hpUnit}
                  />
                </select>
                <ChevronDown
                  className="pointer-events-none absolute right-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-silver"
                  aria-hidden="true"
                />
              </div>
              {vehicleB.isCustom && draftB && (
                <div className="inline-flex shrink-0 items-center gap-1">
                  <button
                    type="button"
                    onClick={() => {
                      setTargetSlot('b');
                      setEditingDraft(draftB);
                      setCustomModalOpen(true);
                    }}
                    title={simulatorDict.customVehicle.editAction}
                    className="inline-flex h-[34px] w-[34px] shrink-0 items-center justify-center rounded-md border border-silver/20 bg-carbon text-silver transition-colors hover:border-silver/40 hover:text-white"
                  >
                    <Pencil className="h-3.5 w-3.5" />
                  </button>
                  <InlineDeleteConfirm
                    key={`del-b-${draftB.id}`}
                    boxed
                    onConfirm={() => handleDeleteCustom(draftB.id)}
                    title={simulatorDict.customVehicle.deleteVehicle}
                    confirmLabel={simulatorDict.customVehicle.confirmYes}
                    cancelLabel={simulatorDict.customVehicle.cancel}
                  />
                </div>
              )}
            </div>

            {/* + Custom Vehicle Trigger */}
            <button
              type="button"
              onClick={() => {
                setTargetSlot('a');
                setEditingDraft(null);
                setCustomModalOpen(true);
              }}
              className="inline-flex h-[34px] shrink-0 items-center justify-center gap-1 rounded-md border border-racing/45 bg-racing/15 px-2.5 font-mono text-[10.5px] font-semibold text-white transition-colors hover:bg-racing"
            >
              {simulatorDict.customVehicle.addButton}
            </button>
          </div>

          {/* Shared Drag Strip Module in Compact Cockpit Mode */}
          <div className="rounded-xl border border-silver/15 bg-anthracite p-3.5 sm:p-4 lg:flex lg:min-h-0 lg:flex-1 lg:flex-col">
            <DragStripModule
              vehicleA={vehicleA}
              vehicleB={vehicleB}
              simA={simA}
              simB={simB}
              curveA={curveA}
              curveB={curveB}
              locale={locale}
              dict={compareDict}
              compact
              initialDistance={distance}
              onDistanceChange={setDistance}
            />
          </div>
        </div>
      </div>

      <CustomVehicleModal
        open={customModalOpen}
        onClose={() => setCustomModalOpen(false)}
        catalogVehicles={catalogVehicles}
        savedDrafts={savedDrafts}
        initialEditDraft={editingDraft}
        dict={simulatorDict.customVehicle}
        powerUnit={hpUnit}
        onSave={handleSaveCustom}
        onDelete={handleDeleteCustom}
      />
    </>
  );
}
