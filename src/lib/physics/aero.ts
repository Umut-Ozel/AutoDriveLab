import type { BodyType, Vehicle } from '@/types/vehicle';
import {
  clamp,
  computeAirDensity,
  computeAltitudePowerFactor,
  computeEffectiveEfficiency,
  computeLongitudinalForces,
  PHYSICS_CONSTANTS,
  sanitizeVehiclePhysics,
  solveAeroEquilibriumVmaxKmh,
  type AspirationType,
  type VehicleSegment,
} from './core';

export { computeAirDensity, computeAltitudePowerFactor };
export type { AspirationType };

export const AERO_CONSTANTS = {
  SEA_LEVEL_AIR_DENSITY: PHYSICS_CONSTANTS.AIR_DENSITY_SEA_LEVEL,
  GRAVITY_MS2: PHYSICS_CONSTANTS.GRAVITY_MS2,
  WATT_PER_HP: PHYSICS_CONSTANTS.WATT_PER_PS,
  ALTITUDE_LOSS_NA_PER_1000M: PHYSICS_CONSTANTS.ALTITUDE_LOSS_NA_PER_1000M,
  ALTITUDE_LOSS_TURBO_PER_1000M: PHYSICS_CONSTANTS.ALTITUDE_LOSS_TURBO_PER_1000M,
  ALTITUDE_LOSS_EV_PER_1000M: PHYSICS_CONSTANTS.ALTITUDE_LOSS_EV_PER_1000M,
} as const;

export type AeroPackage = 'low_drag' | 'factory' | 'high_downforce';

export const AERO_PACKAGE_MODIFIERS: Record<
  AeroPackage,
  { cdDelta: number; clMultiplier: number; frontBalanceShiftPct: number }
> = {
  low_drag: { cdDelta: -0.035, clMultiplier: 0.55, frontBalanceShiftPct: 3 },
  factory: { cdDelta: 0, clMultiplier: 1.0, frontBalanceShiftPct: 0 },
  high_downforce: { cdDelta: 0.055, clMultiplier: 1.75, frontBalanceShiftPct: -4 },
};

export interface AeroInputs {
  /** Test speed in km/h (60..380) */
  testSpeedKmh: number;
  /** Aero trim package */
  aeroPackage: AeroPackage;
  /** Effective aerodynamic drag coefficient Cd (0.18..0.60) */
  cd: number;
  /** Wind speed in km/h (-40 tailwind .. +40 headwind) */
  windSpeedKmh: number;
  /** Elevation above sea level in meters (0..2500) */
  altitudeM: number;
}

export interface SanitizedAeroContext {
  segment: VehicleSegment;
  bodyType: BodyType;
  massKg: number;
  powerPs: number;
  drivetrainEfficiency: number;
  aspiration: AspirationType;
  factoryCd: number;
  frontalAreaM2: number;
  baseCl: number;
  effectiveCl: number;
  frontDownforcePct: number;
  crr: number;
  specTopSpeedKmh: number | null;
  lengthMm: number;
  widthMm: number;
  heightMm: number;
  wheelbaseMm: number;
  inputs: AeroInputs;
  usedFallbackFields: string[];
}

export interface AeroPointMetrics {
  speedKmh: number;
  relativeAirSpeedKmh: number;
  dragForceN: number;
  rollingForceN: number;
  totalResistForceN: number;
  downforceN: number;
  downforceKgf: number;
  aeroPowerHp: number;
  rollingPowerHp: number;
  totalRequiredPowerHp: number;
}

export interface AeroResult {
  segment: VehicleSegment;
  bodyType: BodyType;
  aspiration: AspirationType;
  inputs: AeroInputs;
  factoryCd: number;
  effectiveCd: number;
  frontalAreaM2: number;
  cdAreaM2: number;
  effectiveCl: number;
  frontDownforcePct: number;
  rearDownforcePct: number;
  airDensityKgM3: number;
  altitudePowerFactor: number;
  enginePowerAtAltitudeHp: number;
  wheelPowerHp: number;
  /** Solved aerodynamic equilibrium top speed (km/h) */
  vmaxKmh: number;
  /** Baseline factory sea-level, calm-wind aerodynamic Vmax (km/h) */
  factoryVmaxKmh: number;
  /** Catalog spec top speed if available */
  specTopSpeedKmh: number | null;
  /** Live metrics at `inputs.testSpeedKmh` */
  atTestSpeed: AeroPointMetrics;
  /** Power utilization at test speed (%) */
  powerUsagePct: number;
  /** 100.0%-balanced power distribution bar at test speed */
  aeroPowerPct: number;
  rollingPowerPct: number;
  reservePowerPct: number;
  /** Power balance curve from 0 km/h past Vmax */
  powerCurve: AeroPointMetrics[];
  /** Quick reference rows at 100 / 200 / 300 km/h */
  referenceRows: AeroPointMetrics[];
  /** Vehicle physical dimensions for 3D procedural chassis */
  dimensionsMm: {
    length: number;
    width: number;
    height: number;
    wheelbase: number;
  };
  usedFallbackFields: string[];
}

export function getDefaultAeroInputs(
  vehicle?: Partial<Vehicle> | null
): AeroInputs {
  const phys = sanitizeVehiclePhysics(vehicle);
  return {
    testSpeedKmh: 200,
    aeroPackage: 'factory',
    cd: phys.cd,
    windSpeedKmh: 0,
    altitudeM: 0,
  };
}

/**
 * Bulletproof aerodynamic sanitizer backed by unified `sanitizeVehiclePhysics`.
 */
export function sanitizeAeroInput(
  vehicle?: Partial<Vehicle> | null,
  partialInputs?: Partial<AeroInputs> | null
): SanitizedAeroContext {
  const phys = sanitizeVehiclePhysics(vehicle);

  const aeroPackage: AeroPackage =
    partialInputs?.aeroPackage === 'low_drag' ||
    partialInputs?.aeroPackage === 'high_downforce' ||
    partialInputs?.aeroPackage === 'factory'
      ? partialInputs.aeroPackage
      : 'factory';

  const pkgMod = AERO_PACKAGE_MODIFIERS[aeroPackage];
  const defaultCdForPkg =
    Math.round(clamp(phys.cd + pkgMod.cdDelta, 0.18, 0.6) * 1000) / 1000;

  const cd =
    typeof partialInputs?.cd === 'number' && Number.isFinite(partialInputs.cd)
      ? clamp(partialInputs.cd, 0.18, 0.6)
      : defaultCdForPkg;

  const effectiveCl = clamp(
    Math.round(phys.baseCl * pkgMod.clMultiplier * 1000) / 1000,
    0.02,
    1.4
  );

  const baseFrontBalance =
    phys.segment === 'supercar'
      ? 40
      : phys.drivetrain === 'FWD'
        ? 48
        : 43;
  const frontDownforcePct = clamp(
    baseFrontBalance + pkgMod.frontBalanceShiftPct,
    28,
    55
  );

  const inputs: AeroInputs = {
    testSpeedKmh: clamp(
      typeof partialInputs?.testSpeedKmh === 'number' &&
        Number.isFinite(partialInputs.testSpeedKmh)
        ? partialInputs.testSpeedKmh
        : 200,
      60,
      380
    ),
    aeroPackage,
    cd,
    windSpeedKmh: clamp(
      typeof partialInputs?.windSpeedKmh === 'number' &&
        Number.isFinite(partialInputs.windSpeedKmh)
        ? partialInputs.windSpeedKmh
        : 0,
      -40,
      40
    ),
    altitudeM: clamp(
      typeof partialInputs?.altitudeM === 'number' &&
        Number.isFinite(partialInputs.altitudeM)
        ? partialInputs.altitudeM
        : 0,
      0,
      2500
    ),
  };

  return {
    segment: phys.segment,
    bodyType: phys.bodyType,
    massKg: phys.massKg,
    powerPs: phys.powerPs,
    drivetrainEfficiency: phys.drivetrainEfficiency,
    aspiration: phys.aspiration,
    factoryCd: phys.cd,
    frontalAreaM2: phys.frontalAreaM2,
    baseCl: phys.baseCl,
    effectiveCl,
    frontDownforcePct,
    crr: phys.crr0,
    specTopSpeedKmh: phys.specTopSpeedKmh,
    lengthMm: phys.dimensionsMm.length,
    widthMm: phys.dimensionsMm.width,
    heightMm: phys.dimensionsMm.height,
    wheelbaseMm: phys.dimensionsMm.wheelbase,
    inputs,
    usedFallbackFields: phys.usedFallbackFields,
  };
}

function evaluateAtSpeed(
  speedKmh: number,
  airDensity: number,
  cd: number,
  cl: number,
  areaM2: number,
  massKg: number,
  crr0: number,
  windSpeedKmh: number
): AeroPointMetrics {
  const vCar = Math.max(0, speedKmh) / 3.6;
  const vWind = windSpeedKmh / 3.6;

  const forces = computeLongitudinalForces({
    speedMs: vCar,
    windMs: vWind,
    airDensity,
    cd,
    cl,
    frontalAreaM2: areaM2,
    massKg,
    crr0,
  });

  const downforceKgf = forces.downforceN / PHYSICS_CONSTANTS.GRAVITY_MS2;
  const aeroPowerW = forces.dragForceN * vCar;
  const rollingPowerW = forces.rollingForceN * vCar;
  const totalPowerW = aeroPowerW + rollingPowerW;

  return {
    speedKmh: Math.round(speedKmh * 10) / 10,
    relativeAirSpeedKmh: Math.round(forces.relativeAirSpeedMs * 3.6 * 10) / 10,
    dragForceN: Math.round(forces.dragForceN * 10) / 10,
    rollingForceN: Math.round(forces.rollingForceN * 10) / 10,
    totalResistForceN: Math.round(forces.totalResistForceN * 10) / 10,
    downforceN: Math.round(forces.downforceN * 10) / 10,
    downforceKgf: Math.round(downforceKgf * 10) / 10,
    aeroPowerHp: Math.round((aeroPowerW / PHYSICS_CONSTANTS.WATT_PER_PS) * 10) / 10,
    rollingPowerHp:
      Math.round((rollingPowerW / PHYSICS_CONSTANTS.WATT_PER_PS) * 10) / 10,
    totalRequiredPowerHp:
      Math.round((totalPowerW / PHYSICS_CONSTANTS.WATT_PER_PS) * 10) / 10,
  };
}

/**
 * Runs the full aerodynamic equilibrium & top speed analysis using unified `core.ts` physics.
 */
export function runAeroSimulation(
  vehicle?: Partial<Vehicle> | null,
  partialInputs?: Partial<AeroInputs> | null
): AeroResult {
  const ctx = sanitizeAeroInput(vehicle, partialInputs);
  const {
    segment,
    bodyType,
    massKg,
    powerPs,
    drivetrainEfficiency,
    aspiration,
    factoryCd,
    frontalAreaM2,
    baseCl,
    effectiveCl,
    frontDownforcePct,
    crr,
    specTopSpeedKmh,
    lengthMm,
    widthMm,
    heightMm,
    wheelbaseMm,
    inputs,
    usedFallbackFields,
  } = ctx;

  const airDensityKgM3 = computeAirDensity(inputs.altitudeM);
  const altitudePowerFactor = computeAltitudePowerFactor(
    inputs.altitudeM,
    aspiration
  );

  const enginePowerAtAltitudeHp = powerPs * altitudePowerFactor;
  const enginePowerW = enginePowerAtAltitudeHp * PHYSICS_CONSTANTS.WATT_PER_PS;

  const vmaxKmh = solveAeroEquilibriumVmaxKmh({
    enginePowerW,
    baseEfficiency: drivetrainEfficiency,
    airDensity: airDensityKgM3,
    cd: inputs.cd,
    cl: effectiveCl,
    frontalAreaM2,
    massKg,
    crr0: crr,
    windMs: inputs.windSpeedKmh / 3.6,
  });

  const factoryVmaxKmh = solveAeroEquilibriumVmaxKmh({
    enginePowerW: powerPs * PHYSICS_CONSTANTS.WATT_PER_PS,
    baseEfficiency: drivetrainEfficiency,
    airDensity: PHYSICS_CONSTANTS.AIR_DENSITY_SEA_LEVEL,
    cd: factoryCd,
    cl: baseCl,
    frontalAreaM2,
    massKg,
    crr0: crr,
    windMs: 0,
  });

  // Effective wheel power at Vmax / test speed
  const effAtTest = computeEffectiveEfficiency(
    drivetrainEfficiency,
    inputs.testSpeedKmh / 3.6
  );
  const wheelPowerHp = enginePowerAtAltitudeHp * effAtTest;

  const atTestSpeed = evaluateAtSpeed(
    inputs.testSpeedKmh,
    airDensityKgM3,
    inputs.cd,
    effectiveCl,
    frontalAreaM2,
    massKg,
    crr,
    inputs.windSpeedKmh
  );

  const safeWheelHp = Math.max(1, wheelPowerHp);
  const powerUsagePct =
    Math.round((atTestSpeed.totalRequiredPowerHp / safeWheelHp) * 1000) / 10;

  let aeroPowerPct: number;
  let rollingPowerPct: number;
  let reservePowerPct: number;

  if (atTestSpeed.totalRequiredPowerHp >= safeWheelHp) {
    const denom = Math.max(0.1, atTestSpeed.totalRequiredPowerHp);
    rollingPowerPct = Math.round((atTestSpeed.rollingPowerHp / denom) * 1000) / 10;
    aeroPowerPct = Math.round(Math.max(0, 100 - rollingPowerPct) * 10) / 10;
    reservePowerPct = 0;
  } else {
    aeroPowerPct = Math.round((atTestSpeed.aeroPowerHp / safeWheelHp) * 1000) / 10;
    rollingPowerPct =
      Math.round((atTestSpeed.rollingPowerHp / safeWheelHp) * 1000) / 10;
    reservePowerPct =
      Math.round(Math.max(0, 100 - aeroPowerPct - rollingPowerPct) * 10) / 10;
  }

  const maxCurveSpeed = Math.min(
    420,
    Math.max(
      340,
      Math.ceil((Math.max(vmaxKmh, inputs.testSpeedKmh) + 25) / 20) * 20
    )
  );
  const powerCurve: AeroPointMetrics[] = [];
  for (let s = 0; s <= maxCurveSpeed; s += 10) {
    powerCurve.push(
      evaluateAtSpeed(
        s,
        airDensityKgM3,
        inputs.cd,
        effectiveCl,
        frontalAreaM2,
        massKg,
        crr,
        inputs.windSpeedKmh
      )
    );
  }

  const referenceRows = [100, 200, 300].map((s) =>
    evaluateAtSpeed(
      s,
      airDensityKgM3,
      inputs.cd,
      effectiveCl,
      frontalAreaM2,
      massKg,
      crr,
      inputs.windSpeedKmh
    )
  );

  return {
    segment,
    bodyType,
    aspiration,
    inputs,
    factoryCd: Math.round(factoryCd * 1000) / 1000,
    effectiveCd: Math.round(inputs.cd * 1000) / 1000,
    frontalAreaM2: Math.round(frontalAreaM2 * 100) / 100,
    cdAreaM2: Math.round(inputs.cd * frontalAreaM2 * 1000) / 1000,
    effectiveCl: Math.round(effectiveCl * 1000) / 1000,
    frontDownforcePct,
    rearDownforcePct: 100 - frontDownforcePct,
    airDensityKgM3: Math.round(airDensityKgM3 * 1000) / 1000,
    altitudePowerFactor: Math.round(altitudePowerFactor * 1000) / 1000,
    enginePowerAtAltitudeHp: Math.round(enginePowerAtAltitudeHp),
    wheelPowerHp: Math.round(wheelPowerHp),
    vmaxKmh,
    factoryVmaxKmh,
    specTopSpeedKmh,
    atTestSpeed,
    powerUsagePct,
    aeroPowerPct,
    rollingPowerPct,
    reservePowerPct,
    powerCurve,
    referenceRows,
    dimensionsMm: {
      length: lengthMm,
      width: widthMm,
      height: heightMm,
      wheelbase: wheelbaseMm,
    },
    usedFallbackFields,
  };
}
