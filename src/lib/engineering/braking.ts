import type { Vehicle } from '@/types/vehicle';
import { getFactoryDrivetrainProfile } from './simulation';

const AIR_DENSITY = 1.225; // kg/m^3 at sea level
const GRAVITY = 9.81; // m/s^2
const AMBIENT_ROTOR_TEMP_C = 90; // Warm operating rotor temperature (°C)

export type BrakeSystemType = 'steel' | 'ccb';
export type SurfacePreset = 'dry' | 'wet' | 'snow';

export const SURFACE_MU_PRESETS: Record<SurfacePreset, number> = {
  dry: 1.15,
  wet: 0.72,
  snow: 0.3,
};

export interface BrakingInputs {
  /** Initial vehicle speed in km/h (60..320) */
  initialSpeedKmh: number;
  /** Tire-road friction coefficient μ (0.25..1.30) */
  surfaceMu: number;
  /** Rotor technology: cast-iron steel vs carbon-ceramic (CCB) */
  brakeType: BrakeSystemType;
  /** Number of consecutive full-ABS stops (1..5) for thermal fade accumulation */
  consecutiveStops: number;
  /** Driver reaction time in seconds (0.00..1.20; 0.00 = track/instrumented test) */
  reactionTimeSec: number;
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
  inputs: BrakingInputs;
  massKg: number;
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

const FACTORY_CCB_SLUGS = new Set([
  'porsche-911-gt3-992',
  'ferrari-296-gtb',
  'bmw-m4-csl',
  'nissan-gtr-nismo',
  'aston-martin-db12',
]);

export function getFactoryBrakeType(vehicle: Vehicle): BrakeSystemType {
  if (FACTORY_CCB_SLUGS.has(vehicle.slug)) {
    return 'ccb';
  }
  if (vehicle.body_type === 'supercar') {
    return 'ccb';
  }
  return 'steel';
}

export function getDefaultBrakingInputs(vehicle: Vehicle): BrakingInputs {
  return {
    initialSpeedKmh: 100,
    surfaceMu: SURFACE_MU_PRESETS.dry,
    brakeType: getFactoryBrakeType(vehicle),
    consecutiveStops: 1,
    reactionTimeSec: 0,
  };
}

function getVehicleBrakingGeometry(vehicle: Vehicle) {
  const isRearOrMidEngine =
    vehicle.slug.includes('porsche-911') ||
    vehicle.slug.includes('ferrari-296') ||
    vehicle.slug.includes('ferrari-f40');

  const staticFrontPct = isRearOrMidEngine
    ? vehicle.slug.includes('porsche-911')
      ? 40
      : 42
    : vehicle.specs?.drivetrain === 'AWD'
      ? 54
      : 52;

  const heightM = (vehicle.specs?.dimensions_mm?.height ?? 1340) / 1000;
  const wheelbaseM = (vehicle.specs?.dimensions_mm?.wheelbase ?? 2680) / 1000;
  const cgHeightM = Math.max(0.4, Math.min(0.58, heightM * 0.36));

  // Subtle realistic high-speed aerodynamic downforce coefficient Cl
  const downforceCl =
    vehicle.slug.includes('gt3') || vehicle.slug.includes('f40')
      ? 0.34
      : vehicle.body_type === 'supercar'
        ? 0.28
        : vehicle.body_type === 'coupe'
          ? 0.16
          : 0.1;

  return {
    staticFrontPct,
    cgHeightM,
    wheelbaseM,
    downforceCl,
  };
}

function getThermalParams(brakeType: BrakeSystemType, massKg: number) {
  const massScale = Math.max(0.85, Math.min(1.25, massKg / 1550));
  if (brakeType === 'ccb') {
    return {
      // Carbon-ceramic rotors tolerate much higher temperatures with minimal fade
      heatCapacityJPerC: 11_800 * massScale,
      fadeStartC: 760,
      fadeFullC: 1220,
      maxFadeLoss: 0.1,
      coolingCoeff: 0.014,
      betweenStopCooling: 0.22,
      rotorAbsorption: 0.78,
    };
  }
  return {
    // Front cast-iron rotor pair (~22 kg) absorbs ~75% of braking energy and fades above 440°C
    heatCapacityJPerC: 10_200 * massScale,
    fadeStartC: 440,
    fadeFullC: 800,
    maxFadeLoss: 0.36,
    coolingCoeff: 0.011,
    betweenStopCooling: 0.16,
    rotorAbsorption: 0.8,
  };
}

function computeFadeFactor(
  tempC: number,
  fadeStartC: number,
  fadeFullC: number,
  maxFadeLoss: number
): number {
  if (tempC <= fadeStartC) return 1;
  const ratio = Math.min(1, (tempC - fadeStartC) / Math.max(1, fadeFullC - fadeStartC));
  // Smooth quadratic onset of pad/rotor thermal fade
  const loss = maxFadeLoss * (0.35 * ratio + 0.65 * ratio * ratio);
  return Math.max(1 - maxFadeLoss, 1 - loss);
}

/**
 * Runs a time-stepped (dt = 0.02s) longitudinal braking & thermal fade simulation.
 * Computes all 1..5 consecutive stops so both the selected stop telemetry and
 * the 5-stop thermal progression chart come from the exact same physics pass.
 */
export function runBrakingSimulation(
  vehicle: Vehicle,
  partialInputs?: Partial<BrakingInputs>
): BrakingResult {
  const factoryBrakeType = getFactoryBrakeType(vehicle);
  const defaults = getDefaultBrakingInputs(vehicle);
  const inputs: BrakingInputs = {
    initialSpeedKmh: Math.max(60, Math.min(320, partialInputs?.initialSpeedKmh ?? defaults.initialSpeedKmh)),
    surfaceMu: Math.max(0.25, Math.min(1.3, partialInputs?.surfaceMu ?? defaults.surfaceMu)),
    brakeType: partialInputs?.brakeType ?? defaults.brakeType,
    consecutiveStops: Math.max(1, Math.min(5, Math.round(partialInputs?.consecutiveStops ?? defaults.consecutiveStops))),
    reactionTimeSec: Math.max(0, Math.min(1.2, partialInputs?.reactionTimeSec ?? defaults.reactionTimeSec)),
  };

  const profile = getFactoryDrivetrainProfile(vehicle);
  const geometry = getVehicleBrakingGeometry(vehicle);
  const massKg = Math.max(700, vehicle.specs?.weight_kg ?? 1500);
  const thermal = getThermalParams(inputs.brakeType, massKg);

  const v0 = inputs.initialSpeedKmh / 3.6; // m/s
  const reactionDistanceM = v0 * inputs.reactionTimeSec;
  const totalKineticEnergyJ = 0.5 * massKg * v0 * v0;
  const dt = 0.02;

  let currentRotorTempC = AMBIENT_ROTOR_TEMP_C;
  const repeatStops: RepeatStopSummary[] = [];

  // Captured state for the user's selected `consecutiveStops` run
  let selectedSeries: BrakingDistancePoint[] = [];
  let selectedBrakingDistM = 0;
  let selectedBrakingTimeSec = 0;
  let selectedPeakDecelMs2 = 0;
  let selectedBrakeEnergyJ = 0;
  let selectedAeroEnergyJ = 0;
  let selectedRollingEnergyJ = 0;
  let selectedPeakTempC = AMBIENT_ROTOR_TEMP_C;
  let selectedFadeLossPct = 0;

  for (let stopNum = 1; stopNum <= 5; stopNum++) {
    if (stopNum > 1) {
      // Partial cooling during acceleration back up to test speed
      currentRotorTempC =
        AMBIENT_ROTOR_TEMP_C +
        (currentRotorTempC - AMBIENT_ROTOR_TEMP_C) * (1 - thermal.betweenStopCooling);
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
      // Sample reaction phase at start & end (with intermediate points for smooth scrubbing)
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

    while (v > 0.05 && t < 40) {
      const dragForce = 0.5 * AIR_DENSITY * profile.cd * profile.frontalAreaM2 * v * v;
      const downforce = 0.5 * AIR_DENSITY * geometry.downforceCl * profile.frontalAreaM2 * v * v;
      const normalForce = massKg * GRAVITY + downforce;
      const rollingForce = profile.crr * normalForce;

      const fadeFactor = computeFadeFactor(
        currentRotorTempC,
        thermal.fadeStartC,
        thermal.fadeFullC,
        thermal.maxFadeLoss
      );
      if (fadeFactor < minFadeFactor) minFadeFactor = fadeFactor;

      const brakeForce = inputs.surfaceMu * normalForce * fadeFactor;
      const totalForce = brakeForce + dragForce + rollingForce;
      const decelMs2 = totalForce / massKg;

      if (decelMs2 > peakDecelMs2) peakDecelMs2 = decelMs2;

      if (stopNum === inputs.consecutiveStops && stepIdx % 3 === 0) {
        series.push({
          distanceM: Math.round((reactionDistanceM + x) * 10) / 10,
          timeSec: Math.round((inputs.reactionTimeSec + t) * 100) / 100,
          speedKmh: Math.round(v * 3.6 * 10) / 10,
          decelG: Math.round((decelMs2 / GRAVITY) * 100) / 100,
          rotorTempC: Math.round(currentRotorTempC),
          phase: 'braking',
        });
      }

      const nextV = Math.max(0, v - decelMs2 * dt);
      const actualDt = decelMs2 > 0 ? Math.min(dt, v / decelMs2) : dt;
      const dx = ((v + nextV) * 0.5) * actualDt;

      const dBrakeE = brakeForce * dx;
      const dAeroE = dragForce * dx;
      const dRollE = rollingForce * dx;

      brakeEnergyJ += dBrakeE;
      aeroEnergyJ += dAeroE;
      rollingEnergyJ += dRollE;

      // Update rotor temperature from absorbed braking energy minus convective cooling
      const tempRise = (dBrakeE * thermal.rotorAbsorption) / thermal.heatCapacityJPerC;
      const tempCool = thermal.coolingCoeff * (currentRotorTempC - AMBIENT_ROTOR_TEMP_C) * actualDt;
      currentRotorTempC = Math.max(AMBIENT_ROTOR_TEMP_C, currentRotorTempC + tempRise - tempCool);
      if (currentRotorTempC > peakTempC) peakTempC = currentRotorTempC;

      x += dx;
      t += actualDt;
      v = nextV;
      stepIdx++;
    }

    // Final standstill sample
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

  const avgDecelMs2 = selectedBrakingTimeSec > 0 ? v0 / selectedBrakingTimeSec : 0;
  const avgDecelG = avgDecelMs2 / GRAVITY;
  const peakDecelG = selectedPeakDecelMs2 / GRAVITY;

  const energySum = Math.max(1, selectedBrakeEnergyJ + selectedAeroEnergyJ + selectedRollingEnergyJ);
  const brakeEnergyPct = Math.round((selectedBrakeEnergyJ / energySum) * 1000) / 10;
  const aeroEnergyPct = Math.round((selectedAeroEnergyJ / energySum) * 1000) / 10;

  // Longitudinal weight transfer at peak deceleration: ΔW% = (a * h_cg) / (g * L) * 100
  const weightTransferPct = Math.round(
    ((selectedPeakDecelMs2 * geometry.cgHeightM) / (GRAVITY * geometry.wheelbaseM)) * 1000
  ) / 10;
  const dynamicFrontPct = Math.min(88, Math.round((geometry.staticFrontPct + weightTransferPct) * 10) / 10);
  const dynamicRearPct = Math.round((100 - dynamicFrontPct) * 10) / 10;

  const fadeSeverity: 'none' | 'moderate' | 'severe' =
    selectedFadeLossPct >= 14
      ? 'severe'
      : selectedFadeLossPct >= 4
        ? 'moderate'
        : 'none';

  return {
    factoryBrakeType,
    inputs,
    massKg,
    reactionDistanceM: Math.round(reactionDistanceM * 10) / 10,
    brakingDistanceM: Math.round(selectedBrakingDistM * 10) / 10,
    totalDistanceM: Math.round((reactionDistanceM + selectedBrakingDistM) * 10) / 10,
    reactionTimeSec: Math.round(inputs.reactionTimeSec * 100) / 100,
    brakingTimeSec: Math.round(selectedBrakingTimeSec * 100) / 100,
    totalTimeSec: Math.round((inputs.reactionTimeSec + selectedBrakingTimeSec) * 100) / 100,
    avgDecelG: Math.round(avgDecelG * 100) / 100,
    avgDecelMs2: Math.round(avgDecelMs2 * 10) / 10,
    peakDecelG: Math.round(peakDecelG * 100) / 100,
    peakDecelMs2: Math.round(selectedPeakDecelMs2 * 10) / 10,
    totalKineticEnergyMj: Math.round((totalKineticEnergyJ / 1_000_000) * 100) / 100,
    brakeEnergyMj: Math.round((selectedBrakeEnergyJ / 1_000_000) * 100) / 100,
    aeroEnergyMj: Math.round((selectedAeroEnergyJ / 1_000_000) * 100) / 100,
    rollingEnergyMj: Math.round((selectedRollingEnergyJ / 1_000_000) * 100) / 100,
    brakeEnergyPct,
    aeroEnergyPct,
    peakRotorTempC: Math.round(selectedPeakTempC),
    fadeLossPct: selectedFadeLossPct,
    fadeSeverity,
    staticFrontPct: geometry.staticFrontPct,
    staticRearPct: 100 - geometry.staticFrontPct,
    dynamicFrontPct,
    dynamicRearPct,
    weightTransferPct,
    distanceSeries: selectedSeries,
    repeatStops,
  };
}

/**
 * Computes quick reference stops (100-0, 200-0, 300-0 km/h) under the active
 * surface, brake system, consecutive stop, and reaction time settings.
 */
export function computeReferenceStops(
  vehicle: Vehicle,
  inputs: BrakingInputs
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
