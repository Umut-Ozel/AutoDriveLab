import assert from 'node:assert/strict';
import { SEED_VEHICLES } from '../src/data/seed/vehicles';
import {
  BRAKING_CONSTANTS,
  runBrakingSimulation,
  SURFACE_MU_PRESETS,
  type BrakingResult,
} from '../src/lib/physics/braking';
import type { Vehicle } from '../src/types/vehicle';

let passed = 0;

function check(name: string, fn: () => void) {
  try {
    fn();
    passed++;
    console.log(`  ✅ ${name}`);
  } catch (err) {
    console.error(`  ❌ ${name}`);
    console.error(`     ${err instanceof Error ? err.message : String(err)}`);
    process.exitCode = 1;
  }
}

function assertNoInvalidNumbers(r: BrakingResult, label: string) {
  const numericFields: Array<[string, number]> = [
    ['massKg', r.massKg],
    ['reactionDistanceM', r.reactionDistanceM],
    ['brakingDistanceM', r.brakingDistanceM],
    ['totalDistanceM', r.totalDistanceM],
    ['reactionTimeSec', r.reactionTimeSec],
    ['brakingTimeSec', r.brakingTimeSec],
    ['totalTimeSec', r.totalTimeSec],
    ['avgDecelG', r.avgDecelG],
    ['peakDecelG', r.peakDecelG],
    ['totalKineticEnergyMj', r.totalKineticEnergyMj],
    ['brakeEnergyMj', r.brakeEnergyMj],
    ['aeroEnergyMj', r.aeroEnergyMj],
    ['brakeEnergyPct', r.brakeEnergyPct],
    ['aeroEnergyPct', r.aeroEnergyPct],
    ['rollingEnergyPct', r.rollingEnergyPct],
    ['peakRotorTempC', r.peakRotorTempC],
    ['fadeLossPct', r.fadeLossPct],
    ['dynamicFrontPct', r.dynamicFrontPct],
    ['dynamicRearPct', r.dynamicRearPct],
  ];

  for (const [key, val] of numericFields) {
    assert.ok(
      Number.isFinite(val) && val >= 0,
      `[${label}] Invalid number for ${key}: ${val}`
    );
  }

  assert.ok(
    r.dynamicFrontPct <= BRAKING_CONSTANTS.MAX_DYNAMIC_FRONT_PCT,
    `[${label}] dynamicFrontPct (${r.dynamicFrontPct}%) exceeded ${BRAKING_CONSTANTS.MAX_DYNAMIC_FRONT_PCT}% cap`
  );

  const energyTotalPct =
    Math.round((r.brakeEnergyPct + r.aeroEnergyPct + r.rollingEnergyPct) * 10) / 10;
  assert.equal(
    energyTotalPct,
    100,
    `[${label}] Energy split must sum to 100.0%, got ${energyTotalPct}%`
  );
}

console.log('\n🔬 Running AutoDriveLab Braking Physics Verification...\n');

const gt3 = SEED_VEHICLES.find((v) => v.slug === 'porsche-911-gt3-992')!;
const rs6 = SEED_VEHICLES.find((v) => v.slug === 'audi-rs6-avant-performance-c8')!;
assert.ok(gt3 && rs6, 'Seed vehicles porsche-911-gt3-992 and audi-rs6-avant-performance-c8 must exist');

// 1. Realistic 100-0 dry stopping distance band (28-36m across catalog; GT3 ~30-32m, heavy GT/sedan ~32-35m)
check('100-0 km/h dry stopping distance sits in realistic 28–36 m band for all 12 vehicles', () => {
  for (const vehicle of SEED_VEHICLES) {
    const res = runBrakingSimulation(vehicle, {
      initialSpeedKmh: 100,
      surfaceMu: SURFACE_MU_PRESETS.dry,
      consecutiveStops: 1,
      reactionTimeSec: 0,
    });
    assertNoInvalidNumbers(res, vehicle.slug);
    assert.ok(
      res.totalDistanceM >= 28 && res.totalDistanceM <= 36,
      `${vehicle.slug} 100-0 dry distance ${res.totalDistanceM}m outside 28–36m`
    );
  }

  const gt3Dry = runBrakingSimulation(gt3, { initialSpeedKmh: 100, surfaceMu: SURFACE_MU_PRESETS.dry });
  const rs6Dry = runBrakingSimulation(rs6, { initialSpeedKmh: 100, surfaceMu: SURFACE_MU_PRESETS.dry });
  assert.ok(
    gt3Dry.totalDistanceM >= 29.5 && gt3Dry.totalDistanceM <= 32.5,
    `GT3 992 100-0 dry (${gt3Dry.totalDistanceM}m) should be ~30–32m`
  );
  assert.ok(
    rs6Dry.totalDistanceM >= 32.0 && rs6Dry.totalDistanceM <= 35.5,
    `RS6 C8 100-0 dry (${rs6Dry.totalDistanceM}m) should be ~32–35m`
  );
});

// 2. Monotonicity: speed, wetness, and reaction time strictly increase stopping distance
check('Monotonicity: higher speed, wetter surface, and longer reaction time strictly increase distance', () => {
  const s100 = runBrakingSimulation(gt3, { initialSpeedKmh: 100 });
  const s200 = runBrakingSimulation(gt3, { initialSpeedKmh: 200 });
  const s300 = runBrakingSimulation(gt3, { initialSpeedKmh: 300 });
  assert.ok(s100.totalDistanceM < s200.totalDistanceM && s200.totalDistanceM < s300.totalDistanceM);

  const dry = runBrakingSimulation(rs6, { initialSpeedKmh: 100, surfaceMu: SURFACE_MU_PRESETS.dry });
  const wet = runBrakingSimulation(rs6, { initialSpeedKmh: 100, surfaceMu: SURFACE_MU_PRESETS.wet });
  const snow = runBrakingSimulation(rs6, { initialSpeedKmh: 100, surfaceMu: SURFACE_MU_PRESETS.snow });
  assert.ok(dry.totalDistanceM < wet.totalDistanceM && wet.totalDistanceM < snow.totalDistanceM);

  const r0 = runBrakingSimulation(rs6, { initialSpeedKmh: 100, reactionTimeSec: 0 });
  const r05 = runBrakingSimulation(rs6, { initialSpeedKmh: 100, reactionTimeSec: 0.5 });
  const r10 = runBrakingSimulation(rs6, { initialSpeedKmh: 100, reactionTimeSec: 1.0 });
  assert.ok(r0.totalDistanceM < r05.totalDistanceM && r05.totalDistanceM < r10.totalDistanceM);
});

// 3. Thermal fade: at 300 km/h 5th consecutive stop, Steel distance is significantly longer than CCB
check('Thermal fade: at 300 km/h 5th stop, Steel stops significantly longer than Carbon-Ceramic', () => {
  const steel5 = runBrakingSimulation(rs6, {
    initialSpeedKmh: 300,
    brakeType: 'steel',
    consecutiveStops: 5,
    surfaceMu: SURFACE_MU_PRESETS.dry,
  });
  const ccb5 = runBrakingSimulation(rs6, {
    initialSpeedKmh: 300,
    brakeType: 'ccb',
    consecutiveStops: 5,
    surfaceMu: SURFACE_MU_PRESETS.dry,
  });

  assert.ok(
    steel5.brakingDistanceM > ccb5.brakingDistanceM + 25,
    `Expected Steel 5x (${steel5.brakingDistanceM}m) to be >25m longer than CCB 5x (${ccb5.brakingDistanceM}m)`
  );
  assert.ok(
    steel5.fadeLossPct > ccb5.fadeLossPct + 10,
    `Expected Steel fade (${steel5.fadeLossPct}%) to clearly exceed CCB fade (${ccb5.fadeLossPct}%)`
  );
});

// 4. Aero drag energy share at 300 km/h is meaningfully higher than at 100 km/h
check('Aerodynamic drag energy share at 300 km/h is meaningfully higher than at 100 km/h', () => {
  const at100 = runBrakingSimulation(gt3, { initialSpeedKmh: 100 });
  const at300 = runBrakingSimulation(gt3, { initialSpeedKmh: 300 });
  assert.ok(
    at300.aeroEnergyPct > at100.aeroEnergyPct * 4,
    `Expected aero energy share at 300 km/h (${at300.aeroEnergyPct}%) to be >4x 100 km/h (${at100.aeroEnergyPct}%)`
  );
});

// 5. Malformed / missing-field dummy vehicle produces zero NaN, zero errors, and sensible outputs
check('Data safeguard: malformed/missing-field dummy vehicle yields zero NaN and sensible values', () => {
  const brokenVehicle = {
    id: 'broken-test',
    slug: 'unknown-future-car',
    body_type: 'invalid-body' as unknown as Vehicle['body_type'],
    horsepower: NaN,
    torque_nm: -100,
    specs: {
      weight_kg: NaN,
      drivetrain: 'RWD',
      dimensions_mm: {
        length: 0,
        width: -5,
        height: NaN,
        wheelbase: Infinity,
      },
    },
  } as unknown as Partial<Vehicle>;

  const res = runBrakingSimulation(brokenVehicle, {
    initialSpeedKmh: 100,
    surfaceMu: Number.NaN,
    consecutiveStops: 99,
    reactionTimeSec: -5,
  });

  assertNoInvalidNumbers(res, 'broken-vehicle');
  assert.ok(
    res.totalDistanceM >= 28 && res.totalDistanceM <= 40,
    `Fallback 100-0 distance (${res.totalDistanceM}m) should remain physically realistic`
  );
  assert.ok(
    res.usedFallbackFields.length >= 3,
    `Expected fallback fields to be recorded, got: ${res.usedFallbackFields.join(', ')}`
  );
});

if (process.exitCode && process.exitCode !== 0) {
  console.error('\n❌ Braking physics verification FAILED.\n');
} else {
  console.log(`\n✨ All ${passed}/5 braking physics invariant tests passed.\n`);
}
