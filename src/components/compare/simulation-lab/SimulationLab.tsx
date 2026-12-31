'use client';

import { useMemo, useState } from 'react';
import { Activity, Flag, Gauge } from 'lucide-react';
import type { Locale } from '@/i18n/config';
import type { Dictionary } from '@/i18n/get-dictionary';
import { getEngineCurve } from '@/lib/engineering/dyno';
import { runAccelerationSimulation } from '@/lib/engineering/simulation';
import type { VehicleWithBrand } from '@/types/vehicle';
import { DragStripModule } from './DragStripModule';
import { TelemetryComparisonModule } from './TelemetryComparisonModule';
import type { SimulationModuleDefinition, SimulationModuleId } from './types';

/**
 * Pluggable registry of Simulation Lab modules.
 * Future modules (e.g. Braking, Aero, Track Lap) can be added here as a single entry.
 */
const SIMULATION_MODULES: SimulationModuleDefinition[] = [
  {
    id: 'drag',
    getLabel: (labDict) => labDict.tabs.drag,
    icon: Flag,
    component: DragStripModule,
  },
  {
    id: 'telemetry',
    getLabel: (labDict) => labDict.tabs.telemetry,
    icon: Gauge,
    component: TelemetryComparisonModule,
  },
];

interface SimulationLabProps {
  vehicleA: VehicleWithBrand;
  vehicleB: VehicleWithBrand;
  locale: Locale;
  dict: Dictionary['compare'];
}

export function SimulationLab({
  vehicleA,
  vehicleB,
  locale,
  dict,
}: SimulationLabProps) {
  const labDict = dict.simulationLab;
  const [activeModuleId, setActiveModuleId] = useState<SimulationModuleId>(
    SIMULATION_MODULES[0].id
  );

  // Single source of truth: compute physics & dyno curves once per vehicle pair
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

  const activeModule =
    SIMULATION_MODULES.find((m) => m.id === activeModuleId) ??
    SIMULATION_MODULES[0];
  const ActiveComponent = activeModule.component;

  return (
    <section
      aria-label={labDict.title}
      className="overflow-hidden rounded-xl border border-silver/15 bg-anthracite"
    >
      {/* Header */}
      <div className="border-b border-silver/15 bg-carbon/60 px-4 py-4 sm:px-6 sm:py-5">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <p className="font-mono text-[10px] font-semibold uppercase tracking-[0.22em] text-racing">
              {labDict.eyebrow}
            </p>
            <h2 className="mt-1 text-lg font-semibold tracking-tight text-white sm:text-xl">
              {labDict.title}
            </h2>
            <p className="mt-1 max-w-2xl text-xs leading-relaxed text-silver sm:text-sm">
              {labDict.subtitle}
            </p>
          </div>

          <span className="inline-flex shrink-0 self-start items-center gap-1.5 rounded border border-silver/20 bg-anthracite px-2.5 py-1 font-mono text-[10px] font-medium text-silver">
            <Activity className="h-3 w-3 text-racing" />
            {labDict.physicsBadge}
          </span>
        </div>

        {/* Module Tabs + Color-Coded Vehicle Legend */}
        <div className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div
            className="inline-flex flex-wrap items-center gap-1 rounded-md border border-silver/20 bg-anthracite p-1"
            role="tablist"
            aria-label={labDict.title}
          >
            {SIMULATION_MODULES.map((mod) => {
              const Icon = mod.icon;
              const isSelected = mod.id === activeModule.id;
              return (
                <button
                  key={mod.id}
                  type="button"
                  role="tab"
                  aria-selected={isSelected}
                  onClick={() => setActiveModuleId(mod.id)}
                  className={`inline-flex min-h-[36px] items-center gap-2 rounded px-3 py-1.5 font-mono text-[11px] font-medium tracking-wide transition-colors sm:text-xs ${
                    isSelected
                      ? 'bg-racing text-white shadow-[0_0_14px_rgba(220,38,38,0.28)]'
                      : 'text-silver hover:text-white'
                  }`}
                >
                  <Icon className="h-3.5 w-3.5 shrink-0" />
                  {mod.getLabel(labDict)}
                </button>
              );
            })}
          </div>

          {/* Shared Vehicle A / B Color Identity Legend */}
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 font-mono text-[11px]">
            <span className="inline-flex items-center gap-1.5 text-white">
              <span className="h-2.5 w-2.5 rounded-full bg-racing" />
              <span className="text-silver">A:</span>
              <span className="font-semibold">
                {vehicleA.brand.name} {vehicleA.model}
              </span>
            </span>
            <span className="inline-flex items-center gap-1.5 text-white">
              <span className="h-2.5 w-2.5 rounded-full bg-sky-400" />
              <span className="text-silver">B:</span>
              <span className="font-semibold">
                {vehicleB.brand.name} {vehicleB.model}
              </span>
            </span>
          </div>
        </div>
      </div>

      {/* Active Module Viewport with Subtle Fade-In Transition */}
      <div
        key={`${activeModule.id}-${vehicleA.slug}-${vehicleB.slug}`}
        className="animate-telemetry-in p-4 sm:p-6"
      >
        <ActiveComponent
          vehicleA={vehicleA}
          vehicleB={vehicleB}
          simA={simA}
          simB={simB}
          curveA={curveA}
          curveB={curveB}
          locale={locale}
          dict={dict}
        />
      </div>
    </section>
  );
}
