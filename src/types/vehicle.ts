import type { Locale } from '@/i18n/config';

export interface LocalizedText {
  tr: string;
  en: string;
}

export type Drivetrain = 'RWD' | 'AWD' | 'FWD';
export type FuelType = 'petrol' | 'hybrid' | 'electric';
export type BodyType = 'coupe' | 'sedan' | 'supercar' | 'suv';

/**
 * Gallery media item — maps to `vehicles.gallery` JSONB array in Supabase.
 */
export interface VehicleGalleryItem {
  url: string;
  label?: string;
  resolution?: string;
}

/**
 * Maps 1:1 to future Supabase `brands` table.
 */
export interface Brand {
  id: string;
  slug: string;
  name: string;
  country: LocalizedText;
}

/**
 * Optional measured dyno point (for future Supabase measured dyno data).
 */
export interface MeasuredDynoPoint {
  rpm: number;
  torque_nm: number;
}

export interface CustomPhysicsOverrides {
  segment?: 'hatchback' | 'sedan' | 'wagon' | 'suv' | 'coupe' | 'supercar';
  aspiration?: 'na' | 'turbo_hybrid' | 'electric';
  tireClass?: 'standard' | 'uhp' | 'semi_slick';
  brakeType?: 'steel' | 'ccb';
  cd?: number;
  frontalAreaM2?: number;
  gearCount?: number;
  finalDrive?: number;
}

/**
 * Maps 1:1 to future Supabase `vehicles.specs` JSONB column.
 */
export interface VehicleSpecs {
  engine: LocalizedText;
  displacement_cc: number | null;
  transmission: LocalizedText;
  drivetrain: Drivetrain;
  fuel_type: FuelType;
  top_speed_kmh: number;
  weight_kg: number;
  dimensions_mm: {
    length: number;
    width: number;
    height: number;
    wheelbase: number;
  };
  /** Optional real measured dyno points (prioritized over physics model when present) */
  dyno_curve?: MeasuredDynoPoint[];
  redline_rpm?: number;
  /** Optional user-defined custom sandbox physics overrides (client-side localStorage/URL) */
  customPhysics?: CustomPhysicsOverrides;
}

/**
 * Maps 1:1 to future Supabase `vehicles` table.
 */
export interface Vehicle {
  id: string;
  slug: string;
  brand_id: string;
  model: string;
  trim: string;
  year: number;
  body_type: BodyType;
  is_featured: boolean;

  // Flat performance columns for efficient SQL filtering & sorting
  horsepower: number;
  torque_nm: number;
  zero_to_hundred_sec: number;

  // JSONB localized fields
  tagline: LocalizedText;
  description: LocalizedText;

  // Multi-photo gallery & future 3D model slot
  gallery: VehicleGalleryItem[];
  model3dUrl?: string | null;

  specs: VehicleSpecs;
  created_at: string;
}

export interface VehicleWithBrand extends Vehicle {
  brand: Brand;
  isCustom?: boolean;
}

export interface VehicleFilterParams {
  brandSlug?: string;
  query?: string;
}

export function getLocalizedText(text: LocalizedText, locale: Locale): string {
  return text[locale] ?? text.tr;
}

export function getPrimaryVehicleImage(vehicle: Vehicle): string | null {
  const url = vehicle.gallery?.[0]?.url?.trim();
  return url ? url : null;
}
