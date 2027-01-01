import type { ComponentType } from 'react';
import type { Locale } from '@/i18n/config';
import type { Dictionary } from '@/i18n/get-dictionary';
import type { EngineCurve } from '@/lib/engineering/dyno';
import type { SimulationResult } from '@/lib/engineering/simulation';
import type { VehicleWithBrand } from '@/types/vehicle';

export type SimulationModuleId = 'drag' | 'telemetry' | (string & {});

/**
 * Shared contract passed to every pluggable module inside `SimulationLab`.
 * New simulation modules (e.g. Braking, Aero, Track Lap) can be added by
 * implementing this interface and registering in `SIMULATION_MODULES`.
 */
export interface SimulationModuleProps {
  vehicleA: VehicleWithBrand;
  vehicleB: VehicleWithBrand;
  simA: SimulationResult;
  simB: SimulationResult;
  curveA: EngineCurve;
  curveB: EngineCurve;
  locale: Locale;
  dict: Dictionary['compare'];
  /** Compact single-viewport cockpit layout (used in `/simulator/drag`) */
  compact?: boolean;
  /** Optional initial track distance (400m or 1000m) */
  initialDistance?: 400 | 1000;
  /** Optional callback when user switches track distance */
  onDistanceChange?: (distance: 400 | 1000) => void;
}

export interface SimulationModuleDefinition {
  id: SimulationModuleId;
  /** Key or getter for localized tab label */
  getLabel: (dict: Dictionary['compare']['simulationLab']) => string;
  icon: ComponentType<{ className?: string }>;
  component: ComponentType<SimulationModuleProps>;
}
