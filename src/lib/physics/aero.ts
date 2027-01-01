import type { BodyType, Vehicle } from '@/types/vehicle';
import { detectEngineArchetype } from '@/lib/engineering/dyno';
import { getFactoryDrivetrainProfile } from '@/lib/engineering/simulation';

export const AERO_CONSTANTS = {
  SEA_LEVEL_AIR_DENSITY: 1.225, // kg/m^3 at 15°C sea level
  GRAVITY_MS2: 9.81,
  WATT_PER_HP: 735.49875, // Metric horsepower (PS / BG)
  ISA_LAPSE_RATE: 0.0065, // K/m
  ISA_SEA_LEVEL_TEMP_K: 288.15, // K
  ISA_DENSITY_EXPONENT: 4.2561,
  ALTITUDE_LOSS_NA_PER_1000M: 0.09,
  ALTITUDE_LOSS_TURBO_PER_1000M: 0.03,
  ALTITUDE_LOSS_EV_PER_1000M: 0,
  ROLLING_SPEED_COEFF: 0.004, // Mild tire hysteresis increase with speed
} as const;

export type AeroPackage = 'low_drag' | 'factory' | 'high_downforce';
export type AspirationType = 'na' | 'turbo_hybrid' | 'electric';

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

const CLASS_DEFAULTS: Record<
  BodyType,
  { massKg: number; cd: number; areaM2: number; cl: number; powerPs: number }
> = {
  supercar: { massKg: 1480, cd: 0.31, areaM2: 2.02, cl: 0.3, powerPs: 680 },
  coupe: { massKg: 1580, cd: 0.32, areaM2: 2.18, cl: 0.18, powerPs: 520 },
  sedan: { massKg: 1780, cd: 0.3, areaM2: 2.34, cl: 0.12, powerPs: 560 },
  suv: { massKg: 2150, cd: 0.36, areaM2: 2.68, cl: 0.08, powerPs: 550 },
};

function finitePositive(val: unknown): number | null {
  if (typeof val !== 'number' || !Number.isFinite(val) || val <= 0) {
    return null;
  }
  return val;
}

function clamp(val: number, min: number, max: number): number {
  if (!Number.isFinite(val)) return min;
  return Math.max(min, Math.min(max, val));
}

/**
 * ISA Standard Atmosphere air density (kg/m^3) as a function of altitude (m).
 */
export function computeAirDensity(altitudeM: number): number {
  const h = clamp(altitudeM, 0, 5000);
  const ratio =
    1 - (AERO_CONSTANTS.ISA_LAPSE_RATE * h) / AERO_CONSTANTS.ISA_SEA_LEVEL_TEMP_K;
  return (
    AERO_CONSTANTS.SEA_LEVEL_AIR_DENSITY *
    Math.pow(Math.max(0.1, ratio), AERO_CONSTANTS.ISA_DENSITY_EXPONENT)
  );
}

/**
 * Altitude engine power retention factor by aspiration type.
 */
export function computeAltitudePowerFactor(
  altitudeM: number,
  aspiration: AspirationType
): number {
  const km = clamp(altitudeM, 0, 5000) / 1000;
  if (aspiration === 'electric') {
    return 1;
  }
  if (aspiration === 'na') {
    return Math.max(0.55, 1 - AERO_CONSTANTS.ALTITUDE_LOSS_NA_PER_1000M * km);
  }
  return Math.max(0.75, 1 - AERO_CONSTANTS.ALTITUDE_LOSS_TURBO_PER_1000M * km);
}

export function getDefaultAeroInputs(vehicle?: Partial<Vehicle> | null): AeroInputs {
  const ctx = sanitizeAeroInput(vehicle, null);
  return {
    testSpeedKmh: 200,
    aeroPackage: 'factory',
    cd: ctx.factoryCd,
    windSpeedKmh: 0,
    altitudeM: 0,
  };
}

/**
 * Bulletproof sanitizer & clamping layer for aerodynamic simulations.
 * Guarantees missing, null, NaN, or extreme fields on any vehicle fall back
 * safely to physically consistent class defaults.
 */
export function sanitizeAeroInput(
  vehicle?: Partial<Vehicle> | null,
  partialInputs?: Partial<AeroInputs> | null
): SanitizedAeroContext {
  const usedFallbackFields: string[] = [];

  const validBodyType =
    vehicle?.body_type === 'supercar' ||
    vehicle?.body_type === 'coupe' ||
    vehicle?.body_type === 'sedan' ||
    vehicle?.body_type === 'suv';
  const bodyType: BodyType = validBodyType ? vehicle.body_type! : 'coupe';
  if (!validBodyType) {
    usedFallbackFields.push('body_type');
  }

  const defaults = CLASS_DEFAULTS[bodyType];
  const slug = typeof vehicle?.slug === 'string' ? vehicle.slug : '';

  // Read drivetrain profile when available
  let profileCd: number | null = null;
  let profileArea: number | null = null;
  let profileEff: number | null = null;
  let profileCrr: number | null = null;
  try {
    if (vehicle && typeof vehicle.slug === 'string') {
      const profile = getFactoryDrivetrainProfile(vehicle as Vehicle);
      profileCd = finitePositive(profile?.cd);
      profileArea = finitePositive(profile?.frontalAreaM2);
      profileEff = finitePositive(profile?.efficiency);
      profileCrr = finitePositive(profile?.crr);
    }
  } catch {
    // Fallback below
  }

  // Mass
  const rawMass = finitePositive(vehicle?.specs?.weight_kg);
  let massKg: number;
  if (rawMass === null) {
    massKg = defaults.massKg;
    usedFallbackFields.push('weight_kg');
  } else {
    massKg = clamp(rawMass, 750, 3500);
  }

  // Power (PS/HP)
  const rawPower = finitePositive(vehicle?.horsepower);
  let powerPs: number;
  if (rawPower === null) {
    powerPs = defaults.powerPs;
    usedFallbackFields.push('horsepower');
  } else {
    powerPs = clamp(rawPower, 80, 2500);
  }

  // Drivetrain efficiency
  let drivetrainEfficiency: number;
  if (profileEff === null) {
    drivetrainEfficiency =
      vehicle?.specs?.fuel_type === 'electric'
        ? 0.93
        : vehicle?.specs?.drivetrain === 'AWD'
          ? 0.86
          : 0.89;
    usedFallbackFields.push('drivetrainLoss');
  } else {
    drivetrainEfficiency = clamp(profileEff, 0.72, 0.96);
  }

  // Aspiration detection
  let aspiration: AspirationType = 'turbo_hybrid';
  try {
    if (vehicle?.specs) {
      const arch = detectEngineArchetype(vehicle as Vehicle);
      aspiration =
        arch === 'electric'
          ? 'electric'
          : arch === 'na_high_rev'
            ? 'na'
            : 'turbo_hybrid';
    }
  } catch {
    aspiration = 'turbo_hybrid';
  }

  // Factory Cd
  let factoryCd: number;
  if (profileCd === null) {
    factoryCd = defaults.cd;
    usedFallbackFields.push('cd');
  } else {
    factoryCd = clamp(profileCd, 0.18, 0.6);
  }

  // Frontal Area
  let frontalAreaM2: number;
  if (profileArea === null) {
    frontalAreaM2 = defaults.areaM2;
    usedFallbackFields.push('frontalArea');
  } else {
    frontalAreaM2 = clamp(profileArea, 1.6, 3.2);
  }

  // Rolling resistance Crr
  const crr = profileCrr !== null ? clamp(profileCrr, 0.008, 0.025) : 0.013;

  // Base Downforce Cl (wing / diffuser cars have notably higher Cl)
  const isWingedTrack =
    slug.includes('gt3') ||
    slug.includes('f40') ||
    slug.includes('nismo') ||
    slug.includes('csl');
  const baseCl = clamp(
    isWingedTrack
      ? slug.includes('gt3')
        ? 0.42
        : 0.34
      : defaults.cl,
    0.04,
    1.0
  );

  // Dimensions for 3D procedural geometry
  const rawLen = finitePositive(vehicle?.specs?.dimensions_mm?.length);
  const rawWid = finitePositive(vehicle?.specs?.dimensions_mm?.width);
  const rawHgt = finitePositive(vehicle?.specs?.dimensions_mm?.height);
  const rawWb = finitePositive(vehicle?.specs?.dimensions_mm?.wheelbase);

  const lengthMm = rawLen !== null ? clamp(rawLen, 3600, 5600) : 4620;
  const widthMm = rawWid !== null ? clamp(rawWid, 1650, 2200) : 1900;
  const heightMm = rawHgt !== null ? clamp(rawHgt, 1080, 1850) : 1310;
  const wheelbaseMm = rawWb !== null ? clamp(rawWb, 2200, 3400) : 2650;
  if (rawLen === null || rawWid === null || rawHgt === null || rawWb === null) {
    usedFallbackFields.push('dimensions_mm');
  }

  const specTopSpeedKmh = finitePositive(vehicle?.specs?.top_speed_kmh);

  // Sanitize user controls
  const aeroPackage: AeroPackage =
    partialInputs?.aeroPackage === 'low_drag' ||
    partialInputs?.aeroPackage === 'high_downforce' ||
    partialInputs?.aeroPackage === 'factory'
      ? partialInputs.aeroPackage
      : 'factory';

  const pkgMod = AERO_PACKAGE_MODIFIERS[aeroPackage];
  const defaultCdForPkg =
    Math.round(clamp(factoryCd + pkgMod.cdDelta, 0.18, 0.6) * 1000) / 1000;

  const cd =
    typeof partialInputs?.cd === 'number' && Number.isFinite(partialInputs.cd)
      ? clamp(partialInputs.cd, 0.18, 0.6)
      : defaultCdForPkg;

  const effectiveCl = clamp(
    Math.round(baseCl * pkgMod.clMultiplier * 1000) / 1000,
    0.02,
    1.4
  );

  const baseFrontBalance = isWingedTrack ? 38 : bodyType === 'supercar' ? 40 : 44;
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
  };
}

/**
 * Evaluates aerodynamic forces and required power at a given car speed (km/h).
 * Aerodynamic forces use relative air speed `v_rel = max(0, v_car + v_wind)`;
 * power demand uses car ground speed `P = F * v_car`.
 */
function evaluateAtSpeed(
  speedKmh: number,
  airDensity: number,
  cd: number,
  cl: number,
  areaM2: number,
  massKg: number,
  crr: number,
  windSpeedKmh: number
): AeroPointMetrics {
  const vCar = Math.max(0, speedKmh) / 3.6;
  const vWind = windSpeedKmh / 3.6;
  const vRel = Math.max(0, vCar + vWind);

  const q = 0.5 * airDensity * vRel * vRel;
  const dragForceN = q * cd * areaM2;
  const downforceN = q * cl * areaM2;
  const downforceKgf = downforceN / AERO_CONSTANTS.GRAVITY_MS2;

  const crrEff = crr * (1 + AERO_CONSTANTS.ROLLING_SPEED_COEFF * vCar);
  const rollingForceN =
    vCar > 0 ? crrEff * (massKg * AERO_CONSTANTS.GRAVITY_MS2 + downforceN) : 0;

  const totalResistForceN = dragForceN + rollingForceN;

  const aeroPowerW = dragForceN * vCar;
  const rollingPowerW = rollingForceN * vCar;
  const totalPowerW = aeroPowerW + rollingPowerW;

  return {
    speedKmh: Math.round(speedKmh * 10) / 10,
    relativeAirSpeedKmh: Math.round(vRel * 3.6 * 10) / 10,
    dragForceN: Math.round(dragForceN * 10) / 10,
    rollingForceN: Math.round(rollingForceN * 10) / 10,
    totalResistForceN: Math.round(totalResistForceN * 10) / 10,
    downforceN: Math.round(downforceN * 10) / 10,
    downforceKgf: Math.round(downforceKgf * 10) / 10,
    aeroPowerHp: Math.round((aeroPowerW / AERO_CONSTANTS.WATT_PER_HP) * 10) / 10,
    rollingPowerHp:
      Math.round((rollingPowerW / AERO_CONSTANTS.WATT_PER_HP) * 10) / 10,
    totalRequiredPowerHp:
      Math.round((totalPowerW / AERO_CONSTANTS.WATT_PER_HP) * 10) / 10,
  };
}

/**
 * Solves exact aerodynamic top speed `Vmax` (km/h) where
 * `(F_drag(v) + F_rr(v)) * v = P_wheel` using high-precision bisection.
 */
function solveAerodynamicVmaxKmh(
  wheelPowerW: number,
  airDensity: number,
  cd: number,
  cl: number,
  areaM2: number,
  massKg: number,
  crr: number,
  windSpeedKmh: number
): number {
  const vWind = windSpeedKmh / 3.6;

  const powerRequiredAtMs = (vCar: number) => {
    const vRel = Math.max(0, vCar + vWind);
    const q = 0.5 * airDensity * vRel * vRel;
    const fDrag = q * cd * areaM2;
    const fDown = q * cl * areaM2;
    const crrEff = crr * (1 + AERO_CONSTANTS.ROLLING_SPEED_COEFF * vCar);
    const fRr = crrEff * (massKg * AERO_CONSTANTS.GRAVITY_MS2 + fDown);
    return (fDrag + fRr) * vCar;
  };

  let lo = 1; // m/s
  let hi = 220; // m/s (~792 km/h upper bound)

  for (let i = 0; i < 64; i++) {
    const mid = (lo + hi) * 0.5;
    if (powerRequiredAtMs(mid) < wheelPowerW) {
      lo = mid;
    } else {
      hi = mid;
    }
  }

  return Math.round(((lo + hi) * 0.5) * 3.6 * 10) / 10;
}

/**
 * Runs the full aerodynamic equilibrium & top speed analysis for a vehicle.
 */
export function runAeroSimulation(
  vehicle?: Partial<Vehicle> | null,
  partialInputs?: Partial<AeroInputs> | null
): AeroResult {
  const ctx = sanitizeAeroInput(vehicle, partialInputs);
  const {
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
  const wheelPowerHp = enginePowerAtAltitudeHp * drivetrainEfficiency;
  const wheelPowerW = wheelPowerHp * AERO_CONSTANTS.WATT_PER_HP;

  const vmaxKmh = solveAerodynamicVmaxKmh(
    wheelPowerW,
    airDensityKgM3,
    inputs.cd,
    effectiveCl,
    frontalAreaM2,
    massKg,
    crr,
    inputs.windSpeedKmh
  );

  // Baseline factory Vmax at sea level, zero wind, factory Cd & Cl
  const factoryWheelPowerW =
    powerPs * drivetrainEfficiency * AERO_CONSTANTS.WATT_PER_HP;
  const factoryVmaxKmh = solveAerodynamicVmaxKmh(
    factoryWheelPowerW,
    AERO_CONSTANTS.SEA_LEVEL_AIR_DENSITY,
    factoryCd,
    baseCl,
    frontalAreaM2,
    massKg,
    crr,
    0
  );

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

  // Power distribution bar guaranteed to sum to exact 100.0%
  let aeroPowerPct: number;
  let rollingPowerPct: number;
  let reservePowerPct: number;

  if (atTestSpeed.totalRequiredPowerHp >= safeWheelHp) {
    // At or above Vmax: zero reserve; split 100% between aero and rolling demand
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

  // Build power balance curve from 0 km/h to max(360, ceil(vmax + 30))
  const maxCurveSpeed = Math.min(
    420,
    Math.max(340, Math.ceil((Math.max(vmaxKmh, inputs.testSpeedKmh) + 25) / 20) * 20)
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
