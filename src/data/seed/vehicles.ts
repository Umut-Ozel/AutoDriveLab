import catalog from '../../../data/catalog.json';
import type { Vehicle } from '@/types/vehicle';

export const SEED_VEHICLES: Vehicle[] = catalog.vehicles.map((entry) => ({
  id: entry.id,
  slug: entry.slug,
  brand_id: entry.brand_id,
  model: entry.model,
  trim: entry.trim,
  year: entry.year,
  body_type: entry.body_type as Vehicle['body_type'],
  is_featured: entry.is_featured,
  horsepower: entry.horsepower,
  torque_nm: entry.torque_nm,
  zero_to_hundred_sec: entry.zero_to_hundred_sec,
  tagline: entry.tagline,
  description: entry.description,
  gallery: entry.gallery,
  model3dUrl: entry.model3dUrl,
  specs: entry.specs as Vehicle['specs'],
  created_at: entry.created_at,
}));
