import { SEED_BRANDS } from '@/data/seed/brands';
import { SEED_VEHICLES } from '@/data/seed/vehicles';
import type { Brand, VehicleFilterParams, VehicleWithBrand } from '@/types/vehicle';
import type { VehicleRepository } from './vehicle-repository';

function hydrateVehicles(): VehicleWithBrand[] {
  const brandMap = new Map<string, Brand>(SEED_BRANDS.map((b) => [b.id, b]));

  return SEED_VEHICLES.map((vehicle) => {
    const brand = brandMap.get(vehicle.brand_id);
    if (!brand) {
      throw new Error(`Brand not found for vehicle ${vehicle.slug}`);
    }
    return { ...vehicle, brand };
  });
}

export class MockVehicleRepository implements VehicleRepository {
  private readonly vehicles: VehicleWithBrand[];

  constructor() {
    this.vehicles = hydrateVehicles();
  }

  async getFeaturedVehicles(): Promise<VehicleWithBrand[]> {
    return this.vehicles.filter((v) => v.is_featured);
  }

  async getVehicles(filters?: VehicleFilterParams): Promise<VehicleWithBrand[]> {
    let result = [...this.vehicles];

    if (filters?.brandSlug && filters.brandSlug !== 'all') {
      result = result.filter((v) => v.brand.slug === filters.brandSlug);
    }

    if (filters?.query?.trim()) {
      const q = filters.query.trim().toLowerCase();
      result = result.filter((v) => {
        const searchable = [
          v.brand.name,
          v.model,
          v.trim,
          String(v.year),
          v.specs.engine.tr,
          v.specs.engine.en,
          v.body_type,
        ]
          .join(' ')
          .toLowerCase();
        return searchable.includes(q);
      });
    }

    return result;
  }

  async getVehicleBySlug(slug: string): Promise<VehicleWithBrand | null> {
    return this.vehicles.find((v) => v.slug === slug) ?? null;
  }

  async getBrands(): Promise<Brand[]> {
    return [...SEED_BRANDS];
  }
}
