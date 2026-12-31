import { notFound } from 'next/navigation';
import { isValidLocale } from '@/i18n/config';
import { getDictionary } from '@/i18n/get-dictionary';
import { vehicleRepository } from '@/lib/repositories';
import { HeroSection } from '@/components/home/HeroSection';
import { FeaturedVehicles } from '@/components/home/FeaturedVehicles';

export const revalidate = 60;

export default async function HomePage({
  params,
}: {
  params: Promise<{ lang: string }>;
}) {
  const { lang } = await params;

  if (!isValidLocale(lang)) {
    notFound();
  }

  const [dict, featuredVehicles, allVehicles, brands] = await Promise.all([
    getDictionary(lang),
    vehicleRepository.getFeaturedVehicles(),
    vehicleRepository.getVehicles(),
    vehicleRepository.getBrands(),
  ]);

  const fastestZeroToHundred = allVehicles.reduce(
    (min, v) => (v.zero_to_hundred_sec < min ? v.zero_to_hundred_sec : min),
    allVehicles[0]?.zero_to_hundred_sec ?? 0
  );

  return (
    <>
      <HeroSection
        locale={lang}
        dict={dict.hero}
        stats={{
          vehicleCount: allVehicles.length,
          brandCount: brands.length,
          fastestZeroToHundred,
        }}
        secondsUnit={dict.card.seconds}
      />

      <FeaturedVehicles
        vehicles={featuredVehicles}
        locale={lang}
        dict={dict.featured}
        cardDict={dict.card}
      />
    </>
  );
}
