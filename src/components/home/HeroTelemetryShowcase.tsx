'use client';

import { useMemo, useState } from 'react';
import dynamic from 'next/dynamic';
import Link from 'next/link';
import { ArrowRight } from 'lucide-react';
import type { Locale } from '@/i18n/config';
import type { Dictionary } from '@/i18n/get-dictionary';
import type { VehicleWithBrand } from '@/types/vehicle';
import { runAccelerationSimulation } from '@/lib/engineering/simulation';
import {
  getDefaultBrakingInputs,
  runBrakingSimulation,
} from '@/lib/physics/braking';
import {
  getDefaultAeroInputs,
  runAeroSimulation,
} from '@/lib/physics/aero';

const AeroTunnel3D = dynamic(
  () =>
    import('@/components/simulator/AeroTunnel3D').then((m) => m.AeroTunnel3D),
  {
    ssr: false,
    loading: () => (
      <div className="flex h-[240px] w-full items-center justify-center bg-[#0B0B0D] bg-cockpit-grid">
        <div className="inline-flex items-center gap-2 rounded border border-silver/15 bg-carbon/90 px-3 py-1.5 font-mono text-[10px] uppercase tracking-wider text-silver">
          <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-racing" />
          3D CFD
        </div>
      </div>
    ),
  }
);

interface HeroTelemetryShowcaseProps {
  vehicles: VehicleWithBrand[];
  locale: Locale;
  dict: Dictionary['hero']['showcase'];
  aeroViewsDict: Dictionary['simulator']['aero']['views'];
  units: Dictionary['simulator']['units'];
}

export function HeroTelemetryShowcase({
  vehicles,
  locale,
  dict,
  aeroViewsDict,
  units,
}: HeroTelemetryShowcaseProps) {
  const [activeIdx, setActiveIdx] = useState(0);
  const numLocale = locale === 'tr' ? 'tr-TR' : 'en-US';
  const hpUnit = locale === 'tr' ? 'BG' : 'HP';

  const safeIdx = activeIdx < vehicles.length ? activeIdx : 0;
  const activeVehicle = vehicles[safeIdx];

  const metrics = useMemo(() => {
    const accel = runAccelerationSimulation(activeVehicle);
    const braking = runBrakingSimulation(
      activeVehicle,
      getDefaultBrakingInputs(activeVehicle)
    );
    const aero = runAeroSimulation(activeVehicle, {
      ...getDefaultAeroInputs(activeVehicle),
      testSpeedKmh: 240,
    });
    return { accel, braking, aero };
  }, [activeVehicle]);

  const formatNum = (val: number | null, decimals = 1) => {
    if (val === null || !Number.isFinite(val)) return '—';
    return val.toLocaleString(numLocale, {
      minimumFractionDigits: decimals,
      maximumFractionDigits: decimals,
    });
  };

  return (
    <div className="overflow-hidden rounded-2xl border border-silver/20 bg-anthracite shadow-[0_24px_70px_rgba(0,0,0,0.6)]">
      {/* Top Bar: Vehicle Switcher Tabs + LIVE 3D badge */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-silver/15 bg-carbon/85 px-3 py-2.5">
        <div className="flex flex-wrap items-center gap-1" role="tablist">
          {vehicles.map((v, idx) => {
            const isSelected = idx === safeIdx;
            const shortName = v.trim ? `${v.model} ${v.trim}` : v.model;
            return (
              <button
                key={v.id}
                type="button"
                role="tab"
                aria-selected={isSelected}
                onClick={() => setActiveIdx(idx)}
                className={`rounded-md px-2.5 py-1 font-mono text-[10.5px] font-medium transition-colors ${
                  isSelected
                    ? 'bg-racing text-white shadow-[0_0_12px_rgba(220,38,38,0.3)]'
                    : 'border border-silver/15 bg-anthracite text-silver hover:border-silver/35 hover:text-white'
                }`}
              >
                {shortName}
              </button>
            );
          })}
        </div>

        <span className="inline-flex shrink-0 items-center gap-1.5 rounded border border-emerald-500/30 bg-emerald-500/10 px-2 py-0.5 font-mono text-[9.5px] font-semibold tracking-wider text-emerald-400">
          <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
          {dict.liveBadge}
        </span>
      </div>

      {/* 3D Wind Tunnel Preview Viewport */}
      <div className="relative h-[240px] w-full border-b border-silver/15 bg-[#0B0B0D] sm:h-[268px]">
        <AeroTunnel3D
          result={metrics.aero}
          dict={aeroViewsDict}
          speedUnit={units.kmh}
          preview
        />
      </div>

      {/* Live Computed 3-Metric Strip */}
      <div className="grid grid-cols-3 divide-x divide-silver/15 border-b border-silver/15 bg-carbon/60">
        <div className="px-3.5 py-3">
          <p className="font-mono text-[9.5px] uppercase tracking-[0.12em] text-silver">
            {dict.zeroTo100}
          </p>
          <p className="telemetry-num mt-1 font-mono text-base font-semibold text-white sm:text-lg">
            {formatNum(metrics.accel.zeroTo100Sec, 2)}
            <span className="ml-1 text-[10px] font-normal text-silver">
              {units.sec}
            </span>
          </p>
        </div>

        <div className="px-3.5 py-3">
          <p className="font-mono text-[9.5px] uppercase tracking-[0.12em] text-silver">
            {dict.hundredToZero}
          </p>
          <p className="telemetry-num mt-1 font-mono text-base font-semibold text-white sm:text-lg">
            {formatNum(metrics.braking.totalDistanceM, 1)}
            <span className="ml-1 text-[10px] font-normal text-silver">
              {units.m}
            </span>
          </p>
        </div>

        <div className="px-3.5 py-3">
          <p className="font-mono text-[9.5px] uppercase tracking-[0.12em] text-silver">
            {dict.trueVmax}
          </p>
          <p className="telemetry-num mt-1 font-mono text-base font-semibold text-sky-300 sm:text-lg">
            {formatNum(metrics.aero.vmaxKmh, 1)}
            <span className="ml-1 text-[10px] font-normal text-silver">
              {units.kmh}
            </span>
          </p>
        </div>
      </div>

      {/* Bottom Action Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 bg-anthracite px-4 py-3">
        <div className="min-w-0">
          <p className="truncate text-xs font-semibold text-white">
            {activeVehicle.brand.name} {activeVehicle.model}{' '}
            <span className="font-normal text-silver">{activeVehicle.trim}</span>
          </p>
          <p className="telemetry-num font-mono text-[10px] text-silver">
            {activeVehicle.horsepower} {hpUnit} · {activeVehicle.torque_nm} Nm ·{' '}
            {activeVehicle.specs.weight_kg} {units.kg}
          </p>
        </div>

        <Link
          href={`/${locale}/simulator/acceleration?vehicle=${activeVehicle.slug}`}
          className="inline-flex shrink-0 items-center gap-1.5 rounded-md border border-racing/50 bg-racing/15 px-3 py-1.5 font-mono text-[10.5px] font-semibold text-white transition-colors hover:bg-racing"
        >
          <span>{dict.simulateCta}</span>
          <ArrowRight className="h-3.5 w-3.5" />
        </Link>
      </div>
    </div>
  );
}
