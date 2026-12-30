import fs from 'node:fs/promises';
import path from 'node:path';
import dotenv from 'dotenv';
import sharp from 'sharp';
import { createClient } from '@supabase/supabase-js';
import type { VehicleGalleryItem } from '../src/types/vehicle';

// Load environment variables from `.env.local`
dotenv.config({ path: path.resolve(process.cwd(), '.env.local') });

const BUCKET_NAME = 'vehicle-images';
const MEDIA_INBOX_DIR = path.resolve(process.cwd(), 'media-inbox');
const MAX_WIDTH = 2560;
const JPEG_QUALITY = 90;
const SUPPORTED_EXTENSIONS = new Set([
  '.jpg',
  '.jpeg',
  '.png',
  '.webp',
  '.avif',
  '.tif',
  '.tiff',
]);

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

/**
 * Generates a clean display label from a raw filename.
 * Examples:
 *   "01-studio-front.jpg" -> "Studio Front"
 *   "02_cockpit_view.png" -> "Cockpit View"
 *   "rear-angle.webp"     -> "Rear Angle"
 */
function buildLabelFromFilename(filename: string): string {
  const baseName = path.parse(filename).name;
  const withoutOrderPrefix = baseName.replace(/^\d+[-_\s]+/, '');
  const words = withoutOrderPrefix
    .replace(/[-_]+/g, ' ')
    .trim()
    .split(/\s+/)
    .filter(Boolean);

  if (words.length === 0) {
    return 'Studio';
  }

  return words
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1).toLowerCase())
    .join(' ');
}

/**
 * Sanitizes filename into a URL-safe lowercase `.jpg` filename.
 */
function toStorageFilename(filename: string): string {
  const baseName = path
    .parse(filename)
    .name.toLowerCase()
    .replace(/[^a-z0-9-_]+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '');

  return `${baseName || 'image'}.jpg`;
}

async function main() {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();

  if (!supabaseUrl || !serviceRoleKey) {
    console.error(
      '\n[HATA] .env.local dosyasında NEXT_PUBLIC_SUPABASE_URL ve SUPABASE_SERVICE_ROLE_KEY tanımlı olmalıdır.'
    );
    console.error(
      'Supabase Dashboard > Project Settings > API bölümünden Secret / service_role anahtarını .env.local içine ekleyin.\n'
    );
    process.exit(1);
  }

  try {
    await fs.access(MEDIA_INBOX_DIR);
  } catch {
    console.error(`[HATA] Klasör bulunamadı: ${MEDIA_INBOX_DIR}`);
    process.exit(1);
  }

  const supabase = createClient(supabaseUrl, serviceRoleKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
    },
  });

  const entries = await fs.readdir(MEDIA_INBOX_DIR, { withFileTypes: true });
  const slugDirs = entries
    .filter((entry) => entry.isDirectory() && !entry.name.startsWith('.'))
    .map((entry) => entry.name)
    .sort((a, b) => a.localeCompare(b));

  if (slugDirs.length === 0) {
    console.log('media-inbox/ altında işlenecek araç klasörü bulunamadı.');
    return;
  }

  console.log(`\n🚀 Medya senkronizasyonu başlıyor (${slugDirs.length} araç klasörü)...\n`);

  let syncedVehicles = 0;
  let uploadedImages = 0;
  let skippedFolders = 0;

  for (const slug of slugDirs) {
    const dirPath = path.join(MEDIA_INBOX_DIR, slug);
    const files = (await fs.readdir(dirPath))
      .filter((file) => {
        if (file.startsWith('.')) return false;
        const ext = path.extname(file).toLowerCase();
        return SUPPORTED_EXTENSIONS.has(ext);
      })
      .sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));

    if (files.length === 0) {
      console.warn(`⚠️  [${slug}] Desteklenen görsel bulunamadı, atlanıyor.`);
      skippedFolders++;
      continue;
    }

    // Verify vehicle exists in Supabase before uploading
    const { data: vehicle, error: lookupError } = await supabase
      .from('vehicles')
      .select('id, slug')
      .eq('slug', slug)
      .maybeSingle();

    if (lookupError) {
      console.error(`❌ [${slug}] Veritabanı sorgu hatası: ${lookupError.message}`);
      skippedFolders++;
      continue;
    }

    if (!vehicle) {
      console.warn(
        `⚠️  [${slug}] 'vehicles' tablosunda bu slug bulunamadı. Önce aracı tabloya ekleyin; atlanıyor.`
      );
      skippedFolders++;
      continue;
    }

    console.log(`📁 [${slug}] ${files.length} görsel işleniyor...`);

    const galleryItems: VehicleGalleryItem[] = [];

    for (const file of files) {
      const filePath = path.join(dirPath, file);
      const originalStat = await fs.stat(filePath);

      // Resize (max width 2560px, no upscaling) & compress to high-quality mozjpeg
      const { data: optimizedBuffer, info } = await sharp(filePath)
        .rotate()
        .resize({ width: MAX_WIDTH, withoutEnlargement: true })
        .jpeg({ quality: JPEG_QUALITY, mozjpeg: true })
        .toBuffer({ resolveWithObject: true });

      const resolution = `${info.width}x${info.height}`;
      const storageFileName = toStorageFilename(file);
      const storagePath = `${slug}/${storageFileName}`;
      const label = buildLabelFromFilename(file);

      const { error: uploadError } = await supabase.storage
        .from(BUCKET_NAME)
        .upload(storagePath, optimizedBuffer, {
          contentType: 'image/jpeg',
          cacheControl: '31536000',
          upsert: true,
        });

      if (uploadError) {
        console.error(`   ❌ Yükleme hatası (${storagePath}): ${uploadError.message}`);
        continue;
      }

      const { data: publicUrlData } = supabase.storage
        .from(BUCKET_NAME)
        .getPublicUrl(storagePath);

      galleryItems.push({
        url: publicUrlData.publicUrl,
        label,
        resolution,
      });

      uploadedImages++;
      console.log(
        `   ✅ ${storagePath} (${resolution}, ${formatBytes(originalStat.size)} -> ${formatBytes(optimizedBuffer.length)}) [${label}]`
      );
    }

    if (galleryItems.length === 0) {
      console.warn(`⚠️  [${slug}] Hiçbir görsel yüklenemedi, veritabanı güncellenmedi.`);
      skippedFolders++;
      continue;
    }

    // Update vehicle gallery (gallery[0] also serves as the cover image)
    const { error: updateError } = await supabase
      .from('vehicles')
      .update({ gallery: galleryItems })
      .eq('id', vehicle.id);

    if (updateError) {
      console.error(`❌ [${slug}] Tablo güncelleme hatası: ${updateError.message}`);
      continue;
    }

    syncedVehicles++;
    console.log(
      `   💾 Veritabanı güncellendi (${galleryItems.length} fotoğraf, kapak: ${galleryItems[0].url})\n`
    );
  }

  console.log('────────────────────────────────────────────────────────');
  console.log(
    `✨ Tamamlandı: ${syncedVehicles} araç güncellendi, ${uploadedImages} görsel yüklendi, ${skippedFolders} klasör atlandı.`
  );
  console.log('────────────────────────────────────────────────────────\n');
}

main().catch((err) => {
  console.error('\n[FATAL] Beklenmeyen hata:', err);
  process.exit(1);
});
