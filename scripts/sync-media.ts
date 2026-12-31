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
const REMOTE_FETCH_TIMEOUT_MS = 20_000;
const SUPPORTED_EXTENSIONS = new Set([
  '.jpg',
  '.jpeg',
  '.png',
  '.webp',
  '.avif',
  '.tif',
  '.tiff',
]);

interface RemoteMediaEntry {
  url: string;
  label?: string;
  filename?: string;
}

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

/**
 * Reads optional `urls.txt` and/or `urls.json` inside `media-inbox/<slug>/`.
 *
 * `urls.txt` supports:
 *   https://example.com/photo.jpg
 *   https://example.com/cockpit.webp | Cockpit View
 *   # comments and blank lines are ignored
 *
 * `urls.json` supports:
 *   ["https://example.com/photo.jpg"]
 *   [{ "url": "https://example.com/photo.jpg", "label": "Studio Front", "filename": "01-studio-front" }]
 */
async function loadRemoteUrlEntries(dirPath: string): Promise<RemoteMediaEntry[]> {
  const entries: RemoteMediaEntry[] = [];

  // 1. Optional urls.txt
  const txtPath = path.join(dirPath, 'urls.txt');
  try {
    const rawTxt = await fs.readFile(txtPath, 'utf-8');
    for (const rawLine of rawTxt.split(/\r?\n/)) {
      const line = rawLine.trim();
      if (!line || line.startsWith('#')) continue;

      const [urlPart, labelPart] = line.split('|').map((s) => s.trim());
      if (!urlPart) continue;
      entries.push({
        url: urlPart,
        label: labelPart || undefined,
      });
    }
  } catch {
    // urls.txt is optional
  }

  // 2. Optional urls.json
  const jsonPath = path.join(dirPath, 'urls.json');
  try {
    const rawJson = await fs.readFile(jsonPath, 'utf-8');
    const parsed = JSON.parse(rawJson) as unknown;
    if (Array.isArray(parsed)) {
      for (const item of parsed) {
        if (typeof item === 'string' && item.trim()) {
          entries.push({ url: item.trim() });
        } else if (
          item &&
          typeof item === 'object' &&
          'url' in item &&
          typeof (item as RemoteMediaEntry).url === 'string'
        ) {
          const entry = item as RemoteMediaEntry;
          if (entry.url.trim()) {
            entries.push({
              url: entry.url.trim(),
              label: entry.label?.trim() || undefined,
              filename: entry.filename?.trim() || undefined,
            });
          }
        }
      }
    }
  } catch (err) {
    if ((err as NodeJS.ErrnoException)?.code !== 'ENOENT') {
      console.warn(
        `   ⚠️  urls.json okunamadı (${jsonPath}): ${(err as Error).message}`
      );
    }
  }

  return entries;
}

/**
 * Downloads a remote image URL into a Buffer with timeout and clear error reporting.
 */
async function downloadRemoteImage(url: string): Promise<Buffer> {
  let parsedUrl: URL;
  try {
    parsedUrl = new URL(url);
  } catch {
    throw new Error('Geçersiz URL formatı');
  }

  if (parsedUrl.protocol !== 'http:' && parsedUrl.protocol !== 'https:') {
    throw new Error(`Desteklenmeyen protokol: ${parsedUrl.protocol}`);
  }

  const response = await fetch(parsedUrl.toString(), {
    headers: {
      'User-Agent': 'AutoDriveLab-MediaSync/1.0',
      Accept: 'image/avif,image/webp,image/png,image/jpeg,image/*,*/*;q=0.8',
    },
    redirect: 'follow',
    signal: AbortSignal.timeout(REMOTE_FETCH_TIMEOUT_MS),
  });

  if (!response.ok) {
    throw new Error(`HTTP ${response.status} ${response.statusText}`);
  }

  const contentType = response.headers.get('content-type')?.toLowerCase() ?? '';
  if (
    contentType &&
    !contentType.startsWith('image/') &&
    !contentType.includes('octet-stream')
  ) {
    throw new Error(`Beklenmeyen içerik türü (${contentType})`);
  }

  const arrayBuffer = await response.arrayBuffer();
  if (arrayBuffer.byteLength === 0) {
    throw new Error('Boş dosya yanıtı');
  }

  return Buffer.from(arrayBuffer);
}

function buildRemoteStorageFilename(
  entry: RemoteMediaEntry,
  index: number
): string {
  const prefix = String(index + 1).padStart(2, '0');
  if (entry.filename) {
    return toStorageFilename(entry.filename);
  }
  if (entry.label) {
    return toStorageFilename(`${prefix}-${entry.label}`);
  }

  try {
    const pathname = new URL(entry.url).pathname;
    const base = path.parse(pathname).name;
    if (base && base.length >= 2 && base.length <= 60) {
      return toStorageFilename(`${prefix}-${base}`);
    }
  } catch {
    // Fallback below
  }

  return `${prefix}-remote-photo.jpg`;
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

  console.log(
    `\n🚀 Medya senkronizasyonu başlıyor (${slugDirs.length} araç klasörü)...\n`
  );

  let syncedVehicles = 0;
  let uploadedImages = 0;
  let failedRemoteUrls = 0;
  let skippedFolders = 0;

  for (const slug of slugDirs) {
    const dirPath = path.join(MEDIA_INBOX_DIR, slug);
    const localFiles = (await fs.readdir(dirPath))
      .filter((file) => {
        if (file.startsWith('.')) return false;
        const ext = path.extname(file).toLowerCase();
        return SUPPORTED_EXTENSIONS.has(ext);
      })
      .sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));

    const remoteEntries = await loadRemoteUrlEntries(dirPath);

    if (localFiles.length === 0 && remoteEntries.length === 0) {
      console.warn(
        `⚠️  [${slug}] Desteklenen görsel veya urls.txt/urls.json bulunamadı, atlanıyor.`
      );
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
        `⚠️  [${slug}] 'vehicles' tablosunda bu slug bulunamadı. Önce 'npm run sync:vehicles' çalıştırın; atlanıyor.`
      );
      skippedFolders++;
      continue;
    }

    console.log(
      `📁 [${slug}] ${localFiles.length} yerel görsel` +
        (remoteEntries.length > 0 ? `, ${remoteEntries.length} URL` : '') +
        ' işleniyor...'
    );

    const galleryItems: VehicleGalleryItem[] = [];

    // 1. Process local image files (existing behavior preserved)
    for (const file of localFiles) {
      const filePath = path.join(dirPath, file);
      const originalStat = await fs.stat(filePath);

      try {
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
          console.error(
            `   ❌ Yükleme hatası (${storagePath}): ${uploadError.message}`
          );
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
      } catch (err) {
        console.error(
          `   ❌ Yerel görsel işlenemedi (${file}): ${(err as Error).message}`
        );
      }
    }

    // 2. Process optional remote URLs from urls.txt / urls.json
    for (let i = 0; i < remoteEntries.length; i++) {
      const entry = remoteEntries[i];
      const itemIndex = localFiles.length + i;

      try {
        const rawBuffer = await downloadRemoteImage(entry.url);

        const { data: optimizedBuffer, info } = await sharp(rawBuffer)
          .rotate()
          .resize({ width: MAX_WIDTH, withoutEnlargement: true })
          .jpeg({ quality: JPEG_QUALITY, mozjpeg: true })
          .toBuffer({ resolveWithObject: true });

        const resolution = `${info.width}x${info.height}`;
        const storageFileName = buildRemoteStorageFilename(entry, itemIndex);
        const storagePath = `${slug}/${storageFileName}`;
        const label =
          entry.label || buildLabelFromFilename(storageFileName);

        const { error: uploadError } = await supabase.storage
          .from(BUCKET_NAME)
          .upload(storagePath, optimizedBuffer, {
            contentType: 'image/jpeg',
            cacheControl: '31536000',
            upsert: true,
          });

        if (uploadError) {
          failedRemoteUrls++;
          console.error(
            `   ❌ URL yükleme hatası (${storagePath}): ${uploadError.message}`
          );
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
          `   🌐 ${storagePath} (${resolution}, ${formatBytes(rawBuffer.length)} -> ${formatBytes(optimizedBuffer.length)}) [${label}]`
        );
      } catch (err) {
        failedRemoteUrls++;
        console.error(
          `   ❌ URL indirilemedi/işlenemedi (${entry.url}): ${(err as Error).message} — devam ediliyor.`
        );
      }
    }

    if (galleryItems.length === 0) {
      console.warn(
        `⚠️  [${slug}] Hiçbir görsel yüklenemedi, veritabanı güncellenmedi.`
      );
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
    `✨ Tamamlandı: ${syncedVehicles} araç güncellendi, ${uploadedImages} görsel yüklendi, ${skippedFolders} klasör atlandı` +
      (failedRemoteUrls > 0 ? `, ${failedRemoteUrls} hatalı URL atlandı.` : '.')
  );
  console.log('────────────────────────────────────────────────────────\n');
}

main().catch((err) => {
  console.error('\n[FATAL] Beklenmeyen hata:', err);
  process.exit(1);
});
