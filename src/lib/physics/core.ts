import catalog from '../../../data/catalog.json';
import type { BodyType, Drivetrain, Vehicle } from '@/types/vehicle';
import { detectEngineArchetype } from '@/lib/engineering/dyno';

export const PHYSICS_CONSTANTS = {
  AIR_DENSITY_SEA_LEVEL: 1.225, // kg/m^3 at 15°C sea level
  GRAVITY_MS2: 9.81,
  WATT_PER_PS: 735.49875, // Metric HP (PS / BG)
  ISA_LAPSE_RATE: 0.0065, // K/m
  ISA_SEA_LEVEL_TEMP_K: 288.15, // K
  ISA_DENSITY_EXPONENT: 4.2561,
  ALTITUDE_LOSS_NA_PER_1000M: 0.09,
  ALTITUDE_LOSS_TURBO_PER_1000M: 0.03,
  ALTITUDE_LOSS_EV_PER_1000M: 0,
  /** Quadratic radial tire hysteresis coefficient: Crr(v) = Crr0 * (1 + k * v^2) */
  ROLLING_QUAD_COEFF: 1.85e-4,
  /** High-speed driveline churning / pumping loss starting above 160 km/h */
  HIGH_SPEED_LOSS_START_KMH: 160,
  HIGH_SPEED_LOSS_PER_KMH: 0.00024,
  HIGH_SPEED_LOSS_MAX: 0.055,
} as const;

export type VehicleSegment =
  | 'hatchback'
  | 'sedan'
  | 'wagon'
  | 'suv'
  | 'coupe'
  | 'supercar';

export type TireClass = 'standard' | 'uhp' | 'semi_slick';
export type AspirationType = 'na' | 'turbo_hybrid' | 'electric';
export type BrakeSystemType = 'steel' | 'ccb';

export interface TireClassProfile {
  dryMu: number;
  crr0: number;
  launchGripFactor: number;
}

export const TIRE_CLASS_PROFILES: Record<TireClass, TireClassProfile> = {
  standard: { dryMu: 0.95, crr0: 0.0105, launchGripFactor: 0.82 },
  uhp: { dryMu: 1.08, crr0: 0.0125, launchGripFactor: 0.96 },
  semi_slick: { dryMu: 1.2, crr0: 0.014, launchGripFactor: 1.05 },
};

export const DRIVETRAIN_BASE_EFFICIENCY: Record<Drivetrain, number> = {
  FWD: 0.88,
  RWD: 0.86,
  AWD: 0.82,
};

interface SegmentDefaults {
  massKg: number;
  cd: number;
  frontalAreaM2: number;
  baseCl: number;
  wheelbaseM: number;
  cgHeightM: number;
  defaultPowerPs: number;
  lengthMm: number;
  widthMm: number;
  heightMm: number;
}

export const SEGMENT_DEFAULTS: Record<VehicleSegment, SegmentDefaults> = {
  hatchback: {
    massKg: 1360,
    cd: 0.3,
    frontalAreaM2: 2.2,
    baseCl: 0.05,
    wheelbaseM: 2.63,
    cgHeightM: 0.52,
    defaultPowerPs: 150,
    lengthMm: 4284,
    widthMm: 1789,
    heightMm: 1456,
  },
  sedan: {
    massKg: 1620,
    cd: 0.29,
    frontalAreaM2: 2.28,
    baseCl: 0.08,
    wheelbaseM: 2.82,
    cgHeightM: 0.5,
    defaultPowerPs: 220,
    lengthMm: 4720,
    widthMm: 1840,
    heightMm: 1430,
  },
  wagon: {
    massKg: 1850,
    cd: 0.34,
    frontalAreaM2: 2.34,
    baseCl: 0.1,
    wheelbaseM: 2.88,
    cgHeightM: 0.52,
    defaultPowerPs: 320,
    lengthMm: 4860,
    widthMm: 1900,
    heightMm: 1445,
  },
  suv: {
    massKg: 2120,
    cd: 0.36,
    frontalAreaM2: 2.66,
    baseCl: 0.06,
    wheelbaseM: 2.9,
    cgHeightM: 0.64,
    defaultPowerPs: 340,
    lengthMm: 4850,
    widthMm: 1980,
    heightMm: 1680,
  },
  coupe: {
    massKg: 1580,
    cd: 0.33,
    frontalAreaM2: 2.18,
    baseCl: 0.16,
    wheelbaseM: 2.68,
    cgHeightM: 0.47,
    defaultPowerPs: 480,
    lengthMm: 4650,
    widthMm: 1890,
    heightMm: 1330,
  },
  supercar: {
    massKg: 1450,
    cd: 0.34,
    frontalAreaM2: 2.02,
    baseCl: 0.32,
    wheelbaseM: 2.58,
    cgHeightM: 0.43,
    defaultPowerPs: 650,
    lengthMm: 4540,
    widthMm: 1960,
    heightMm: 1190,
  },
};

export interface CatalogDrivetrainProfile {
  gearRatios: number[];
  finalDrive: number;
  tireRadiusM: number;
  cd: number;
  frontalAreaM2: number;
  efficiency: number;
  crr: number;
  shiftTimeSec: number;
  maxTractionG: number;
}

const CATALOG_DRIVETRAIN_MAP: Record<string, CatalogDrivetrainProfile> =
  Object.fromEntries(
    catalog.vehicles
      .filter((entry) => Boolean(entry.drivetrainProfile))
      .map((entry) => [
        entry.slug,
        entry.drivetrainProfile as CatalogDrivetrainProfile,
      ])
  );

export function getCatalogDrivetrainProfile(
  slug?: string
): CatalogDrivetrainProfile | null {
  if (!slug) return null;
  const hit = CATALOG_DRIVETRAIN_MAP[slug];
  return hit ? { ...hit, gearRatios: [...hit.gearRatios] } : null;
}

export function finitePositive(val: unknown): number | null {
  if (typeof val !== 'number' || !Number.isFinite(val) || val <= 0) {
    return null;
  }
  return val;
}

export function clamp(val: number, min: number, max: number): number {
  if (!Number.isFinite(val)) return min;
  return Math.max(min, Math.min(max, val));
}

export function inferVehicleSegment(vehicle?: Partial<Vehicle> | null): VehicleSegment {
  const customSeg = vehicle?.specs?.customPhysics?.segment;
  if (
    customSeg === 'hatchback' ||
    customSeg === 'sedan' ||
    customSeg === 'wagon' ||
    customSeg === 'suv' ||
    customSeg === 'coupe' ||
    customSeg === 'supercar'
  ) {
    return customSeg;
  }

  const slug = (vehicle?.slug ?? '').toLowerCase();
  const model = `${vehicle?.model ?? ''} ${vehicle?.trim ?? ''}`.toLowerCase();

  if (slug.includes('touring') || slug.includes('avant') || model.includes('wagon')) {
    return 'wagon';
  }
  if (
    slug.includes('golf') ||
    slug.includes('leon') ||
    slug.includes('polo') ||
    slug.includes('civic') ||
    slug.includes('focus') ||
    model.includes('hatch')
  ) {
    return 'hatchback';
  }

  const bt = vehicle?.body_type;
  if (bt === 'supercar' || bt === 'coupe' || bt === 'sedan' || bt === 'suv') {
    return bt;
  }
  return 'coupe';
}

const SEMI_SLICK_SLUGS = new Set([
  'porsche-911-gt3-992',
  'ferrari-296-gtb',
  'bmw-m4-csl',
  'nissan-gtr-nismo',
  'ferrari-f40',
]);

export function inferTireClass(vehicle?: Partial<Vehicle> | null): TireClass {
  const customTire = vehicle?.specs?.customPhysics?.tireClass;
  if (
    customTire === 'standard' ||
    customTire === 'uhp' ||
    customTire === 'semi_slick'
  ) {
    return customTire;
  }

  const slug = (vehicle?.slug ?? '').toLowerCase();
  if (SEMI_SLICK_SLUGS.has(slug)) {
    return 'semi_slick';
  }
  const hp = finitePositive(vehicle?.horsepower);
  const year = finitePositive(vehicle?.year);

  // Vintage 1980s street tires had lower peak grip than modern UHP compounds
  if (year !== null && year <= 1992 && !slug.includes('f40')) {
    return 'standard';
  }

  // Everyday road cars (< 260 HP, especially FWD hatchbacks/sedans) use standard touring tires
  if (hp !== null && hp < 260) {
    return 'standard';
  }

  if (vehicle?.body_type === 'supercar') {
    return 'semi_slick';
  }

  return 'uhp';
}

const FACTORY_CCB_SLUGS = new Set([
  'porsche-911-gt3-992',
  'ferrari-296-gtb',
  'bmw-m4-csl',
  'nissan-gtr-nismo',
  'aston-martin-db12',
]);

export function inferFactoryBrakeType(
  vehicle?: Partial<Vehicle> | null
): BrakeSystemType {
  const customBrake = vehicle?.specs?.customPhysics?.brakeType;
  if (customBrake === 'steel' || customBrake === 'ccb') {
    return customBrake;
  }

  const slug = (vehicle?.slug ?? '').toLowerCase();
  if (FACTORY_CCB_SLUGS.has(slug) || vehicle?.body_type === 'supercar') {
    return 'ccb';
  }
  return 'steel';
}

export function inferDrivetrainEfficiency(
  vehicle?: Partial<Vehicle> | null,
  drivetrain?: Drivetrain
): number {
  if (vehicle?.specs?.fuel_type === 'electric') {
    return 0.9;
  }

  const dt: Drivetrain =
    drivetrain ??
    (vehicle?.specs?.drivetrain === 'FWD' ||
    vehicle?.specs?.drivetrain === 'RWD' ||
    vehicle?.specs?.drivetrain === 'AWD'
      ? vehicle.specs.drivetrain
      : 'RWD');

  let eff = DRIVETRAIN_BASE_EFFICIENCY[dt];

  const transText = `${vehicle?.specs?.transmission?.tr ?? ''} ${vehicle?.specs?.transmission?.en ?? ''}`.toLowerCase();
  const isDualClutchOrManual =
    transText.includes('dct') ||
    transText.includes('pdk') ||
    transText.includes('dsg') ||
    transText.includes('çift kavrama') ||
    transText.includes('dual-clutch') ||
    transText.includes('manuel') ||
    transText.includes('manual');
  const isTorqueConverterAuto =
    !isDualClutchOrManual &&
    (transText.includes('tiptronic') ||
      transText.includes('steptronic') ||
      transText.includes('zf') ||
      transText.includes('otomatik') ||
      transText.includes('automatic'));

  if (isTorqueConverterAuto) {
    eff -= 0.015;
  } else if (dt === 'AWD' && isDualClutchOrManual) {
    eff += 0.01;
  }

  return clamp(Math.round(eff * 1000) / 1000, 0.75, 0.94);
}

export function inferStaticFrontPct(
  vehicle: Partial<Vehicle> | null | undefined,
  segment: VehicleSegment,
  drivetrain: Drivetrain
): number {
  const slug = (vehicle?.slug ?? '').toLowerCase();
  if (slug.includes('porsche-911')) return 40;
  if (slug.includes('ferrari-296') || slug.includes('ferrari-f40')) return 42;
  if (segment === 'supercar') return 43;
  if (drivetrain === 'FWD') return 61;
  if (drivetrain === 'AWD') return 54;
  return 52;
}

export interface SanitizedVehiclePhysics {
  segment: VehicleSegment;
  bodyType: BodyType;
  drivetrain: Drivetrain;
  tireClass: TireClass;
  tireProfile: TireClassProfile;
  aspiration: AspirationType;
  factoryBrakeType: BrakeSystemType;
  massKg: number;
  powerPs: number;
  drivetrainEfficiency: number;
  cd: number;
  frontalAreaM2: number;
  baseCl: number;
  crr0: number;
  wheelbaseM: number;
  cgHeightM: number;
  staticFrontPct: number;
  specTopSpeedKmh: number | null;
  dimensionsMm: {
    length: number;
    width: number;
    height: number;
    wheelbase: number;
  };
  usedFallbackFields: string[];
}

/**
 * Single unified vehicle physics sanitizer consumed by Acceleration, Drag,
 * Braking, and Aero engines so every simulator shares identical physical truth.
 */
export function sanitizeVehiclePhysics(
  vehicle?: Partial<Vehicle> | null
): SanitizedVehiclePhysics {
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

  const segment = inferVehicleSegment(vehicle);
  const segDef = SEGMENT_DEFAULTS[segment];

  const validDrivetrain =
    vehicle?.specs?.drivetrain === 'FWD' ||
    vehicle?.specs?.drivetrain === 'RWD' ||
    vehicle?.specs?.drivetrain === 'AWD';
  const drivetrain: Drivetrain = validDrivetrain
    ? vehicle.specs!.drivetrain
    : segment === 'hatchback'
      ? 'FWD'
      : 'RWD';
  if (!validDrivetrain) {
    usedFallbackFields.push('drivetrain');
  }

  const tireClass = inferTireClass(vehicle);
  const tireProfile = TIRE_CLASS_PROFILES[tireClass];
  const factoryBrakeType = inferFactoryBrakeType(vehicle);

  const catProfile = getCatalogDrivetrainProfile(
    typeof vehicle?.slug === 'string' ? vehicle.slug : undefined
  );

  // Mass (kg)
  const rawMass = finitePositive(vehicle?.specs?.weight_kg);
  let massKg: number;
  if (rawMass === null) {
    massKg = segDef.massKg;
    usedFallbackFields.push('weight_kg');
  } else {
    massKg = clamp(rawMass, 750, 3500);
  }

  // Power (PS/BG)
  const rawPower = finitePositive(vehicle?.horsepower);
  let powerPs: number;
  if (rawPower === null) {
    powerPs = segDef.defaultPowerPs;
    usedFallbackFields.push('horsepower');
  } else {
    powerPs = clamp(rawPower, 60, 2500);
  }

  // Drivetrain efficiency (unified across all 4 modules)
  const rawEff = finitePositive(catProfile?.efficiency);
  const drivetrainEfficiency =
    rawEff !== null
      ? clamp(rawEff, 0.75, 0.94)
      : inferDrivetrainEfficiency(vehicle, drivetrain);
  if (rawEff === null) {
    usedFallbackFields.push('drivetrainEfficiency');
  }

  // Aspiration
  let aspiration: AspirationType = 'turbo_hybrid';
  const customAsp = vehicle?.specs?.customPhysics?.aspiration;
  if (
    customAsp === 'na' ||
    customAsp === 'turbo_hybrid' ||
    customAsp === 'electric'
  ) {
    aspiration = customAsp;
  } else {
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
  }

  // Cd (custom override -> catalog -> segment default)
  const rawCustomCd = finitePositive(vehicle?.specs?.customPhysics?.cd);
  const rawCd = rawCustomCd ?? finitePositive(catProfile?.cd);
  const cd = rawCd !== null ? clamp(rawCd, 0.18, 0.6) : segDef.cd;
  if (rawCd === null) {
    usedFallbackFields.push('cd');
  }

  // Frontal Area (m^2)
  const rawCustomArea = finitePositive(
    vehicle?.specs?.customPhysics?.frontalAreaM2
  );
  const rawArea = rawCustomArea ?? finitePositive(catProfile?.frontalAreaM2);
  const frontalAreaM2 =
    rawArea !== null ? clamp(rawArea, 1.6, 3.2) : segDef.frontalAreaM2;
  if (rawArea === null) {
    usedFallbackFields.push('frontalArea');
  }

  // Base rolling resistance Crr0
  const rawCrr = finitePositive(catProfile?.crr);
  const crr0 = rawCrr !== null ? clamp(rawCrr, 0.008, 0.025) : tireProfile.crr0;

  // Dimensions (mm)
  const rawLen = finitePositive(vehicle?.specs?.dimensions_mm?.length);
  const rawWid = finitePositive(vehicle?.specs?.dimensions_mm?.width);
  const rawHgt = finitePositive(vehicle?.specs?.dimensions_mm?.height);
  const rawWb = finitePositive(vehicle?.specs?.dimensions_mm?.wheelbase);

  const lengthMm = rawLen !== null ? clamp(rawLen, 3500, 5600) : segDef.lengthMm;
  const widthMm = rawWid !== null ? clamp(rawWid, 1600, 2200) : segDef.widthMm;
  const heightMm = rawHgt !== null ? clamp(rawHgt, 1080, 1900) : segDef.heightMm;
  const wheelbaseMm =
    rawWb !== null ? clamp(rawWb, 2100, 3500) : Math.round(segDef.wheelbaseM * 1000);

  if (rawLen === null || rawWid === null || rawHgt === null || rawWb === null) {
    usedFallbackFields.push('dimensions_mm');
  }

  const wheelbaseM = clamp(wheelbaseMm / 1000, 2.1, 3.6);
  const cgHeightM =
    rawHgt !== null
      ? clamp((heightMm / 1000) * 0.36, 0.38, 0.75)
      : segDef.cgHeightM;

  const staticFrontPct = inferStaticFrontPct(vehicle, segment, drivetrain);

  // Downforce Cl
  const slug = (vehicle?.slug ?? '').toLowerCase();
  const baseCl = clamp(
    slug.includes('gt3')
      ? 0.42
      : slug.includes('f40') || slug.includes('nismo') || slug.includes('csl')
        ? 0.32
        : segDef.baseCl,
    0.04,
    1.0
  );

  const specTopSpeedKmh = finitePositive(vehicle?.specs?.top_speed_kmh);

  return {
    segment,
    bodyType,
    drivetrain,
    tireClass,
    tireProfile,
    aspiration,
    factoryBrakeType,
    massKg,
    powerPs,
    drivetrainEfficiency,
    cd,
    frontalAreaM2,
    baseCl,
    crr0,
    wheelbaseM,
    cgHeightM,
    staticFrontPct,
    specTopSpeedKmh,
    dimensionsMm: {
      length: lengthMm,
      width: widthMm,
      height: heightMm,
      wheelbase: wheelbaseMm,
    },
    usedFallbackFields,
  };
}

/**
 * ISA Standard Atmosphere air density (kg/m^3) as a function of altitude (m).
 */
export function computeAirDensity(altitudeM: number): number {
  const h = clamp(altitudeM, 0, 5000);
  const ratio =
    1 -
    (PHYSICS_CONSTANTS.ISA_LAPSE_RATE * h) /
      PHYSICS_CONSTANTS.ISA_SEA_LEVEL_TEMP_K;
  return (
    PHYSICS_CONSTANTS.AIR_DENSITY_SEA_LEVEL *
    Math.pow(Math.max(0.1, ratio), PHYSICS_CONSTANTS.ISA_DENSITY_EXPONENT)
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
  if (aspiration === 'electric') return 1;
  if (aspiration === 'na') {
    return Math.max(0.55, 1 - PHYSICS_CONSTANTS.ALTITUDE_LOSS_NA_PER_1000M * km);
  }
  return Math.max(
    0.75,
    1 - PHYSICS_CONSTANTS.ALTITUDE_LOSS_TURBO_PER_1000M * km
  );
}

/**
 * Speed-dependent quadratic rolling resistance coefficient:
 *   Crr(v) = Crr0 * (1 + k * v^2)
 * Models radial tire sidewall hysteresis & high-speed deformation above 160 km/h.
 */
export function computeEffectiveCrr(crr0: number, speedMs: number): number {
  const v = Math.max(0, speedMs);
  return crr0 * (1 + PHYSICS_CONSTANTS.ROLLING_QUAD_COEFF * v * v);
}

/**
 * Speed-dependent effective drivetrain efficiency incorporating mild high-speed
 * gearbox/differential oil churning & pumping losses above 160 km/h.
 */
export function computeEffectiveEfficiency(
  baseEfficiency: number,
  speedMs: number
): number {
  const speedKmh = Math.max(0, speedMs) * 3.6;
  const excessKmh = Math.max(0, speedKmh - PHYSICS_CONSTANTS.HIGH_SPEED_LOSS_START_KMH);
  const extraLoss = Math.min(
    PHYSICS_CONSTANTS.HIGH_SPEED_LOSS_MAX,
    excessKmh * PHYSICS_CONSTANTS.HIGH_SPEED_LOSS_PER_KMH
  );
  return Math.max(0.68, baseEfficiency - extraLoss);
}

/**
 * Computes longitudinal aerodynamic drag, downforce, and speed-dependent rolling
 * resistance using the single shared physical formulation.
 */
export function computeLongitudinalForces(params: {
  speedMs: number;
  windMs?: number;
  airDensity?: number;
  cd: number;
  cl: number;
  frontalAreaM2: number;
  massKg: number;
  crr0: number;
}) {
  const vCar = Math.max(0, params.speedMs);
  const vWind = params.windMs ?? 0;
  const rho = params.airDensity ?? PHYSICS_CONSTANTS.AIR_DENSITY_SEA_LEVEL;
  const vRel = Math.max(0, vCar + vWind);

  const q = 0.5 * rho * vRel * vRel;
  const dragForceN = q * params.cd * params.frontalAreaM2;
  const downforceN = q * params.cl * params.frontalAreaM2;
  const crrEff = computeEffectiveCrr(params.crr0, vCar);
  const rollingForceN =
    vCar > 0
      ? crrEff * (params.massKg * PHYSICS_CONSTANTS.GRAVITY_MS2 + downforceN)
      : 0;

  return {
    relativeAirSpeedMs: vRel,
    dragForceN,
    downforceN,
    rollingForceN,
    totalResistForceN: dragForceN + rollingForceN,
  };
}

/**
 * High-precision bisection solver for aerodynamic top speed equilibrium:
 *   (F_drag(v) + F_rr(v)) * v = P_engine * eff(v)
 */
export function solveAeroEquilibriumVmaxKmh(params: {
  enginePowerW: number;
  baseEfficiency: number;
  airDensity: number;
  cd: number;
  cl: number;
  frontalAreaM2: number;
  massKg: number;
  crr0: number;
  windMs: number;
}): number {
  let lo = 1; // m/s
  let hi = 220; // m/s

  for (let i = 0; i < 64; i++) {
    const mid = (lo + hi) * 0.5;
    const forces = computeLongitudinalForces({
      speedMs: mid,
      windMs: params.windMs,
      airDensity: params.airDensity,
      cd: params.cd,
      cl: params.cl,
      frontalAreaM2: params.frontalAreaM2,
      massKg: params.massKg,
      crr0: params.crr0,
    });
    const requiredW = forces.totalResistForceN * mid;
    const availW =
      params.enginePowerW *
      computeEffectiveEfficiency(params.baseEfficiency, mid);

    if (requiredW < availW) {
      lo = mid;
    } else {
      hi = mid;
    }
  }

  return Math.round(((lo + hi) * 0.5) * 3.6 * 10) / 10;
}
