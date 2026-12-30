import type { Locale } from '@/i18n/config';
import type { VehicleWithBrand } from '@/types/vehicle';

export type MetricDirection = 'higher' | 'lower';
export type ComparisonWinner = 'a' | 'b' | 'tie' | 'none';

/**
 * Safely parses numeric values from numbers or formatted strings (e.g. "1,435 kg", "3.4 sn").
 * Returns `null` if missing, unparseable, NaN, Infinity, or <= 0 when `requirePositive` is true.
 */
export function parsePositiveNumber(
  value: unknown,
  requirePositive = true
): number | null {
  if (value === null || value === undefined || value === '') {
    return null;
  }

  let num: number;
  if (typeof value === 'number') {
    num = value;
  } else if (typeof value === 'string') {
    // Strip units/spaces; handle decimal comma only if there's no dot
    const trimmed = value.trim();
    const cleaned = trimmed.includes('.')
      ? trimmed.replace(/[^0-9.-]/g, '')
      : trimmed.replace(',', '.').replace(/[^0-9.-]/g, '');
    if (!cleaned) return null;
    num = Number(cleaned);
  } else {
    return null;
  }

  if (!Number.isFinite(num)) {
    return null;
  }

  if (requirePositive && num <= 0) {
    return null;
  }

  return num;
}

export interface DerivedEngineeringMetrics {
  horsepower: number | null;
  torqueNm: number | null;
  zeroToHundredSec: number | null;
  topSpeedKmh: number | null;
  weightKg: number | null;
  /** BG/ton or HP/ton = (horsepower / weight_kg) * 1000 */
  powerToWeight: number | null;
  /** kg/BG or kg/HP = weight_kg / horsepower */
  weightToPower: number | null;
  /** Nm/ton = (torque_nm / weight_kg) * 1000 */
  torqueToWeight: number | null;
}

export function extractVehicleMetrics(
  vehicle: VehicleWithBrand
): DerivedEngineeringMetrics {
  const horsepower = parsePositiveNumber(vehicle.horsepower);
  const torqueNm = parsePositiveNumber(vehicle.torque_nm);
  const zeroToHundredSec = parsePositiveNumber(vehicle.zero_to_hundred_sec);
  const topSpeedKmh = parsePositiveNumber(vehicle.specs?.top_speed_kmh);
  const weightKg = parsePositiveNumber(vehicle.specs?.weight_kg);

  const powerToWeight =
    horsepower !== null && weightKg !== null
      ? (horsepower / weightKg) * 1000
      : null;

  const weightToPower =
    horsepower !== null && weightKg !== null ? weightKg / horsepower : null;

  const torqueToWeight =
    torqueNm !== null && weightKg !== null
      ? (torqueNm / weightKg) * 1000
      : null;

  return {
    horsepower,
    torqueNm,
    zeroToHundredSec,
    topSpeedKmh,
    weightKg,
    powerToWeight,
    weightToPower,
    torqueToWeight,
  };
}

export interface NumericComparisonResult {
  winner: ComparisonWinner;
  /** Magnitude of difference between winner and runner-up (always >= 0) */
  absDiff: number | null;
  /** Signed advantage from the winner's perspective: +X for higher-better, -X for lower-better */
  signedAdvantage: number | null;
  percentA: number;
  percentB: number;
}

export function compareNumericMetric(
  a: number | null,
  b: number | null,
  direction: MetricDirection,
  decimals = 0
): NumericComparisonResult {
  if (a === null || b === null) {
    return {
      winner: 'none',
      absDiff: null,
      signedAdvantage: null,
      percentA: a !== null ? 100 : 0,
      percentB: b !== null ? 100 : 0,
    };
  }

  const factor = Math.pow(10, decimals);
  const roundedA = Math.round(a * factor) / factor;
  const roundedB = Math.round(b * factor) / factor;

  const maxVal = Math.max(a, b);
  const percentA = maxVal > 0 ? Math.max(8, Math.round((a / maxVal) * 100)) : 0;
  const percentB = maxVal > 0 ? Math.max(8, Math.round((b / maxVal) * 100)) : 0;

  if (roundedA === roundedB) {
    return {
      winner: 'tie',
      absDiff: 0,
      signedAdvantage: 0,
      percentA,
      percentB,
    };
  }

  const aWins = direction === 'higher' ? roundedA > roundedB : roundedA < roundedB;
  const absDiff = Math.abs(roundedA - roundedB);
  const signedAdvantage = direction === 'higher' ? absDiff : -absDiff;

  return {
    winner: aWins ? 'a' : 'b',
    absDiff,
    signedAdvantage,
    percentA,
    percentB,
  };
}

export function formatMetricNumber(
  value: number | null,
  locale: Locale,
  decimals = 0
): string {
  if (value === null || !Number.isFinite(value)) {
    return '—';
  }

  return value.toLocaleString(locale === 'tr' ? 'tr-TR' : 'en-US', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  });
}

export function formatSignedDelta(
  signedAdvantage: number | null,
  unit: string,
  locale: Locale,
  decimals = 0
): string | null {
  if (signedAdvantage === null || signedAdvantage === 0) {
    return null;
  }

  const sign = signedAdvantage > 0 ? '+' : '−';
  const formatted = Math.abs(signedAdvantage).toLocaleString(
    locale === 'tr' ? 'tr-TR' : 'en-US',
    {
      minimumFractionDigits: decimals,
      maximumFractionDigits: decimals,
    }
  );

  return `${sign}${formatted} ${unit}`;
}
