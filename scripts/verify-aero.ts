import assert from 'node:assert/strict';
import { SEED_VEHICLES } from '../src/data/seed/vehicles';
import { runAeroSimulation, type AeroResult } from '../src/lib/physics/aero';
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

function assertValidAeroResult(r: AeroResult, label: string) {
  const fields: Array<[string, number]> = [
    ['effectiveCd', r.effectiveCd],
    ['frontalAreaM2', r.frontalAreaM2],
    ['cdAreaM2', r.cdAreaM2],
    ['effectiveCl', r.effectiveCl],
    ['airDensityKgM3', r.airDensityKgM3],
    ['wheelPowerHp', r.wheelPowerHp],
    ['vmaxKmh', r.vmaxKmh],
    ['factoryVmaxKmh', r.factoryVmaxKmh],
    ['dragForceN', r.atTestSpeed.dragForceN],
    ['downforceKgf', r.atTestSpeed.downforceKgf],
    ['aeroPowerHp', r.atTestSpeed.aeroPowerHp],
    ['rollingPowerHp', r.atTestSpeed.rollingPowerHp],
    ['totalRequiredPowerHp', r.atTestSpeed.totalRequiredPowerHp],
    ['aeroPowerPct', r.aeroPowerPct],
    ['rollingPowerPct', r.rollingPowerPct],
    ['reservePowerPct', r.reservePowerPct],
  ];

  for (const [k, v] of fields) {
    assert.ok(Number.isFinite(v) && v >= 0, `[${label}] Invalid ${k}: ${v}`);
  }

  const pctSum =
    Math.round((r.aeroPowerPct + r.rollingPowerPct + r.reservePowerPct) * 10) / 10;
  assert.equal(pctSum, 100, `[${label}] Power split must sum to 100.0%, got ${pctSum}%`);
}

console.log('\n🌬️  Running AutoDriveLab Aerodynamics & Top Speed Verification...\n');

const gt3 = SEED_VEHICLES.find((v) => v.slug === 'porsche-911-gt3-992')!;
const db12 = SEED_VEHICLES.find((v) => v.slug === 'aston-martin-db12')!;
assert.ok(gt3 && db12, 'Seed vehicles porsche-911-gt3-992 and aston-martin-db12 must exist');

// 1. Cubic velocity law: in zero wind, aero power at 200 km/h is exact 8.0x (±0.5%) of 100 km/h
check('Cubic power law: calm-wind aero power at 200 km/h is 8.0x (±0.5%) of 100 km/h', () => {
  for (const v of SEED_VEHICLES) {
    const r100 = runAeroSimulation(v, { testSpeedKmh: 100, windSpeedKmh: 0, altitudeM: 0 });
    const r200 = runAeroSimulation(v, { testSpeedKmh: 200, windSpeedKmh: 0, altitudeM: 0 });
    assertValidAeroResult(r100, `${v.slug}@100`);
    assertValidAeroResult(r200, `${v.slug}@200`);

    const ratio = r200.atTestSpeed.aeroPowerHp / r100.atTestSpeed.aeroPowerHp;
    assert.ok(
      Math.abs(ratio - 8.0) <= 0.04,
      `[${v.slug}] Expected P_aero(200)/P_aero(100) ≈ 8.0 (±0.5%), got ${ratio.toFixed(4)}`
    );
  }
});

// 2. Wind direction: headwind reduces Vmax, tailwind increases Vmax
check('Wind physics: headwind strictly lowers Vmax and tailwind strictly raises Vmax', () => {
  const calm = runAeroSimulation(db12, { windSpeedKmh: 0 });
  const head = runAeroSimulation(db12, { windSpeedKmh: 30 });
  const tail = runAeroSimulation(db12, { windSpeedKmh: -30 });

  assert.ok(
    head.vmaxKmh < calm.vmaxKmh && calm.vmaxKmh < tail.vmaxKmh,
    `Expected head (${head.vmaxKmh}) < calm (${calm.vmaxKmh}) < tail (${tail.vmaxKmh})`
  );
});

// 3. Drag coefficient monotonicity: higher Cd strictly lowers Vmax
check('Drag monotonicity: increasing Cd strictly lowers Vmax', () => {
  const lowCd = runAeroSimulation(gt3, { cd: 0.28, aeroPackage: 'low_drag' });
  const midCd = runAeroSimulation(gt3, { cd: 0.34, aeroPackage: 'factory' });
  const highCd = runAeroSimulation(gt3, { cd: 0.42, aeroPackage: 'high_downforce' });

  assert.ok(
    lowCd.vmaxKmh > midCd.vmaxKmh && midCd.vmaxKmh > highCd.vmaxKmh,
    `Expected Vmax(0.28)=${lowCd.vmaxKmh} > Vmax(0.34)=${midCd.vmaxKmh} > Vmax(0.42)=${highCd.vmaxKmh}`
  );
});

// 4. Malformed / missing-field dummy vehicle yields zero NaN and sensible values
check('Data safeguard: malformed/missing-field dummy vehicle yields zero NaN and sensible output', () => {
  const brokenVehicle = {
    id: 'broken-aero',
    slug: 'unknown-future-aero-car',
    body_type: 'unknown' as unknown as Vehicle['body_type'],
    horsepower: NaN,
    torque_nm: -50,
    specs: {
      weight_kg: -10,
      top_speed_kmh: NaN,
      dimensions_mm: {
        length: NaN,
        width: 0,
        height: -1,
        wheelbase: Infinity,
      },
    },
  } as unknown as Partial<Vehicle>;

  const res = runAeroSimulation(brokenVehicle, {
    testSpeedKmh: 200,
    cd: Number.NaN,
    windSpeedKmh: Number.POSITIVE_INFINITY,
    altitudeM: -500,
  });

  assertValidAeroResult(res, 'broken-vehicle');
  assert.ok(
    res.vmaxKmh >= 240 && res.vmaxKmh <= 380,
    `Fallback Vmax (${res.vmaxKmh} km/h) should remain physically realistic`
  );
  assert.ok(
    res.usedFallbackFields.length >= 3,
    `Expected fallback fields recorded, got: ${res.usedFallbackFields.join(', ')}`
  );
});

if (process.exitCode && process.exitCode !== 0) {
  console.error('\n❌ Aero physics verification FAILED.\n');
} else {
  console.log(`\n✨ All ${passed}/4 aero physics invariant tests passed.\n`);
}
