import assert from 'node:assert/strict';
import { SEED_VEHICLES } from '../src/data/seed/vehicles';
import {
  getDistanceMilestone,
  runAccelerationSimulation,
} from '../src/lib/engineering/simulation';
import {
  BRAKING_CONSTANTS,
  runBrakingSimulation,
  SURFACE_MU_PRESETS,
} from '../src/lib/physics/braking';
import { runAeroSimulation } from '../src/lib/physics/aero';
import type { Vehicle } from '../src/types/vehicle';

let checksPassed = 0;
let checksFailed = 0;

function check(name: string, fn: () => void) {
  try {
    fn();
    checksPassed++;
    console.log(`  ✅ ${name}`);
  } catch (err) {
    checksFailed++;
    console.error(`  ❌ ${name}`);
    console.error(`     ${err instanceof Error ? err.message : String(err)}`);
    process.exitCode = 1;
  }
}

function pctDiff(sim: number | null, spec: number | null): string {
  if (sim === null || spec === null || spec <= 0) return '  n/a';
  const delta = ((sim - spec) / spec) * 100;
  const sign = delta >= 0 ? '+' : '';
  return `${sign}${delta.toFixed(1)}%`;
}

function assertFiniteNonNegative(val: number | null, label: string) {
  assert.ok(
    val !== null && Number.isFinite(val) && val >= 0,
    `Invalid value for ${label}: ${val}`
  );
}

console.log('\n╔══════════════════════════════════════════════════════════════════════════════════════════════════════════╗');
console.log('║               AutoDriveLab — Unified 4-Engine Physics Benchmark & Consistency Suite                     ║');
console.log('╚══════════════════════════════════════════════════════════════════════════════════════════════════════════╝\n');

console.log(
  'VEHICLE'.padEnd(31),
  '0-100 (Sim/Spec Δ)'.padEnd(22),
  'Vmax Aero (Sim/Spec Δ)'.padEnd(24),
  'AccVmax'.padEnd(9),
  '400m'.padEnd(8),
  '100-0m'
);
console.log('─'.repeat(106));

for (const vehicle of SEED_VEHICLES) {
  const acc = runAccelerationSimulation(vehicle, { maxTimeSec: 36 });
  const drag400 = getDistanceMilestone(acc, 400);
  const brk = runBrakingSimulation(vehicle, { initialSpeedKmh: 100 });
  const aero = runAeroSimulation(vehicle, { testSpeedKmh: 200 });

  // Strict sanity checks on every vehicle across all 4 engines
  assertFiniteNonNegative(acc.zeroTo100Sec, `${vehicle.slug}.zeroTo100Sec`);
  assertFiniteNonNegative(acc.theoreticalTopSpeedKmh, `${vehicle.slug}.accVmax`);
  assertFiniteNonNegative(drag400?.timeSec ?? null, `${vehicle.slug}.drag400`);
  assertFiniteNonNegative(brk.totalDistanceM, `${vehicle.slug}.brake100`);
  assertFiniteNonNegative(aero.vmaxKmh, `${vehicle.slug}.aeroVmax`);

  const zeroStr = `${acc.zeroTo100Sec?.toFixed(2)}s / ${vehicle.zero_to_hundred_sec.toFixed(1)}s (${pctDiff(acc.zeroTo100Sec, vehicle.zero_to_hundred_sec)})`;
  const vmaxStr = `${aero.vmaxKmh.toFixed(0)} / ${vehicle.specs.top_speed_kmh} (${pctDiff(aero.vmaxKmh, vehicle.specs.top_speed_kmh)})`;
  const accVmaxStr = `${acc.theoreticalTopSpeedKmh}${acc.topSpeedLimiter === 'redline' ? '*' : ''}`;
  const dragStr = `${drag400?.timeSec.toFixed(2)}s`;
  const brkStr = `${brk.totalDistanceM.toFixed(1)}m`;

  console.log(
    vehicle.slug.padEnd(31),
    zeroStr.padEnd(22),
    vmaxStr.padEnd(24),
    accVmaxStr.padEnd(9),
    dragStr.padEnd(8),
    brkStr
  );
}

console.log('─'.repeat(106));
console.log('* = gear/redline-limited in Acceleration simulator\n');

// --- Cross-Engine Consistency & Invariant Checks ---
console.log('🔬 Running Cross-Engine Physical Invariants...\n');

const gt3 = SEED_VEHICLES.find((v) => v.slug === 'porsche-911-gt3-992')!;
const db12 = SEED_VEHICLES.find((v) => v.slug === 'aston-martin-db12')!;
const rs6 = SEED_VEHICLES.find((v) => v.slug === 'audi-rs6-avant-performance-c8')!;

check('Acceleration vs Aero Vmax consistency (for non-redline-limited vehicles within ±4%)', () => {
  for (const v of SEED_VEHICLES) {
    const acc = runAccelerationSimulation(v);
    if (acc.topSpeedLimiter === 'redline') continue;
    const aero = runAeroSimulation(v);
    const relDiff = Math.abs(acc.theoreticalTopSpeedKmh - aero.vmaxKmh) / aero.vmaxKmh;
    assert.ok(
      relDiff <= 0.04,
      `[${v.slug}] Accel Vmax (${acc.theoreticalTopSpeedKmh}) diverged from Aero Vmax (${aero.vmaxKmh}) by ${(relDiff * 100).toFixed(1)}%`
    );
  }
});

check('Aero cubic power law: 200 km/h calm aero power is 8.0x (±0.5%) of 100 km/h', () => {
  const r100 = runAeroSimulation(db12, { testSpeedKmh: 100, windSpeedKmh: 0 });
  const r200 = runAeroSimulation(db12, { testSpeedKmh: 200, windSpeedKmh: 0 });
  const ratio = r200.atTestSpeed.aeroPowerHp / r100.atTestSpeed.aeroPowerHp;
  assert.ok(
    Math.abs(ratio - 8.0) <= 0.04,
    `Expected ratio ≈ 8.0, got ${ratio.toFixed(4)}`
  );
});

check('Monotonicity: speed, wetness, reaction time, wind, and Cd behave strictly monotonically', () => {
  // Braking speed
  const b100 = runBrakingSimulation(gt3, { initialSpeedKmh: 100 });
  const b200 = runBrakingSimulation(gt3, { initialSpeedKmh: 200 });
  const b300 = runBrakingSimulation(gt3, { initialSpeedKmh: 300 });
  assert.ok(b100.totalDistanceM < b200.totalDistanceM && b200.totalDistanceM < b300.totalDistanceM);

  // Braking surface wetness
  const bDry = runBrakingSimulation(rs6, { surfaceMu: SURFACE_MU_PRESETS.dry });
  const bWet = runBrakingSimulation(rs6, { surfaceMu: SURFACE_MU_PRESETS.wet });
  const bSnow = runBrakingSimulation(rs6, { surfaceMu: SURFACE_MU_PRESETS.snow });
  assert.ok(bDry.totalDistanceM < bWet.totalDistanceM && bWet.totalDistanceM < bSnow.totalDistanceM);

  // Braking reaction time
  const r0 = runBrakingSimulation(rs6, { reactionTimeSec: 0 });
  const r1 = runBrakingSimulation(rs6, { reactionTimeSec: 0.8 });
  assert.ok(r0.totalDistanceM < r1.totalDistanceM);

  // Aero wind
  const wTail = runAeroSimulation(db12, { windSpeedKmh: -30 });
  const wCalm = runAeroSimulation(db12, { windSpeedKmh: 0 });
  const wHead = runAeroSimulation(db12, { windSpeedKmh: 30 });
  assert.ok(wHead.vmaxKmh < wCalm.vmaxKmh && wCalm.vmaxKmh < wTail.vmaxKmh);

  // Aero Cd
  const cLow = runAeroSimulation(gt3, { cd: 0.28, aeroPackage: 'low_drag' });
  const cMid = runAeroSimulation(gt3, { cd: 0.34, aeroPackage: 'factory' });
  const cHigh = runAeroSimulation(gt3, { cd: 0.42, aeroPackage: 'high_downforce' });
  assert.ok(cLow.vmaxKmh > cMid.vmaxKmh && cMid.vmaxKmh > cHigh.vmaxKmh);
});

check('100.0% energy & power distribution sums across all vehicles', () => {
  for (const v of SEED_VEHICLES) {
    const brk = runBrakingSimulation(v, { initialSpeedKmh: 200 });
    const brkSum = Math.round((brk.brakeEnergyPct + brk.aeroEnergyPct + brk.rollingEnergyPct) * 10) / 10;
    assert.equal(brkSum, 100, `[${v.slug}] Braking energy sum = ${brkSum}%`);

    const aero = runAeroSimulation(v, { testSpeedKmh: 200 });
    const aeroSum = Math.round((aero.aeroPowerPct + aero.rollingPowerPct + aero.reservePowerPct) * 10) / 10;
    assert.equal(aeroSum, 100, `[${v.slug}] Aero power sum = ${aeroSum}%`);
  }
});

check('Everyday FWD Hatchback fallback ("Test Golf 1.5 eTSI" with missing fields) produces realistic road-car telemetry', () => {
  const testGolf = {
    id: 'test-golf-15-etsi',
    slug: 'volkswagen-golf-15-etsi-test',
    brand_id: 'test-vw',
    model: 'Golf',
    trim: '1.5 eTSI',
    year: 2025,
    body_type: 'sedan', // intentionally coarse / missing hatchback enum
    is_featured: false,
    horsepower: 150,
    torque_nm: 250,
    zero_to_hundred_sec: 8.5,
    tagline: { tr: 'Test', en: 'Test' },
    description: { tr: 'Test', en: 'Test' },
    gallery: [],
    specs: {
      engine: { tr: '1.5L Turbo Benzin', en: '1.5L Turbo Petrol' },
      displacement_cc: 1498,
      transmission: { tr: '7 İleri DSG', en: '7-Speed DSG' },
      drivetrain: 'FWD',
      fuel_type: 'petrol',
      top_speed_kmh: NaN, // intentionally missing/corrupt
      weight_kg: NaN, // intentionally missing/corrupt
      dimensions_mm: {
        length: NaN,
        width: NaN,
        height: NaN,
        wheelbase: NaN,
      },
    },
    created_at: '2026-01-01T00:00:00Z',
  } as unknown as Vehicle;

  const acc = runAccelerationSimulation(testGolf, { maxTimeSec: 36 });
  const drag = getDistanceMilestone(acc, 400);
  const brk = runBrakingSimulation(testGolf, { initialSpeedKmh: 100 });
  const aero = runAeroSimulation(testGolf, { testSpeedKmh: 120 });

  assertFiniteNonNegative(acc.zeroTo100Sec, 'Golf.0-100');
  assertFiniteNonNegative(drag?.timeSec ?? null, 'Golf.400m');
  assertFiniteNonNegative(brk.totalDistanceM, 'Golf.100-0');
  assertFiniteNonNegative(aero.vmaxKmh, 'Golf.Vmax');

  // Realistic 150 HP FWD hatchback bounds (should NOT brake like a GT3 or hit 300 km/h!)
  assert.equal(brk.tireClass, 'standard', `Golf 1.5 eTSI should infer 'standard' tireClass, got ${brk.tireClass}`);
  assert.ok(
    brk.totalDistanceM >= 36 && brk.totalDistanceM <= 43,
    `Golf 1.5 eTSI 100-0 (${brk.totalDistanceM}m) should sit in realistic street-tire 36–43m band`
  );
  assert.ok(
    acc.zeroTo100Sec !== null && acc.zeroTo100Sec >= 7.0 && acc.zeroTo100Sec <= 10.5,
    `Golf 1.5 eTSI 0-100 (${acc.zeroTo100Sec}s) should sit in realistic 7.0–10.5s band`
  );
  assert.ok(
    aero.vmaxKmh >= 195 && aero.vmaxKmh <= 235,
    `Golf 1.5 eTSI Vmax (${aero.vmaxKmh} km/h) should sit in realistic 195–235 km/h band`
  );
  assert.ok(
    brk.dynamicFrontPct <= BRAKING_CONSTANTS.MAX_DYNAMIC_FRONT_PCT,
    `Golf dynamicFrontPct (${brk.dynamicFrontPct}%) exceeded cap`
  );

  console.log(
    `     ↳ Test Golf 1.5 eTSI (FWD, standard tires): 0-100 = ${acc.zeroTo100Sec}s | 400m = ${drag?.timeSec}s | Vmax = ${aero.vmaxKmh} km/h | 100-0 = ${brk.totalDistanceM}m`
  );
});

if (checksFailed > 0) {
  console.error(`\n❌ Physics verification FAILED (${checksFailed} failed, ${checksPassed} passed).\n`);
} else {
  console.log(`\n✨ All ${checksPassed}/${checksPassed} unified physics verification checks passed.\n`);
}
