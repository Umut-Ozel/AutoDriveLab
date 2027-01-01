import type { Vehicle } from '@/types/vehicle';
import { getEngineCurve, getTorqueAtRpm } from './dyno';
import {
  computeEffectiveEfficiency,
  computeLongitudinalForces,
  getCatalogDrivetrainProfile,
  PHYSICS_CONSTANTS,
  sanitizeVehiclePhysics,
} from '@/lib/physics/core';

const GRAVITY = PHYSICS_CONSTANTS.GRAVITY_MS2;
const QUARTER_MILE_METERS = 400; // 0-400m metric quarter mile

export interface DrivetrainProfile {
  /** Forward gear ratios (1st gear to top gear) */
  gearRatios: number[];
  /** Final drive (differential) ratio */
  finalDrive: number;
  /** Driven tire rolling radius in meters */
  tireRadiusM: number;
  /** Aerodynamic drag coefficient (Cd) */
  cd: number;
  /** Frontal area in m^2 */
  frontalAreaM2: number;
  /** Drivetrain mechanical efficiency (0..1) */
  efficiency: number;
  /** Rolling resistance coefficient (Crr) */
  crr: number;
  /** Gear shift interruption duration in seconds */
  shiftTimeSec: number;
  /** Maximum tire traction acceleration in g's (launch grip limit) */
  maxTractionG: number;
}

export interface SimulationOverrides {
  /** Multiplier for final drive ratio (e.g. 0.80 to 1.25; 1.0 = factory) */
  finalDriveMultiplier?: number;
  /** Total vehicle mass in kg (factory curb weight + ballast) */
  massKg?: number;
  /** Upshift RPM */
  shiftRpm?: number;
  /** Aerodynamic drag coefficient Cd */
  cd?: number;
  /** Maximum simulation duration in seconds (default: 25) */
  maxTimeSec?: number;
}

export interface TimeSeriesPoint {
  timeSec: number;
  speedKmh: number;
  rpm: number;
  gear: number;
  distanceM: number;
  accelerationG: number;
  isShifting: boolean;
}

export interface GearSummaryRow {
  gear: number;
  ratio: number;
  overallRatio: number;
  shiftRpm: number | null;
  shiftSpeedKmh: number | null;
  redlineSpeedKmh: number;
  dropRpm: number | null;
}

export interface SawtoothSegment {
  gear: number;
  startSpeedKmh: number;
  startRpm: number;
  endSpeedKmh: number;
  endRpm: number;
  dropToRpm: number | null;
}

export type TopSpeedLimiter = 'aero' | 'redline';

export interface SimulationResult {
  profile: DrivetrainProfile;
  effectiveFinalDrive: number;
  effectiveMassKg: number;
  effectiveShiftRpm: number;
  effectiveCd: number;
  redlineRpm: number;
  idleRpm: number;
  isElectric: boolean;
  /** Key performance milestones (null if not reached within 25s) */
  zeroTo100Sec: number | null;
  zeroTo200Sec: number | null;
  hundredTo200Sec: number | null;
  quarterMileSec: number | null;
  quarterMileTrapKmh: number | null;
  theoreticalTopSpeedKmh: number;
  topSpeedLimiter: TopSpeedLimiter;
  /** Downsampled points for charting (~0.1s resolution + exact shift transitions) */
  timeSeries: TimeSeriesPoint[];
  gearTable: GearSummaryRow[];
  sawtoothSegments: SawtoothSegment[];
}

/**
 * Returns the factory drivetrain & aero profile for a vehicle, or generates
 * a physically consistent default profile from `core.ts` for newly added vehicles
 * (including everyday FWD hatchbacks/sedans).
 */
export function getFactoryDrivetrainProfile(vehicle: Vehicle): DrivetrainProfile {
  const known = getCatalogDrivetrainProfile(vehicle?.slug);
  if (known) {
    return known;
  }

  const phys = sanitizeVehiclePhysics(vehicle);
  const curve = getEngineCurve(vehicle);
  const baseLaunchG =
    phys.drivetrain === 'AWD' ? 1.08 : phys.drivetrain === 'FWD' ? 0.72 : 0.94;
  const maxTractionG =
    Math.round(baseLaunchG * phys.tireProfile.launchGripFactor * 100) / 100;

  const customGearCount = vehicle?.specs?.customPhysics?.gearCount;
  const customFinalDrive = vehicle?.specs?.customPhysics?.finalDrive;

  if (vehicle.specs?.fuel_type === 'electric' && (!customGearCount || customGearCount <= 2)) {
    const evGears = customGearCount === 1 ? [1.0] : [1.9, 1.0];
    return {
      gearRatios: evGears,
      finalDrive:
        typeof customFinalDrive === 'number' &&
        Number.isFinite(customFinalDrive) &&
        customFinalDrive > 0
          ? Math.round(Math.min(12, Math.max(2.0, customFinalDrive)) * 100) / 100
          : 8.0,
      tireRadiusM: 0.355,
      cd: phys.cd,
      frontalAreaM2: phys.frontalAreaM2,
      efficiency: phys.drivetrainEfficiency,
      crr: phys.crr0,
      shiftTimeSec: 0.12,
      maxTractionG,
    };
  }

  const gearRatioPresets: Record<number, number[]> = {
    5: [3.35, 2.02, 1.38, 1.0, 0.77],
    6: [3.77, 2.18, 1.48, 1.09, 0.85, 0.68],
    7: [3.85, 2.45, 1.75, 1.35, 1.08, 0.88, 0.73],
    8: [4.71, 3.14, 2.11, 1.67, 1.29, 1.0, 0.84, 0.67],
    9: [5.35, 3.24, 2.25, 1.64, 1.21, 1.0, 0.86, 0.72, 0.6],
  };

  const defaultGears =
    typeof customGearCount === 'number' && gearRatioPresets[Math.round(customGearCount)]
      ? [...gearRatioPresets[Math.round(customGearCount)]]
      : phys.segment === 'hatchback' || phys.powerPs < 240
        ? [3.77, 2.12, 1.36, 0.97, 0.78, 0.65]
        : [3.85, 2.45, 1.75, 1.35, 1.08, 0.9, 0.76];
  const targetTopMs = (phys.specTopSpeedKmh ?? (phys.powerPs < 220 ? 225 : 290)) / 3.6;
  const tireRadiusM = phys.segment === 'hatchback' ? 0.316 : 0.348;
  const topGear = defaultGears[defaultGears.length - 1];
  const computedFinalDrive =
    (curve.redlineRpm * 2 * Math.PI * tireRadiusM) /
    (60 * targetTopMs * topGear);
  const finalDrive =
    typeof customFinalDrive === 'number' &&
    Number.isFinite(customFinalDrive) &&
    customFinalDrive > 0
      ? Math.round(Math.min(6.0, Math.max(2.2, customFinalDrive)) * 100) / 100
      : Math.round(Math.min(5.0, Math.max(2.6, computedFinalDrive)) * 100) / 100;

  return {
    gearRatios: defaultGears,
    finalDrive,
    tireRadiusM,
    cd: phys.cd,
    frontalAreaM2: phys.frontalAreaM2,
    efficiency: phys.drivetrainEfficiency,
    crr: phys.crr0,
    shiftTimeSec: phys.powerPs < 240 ? 0.18 : 0.09,
    maxTractionG,
  };
}

function speedMsFromRpm(
  rpm: number,
  gearRatio: number,
  finalDrive: number,
  tireRadiusM: number
): number {
  const totalRatio = gearRatio * finalDrive;
  if (totalRatio <= 0) return 0;
  return (rpm * 2 * Math.PI * tireRadiusM) / (60 * totalRatio);
}

function rpmFromSpeedMs(
  speedMs: number,
  gearRatio: number,
  finalDrive: number,
  tireRadiusM: number
): number {
  if (tireRadiusM <= 0) return 0;
  return (speedMs * 60 * gearRatio * finalDrive) / (2 * Math.PI * tireRadiusM);
}

/**
 * Computes theoretical top speed across available gears, considering both
 * aerodynamic + speed-dependent rolling resistance equilibrium (shared with Aero)
 * and top-gear redline limit.
 */
function computeTheoreticalTopSpeed(
  vehicle: Vehicle,
  profile: DrivetrainProfile,
  finalDrive: number,
  massKg: number,
  cd: number,
  cl: number,
  redlineRpm: number
): { topSpeedKmh: number; limiter: TopSpeedLimiter } {
  let bestSpeedMs = 0;
  let limiter: TopSpeedLimiter = 'aero';

  const maxGearSpeedMs = speedMsFromRpm(
    redlineRpm,
    profile.gearRatios[profile.gearRatios.length - 1],
    finalDrive,
    profile.tireRadiusM
  );

  const scanLimitMs = Math.min(130, maxGearSpeedMs);

  for (let v = 10; v <= scanLimitMs + 0.001; v += 0.25) {
    const clampedV = Math.min(v, scanLimitMs);
    const forces = computeLongitudinalForces({
      speedMs: clampedV,
      cd,
      cl,
      frontalAreaM2: profile.frontalAreaM2,
      massKg,
      crr0: profile.crr,
    });
    const eff = computeEffectiveEfficiency(profile.efficiency, clampedV);

    // Best available drive force at this speed across any gear below redline
    let maxDriveForce = 0;
    for (const ratio of profile.gearRatios) {
      const rpm = rpmFromSpeedMs(clampedV, ratio, finalDrive, profile.tireRadiusM);
      if (rpm <= redlineRpm) {
        const torque = getTorqueAtRpm(vehicle, rpm);
        const fWheel = (torque * ratio * finalDrive * eff) / profile.tireRadiusM;
        if (fWheel > maxDriveForce) {
          maxDriveForce = fWheel;
        }
      }
    }

    if (maxDriveForce >= forces.totalResistForceN) {
      bestSpeedMs = clampedV;
    } else if (clampedV > 25) {
      break;
    }
  }

  if (Math.abs(bestSpeedMs - maxGearSpeedMs) < 0.6) {
    limiter = 'redline';
  }

  return {
    topSpeedKmh: Math.round(bestSpeedMs * 3.6),
    limiter,
  };
}

/**
 * Finds the optimal upshift RPM for gear `ratio` -> `nextRatio` by comparing
 * wheel torque in the current gear vs the next gear at the same wheel speed:
 *   T_wheel(i)   = T_engine(rpm) * ratio
 *   T_wheel(i+1) = T_engine(rpm * nextRatio / ratio) * nextRatio
 * Returns the first RPM where the next gear produces higher wheel torque,
 * or `maxShiftRpm` if holding to the rev ceiling remains optimal.
 */
function computeOptimalGearShiftRpm(
  vehicle: Vehicle,
  ratio: number,
  nextRatio: number,
  minScanRpm: number,
  maxShiftRpm: number
): number {
  const step = 25;
  const ratioDrop = nextRatio / ratio;
  const startRpm = Math.max(minScanRpm, Math.round(maxShiftRpm * 0.55));

  for (let rpm = startRpm; rpm <= maxShiftRpm; rpm += step) {
    const nextGearRpm = rpm * ratioDrop;
    const currentWheelTorque = getTorqueAtRpm(vehicle, rpm) * ratio;
    const nextWheelTorque = getTorqueAtRpm(vehicle, nextGearRpm) * nextRatio;

    if (nextWheelTorque > currentWheelTorque * 1.005) {
      return Math.round(rpm);
    }
  }

  return maxShiftRpm;
}

/**
 * Runs a 1D time-stepped (dt = 0.02s, 0..maxTimeSec) longitudinal acceleration simulation
 * powered directly by `getTorqueAtRpm(vehicle, rpm)`.
 */
export function runAccelerationSimulation(
  vehicle: Vehicle,
  overrides?: SimulationOverrides
): SimulationResult {
  const phys = sanitizeVehiclePhysics(vehicle);
  const curve = getEngineCurve(vehicle);
  const profile = getFactoryDrivetrainProfile(vehicle);
  const isElectric = vehicle.specs?.fuel_type === 'electric';

  const finalDriveMultiplier = overrides?.finalDriveMultiplier ?? 1;
  const effectiveFinalDrive =
    Math.round(profile.finalDrive * finalDriveMultiplier * 100) / 100;
  const effectiveMassKg = Math.max(600, overrides?.massKg ?? phys.massKg);
  const effectiveCd = Math.max(0.18, overrides?.cd ?? profile.cd);

  const minShiftRpm = Math.round((curve.redlineRpm * 0.65) / 100) * 100;
  const defaultShiftRpm = curve.redlineRpm;
  const effectiveShiftRpm = Math.min(
    curve.redlineRpm,
    Math.max(minShiftRpm, overrides?.shiftRpm ?? defaultShiftRpm)
  );

  // Per-gear wheel-torque-optimized shift RPMs (clamped to user's shift ceiling)
  const gearShiftRpms: number[] = profile.gearRatios.map((ratio, i) => {
    const nextRatio = profile.gearRatios[i + 1];
    if (!nextRatio) {
      return curve.redlineRpm;
    }
    return computeOptimalGearShiftRpm(
      vehicle,
      ratio,
      nextRatio,
      curve.peakTorque.rpm,
      effectiveShiftRpm
    );
  });

  // Build gear ratio table & sawtooth segments
  const gearTable: GearSummaryRow[] = [];
  const sawtoothSegments: SawtoothSegment[] = [];

  for (let i = 0; i < profile.gearRatios.length; i++) {
    const ratio = profile.gearRatios[i];
    const nextRatio = profile.gearRatios[i + 1];
    const overallRatio = Math.round(ratio * effectiveFinalDrive * 100) / 100;
    const isTopGear = i === profile.gearRatios.length - 1;
    const gearShiftRpm = gearShiftRpms[i];

    const shiftSpeedMs = speedMsFromRpm(
      isTopGear ? curve.redlineRpm : gearShiftRpm,
      ratio,
      effectiveFinalDrive,
      profile.tireRadiusM
    );
    const redlineSpeedMs = speedMsFromRpm(
      curve.redlineRpm,
      ratio,
      effectiveFinalDrive,
      profile.tireRadiusM
    );

    const dropRpm = nextRatio
      ? Math.round(gearShiftRpm * (nextRatio / ratio))
      : null;

    gearTable.push({
      gear: i + 1,
      ratio,
      overallRatio,
      shiftRpm: isTopGear ? null : gearShiftRpm,
      shiftSpeedKmh: isTopGear ? null : Math.round(shiftSpeedMs * 3.6),
      redlineSpeedKmh: Math.round(redlineSpeedMs * 3.6),
      dropRpm,
    });

    const prevSeg = sawtoothSegments[i - 1];
    const startSpeedKmh = prevSeg ? prevSeg.endSpeedKmh : 0;
    const startRpm = prevSeg
      ? prevSeg.dropToRpm ?? curve.idleRpm
      : isElectric
        ? 0
        : curve.idleRpm;

    sawtoothSegments.push({
      gear: i + 1,
      startSpeedKmh,
      startRpm,
      endSpeedKmh: Math.round(shiftSpeedMs * 3.6 * 10) / 10,
      endRpm: isTopGear ? curve.redlineRpm : gearShiftRpm,
      dropToRpm: dropRpm,
    });
  }

  // Time-stepped 1D longitudinal integration (shared core.ts forces & efficiency)
  const dt = 0.02;
  const maxTimeSec = Math.max(10, overrides?.maxTimeSec ?? 25);
  const maxTractionForce = effectiveMassKg * profile.maxTractionG * GRAVITY;
  const launchRpm = isElectric ? 0 : Math.min(curve.redlineRpm * 0.48, 3400);

  let t = 0;
  let v = 0; // m/s
  let x = 0; // meters
  let gearIdx = 0;
  let shiftTimer = 0;
  let shiftStartRpm = launchRpm;

  let zeroTo100Sec: number | null = null;
  let zeroTo200Sec: number | null = null;
  let quarterMileSec: number | null = null;
  let quarterMileTrapKmh: number | null = null;

  const target100Ms = 100 / 3.6;
  const target200Ms = 200 / 3.6;

  const timeSeries: TimeSeriesPoint[] = [];
  let sampleCounter = 0;

  while (t <= maxTimeSec + 1e-6) {
    const ratio = profile.gearRatios[gearIdx];
    const rawRpm = rpmFromSpeedMs(
      v,
      ratio,
      effectiveFinalDrive,
      profile.tireRadiusM
    );

    let displayRpm = rawRpm;
    let driveForce = 0;
    const isShifting = shiftTimer > 0;

    if (isShifting) {
      // Smoothly drop RPM visually during clutch disengagement
      const progress = Math.min(1, 1 - shiftTimer / Math.max(0.01, profile.shiftTimeSec));
      displayRpm = shiftStartRpm + (rawRpm - shiftStartRpm) * progress;
      driveForce = 0;
      shiftTimer = Math.max(0, shiftTimer - dt);
    } else {
      const evalRpm =
        gearIdx === 0 && rawRpm < launchRpm ? launchRpm : rawRpm;
      displayRpm = evalRpm;

      // Trigger upshift if not in top gear and wheel-torque optimal shift RPM reached
      const currentGearShiftRpm = gearShiftRpms[gearIdx] ?? effectiveShiftRpm;
      if (gearIdx < profile.gearRatios.length - 1 && rawRpm >= currentGearShiftRpm) {
        // Record exact shift peak before stepping into next gear
        timeSeries.push({
          timeSec: Math.round(t * 100) / 100,
          speedKmh: Math.round(v * 3.6 * 10) / 10,
          rpm: Math.round(Math.min(curve.redlineRpm, rawRpm)),
          gear: gearIdx + 1,
          distanceM: Math.round(x * 10) / 10,
          accelerationG: 0,
          isShifting: true,
        });

        shiftStartRpm = rawRpm;
        gearIdx += 1;
        shiftTimer = profile.shiftTimeSec;
        driveForce = 0;
      } else if (rawRpm >= curve.redlineRpm) {
        // Top-gear rev limiter
        displayRpm = curve.redlineRpm;
        driveForce = 0;
      } else {
        const engineTorque = getTorqueAtRpm(vehicle, evalRpm);
        const eff = computeEffectiveEfficiency(profile.efficiency, v);
        const wheelForce =
          (engineTorque * ratio * effectiveFinalDrive * eff) /
          profile.tireRadiusM;
        driveForce = Math.min(wheelForce, maxTractionForce);
      }
    }

    const forces = computeLongitudinalForces({
      speedMs: v,
      cd: effectiveCd,
      cl: phys.baseCl,
      frontalAreaM2: profile.frontalAreaM2,
      massKg: effectiveMassKg,
      crr0: profile.crr,
    });
    const activeRollingForce =
      v > 0.01 || driveForce > 0
        ? forces.rollingForceN || profile.crr * effectiveMassKg * GRAVITY
        : 0;
    const netForce = driveForce - forces.dragForceN - activeRollingForce;
    // Gear-dependent rotational inertia (engine flywheel + gearbox scales with overall ratio)
    const gearInertiaFactor =
      1.04 + Math.min(0.11, ratio * effectiveFinalDrive * 0.0065);
    const accelMs2 = netForce / (effectiveMassKg * gearInertiaFactor);

    // Sample every 0.1s (5 steps) plus t=0
    if (sampleCounter % 5 === 0) {
      timeSeries.push({
        timeSec: Math.round(t * 100) / 100,
        speedKmh: Math.round(v * 3.6 * 10) / 10,
        rpm: Math.round(Math.min(curve.redlineRpm, Math.max(0, displayRpm))),
        gear: gearIdx + 1,
        distanceM: Math.round(x * 10) / 10,
        accelerationG: Math.round((accelMs2 / GRAVITY) * 100) / 100,
        isShifting,
      });
    }

    const prevV = v;
    const prevX = x;
    const prevT = t;

    v = Math.max(0, v + accelMs2 * dt);
    x += ((prevV + v) * 0.5) * dt;
    t += dt;
    sampleCounter++;

    // Exact linear-interpolated milestone captures
    if (zeroTo100Sec === null && v >= target100Ms && v > prevV) {
      const frac = (target100Ms - prevV) / (v - prevV);
      zeroTo100Sec = Math.round((prevT + frac * dt) * 100) / 100;
    }

    if (zeroTo200Sec === null && v >= target200Ms && v > prevV) {
      const frac = (target200Ms - prevV) / (v - prevV);
      zeroTo200Sec = Math.round((prevT + frac * dt) * 100) / 100;
    }

    if (quarterMileSec === null && x >= QUARTER_MILE_METERS && x > prevX) {
      const frac = (QUARTER_MILE_METERS - prevX) / (x - prevX);
      quarterMileSec = Math.round((prevT + frac * dt) * 100) / 100;
      const trapMs = prevV + frac * (v - prevV);
      quarterMileTrapKmh = Math.round(trapMs * 3.6 * 10) / 10;
    }
  }

  const hundredTo200Sec =
    zeroTo100Sec !== null && zeroTo200Sec !== null
      ? Math.round((zeroTo200Sec - zeroTo100Sec) * 100) / 100
      : null;

  const { topSpeedKmh, limiter } = computeTheoreticalTopSpeed(
    vehicle,
    profile,
    effectiveFinalDrive,
    effectiveMassKg,
    effectiveCd,
    phys.baseCl,
    curve.redlineRpm
  );

  return {
    profile,
    effectiveFinalDrive,
    effectiveMassKg,
    effectiveShiftRpm,
    effectiveCd,
    redlineRpm: curve.redlineRpm,
    idleRpm: curve.idleRpm,
    isElectric,
    zeroTo100Sec,
    zeroTo200Sec,
    hundredTo200Sec,
    quarterMileSec,
    quarterMileTrapKmh,
    theoreticalTopSpeedKmh: topSpeedKmh,
    topSpeedLimiter: limiter,
    timeSeries,
    gearTable,
    sawtoothSegments,
  };
}

export interface DistanceMilestone {
  distanceM: number;
  timeSec: number;
  trapSpeedKmh: number;
}

/**
 * Linearly interpolates a `TimeSeriesPoint` at any arbitrary `timeSec`
 * for smooth frame-accurate playback (e.g. requestAnimationFrame drag strip).
 */
export function sampleSimulationAtTime(
  timeSeries: TimeSeriesPoint[],
  timeSec: number
): TimeSeriesPoint {
  if (timeSeries.length === 0) {
    return {
      timeSec: 0,
      speedKmh: 0,
      rpm: 0,
      gear: 1,
      distanceM: 0,
      accelerationG: 0,
      isShifting: false,
    };
  }

  if (timeSec <= timeSeries[0].timeSec) {
    return timeSeries[0];
  }

  const last = timeSeries[timeSeries.length - 1];
  if (timeSec >= last.timeSec) {
    return last;
  }

  // Binary search for bracketing samples
  let lo = 0;
  let hi = timeSeries.length - 1;
  while (lo + 1 < hi) {
    const mid = (lo + hi) >> 1;
    if (timeSeries[mid].timeSec <= timeSec) {
      lo = mid;
    } else {
      hi = mid;
    }
  }

  const a = timeSeries[lo];
  const b = timeSeries[hi];
  const span = b.timeSec - a.timeSec;
  const frac = span > 1e-6 ? Math.max(0, Math.min(1, (timeSec - a.timeSec) / span)) : 0;

  return {
    timeSec,
    speedKmh: a.speedKmh + (b.speedKmh - a.speedKmh) * frac,
    rpm: Math.round(a.rpm + (b.rpm - a.rpm) * frac),
    gear: frac < 0.5 ? a.gear : b.gear,
    distanceM: a.distanceM + (b.distanceM - a.distanceM) * frac,
    accelerationG: a.accelerationG + (b.accelerationG - a.accelerationG) * frac,
    isShifting: a.isShifting || b.isShifting,
  };
}

/**
 * Finds the exact interpolated time and trap speed when a simulation reaches `targetDistanceM`.
 * Uses the exact 0.02s-integrated `quarterMileSec` / `quarterMileTrapKmh` when target is 400m.
 */
export function getDistanceMilestone(
  result: SimulationResult,
  targetDistanceM: number
): DistanceMilestone | null {
  if (
    targetDistanceM === QUARTER_MILE_METERS &&
    result.quarterMileSec !== null &&
    result.quarterMileTrapKmh !== null
  ) {
    return {
      distanceM: QUARTER_MILE_METERS,
      timeSec: result.quarterMileSec,
      trapSpeedKmh: result.quarterMileTrapKmh,
    };
  }

  const series = result.timeSeries;
  for (let i = 1; i < series.length; i++) {
    const prev = series[i - 1];
    const curr = series[i];
    if (curr.distanceM >= targetDistanceM && curr.distanceM > prev.distanceM) {
      const frac =
        (targetDistanceM - prev.distanceM) / (curr.distanceM - prev.distanceM);
      const timeSec = Math.round((prev.timeSec + frac * (curr.timeSec - prev.timeSec)) * 100) / 100;
      const trapSpeedKmh =
        Math.round((prev.speedKmh + frac * (curr.speedKmh - prev.speedKmh)) * 10) / 10;
      return {
        distanceM: targetDistanceM,
        timeSec,
        trapSpeedKmh,
      };
    }
  }

  return null;
}
