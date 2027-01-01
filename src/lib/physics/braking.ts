import type { Vehicle } from '@/types/vehicle';
import {
  clamp,
  computeLongitudinalForces,
  inferFactoryBrakeType,
  PHYSICS_CONSTANTS,
  sanitizeVehiclePhysics,
  type BrakeSystemType,
  type TireClass,
} from './core';

export type { BrakeSystemType, TireClass };

export const BRAKING_CONSTANTS = {
  AIR_DENSITY_KG_M3: PHYSICS_CONSTANTS.AIR_DENSITY_SEA_LEVEL,
  GRAVITY_MS2: PHYSICS_CONSTANTS.GRAVITY_MS2,
  DT_SEC: 0.01,
  AMBIENT_ROTOR_TEMP_C: 90,
  FRONT_BRAKE_BIAS: 0.72,
  STEEL_SPECIFIC_HEAT_J_KG_K: 460,
  CCB_SPECIFIC_HEAT_J_KG_K: 800,
  STEEL_FADE_START_C: 550,
  STEEL_FADE_FULL_C: 920,
  CCB_FADE_START_C: 900,
  CCB_FADE_FULL_C: 1320,
  MAX_DYNAMIC_FRONT_PCT: 92,
} as const;

export type SurfacePreset = 'dry' | 'wet' | 'snow';

/** Reference dry/wet/snow friction levels (dry adapts to each vehicle's tire class) */
export const SURFACE_MU_PRESETS: Record<SurfacePreset, number> = {
  dry: 1.2,
  wet: 0.72,
  snow: 0.3,
};

export function getSurfaceMuPresetsForVehicle(
  vehicle?: Partial<Vehicle> | null
): Record<SurfacePreset, number> {
  const phys = sanitizeVehiclePhysics(vehicle);
  const dry = phys.tireProfile.dryMu;
  const wet = Math.round(dry * 0.64 * 100) / 100;
  return {
    dry,
    wet,
    snow: 0.3,
  };
}

export interface BrakingInputs {
  /** Initial vehicle speed in km/h (60..320) */
  initialSpeedKmh: number;
  /** Tire-road friction coefficient μ (0.20..1.35) */
  surfaceMu: number;
  /** Rotor technology: cast-iron steel vs carbon-ceramic (CCB) */
  brakeType: BrakeSystemType;
  /** Number of consecutive full-ABS stops (1..5) */
  consecutiveStops: number;
  /** Driver reaction time in seconds (0.00..1.20; 0.00 = track/instrumented test) */
  reactionTimeSec: number;
}

export interface SanitizedBrakingContext {
  massKg: number;
  cd: number;
  frontalAreaM2: number;
  crr: number;
  wheelbaseM: number;
  cgHeightM: number;
  staticFrontPct: number;
  downforceCl: number;
  tireClass: TireClass;
  factoryBrakeType: BrakeSystemType;
  inputs: BrakingInputs;
  usedFallbackFields: string[];
}

export interface BrakingDistancePoint {
  distanceM: number;
  timeSec: number;
  speedKmh: number;
  decelG: number;
  rotorTempC: number;
  phase: 'reaction' | 'braking';
}

export interface RepeatStopSummary {
  stopNumber: number;
  brakingDistanceM: number;
  totalDistanceM: number;
  brakingTimeSec: number;
  peakRotorTempC: number;
  fadeLossPct: number;
}

export interface ReferenceStopRow {
  speedKmh: number;
  brakingDistanceM: number;
  totalDistanceM: number;
  totalTimeSec: number;
}

export interface BrakingResult {
  factoryBrakeType: BrakeSystemType;
  tireClass: TireClass;
  inputs: BrakingInputs;
  massKg: number;
  usedFallbackFields: string[];
  /** Distances (m) */
  reactionDistanceM: number;
  brakingDistanceM: number;
  totalDistanceM: number;
  /** Times (s) */
  reactionTimeSec: number;
  brakingTimeSec: number;
  totalTimeSec: number;
  /** Deceleration metrics */
  avgDecelG: number;
  avgDecelMs2: number;
  peakDecelG: number;
  peakDecelMs2: number;
  /** Energy & thermal metrics */
  totalKineticEnergyMj: number;
  brakeEnergyMj: number;
  aeroEnergyMj: number;
  rollingEnergyMj: number;
  brakeEnergyPct: number;
  aeroEnergyPct: number;
  rollingEnergyPct: number;
  peakRotorTempC: number;
  fadeLossPct: number;
  fadeSeverity: 'none' | 'moderate' | 'severe';
  /** Longitudinal weight transfer (%) */
  staticFrontPct: number;
  staticRearPct: number;
  dynamicFrontPct: number;
  dynamicRearPct: number;
  weightTransferPct: number;
  /** Distance-domain telemetry points for the active stop */
  distanceSeries: BrakingDistancePoint[];
  /** Thermal & fade progression across stops 1..5 */
  repeatStops: RepeatStopSummary[];
}

export function getFactoryBrakeType(
  vehicle?: Partial<Vehicle> | null
): BrakeSystemType {
  return inferFactoryBrakeType(vehicle);
}

export function getDefaultBrakingInputs(
  vehicle?: Partial<Vehicle> | null
): BrakingInputs {
  const phys = sanitizeVehiclePhysics(vehicle);
  return {
    initialSpeedKmh: 100,
    surfaceMu: phys.tireProfile.dryMu,
    brakeType: phys.factoryBrakeType,
    consecutiveStops: 1,
    reactionTimeSec: 0,
  };
}

/**
 * Bulletproof braking sanitizer backed by unified `sanitizeVehiclePhysics`.
 */
export function sanitizeBrakingInput(
  vehicle?: Partial<Vehicle> | null,
  partialInputs?: Partial<BrakingInputs> | null
): SanitizedBrakingContext {
  const phys = sanitizeVehiclePhysics(vehicle);
  const defaults = getDefaultBrakingInputs(vehicle);

  const rawBrakeType = partialInputs?.brakeType;
  const brakeType: BrakeSystemType =
    rawBrakeType === 'steel' || rawBrakeType === 'ccb'
      ? rawBrakeType
      : defaults.brakeType;

  const inputs: BrakingInputs = {
    initialSpeedKmh: clamp(
      typeof partialInputs?.initialSpeedKmh === 'number' &&
        Number.isFinite(partialInputs.initialSpeedKmh)
        ? partialInputs.initialSpeedKmh
        : defaults.initialSpeedKmh,
      60,
      320
    ),
    surfaceMu: clamp(
      typeof partialInputs?.surfaceMu === 'number' &&
        Number.isFinite(partialInputs.surfaceMu)
        ? partialInputs.surfaceMu
        : defaults.surfaceMu,
      0.2,
      1.35
    ),
    brakeType,
    consecutiveStops: Math.round(
      clamp(
        typeof partialInputs?.consecutiveStops === 'number' &&
          Number.isFinite(partialInputs.consecutiveStops)
          ? partialInputs.consecutiveStops
          : defaults.consecutiveStops,
        1,
        5
      )
    ),
    reactionTimeSec: clamp(
      typeof partialInputs?.reactionTimeSec === 'number' &&
        Number.isFinite(partialInputs.reactionTimeSec)
        ? partialInputs.reactionTimeSec
        : defaults.reactionTimeSec,
      0,
      1.2
    ),
  };

  return {
    massKg: phys.massKg,
    cd: phys.cd,
    frontalAreaM2: phys.frontalAreaM2,
    crr: phys.crr0,
    wheelbaseM: phys.wheelbaseM,
    cgHeightM: phys.cgHeightM,
    staticFrontPct: phys.staticFrontPct,
    downforceCl: phys.baseCl,
    tireClass: phys.tireClass,
    factoryBrakeType: phys.factoryBrakeType,
    inputs,
    usedFallbackFields: phys.usedFallbackFields,
  };
}

function getFrontRotorThermalSpec(brakeType: BrakeSystemType, massKg: number) {
  const massRatio = clamp(massKg / 1600, 0.85, 1.35);

  if (brakeType === 'ccb') {
    const frontRotorMassKg = 12.5 * massRatio;
    return {
      heatCapacityJPerK:
        frontRotorMassKg * BRAKING_CONSTANTS.CCB_SPECIFIC_HEAT_J_KG_K,
      fadeStartC: BRAKING_CONSTANTS.CCB_FADE_START_C,
      fadeFullC: BRAKING_CONSTANTS.CCB_FADE_FULL_C,
      maxFadeLoss: 0.1,
      coolingCoeff: 0.014,
      betweenStopCooling: 0.2,
    };
  }

  const frontRotorMassKg = 20.5 * massRatio;
  return {
    heatCapacityJPerK:
      frontRotorMassKg * BRAKING_CONSTANTS.STEEL_SPECIFIC_HEAT_J_KG_K,
    fadeStartC: BRAKING_CONSTANTS.STEEL_FADE_START_C,
    fadeFullC: BRAKING_CONSTANTS.STEEL_FADE_FULL_C,
    maxFadeLoss: 0.38,
    coolingCoeff: 0.011,
    betweenStopCooling: 0.15,
  };
}

function computeFadeFactor(
  tempC: number,
  fadeStartC: number,
  fadeFullC: number,
  maxFadeLoss: number
): number {
  if (tempC <= fadeStartC) return 1;
  const ratio = clamp(
    (tempC - fadeStartC) / Math.max(1, fadeFullC - fadeStartC),
    0,
    1
  );
  const loss = maxFadeLoss * (0.35 * ratio + 0.65 * ratio * ratio);
  return clamp(1 - loss, 1 - maxFadeLoss, 1);
}

/**
 * Runs a time-stepped (dt = 0.01s) longitudinal braking & thermal fade simulation
 * using the unified `core.ts` aero/rolling resistance physics.
 */
export function runBrakingSimulation(
  vehicle?: Partial<Vehicle> | null,
  partialInputs?: Partial<BrakingInputs> | null
): BrakingResult {
  const ctx = sanitizeBrakingInput(vehicle, partialInputs);
  const {
    massKg,
    cd,
    frontalAreaM2,
    crr,
    wheelbaseM,
    cgHeightM,
    staticFrontPct,
    downforceCl,
    tireClass,
    factoryBrakeType,
    inputs,
    usedFallbackFields,
  } = ctx;

  const {
    GRAVITY_MS2,
    DT_SEC,
    AMBIENT_ROTOR_TEMP_C,
    FRONT_BRAKE_BIAS,
    MAX_DYNAMIC_FRONT_PCT,
  } = BRAKING_CONSTANTS;

  const thermal = getFrontRotorThermalSpec(inputs.brakeType, massKg);
  const v0 = inputs.initialSpeedKmh / 3.6;
  const reactionDistanceM = v0 * inputs.reactionTimeSec;
  const totalKineticEnergyJ = 0.5 * massKg * v0 * v0;

  let currentRotorTempC: number = AMBIENT_ROTOR_TEMP_C;
  const repeatStops: RepeatStopSummary[] = [];

  let selectedSeries: BrakingDistancePoint[] = [];
  let selectedBrakingDistM = 0;
  let selectedBrakingTimeSec = 0;
  let selectedPeakDecelMs2 = 0;
  let selectedBrakeEnergyJ = 0;
  let selectedAeroEnergyJ = 0;
  let selectedRollingEnergyJ = 0;
  let selectedPeakTempC: number = AMBIENT_ROTOR_TEMP_C;
  let selectedFadeLossPct = 0;

  for (let stopNum = 1; stopNum <= 5; stopNum++) {
    if (stopNum > 1) {
      currentRotorTempC =
        AMBIENT_ROTOR_TEMP_C +
        (currentRotorTempC - AMBIENT_ROTOR_TEMP_C) *
          (1 - thermal.betweenStopCooling);
    }

    let v = v0;
    let x = 0;
    let t = 0;
    let brakeEnergyJ = 0;
    let aeroEnergyJ = 0;
    let rollingEnergyJ = 0;
    let peakDecelMs2 = 0;
    let peakTempC = currentRotorTempC;
    let minFadeFactor = 1;
    let stepIdx = 0;

    const series: BrakingDistancePoint[] = [];

    if (stopNum === inputs.consecutiveStops && inputs.reactionTimeSec > 0) {
      const reactSteps = Math.max(2, Math.round(inputs.reactionTimeSec / 0.15));
      for (let rs = 0; rs <= reactSteps; rs++) {
        const frac = rs / reactSteps;
        series.push({
          distanceM: Math.round(reactionDistanceM * frac * 10) / 10,
          timeSec: Math.round(inputs.reactionTimeSec * frac * 100) / 100,
          speedKmh: Math.round(inputs.initialSpeedKmh * 10) / 10,
          decelG: 0,
          rotorTempC: Math.round(currentRotorTempC),
          phase: 'reaction',
        });
      }
    }

    while (v > 0.02 && t < 45) {
      const forces = computeLongitudinalForces({
        speedMs: v,
        cd,
        cl: downforceCl,
        frontalAreaM2,
        massKg,
        crr0: crr,
      });

      const normalForce = massKg * GRAVITY_MS2 + forces.downforceN;

      const fadeFactor = computeFadeFactor(
        currentRotorTempC,
        thermal.fadeStartC,
        thermal.fadeFullC,
        thermal.maxFadeLoss
      );
      if (fadeFactor < minFadeFactor) minFadeFactor = fadeFactor;

      const brakeForce = inputs.surfaceMu * normalForce * fadeFactor;
      const totalForce = brakeForce + forces.dragForceN + forces.rollingForceN;
      const decelMs2 = Math.max(0.1, totalForce / massKg);

      if (decelMs2 > peakDecelMs2) peakDecelMs2 = decelMs2;

      if (stopNum === inputs.consecutiveStops && stepIdx % 5 === 0) {
        series.push({
          distanceM: Math.round((reactionDistanceM + x) * 10) / 10,
          timeSec: Math.round((inputs.reactionTimeSec + t) * 100) / 100,
          speedKmh: Math.round(v * 3.6 * 10) / 10,
          decelG: Math.round((decelMs2 / GRAVITY_MS2) * 100) / 100,
          rotorTempC: Math.round(currentRotorTempC),
          phase: 'braking',
        });
      }

      const actualDt = Math.min(DT_SEC, v / decelMs2);
      const nextV = Math.max(0, v - decelMs2 * actualDt);
      const dx = ((v + nextV) * 0.5) * actualDt;

      const dBrakeE = brakeForce * dx;
      const dAeroE = forces.dragForceN * dx;
      const dRollE = forces.rollingForceN * dx;

      brakeEnergyJ += dBrakeE;
      aeroEnergyJ += dAeroE;
      rollingEnergyJ += dRollE;

      const frontEnergyJ = dBrakeE * FRONT_BRAKE_BIAS;
      const tempRise = frontEnergyJ / thermal.heatCapacityJPerK;
      const tempCool =
        thermal.coolingCoeff *
        (currentRotorTempC - AMBIENT_ROTOR_TEMP_C) *
        actualDt;
      currentRotorTempC = Math.max(
        AMBIENT_ROTOR_TEMP_C,
        currentRotorTempC + tempRise - tempCool
      );
      if (currentRotorTempC > peakTempC) peakTempC = currentRotorTempC;

      x += dx;
      t += actualDt;
      v = nextV;
      stepIdx++;
    }

    if (stopNum === inputs.consecutiveStops) {
      series.push({
        distanceM: Math.round((reactionDistanceM + x) * 10) / 10,
        timeSec: Math.round((inputs.reactionTimeSec + t) * 100) / 100,
        speedKmh: 0,
        decelG: 0,
        rotorTempC: Math.round(currentRotorTempC),
        phase: 'braking',
      });

      selectedSeries = series;
      selectedBrakingDistM = x;
      selectedBrakingTimeSec = t;
      selectedPeakDecelMs2 = peakDecelMs2;
      selectedBrakeEnergyJ = brakeEnergyJ;
      selectedAeroEnergyJ = aeroEnergyJ;
      selectedRollingEnergyJ = rollingEnergyJ;
      selectedPeakTempC = peakTempC;
      selectedFadeLossPct = Math.round((1 - minFadeFactor) * 1000) / 10;
    }

    repeatStops.push({
      stopNumber: stopNum,
      brakingDistanceM: Math.round(x * 10) / 10,
      totalDistanceM: Math.round((reactionDistanceM + x) * 10) / 10,
      brakingTimeSec: Math.round(t * 100) / 100,
      peakRotorTempC: Math.round(peakTempC),
      fadeLossPct: Math.round((1 - minFadeFactor) * 1000) / 10,
    });
  }

  const avgDecelMs2 =
    selectedBrakingTimeSec > 0 ? v0 / selectedBrakingTimeSec : 0;
  const avgDecelG = avgDecelMs2 / GRAVITY_MS2;
  const peakDecelG = selectedPeakDecelMs2 / GRAVITY_MS2;

  const energySum = Math.max(
    1,
    selectedBrakeEnergyJ + selectedAeroEnergyJ + selectedRollingEnergyJ
  );
  const aeroEnergyPct = Math.round((selectedAeroEnergyJ / energySum) * 1000) / 10;
  const rollingEnergyPct =
    Math.round((selectedRollingEnergyJ / energySum) * 1000) / 10;
  const brakeEnergyPct =
    Math.round(Math.max(0, 100 - aeroEnergyPct - rollingEnergyPct) * 10) / 10;

  const weightTransferPct =
    Math.round(
      ((selectedPeakDecelMs2 * cgHeightM) / (GRAVITY_MS2 * wheelbaseM)) * 1000
    ) / 10;
  const dynamicFrontPct = Math.min(
    MAX_DYNAMIC_FRONT_PCT,
    Math.round((staticFrontPct + weightTransferPct) * 10) / 10
  );
  const dynamicRearPct = Math.round((100 - dynamicFrontPct) * 10) / 10;

  const fadeSeverity: 'none' | 'moderate' | 'severe' =
    selectedFadeLossPct >= 14
      ? 'severe'
      : selectedFadeLossPct >= 4
        ? 'moderate'
        : 'none';

  return {
    factoryBrakeType,
    tireClass,
    inputs,
    massKg,
    usedFallbackFields,
    reactionDistanceM: Math.round(reactionDistanceM * 10) / 10,
    brakingDistanceM: Math.round(selectedBrakingDistM * 10) / 10,
    totalDistanceM:
      Math.round((reactionDistanceM + selectedBrakingDistM) * 10) / 10,
    reactionTimeSec: Math.round(inputs.reactionTimeSec * 100) / 100,
    brakingTimeSec: Math.round(selectedBrakingTimeSec * 100) / 100,
    totalTimeSec:
      Math.round((inputs.reactionTimeSec + selectedBrakingTimeSec) * 100) / 100,
    avgDecelG: Math.round(avgDecelG * 100) / 100,
    avgDecelMs2: Math.round(avgDecelMs2 * 10) / 10,
    peakDecelG: Math.round(peakDecelG * 100) / 100,
    peakDecelMs2: Math.round(selectedPeakDecelMs2 * 10) / 10,
    totalKineticEnergyMj:
      Math.round((totalKineticEnergyJ / 1_000_000) * 100) / 100,
    brakeEnergyMj: Math.round((selectedBrakeEnergyJ / 1_000_000) * 100) / 100,
    aeroEnergyMj: Math.round((selectedAeroEnergyJ / 1_000_000) * 100) / 100,
    rollingEnergyMj:
      Math.round((selectedRollingEnergyJ / 1_000_000) * 100) / 100,
    brakeEnergyPct,
    aeroEnergyPct,
    rollingEnergyPct,
    peakRotorTempC: Math.round(selectedPeakTempC),
    fadeLossPct: selectedFadeLossPct,
    fadeSeverity,
    staticFrontPct,
    staticRearPct: 100 - staticFrontPct,
    dynamicFrontPct,
    dynamicRearPct,
    weightTransferPct,
    distanceSeries: selectedSeries,
    repeatStops,
  };
}

export function computeReferenceStops(
  vehicle?: Partial<Vehicle> | null,
  inputs?: Partial<BrakingInputs> | null
): ReferenceStopRow[] {
  return [100, 200, 300].map((speedKmh) => {
    const r = runBrakingSimulation(vehicle, {
      ...inputs,
      initialSpeedKmh: speedKmh,
    });
    return {
      speedKmh,
      brakingDistanceM: r.brakingDistanceM,
      totalDistanceM: r.totalDistanceM,
      totalTimeSec: r.totalTimeSec,
    };
  });
}
