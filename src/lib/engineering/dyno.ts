import type { Vehicle } from '@/types/vehicle';

/**
 * Fundamental rotational power constants:
 *   kW = (Torque_Nm * RPM) / 9549.3
 *   PS (BG) = (Torque_Nm * RPM) / 7023.5
 */
export const KW_DIVISOR = 9549.3;
export const PS_DIVISOR = 7023.5;

export type EngineArchetype = 'electric' | 'na_high_rev' | 'turbo_hybrid';
export type DynoSource = 'measured' | 'physics-model';

export interface DynoPoint {
  rpm: number;
  torqueNm: number;
  powerKw: number;
  powerPs: number;
}

export interface EngineCurve {
  source: DynoSource;
  archetype: EngineArchetype;
  idleRpm: number;
  redlineRpm: number;
  maxRpm: number;
  peakTorque: DynoPoint;
  peakPower: DynoPoint;
  points: DynoPoint[];
}

interface ControlPoint {
  rpm: number;
  torqueNm: number;
}

/**
 * Exact physics power calculation from torque (Nm) and engine speed (RPM).
 */
export function calculatePowerKw(torqueNm: number, rpm: number): number {
  if (torqueNm <= 0 || rpm <= 0) return 0;
  return (torqueNm * rpm) / KW_DIVISOR;
}

/**
 * Exact physics metric horsepower (BG / PS) calculation from torque (Nm) and RPM.
 */
export function calculatePowerPs(torqueNm: number, rpm: number): number {
  if (torqueNm <= 0 || rpm <= 0) return 0;
  return (torqueNm * rpm) / PS_DIVISOR;
}

/**
 * Detects engine archetype from vehicle specs for realistic torque shaping.
 */
export function detectEngineArchetype(vehicle: Vehicle): EngineArchetype {
  if (vehicle.specs?.fuel_type === 'electric') {
    return 'electric';
  }

  const engineDesc = `${vehicle.specs?.engine?.tr ?? ''} ${vehicle.specs?.engine?.en ?? ''}`.toLowerCase();
  const isForcedInduction =
    engineDesc.includes('turbo') ||
    engineDesc.includes('biturbo') ||
    engineDesc.includes('supercharg') ||
    vehicle.specs?.fuel_type === 'hybrid';

  if (
    !isForcedInduction &&
    (engineDesc.includes('atmosferik') ||
      engineDesc.includes('naturally aspirated') ||
      engineDesc.includes('boxer') ||
      engineDesc.includes('flat-6'))
  ) {
    return 'na_high_rev';
  }

  return 'turbo_hybrid';
}

/**
 * Monotone Piecewise Cubic Hermite Interpolating Polynomial (Fritsch-Carlson PCHIP).
 * Guarantees smooth, C1-continuous curves without overshoot or ringing.
 */
function evaluatePchip(points: ControlPoint[], x: number): number {
  const n = points.length;
  if (n === 0) return 0;
  if (n === 1) return points[0].torqueNm;
  if (x <= points[0].rpm) return points[0].torqueNm;
  if (x >= points[n - 1].rpm) return points[n - 1].torqueNm;

  const h: number[] = new Array(n - 1);
  const delta: number[] = new Array(n - 1);

  for (let i = 0; i < n - 1; i++) {
    h[i] = points[i + 1].rpm - points[i].rpm;
    delta[i] = (points[i + 1].torqueNm - points[i].torqueNm) / h[i];
  }

  const m: number[] = new Array(n).fill(0);

  // Interior tangents with monotonicity preservation
  for (let i = 1; i < n - 1; i++) {
    if (delta[i - 1] * delta[i] <= 0) {
      m[i] = 0;
    } else {
      const w1 = 2 * h[i] + h[i - 1];
      const w2 = h[i] + 2 * h[i - 1];
      m[i] = (w1 + w2) / (w1 / delta[i - 1] + w2 / delta[i]);
    }
  }

  // Endpoint tangents
  m[0] = ((2 * h[0] + h[1]) * delta[0] - h[0] * delta[1]) / (h[0] + h[1]);
  if (Math.sign(m[0]) !== Math.sign(delta[0])) {
    m[0] = 0;
  } else if (Math.abs(m[0]) > 3 * Math.abs(delta[0])) {
    m[0] = 3 * delta[0];
  }

  const last = n - 1;
  m[last] =
    ((2 * h[last - 1] + h[last - 2]) * delta[last - 1] -
      h[last - 1] * delta[last - 2]) /
    (h[last - 1] + h[last - 2]);
  if (Math.sign(m[last]) !== Math.sign(delta[last - 1])) {
    m[last] = 0;
  } else if (Math.abs(m[last]) > 3 * Math.abs(delta[last - 1])) {
    m[last] = 3 * delta[last - 1];
  }

  // Find segment
  let seg = 0;
  for (let i = 0; i < n - 1; i++) {
    if (x >= points[i].rpm && x <= points[i + 1].rpm) {
      seg = i;
      break;
    }
  }

  const t = (x - points[seg].rpm) / h[seg];
  const t2 = t * t;
  const t3 = t2 * t;

  const h00 = 2 * t3 - 3 * t2 + 1;
  const h10 = t3 - 2 * t2 + t;
  const h01 = -2 * t3 + 3 * t2;
  const h11 = t3 - t2;

  return (
    h00 * points[seg].torqueNm +
    h10 * h[seg] * m[seg] +
    h01 * points[seg + 1].torqueNm +
    h11 * h[seg] * m[seg + 1]
  );
}

interface InternalProfile {
  source: DynoSource;
  archetype: EngineArchetype;
  idleRpm: number;
  redlineRpm: number;
  maxRpm: number;
  maxTorqueCap?: number;
  maxPowerPsCap?: number;
  controlPoints: ControlPoint[];
  /** For electric motors, exact constant-power region curve evaluation */
  electricParams?: {
    peakTorque: number;
    peakPowerPs: number;
    baseRpm: number;
    taperStartRpm: number;
    maxRpm: number;
  };
}

function buildInternalProfile(vehicle: Vehicle): InternalProfile {
  const archetype = detectEngineArchetype(vehicle);

  // 1. Prioritize real measured dyno data if present in database specs
  const measured = vehicle.specs?.dyno_curve;
  if (Array.isArray(measured) && measured.length >= 2) {
    const validMeasured = measured
      .filter(
        (p) =>
          typeof p.rpm === 'number' &&
          typeof p.torque_nm === 'number' &&
          Number.isFinite(p.rpm) &&
          Number.isFinite(p.torque_nm) &&
          p.rpm >= 0 &&
          p.torque_nm >= 0
      )
      .sort((a, b) => a.rpm - b.rpm)
      .map((p) => ({ rpm: p.rpm, torqueNm: p.torque_nm }));

    if (validMeasured.length >= 2) {
      const idleRpm = validMeasured[0].rpm;
      const maxRpm = validMeasured[validMeasured.length - 1].rpm;
      const redlineRpm =
        vehicle.specs?.redline_rpm ?? Math.round((maxRpm * 0.94) / 100) * 100;

      return {
        source: 'measured',
        archetype,
        idleRpm,
        redlineRpm,
        maxRpm,
        controlPoints: validMeasured,
      };
    }
  }

  const maxTorque = Math.max(100, vehicle.torque_nm || 400);
  const maxPowerPs = Math.max(100, vehicle.horsepower || 400);

  // Minimum RPM physically required to reach maxPowerPs at maxTorque
  const minPhysicalPeakPowerRpm = (maxPowerPs * PS_DIVISOR) / maxTorque;

  // 2. Electric motor profile: instant max torque from 0 RPM up to baseRpm,
  //    then hyperbolically decaying torque in the constant-power zone.
  if (archetype === 'electric') {
    const baseRpm = Math.round(minPhysicalPeakPowerRpm);
    const maxRpm =
      vehicle.specs?.redline_rpm ??
      Math.max(15000, Math.ceil((baseRpm * 2.6) / 1000) * 1000);
    const redlineRpm = Math.round((maxRpm * 0.92) / 100) * 100;
    const taperStartRpm = Math.round(maxRpm * 0.82);

    return {
      source: 'physics-model',
      archetype,
      idleRpm: 0,
      redlineRpm,
      maxRpm,
      controlPoints: [],
      electricParams: {
        peakTorque: maxTorque,
        peakPowerPs: maxPowerPs,
        baseRpm,
        taperStartRpm,
        maxRpm,
      },
    };
  }

  // 3. Naturally aspirated high-revving profile (e.g. Porsche 911 GT3 -> 9000 RPM)
  if (archetype === 'na_high_rev') {
    const peakPowerRpm = Math.max(
      8400,
      Math.ceil((minPhysicalPeakPowerRpm * 1.1) / 100) * 100
    );
    const redlineRpm =
      vehicle.specs?.redline_rpm ??
      Math.max(9000, Math.ceil((peakPowerRpm + 600) / 100) * 100);
    const maxRpm = redlineRpm + 200;

    const torqueAtPeakPower = Math.min(
      maxTorque * 0.96,
      (maxPowerPs * PS_DIVISOR) / peakPowerRpm
    );

    const peakTorqueRpm = Math.round((peakPowerRpm * 0.725) / 100) * 100;

    const controlPoints: ControlPoint[] = [
      { rpm: 1000, torqueNm: maxTorque * 0.64 },
      { rpm: 2500, torqueNm: maxTorque * 0.76 },
      { rpm: 4000, torqueNm: maxTorque * 0.88 },
      { rpm: Math.round(peakTorqueRpm * 0.85), torqueNm: maxTorque * 0.95 },
      { rpm: peakTorqueRpm, torqueNm: maxTorque },
      {
        rpm: Math.round((peakTorqueRpm + peakPowerRpm) / 2),
        torqueNm: maxTorque * 0.965,
      },
      { rpm: peakPowerRpm, torqueNm: torqueAtPeakPower },
      { rpm: redlineRpm, torqueNm: torqueAtPeakPower * 0.91 },
      { rpm: maxRpm, torqueNm: torqueAtPeakPower * 0.85 },
    ];

    return {
      source: 'physics-model',
      archetype,
      idleRpm: 1000,
      redlineRpm,
      maxRpm,
      maxTorqueCap: maxTorque,
      maxPowerPsCap: maxPowerPs,
      controlPoints,
    };
  }

  // 4. Turbo / Twin-Turbo / Hybrid profile: broad mid-range torque plateau
  const isHybrid = vehicle.specs?.fuel_type === 'hybrid';
  const defaultPeakPowerRpm = isHybrid ? 8000 : 6200;
  const peakPowerRpm = Math.max(
    defaultPeakPowerRpm,
    Math.ceil((minPhysicalPeakPowerRpm * 1.04) / 100) * 100
  );
  const redlineRpm =
    vehicle.specs?.redline_rpm ??
    Math.max(
      isHybrid ? 8500 : 7000,
      Math.ceil((peakPowerRpm + (isHybrid ? 500 : 800)) / 100) * 100
    );
  const maxRpm = redlineRpm + 200;

  const torqueAtPeakPower = Math.min(
    maxTorque * 0.99,
    (maxPowerPs * PS_DIVISOR) / peakPowerRpm
  );

  const spoolStartRpm = isHybrid ? 2200 : 2600;
  const plateauEndRpm = Math.min(
    Math.round(peakPowerRpm * 0.78),
    Math.max(spoolStartRpm + 1800, 4800)
  );
  const midPlateauRpm = Math.round((spoolStartRpm + plateauEndRpm) / 2);

  const controlPoints: ControlPoint[] = [
    { rpm: 1000, torqueNm: maxTorque * (isHybrid ? 0.72 : 0.48) },
    { rpm: 1800, torqueNm: maxTorque * (isHybrid ? 0.9 : 0.74) },
    { rpm: spoolStartRpm, torqueNm: maxTorque },
    { rpm: midPlateauRpm, torqueNm: maxTorque },
    { rpm: plateauEndRpm, torqueNm: maxTorque * 0.995 },
    { rpm: peakPowerRpm, torqueNm: torqueAtPeakPower },
    { rpm: redlineRpm, torqueNm: torqueAtPeakPower * 0.87 },
    { rpm: maxRpm, torqueNm: torqueAtPeakPower * 0.8 },
  ];

  // Ensure strictly increasing RPM values in control points
  const dedupedPoints = controlPoints.filter(
    (pt, idx, arr) => idx === 0 || pt.rpm > arr[idx - 1].rpm
  );

  return {
    source: 'physics-model',
    archetype,
    idleRpm: 1000,
    redlineRpm,
    maxRpm,
    maxTorqueCap: maxTorque,
    maxPowerPsCap: maxPowerPs,
    controlPoints: dedupedPoints,
  };
}

function evaluateProfileTorque(profile: InternalProfile, rpm: number): number {
  if (rpm < 0 || rpm > profile.maxRpm) {
    return 0;
  }

  if (profile.electricParams) {
    const { peakTorque, peakPowerPs, baseRpm, taperStartRpm, maxRpm } =
      profile.electricParams;

    if (rpm <= baseRpm) {
      return peakTorque;
    }

    // Constant-power hyperbola: T = (P * 7023.5) / RPM
    let torque = (peakPowerPs * PS_DIVISOR) / rpm;

    // Gentle high-RPM back-EMF field-weakening taper near motor limit
    if (rpm > taperStartRpm && maxRpm > taperStartRpm) {
      const progress = (rpm - taperStartRpm) / (maxRpm - taperStartRpm);
      const taperFactor = 1 - 0.1 * progress * progress;
      torque *= taperFactor;
    }

    return Math.max(0, Math.min(peakTorque, torque));
  }

  if (rpm < profile.idleRpm) {
    const ratio = rpm / Math.max(1, profile.idleRpm);
    return Math.max(0, profile.controlPoints[0].torqueNm * ratio);
  }

  let torque = Math.max(0, evaluatePchip(profile.controlPoints, rpm));

  // Enforce physical ceiling so modeled torque never exceeds rated torque or rated power
  if (profile.maxTorqueCap !== undefined) {
    torque = Math.min(torque, profile.maxTorqueCap);
  }
  if (profile.maxPowerPsCap !== undefined && rpm > 0) {
    const powerCeilingTorque = (profile.maxPowerPsCap * PS_DIVISOR) / rpm;
    torque = Math.min(torque, powerCeilingTorque);
  }

  return torque;
}

/**
 * Returns instantaneous engine torque (Nm) at a given RPM.
 * Designed for direct reuse by the upcoming Gear & Acceleration Simulator.
 */
export function getTorqueAtRpm(vehicle: Vehicle, rpm: number): number {
  const profile = buildInternalProfile(vehicle);
  return Math.round(evaluateProfileTorque(profile, rpm) * 10) / 10;
}

/**
 * Generates a full physics-verified dyno curve (RPM, Torque Nm, Power kW, Power PS/BG)
 * along with peak torque, peak power, and redline metadata.
 */
export function getEngineCurve(vehicle: Vehicle, stepRpm?: number): EngineCurve {
  const profile = buildInternalProfile(vehicle);
  const step =
    stepRpm ?? (profile.archetype === 'electric' ? 250 : 100);

  const points: DynoPoint[] = [];

  for (let rpm = profile.idleRpm; rpm <= profile.maxRpm; rpm += step) {
    const torqueNm = evaluateProfileTorque(profile, rpm);
    const powerKw = calculatePowerKw(torqueNm, rpm);
    const powerPs = calculatePowerPs(torqueNm, rpm);

    points.push({
      rpm,
      torqueNm: Math.round(torqueNm * 10) / 10,
      powerKw: Math.round(powerKw * 10) / 10,
      powerPs: Math.round(powerPs * 10) / 10,
    });
  }

  // Ensure exact maxRpm endpoint is included
  if (points.length === 0 || points[points.length - 1].rpm !== profile.maxRpm) {
    const torqueNm = evaluateProfileTorque(profile, profile.maxRpm);
    points.push({
      rpm: profile.maxRpm,
      torqueNm: Math.round(torqueNm * 10) / 10,
      powerKw: Math.round(calculatePowerKw(torqueNm, profile.maxRpm) * 10) / 10,
      powerPs: Math.round(calculatePowerPs(torqueNm, profile.maxRpm) * 10) / 10,
    });
  }

  let peakTorque = points[0];
  let peakPower = points[0];

  for (const pt of points) {
    if (pt.torqueNm > peakTorque.torqueNm) {
      peakTorque = pt;
    }
    if (pt.powerPs > peakPower.powerPs) {
      peakPower = pt;
    }
  }

  return {
    source: profile.source,
    archetype: profile.archetype,
    idleRpm: profile.idleRpm,
    redlineRpm: profile.redlineRpm,
    maxRpm: profile.maxRpm,
    peakTorque,
    peakPower,
    points,
  };
}
