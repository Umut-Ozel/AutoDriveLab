import type { Brand, VehicleFilterParams, VehicleWithBrand } from '@/types/vehicle';

/**
 * Abstract data-access contract.
 * Swap MockVehicleRepository -> SupabaseVehicleRepository in `index.ts`
 * without touching any page or UI component.
 */
export interface VehicleRepository {
  getFeaturedVehicles(): Promise<VehicleWithBrand[]>;
  getVehicles(filters?: VehicleFilterParams): Promise<VehicleWithBrand[]>;
  getVehicleBySlug(slug: string): Promise<VehicleWithBrand | null>;
  getBrands(): Promise<Brand[]>;
}
