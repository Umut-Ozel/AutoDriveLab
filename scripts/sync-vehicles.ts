import fs from 'node:fs/promises';
import path from 'node:path';
import dotenv from 'dotenv';
import { createClient } from '@supabase/supabase-js';
import type {
  BodyType,
  LocalizedText,
  VehicleGalleryItem,
  VehicleSpecs,
} from '../src/types/vehicle';

// Load environment variables from `.env.local`
dotenv.config({ path: path.resolve(process.cwd(), '.env.local') });

const CATALOG_PATH = path.resolve(process.cwd(), 'data', 'catalog.json');
const MEDIA_INBOX_DIR = path.resolve(process.cwd(), 'media-inbox');
const VALID_BODY_TYPES = new Set<BodyType>(['coupe', 'sedan', 'supercar', 'suv']);

interface CatalogBrand {
  id: string;
  slug: string;
  name: string;
  country: LocalizedText;
}

interface CatalogVehicle {
  id: string;
  slug: string;
  brand_id: string;
  brand_slug: string;
  model: string;
  trim: string;
  year: number;
  body_type: BodyType;
  is_featured: boolean;
  horsepower: number;
  torque_nm: number;
  zero_to_hundred_sec: number;
  tagline: LocalizedText;
  description: LocalizedText;
  gallery: VehicleGalleryItem[];
  model3dUrl?: string | null;
  specs: VehicleSpecs;
  created_at: string;
}

interface CatalogFile {
  brands: CatalogBrand[];
  vehicles: CatalogVehicle[];
}

async function withRetry<T>(
  label: string,
  fn: () => Promise<T>,
  attempts = 3
): Promise<T> {
  let lastError: unknown;
  for (let attempt = 1; attempt <= attempts; attempt++) {
    try {
      return await fn();
    } catch (err) {
      lastError = err;
      if (attempt < attempts) {
        console.warn(
          `  ⚠️  [${label}] geçici hata (deneme ${attempt}/${attempts}), tekrar deneniyor...`
        );
        await new Promise((resolve) => setTimeout(resolve, attempt * 1000));
      }
    }
  }
  throw lastError;
}

async function loadCatalog(): Promise<CatalogFile> {
  const raw = await fs.readFile(CATALOG_PATH, 'utf-8');
  const parsed = JSON.parse(raw) as CatalogFile;

  if (!Array.isArray(parsed.brands) || !Array.isArray(parsed.vehicles)) {
    throw new Error('data/catalog.json must contain "brands" and "vehicles" arrays.');
  }

  const brandSlugs = new Set<string>();
  for (const brand of parsed.brands) {
    if (!brand.slug || !brand.name || !brand.country?.tr || !brand.country?.en) {
      throw new Error(`Invalid brand entry in catalog.json: ${JSON.stringify(brand)}`);
    }
    if (brandSlugs.has(brand.slug)) {
      throw new Error(`Duplicate brand slug in catalog.json: ${brand.slug}`);
    }
    brandSlugs.add(brand.slug);
  }

  const vehicleSlugs = new Set<string>();
  for (const vehicle of parsed.vehicles) {
    if (!vehicle.slug || !vehicle.brand_slug || !vehicle.model) {
      throw new Error(`Invalid vehicle entry in catalog.json: ${vehicle.slug}`);
    }
    if (!brandSlugs.has(vehicle.brand_slug)) {
      throw new Error(
        `Vehicle "${vehicle.slug}" references unknown brand_slug "${vehicle.brand_slug}".`
      );
    }
    if (!VALID_BODY_TYPES.has(vehicle.body_type)) {
      throw new Error(
        `Vehicle "${vehicle.slug}" has invalid body_type "${vehicle.body_type}". Allowed: coupe, sedan, supercar, suv.`
      );
    }
    if (vehicleSlugs.has(vehicle.slug)) {
      throw new Error(`Duplicate vehicle slug in catalog.json: ${vehicle.slug}`);
    }
    vehicleSlugs.add(vehicle.slug);
  }

  return parsed;
}

async function ensureMediaInboxDirs(
  vehicles: CatalogVehicle[]
): Promise<{ createdDirs: number; createdUrlFiles: number }> {
  await fs.mkdir(MEDIA_INBOX_DIR, { recursive: true });

  let createdDirs = 0;
  let createdUrlFiles = 0;

  for (const vehicle of vehicles) {
    const dirPath = path.join(MEDIA_INBOX_DIR, vehicle.slug);
    let dirExisted = true;
    try {
      await fs.access(dirPath);
    } catch {
      dirExisted = false;
      await fs.mkdir(dirPath, { recursive: true });
      createdDirs++;
    }

    const urlsPath = path.join(dirPath, 'urls.txt');
    try {
      await fs.access(urlsPath);
    } catch {
      await fs.writeFile(urlsPath, '', 'utf-8');
      createdUrlFiles++;
    }

    if (!dirExisted) {
      console.log(`  📁 media-inbox/${vehicle.slug}/ (+ urls.txt) oluşturuldu`);
    }
  }

  return { createdDirs, createdUrlFiles };
}

async function main() {
  const isDryRun = process.argv.includes('--dry-run');
  const catalog = await loadCatalog();

  console.log(
    `\n📦 Katalog yüklendi: ${catalog.brands.length} marka, ${catalog.vehicles.length} araç (${CATALOG_PATH})`
  );

  if (isDryRun) {
    console.log('\n🧪 DRY-RUN MODU: Veritabanına yazma yapılmayacak.\n');
    console.log('Markalar:');
    for (const brand of catalog.brands) {
      console.log(`  - ${brand.slug} (${brand.name} / ${brand.country.tr})`);
    }
    console.log('\nAraçlar:');
    for (const v of catalog.vehicles) {
      const photoNote =
        v.gallery.length > 0 ? `${v.gallery.length} varsayılan görsel` : 'placeholder (fotoğraf bekleniyor)';
      console.log(
        `  - ${v.slug} [${v.brand_slug}] ${v.model} ${v.trim} (${v.year}) | ${v.horsepower} HP | ${photoNote}`
      );
    }
    console.log('\n✅ Katalog şema doğrulaması hatasız geçti.\n');
    return;
  }

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();

  if (!supabaseUrl || !serviceRoleKey) {
    console.error(
      '\n[HATA] .env.local dosyasında NEXT_PUBLIC_SUPABASE_URL ve SUPABASE_SERVICE_ROLE_KEY tanımlı olmalıdır.'
    );
    console.error(
      'Kuru doğrulama için: npx tsx scripts/sync-vehicles.ts --dry-run\n'
    );
    process.exit(1);
  }

  const supabase = createClient(supabaseUrl, serviceRoleKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
    },
  });

  console.log('\n🚀 AutoDriveLab Katalog Senkronizasyonu başlıyor...\n');

  // 1. Upsert brands (idempotent by slug; never breaks existing brand UUIDs)
  const existingBrandsList = await withRetry('brands:select', async () => {
    const { data, error } = await supabase
      .from('brands')
      .select('id, slug');
    if (error) throw new Error(error.message);
    return data ?? [];
  });

  const brandIdBySlug = new Map<string, string>(
    existingBrandsList.map((b) => [b.slug, b.id])
  );
  let brandsUpserted = 0;

  for (const brand of catalog.brands) {
    const existingBrandId = brandIdBySlug.get(brand.slug);

    if (existingBrandId) {
      await withRetry(`brand:update:${brand.slug}`, async () => {
        const { error } = await supabase
          .from('brands')
          .update({
            name: brand.name,
            country: brand.country,
          })
          .eq('id', existingBrandId);
        if (error) throw new Error(error.message);
      });

      brandsUpserted++;
      console.log(`  ↻ Marka güncellendi: ${brand.name} (${brand.slug})`);
    } else {
      const insertedBrand = await withRetry(`brand:insert:${brand.slug}`, async () => {
        const { data, error } = await supabase
          .from('brands')
          .insert({
            id: brand.id,
            slug: brand.slug,
            name: brand.name,
            country: brand.country,
          })
          .select('id, slug')
          .single();
        if (error || !data) {
          throw new Error(error?.message ?? 'no row returned');
        }
        return data;
      });

      brandIdBySlug.set(brand.slug, insertedBrand.id);
      brandsUpserted++;
      console.log(`  ✨ Yeni marka eklendi: ${brand.name} (${brand.slug})`);
    }
  }

  console.log('');

  // 2. Upsert vehicles (idempotent by slug; strictly preserves existing gallery & model3d_url)
  const existingVehiclesList = await withRetry('vehicles:select', async () => {
    const { data, error } = await supabase
      .from('vehicles')
      .select('id, slug, gallery, model3d_url');
    if (error) throw new Error(error.message);
    return data ?? [];
  });

  const existingVehicleBySlug = new Map(
    existingVehiclesList.map((v) => [v.slug, v])
  );

  let vehiclesInserted = 0;
  let vehiclesUpdated = 0;

  for (const vehicle of catalog.vehicles) {
    const resolvedBrandId = brandIdBySlug.get(vehicle.brand_slug);
    if (!resolvedBrandId) {
      throw new Error(`Resolved brand_id not found for "${vehicle.brand_slug}".`);
    }

    const existingVehicle = existingVehicleBySlug.get(vehicle.slug);

    const sharedPayload = {
      brand_id: resolvedBrandId,
      model: vehicle.model,
      trim: vehicle.trim,
      year: vehicle.year,
      body_type: vehicle.body_type,
      is_featured: vehicle.is_featured,
      horsepower: vehicle.horsepower,
      torque_nm: vehicle.torque_nm,
      zero_to_hundred_sec: vehicle.zero_to_hundred_sec,
      tagline: vehicle.tagline,
      description: vehicle.description,
      specs: vehicle.specs,
    };

    if (existingVehicle) {
      // Preserve existing gallery & model3d_url unconditionally!
      await withRetry(`vehicle:update:${vehicle.slug}`, async () => {
        const { error } = await supabase
          .from('vehicles')
          .update(sharedPayload)
          .eq('id', existingVehicle.id);
        if (error) throw new Error(error.message);
      });

      const existingCount = Array.isArray(existingVehicle.gallery)
        ? existingVehicle.gallery.length
        : 0;
      vehiclesUpdated++;
      console.log(
        `  ↻ Araç güncellendi: ${vehicle.slug} (mevcut ${existingCount} görsel korundu)`
      );
    } else {
      await withRetry(`vehicle:insert:${vehicle.slug}`, async () => {
        const { error } = await supabase.from('vehicles').insert({
          id: vehicle.id,
          slug: vehicle.slug,
          ...sharedPayload,
          gallery: vehicle.gallery,
          model3d_url: vehicle.model3dUrl ?? null,
          created_at: vehicle.created_at,
        });
        if (error) throw new Error(error.message);
      });

      vehiclesInserted++;
      console.log(
        `  ✨ Yeni araç eklendi: ${vehicle.slug} (${vehicle.horsepower} HP, ${vehicle.year})`
      );
    }
  }

  console.log('\n📁 media-inbox/ klasörleri kontrol ediliyor...');
  const inboxSummary = await ensureMediaInboxDirs(catalog.vehicles);

  console.log('\n────────────────────────────────────────────────────────');
  console.log(
    `✅ Senkronizasyon tamamlandı: ${brandsUpserted} marka, ${vehiclesInserted} yeni araç eklendi, ${vehiclesUpdated} mevcut araç güncellendi (görseller korundu), ${inboxSummary.createdDirs} yeni klasör ve ${inboxSummary.createdUrlFiles} urls.txt oluşturuldu.`
  );
  console.log('────────────────────────────────────────────────────────\n');
}

main().catch((err) => {
  console.error('\n[FATAL] Katalog senkronizasyon hatası:', err);
  process.exit(1);
});
