import { getSupabaseClient } from '@/lib/supabase';
import { MockVehicleRepository } from './mock-vehicle-repository';
import { SupabaseVehicleRepository } from './supabase-vehicle-repository';
import type { VehicleRepository } from './vehicle-repository';

function createVehicleRepository(): VehicleRepository {
  const supabase = getSupabaseClient();
  const mockRepo = new MockVehicleRepository();

  if (supabase) {
    return new SupabaseVehicleRepository(supabase, mockRepo);
  }

  return mockRepo;
}

/**
 * Automatically uses Supabase when NEXT_PUBLIC_SUPABASE_URL and
 * NEXT_PUBLIC_SUPABASE_ANON_KEY are configured in `.env.local`,
 * and gracefully falls back to MockVehicleRepository otherwise.
 */
export const vehicleRepository: VehicleRepository = createVehicleRepository();
