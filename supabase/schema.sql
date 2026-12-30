-- =============================================================================
-- oto-proje — Supabase Schema, RLS Policies, Storage Bucket & Seed Data
-- Run this script in Supabase Dashboard > SQL Editor
-- =============================================================================

-- 1. TABLES
-- -----------------------------------------------------------------------------

create table if not exists public.brands (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  name text not null,
  country jsonb not null, -- { "tr": "...", "en": "..." }
  created_at timestamptz not null default now()
);

create table if not exists public.vehicles (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  brand_id uuid not null references public.brands(id) on delete restrict,
  model text not null,
  trim text not null,
  year integer not null check (year >= 1900 and year <= 2100),
  body_type text not null check (body_type in ('coupe', 'sedan', 'supercar', 'suv')),
  is_featured boolean not null default false,

  -- Flat performance columns for fast SQL filtering & sorting
  horsepower integer not null,
  torque_nm integer not null,
  zero_to_hundred_sec numeric(4, 2) not null,

  -- Multilingual content (JSONB: { "tr": "...", "en": "..." })
  tagline jsonb not null,
  description jsonb not null,

  -- Multi-photo gallery & 3D model slot
  -- gallery item shape: { "url": string, "label"?: string, "resolution"?: string }
  gallery jsonb not null default '[]'::jsonb,
  model3d_url text,

  -- Technical specifications (JSONB matching VehicleSpecs)
  specs jsonb not null,

  created_at timestamptz not null default now()
);

-- Indexes for common queries
create index if not exists idx_vehicles_brand_id on public.vehicles(brand_id);
create index if not exists idx_vehicles_is_featured on public.vehicles(is_featured);
create index if not exists idx_vehicles_year on public.vehicles(year desc);

-- 2. ROW LEVEL SECURITY (RLS)
-- -----------------------------------------------------------------------------
-- Everyone (anon & authenticated) can read.
-- Only service_role (admin/backend) can insert, update, or delete.

alter table public.brands enable row level security;
alter table public.vehicles enable row level security;

drop policy if exists "Public read access for brands" on public.brands;
create policy "Public read access for brands"
  on public.brands
  for select
  to anon, authenticated
  using (true);

drop policy if exists "Service role write access for brands" on public.brands;
create policy "Service role write access for brands"
  on public.brands
  for all
  to service_role
  using (true)
  with check (true);

drop policy if exists "Public read access for vehicles" on public.vehicles;
create policy "Public read access for vehicles"
  on public.vehicles
  for select
  to anon, authenticated
  using (true);

drop policy if exists "Service role write access for vehicles" on public.vehicles;
create policy "Service role write access for vehicles"
  on public.vehicles
  for all
  to service_role
  using (true)
  with check (true);

-- 3. STORAGE BUCKET (`vehicle-images`)
-- -----------------------------------------------------------------------------

insert into storage.buckets (id, name, public)
values ('vehicle-images', 'vehicle-images', true)
on conflict (id) do update set public = true;

drop policy if exists "Public read access for vehicle-images" on storage.objects;
create policy "Public read access for vehicle-images"
  on storage.objects
  for select
  to public
  using (bucket_id = 'vehicle-images');

drop policy if exists "Service role write access for vehicle-images" on storage.objects;
create policy "Service role write access for vehicle-images"
  on storage.objects
  for all
  to service_role
  using (bucket_id = 'vehicle-images')
  with check (bucket_id = 'vehicle-images');

-- 4. SEED DATA (6 Brands & 6 Vehicles)
-- -----------------------------------------------------------------------------

insert into public.brands (id, slug, name, country)
values
  ('10000000-0000-4000-8000-000000000001', 'porsche', 'Porsche', '{"tr": "Almanya", "en": "Germany"}'::jsonb),
  ('10000000-0000-4000-8000-000000000002', 'ferrari', 'Ferrari', '{"tr": "İtalya", "en": "Italy"}'::jsonb),
  ('10000000-0000-4000-8000-000000000003', 'bmw-m', 'BMW M', '{"tr": "Almanya", "en": "Germany"}'::jsonb),
  ('10000000-0000-4000-8000-000000000004', 'mercedes-amg', 'Mercedes-AMG', '{"tr": "Almanya", "en": "Germany"}'::jsonb),
  ('10000000-0000-4000-8000-000000000005', 'audi-sport', 'Audi Sport', '{"tr": "Almanya", "en": "Germany"}'::jsonb),
  ('10000000-0000-4000-8000-000000000006', 'nissan-nismo', 'Nissan NISMO', '{"tr": "Japonya", "en": "Japan"}'::jsonb)
on conflict (slug) do nothing;

insert into public.vehicles (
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
  created_at
)
values
  (
    '20000000-0000-4000-8000-000000000001',
    'porsche-911-gt3-992',
    '10000000-0000-4000-8000-000000000001',
    '911',
    'GT3 (992)',
    2024,
    'coupe',
    true,
    510,
    470,
    3.40,
    '{"tr": "9.000 devirde saf atmosferik pist hassasiyeti.", "en": "Pure naturally aspirated track precision at 9,000 RPM."}'::jsonb,
    '{"tr": "Motorsporlarından doğrudan aktarılan çift salıncaklı ön süspansiyon, kuğu boynu arka kanat ve 4.0 litrelik yüksek devirli boxer-6 motoruyla 911 GT3, analog sürüş hissini modern aerodinamikle buluşturuyor.", "en": "Featuring motorsport-derived double-wishbone front suspension, a swan-neck rear wing, and a 4.0-liter high-revving flat-six, the 911 GT3 pairs raw mechanical engagement with surgical aerodynamic balance."}'::jsonb,
    '[{"url": "/images/vehicles/porsche-911-gt3.jpg", "label": "Studio Front 3/4", "resolution": "1920x1080"}]'::jsonb,
    null,
    '{
      "engine": {"tr": "4.0L Atmosferik Boxer-6", "en": "4.0L Naturally Aspirated Flat-6"},
      "displacement_cc": 3996,
      "transmission": {"tr": "7 İleri PDK Çift Kavrama", "en": "7-Speed PDK Dual-Clutch"},
      "drivetrain": "RWD",
      "fuel_type": "petrol",
      "top_speed_kmh": 318,
      "weight_kg": 1435,
      "dimensions_mm": {"length": 4573, "width": 1852, "height": 1279, "wheelbase": 2457}
    }'::jsonb,
    '2026-01-10T10:00:00Z'
  ),
  (
    '20000000-0000-4000-8000-000000000002',
    'ferrari-296-gtb',
    '10000000-0000-4000-8000-000000000002',
    '296',
    'GTB',
    2024,
    'supercar',
    true,
    830,
    740,
    2.90,
    '{"tr": "120 derece V6 ve elektrik desteğiyle yeniden tanımlanan berlinetta.", "en": "A 120-degree V6 hybrid redefining the mid-rear berlinetta."}'::jsonb,
    '{"tr": "Kompakt aks mesafesi, aktif arka spoyleri ve 830 beygirlik hibrit güç ünitesiyle Ferrari 296 GTB, anlık gaz tepkisini Maranello’nun ikonik sürüş dinamikleriyle birleştiriyor.", "en": "Combining a short wheelbase, active rear aero, and an 830 HP plug-in hybrid V6 powertrain, the Ferrari 296 GTB delivers instantaneous throttle response with unmistakable Maranello agility."}'::jsonb,
    '[{"url": "/images/vehicles/ferrari-296-gtb.jpg", "label": "Studio Front 3/4", "resolution": "1920x1080"}]'::jsonb,
    null,
    '{
      "engine": {"tr": "3.0L 120° Çift Turbo V6 + Elektrik Motoru", "en": "3.0L 120° Twin-Turbo V6 + Electric Motor"},
      "displacement_cc": 2992,
      "transmission": {"tr": "8 İleri F1 DCT Çift Kavrama", "en": "8-Speed F1 DCT Dual-Clutch"},
      "drivetrain": "RWD",
      "fuel_type": "hybrid",
      "top_speed_kmh": 330,
      "weight_kg": 1470,
      "dimensions_mm": {"length": 4565, "width": 1958, "height": 1187, "wheelbase": 2600}
    }'::jsonb,
    '2026-01-12T10:00:00Z'
  ),
  (
    '20000000-0000-4000-8000-000000000003',
    'bmw-m4-csl',
    '10000000-0000-4000-8000-000000000003',
    'M4',
    'CSL (G82)',
    2023,
    'coupe',
    true,
    550,
    650,
    3.70,
    '{"tr": "100 kg hafifletilmiş şasi, karbon detaylar ve saf M odaklanması.", "en": "100 kg lighter, carbon-clad, and relentlessly track-focused."}'::jsonb,
    '{"tr": "Sadece 1.000 adet üretilen BMW M4 CSL; karbon fiber kaput, tavan ve bucket koltuklarla ağırlığı minimize ederken, güçlendirilmiş sıralı 6 silindirli S58 motoruyla Nürburgring’de rekor süreler için geliştirildi.", "en": "Limited to 1,000 units worldwide, the BMW M4 CSL strips out 100 kg via extensive CFRP panels and carbon bucket seats while unleashing a sharpened 550 HP S58 inline-six tuned for Nürburgring lap times."}'::jsonb,
    '[{"url": "/images/vehicles/bmw-m4-csl.jpg", "label": "Studio Front 3/4", "resolution": "1920x1080"}]'::jsonb,
    null,
    '{
      "engine": {"tr": "3.0L Çift Turbo Sıralı 6 Silindir (S58)", "en": "3.0L Twin-Turbo Inline-6 (S58)"},
      "displacement_cc": 2993,
      "transmission": {"tr": "8 İleri M Steptronic", "en": "8-Speed M Steptronic"},
      "drivetrain": "RWD",
      "fuel_type": "petrol",
      "top_speed_kmh": 307,
      "weight_kg": 1625,
      "dimensions_mm": {"length": 4794, "width": 1887, "height": 1386, "wheelbase": 2857}
    }'::jsonb,
    '2026-01-14T10:00:00Z'
  ),
  (
    '20000000-0000-4000-8000-000000000004',
    'mercedes-amg-gt-63-coupe',
    '10000000-0000-4000-8000-000000000004',
    'AMG GT',
    '63 4MATIC+ Coupe',
    2024,
    'coupe',
    true,
    585,
    800,
    3.20,
    '{"tr": "El yapımı Biturbo V8 ve aktif viraj kontrolüyle grand tourer gücü.", "en": "Handcrafted Biturbo V8 muscle meets active cornering precision."}'::jsonb,
    '{"tr": "Affalterbach’ta tek bir mühendis tarafından elde monte edilen 4.0L V8 Biturbo motor, tamamen değişken 4MATIC+ dört çeker sistemi ve arka aks yönlendirmesiyle AMG GT 63 hem uzun yolda hem pistte üstün denge sunar.", "en": "Powered by a handcrafted 4.0L Biturbo V8 paired with fully variable 4MATIC+ all-wheel drive and rear-axle steering, the AMG GT 63 balances brute torque with refined grand touring composure."}'::jsonb,
    '[{"url": "/images/vehicles/mercedes-amg-gt-63.jpg", "label": "Studio Front 3/4", "resolution": "1920x1080"}]'::jsonb,
    null,
    '{
      "engine": {"tr": "4.0L Biturbo V8 (El Yapımı)", "en": "4.0L Handcrafted Biturbo V8"},
      "displacement_cc": 3982,
      "transmission": {"tr": "9 İleri AMG SPEEDSHIFT MCT", "en": "9-Speed AMG SPEEDSHIFT MCT"},
      "drivetrain": "AWD",
      "fuel_type": "petrol",
      "top_speed_kmh": 315,
      "weight_kg": 1970,
      "dimensions_mm": {"length": 4728, "width": 1984, "height": 1354, "wheelbase": 2700}
    }'::jsonb,
    '2026-01-16T10:00:00Z'
  ),
  (
    '20000000-0000-4000-8000-000000000005',
    'audi-rs-etron-gt',
    '10000000-0000-4000-8000-000000000005',
    'RS e-tron GT',
    'Quattro',
    2024,
    'sedan',
    false,
    646,
    830,
    3.30,
    '{"tr": "800V mimari, çift elektrik motoru ve sessiz yıldırım ivmelenmesi.", "en": "800V architecture, dual electric motors, and silent launch velocity."}'::jsonb,
    '{"tr": "İki vitesli arka şanzıman, elektrikli quattro tork yönlendirme ve alçak ağırlık merkeziyle Audi RS e-tron GT, sürdürülebilir yüksek performansı keskin bir gran turismo gövdesinde sunuyor.", "en": "With a two-speed rear transmission, electric quattro torque vectoring, and a razor-low center of gravity, the Audi RS e-tron GT fuses zero-emission engineering with effortless grand touring pace."}'::jsonb,
    '[{"url": "/images/vehicles/audi-rs-etron-gt.jpg", "label": "Studio Front 3/4", "resolution": "1920x1080"}]'::jsonb,
    null,
    '{
      "engine": {"tr": "Çift Senkron Elektrik Motoru (800V)", "en": "Dual Synchronous Electric Motors (800V)"},
      "displacement_cc": null,
      "transmission": {"tr": "2 İleri Otomatik (Arka Aks)", "en": "2-Speed Automatic (Rear Axle)"},
      "drivetrain": "AWD",
      "fuel_type": "electric",
      "top_speed_kmh": 250,
      "weight_kg": 2347,
      "dimensions_mm": {"length": 4989, "width": 1964, "height": 1396, "wheelbase": 2900}
    }'::jsonb,
    '2026-01-18T10:00:00Z'
  ),
  (
    '20000000-0000-4000-8000-000000000006',
    'nissan-gtr-nismo',
    '10000000-0000-4000-8000-000000000006',
    'GT-R',
    'NISMO (R35)',
    2024,
    'coupe',
    false,
    600,
    652,
    2.70,
    '{"tr": "Takumi ustalarının elinden çıkan VR38DETT ve amansız ATTESA E-TS tutuşu.", "en": "Takumi-built VR38DETT power paired with relentless ATTESA E-TS grip."}'::jsonb,
    '{"tr": "GT3 yarış turboları, karbon seramik frenler ve ön sınırlı kaydırmalı diferansiyel ile donatılan Nissan GT-R NISMO, mekanik dayanıklılık ve kalkış performansının yaşayan efsanesidir.", "en": "Equipped with GT3-spec turbochargers, carbon-ceramic brakes, and a front limited-slip differential, the Nissan GT-R NISMO stands as an icon of mechanical traction and launch performance."}'::jsonb,
    '[{"url": "/images/vehicles/nissan-gtr-nismo.jpg", "label": "Studio Front 3/4", "resolution": "1920x1080"}]'::jsonb,
    null,
    '{
      "engine": {"tr": "3.8L Çift Turbo V6 (VR38DETT Takumi)", "en": "3.8L Twin-Turbo V6 (VR38DETT Takumi)"},
      "displacement_cc": 3799,
      "transmission": {"tr": "6 İleri GR6 Çift Kavrama", "en": "6-Speed GR6 Dual-Clutch"},
      "drivetrain": "AWD",
      "fuel_type": "petrol",
      "top_speed_kmh": 315,
      "weight_kg": 1725,
      "dimensions_mm": {"length": 4690, "width": 1895, "height": 1370, "wheelbase": 2780}
    }'::jsonb,
    '2026-01-20T10:00:00Z'
  )
on conflict (slug) do nothing;
