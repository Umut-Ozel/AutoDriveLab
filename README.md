# oto-proje

Next.js (App Router), TypeScript ve Tailwind CSS ile geliştirilmiş çok dilli (`TR` / `EN`) otomotiv performans platformu (MVP).

## Kurulum ve Çalıştırma

```bash
npm install
npm run dev
```

Tarayıcıda `http://localhost:3000` adresine gittiğinizde otomatik olarak `/tr` rotasına yönlendirilirsiniz.

## Tasarım Paleti (Kokpit Dark Mode)

- **Karbon Siyahı (`#0B0B0D`)**: Ana arka plan
- **Antrasit Gri (`#18181B`)**: Kartlar ve paneller
- **Metalik Gümüş (`#A1A1AA`)**: İkincil metinler ve çizgiler
- **Yarış Kırmızısı (`#DC2626`)**: Ana aksiyon butonları ve aktif durumlar

## Supabase Geçiş Notu

Tüm veri erişimi `src/lib/repositories/vehicle-repository.ts` arayüzü üzerinden yapılır. İleride Supabase entegrasyonu için:
1. `brands` ve `vehicles` tablolarını `src/types/vehicle.ts` şemasına uygun oluşturun.
2. `src/lib/repositories/supabase-vehicle-repository.ts` dosyasını yazın.
3. `src/lib/repositories/index.ts` içindeki export'u `SupabaseVehicleRepository` olarak değiştirin.
