import type { SupabaseClient } from '@supabase/supabase-js';
import type {
  Brand,
  BodyType,
  LocalizedText,
  VehicleFilterParams,
  VehicleGalleryItem,
  VehicleSpecs,
  VehicleWithBrand,
} from '@/types/vehicle';
import type { VehicleRepository } from './vehicle-repository';
import { MockVehicleRepository } from './mock-vehicle-repository';

interface VehicleRow {
  id: string;
  slug: string;
  brand_id: string;
  model: string;
  trim: string;
  year: number;
  body_type: BodyType;
  is_featured: boolean;
  horsepower: number;
  torque_nm: number;
  zero_to_hundred_sec: number | string;
  tagline: LocalizedText;
  description: LocalizedText;
  gallery: VehicleGalleryItem[] | null;
  model3d_url: string | null;
  specs: VehicleSpecs;
  created_at: string;
  brand: Brand | Brand[] | null;
}

function mapRowToVehicleWithBrand(row: VehicleRow): VehicleWithBrand | null {
  const brand = Array.isArray(row.brand) ? row.brand[0] : row.brand;
  if (!brand) return null;

  return {
    id: row.id,
    slug: row.slug,
    brand_id: row.brand_id,
    model: row.model,
    trim: row.trim,
    year: row.year,
    body_type: row.body_type,
    is_featured: row.is_featured,
    horsepower: row.horsepower,
    torque_nm: row.torque_nm,
    zero_to_hundred_sec: Number(row.zero_to_hundred_sec),
    tagline: row.tagline,
    description: row.description,
    gallery: Array.isArray(row.gallery) ? row.gallery : [],
    model3dUrl: row.model3d_url ?? null,
    specs: row.specs,
    created_at: row.created_at,
    brand,
  };
}

const VEHICLE_SELECT = `
  id,
  slug,
  brand_id,
  model,
  trim,
  year,
  body_type,
  is_featured,
  horsepower,
  torque_nm,
  zero_to_hundred_sec,
  tagline,
  description,
  gallery,
  model3d_url,
  specs,
  created_at,
  brand:brands (
    id,
    slug,
    name,
    country
  )
`;

export class SupabaseVehicleRepository implements VehicleRepository {
  private readonly client: SupabaseClient;
  private readonly fallback: MockVehicleRepository;

  constructor(client: SupabaseClient, fallback = new MockVehicleRepository()) {
    this.client = client;
    this.fallback = fallback;
  }

  async getFeaturedVehicles(): Promise<VehicleWithBrand[]> {
    const { data, error } = await this.client
      .from('vehicles')
      .select(VEHICLE_SELECT)
      .eq('is_featured', true)
      .order('created_at', { ascending: true });

    if (error || !data) {
      console.warn(
        '[SupabaseVehicleRepository] getFeaturedVehicles fallback to mock:',
        error?.message
      );
      return this.fallback.getFeaturedVehicles();
    }

    return (data as unknown as VehicleRow[])
      .map(mapRowToVehicleWithBrand)
      .filter((v): v is VehicleWithBrand => v !== null);
  }

  async getVehicles(filters?: VehicleFilterParams): Promise<VehicleWithBrand[]> {
    const { data, error } = await this.client
      .from('vehicles')
      .select(VEHICLE_SELECT)
      .order('created_at', { ascending: true });

    if (error || !data) {
      console.warn(
        '[SupabaseVehicleRepository] getVehicles fallback to mock:',
        error?.message
      );
      return this.fallback.getVehicles(filters);
    }

    let result = (data as unknown as VehicleRow[])
      .map(mapRowToVehicleWithBrand)
      .filter((v): v is VehicleWithBrand => v !== null);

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
    const { data, error } = await this.client
      .from('vehicles')
      .select(VEHICLE_SELECT)
      .eq('slug', slug)
      .maybeSingle();

    if (error) {
      console.warn(
        '[SupabaseVehicleRepository] getVehicleBySlug fallback to mock:',
        error.message
      );
      return this.fallback.getVehicleBySlug(slug);
    }

    if (!data) return null;

    return mapRowToVehicleWithBrand(data as unknown as VehicleRow);
  }

  async getBrands(): Promise<Brand[]> {
    const { data, error } = await this.client
      .from('brands')
      .select('id, slug, name, country')
      .order('name', { ascending: true });

    if (error || !data) {
      console.warn(
        '[SupabaseVehicleRepository] getBrands fallback to mock:',
        error?.message
      );
      return this.fallback.getBrands();
    }

    return data as Brand[];
  }
}
