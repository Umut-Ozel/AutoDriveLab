import { notFound } from 'next/navigation';
import { isValidLocale } from '@/i18n/config';
import { getDictionary } from '@/i18n/get-dictionary';
import { vehicleRepository } from '@/lib/repositories';
import type { VehicleWithBrand } from '@/types/vehicle';
import { HeroSection } from '@/components/home/HeroSection';
import { SimulatorsShowcase } from '@/components/home/SimulatorsShowcase';
import { QuickScenarios } from '@/components/home/QuickScenarios';
import { EngineeringStackStrip } from '@/components/home/EngineeringStackStrip';
import { FeaturedVehicles } from '@/components/home/FeaturedVehicles';

export const revalidate = 60;

function pickVehicles(
  allVehicles: VehicleWithBrand[],
  preferredSlugs: string[],
  count: number
): VehicleWithBrand[] {
  const bySlug = new Map(allVehicles.map((v) => [v.slug, v]));
  const picked: VehicleWithBrand[] = [];
  const seen = new Set<string>();

  for (const slug of preferredSlugs) {
    const found = bySlug.get(slug);
    if (found && !seen.has(found.slug)) {
      picked.push(found);
      seen.add(found.slug);
    }
  }

  for (const v of allVehicles) {
    if (picked.length >= count) break;
    if (!seen.has(v.slug)) {
      picked.push(v);
      seen.add(v.slug);
    }
  }

  return picked.slice(0, count);
}

export default async function HomePage({
  params,
}: {
  params: Promise<{ lang: string }>;
}) {
  const { lang } = await params;

  if (!isValidLocale(lang)) {
    notFound();
  }

  const [dict, featuredVehicles, allVehicles] = await Promise.all([
    getDictionary(lang),
    vehicleRepository.getFeaturedVehicles(),
    vehicleRepository.getVehicles(),
  ]);

  const showcaseVehicles = pickVehicles(
    allVehicles,
    ['porsche-911-gt3-992', 'ferrari-296-gtb', 'aston-martin-db12'],
    3
  );

  const bySlug = new Map(allVehicles.map((v) => [v.slug, v]));
  const dragA = bySlug.get('ferrari-296-gtb') ?? allVehicles[0];
  const dragB =
    bySlug.get('porsche-911-gt3-992') ??
    allVehicles.find((v) => v.slug !== dragA?.slug) ??
    allVehicles[0];
  const brakeCar =
    bySlug.get('aston-martin-db12') ??
    bySlug.get('audi-rs6-avant-performance-c8') ??
    allVehicles[0];
  const aeroCar = bySlug.get('porsche-911-gt3-992') ?? allVehicles[0];

  const previewPool = [...featuredVehicles, ...allVehicles];
  const previewSeen = new Set<string>();
  const previewFour: VehicleWithBrand[] = [];
  for (const v of previewPool) {
    if (previewFour.length >= 4) break;
    if (!previewSeen.has(v.slug)) {
      previewFour.push(v);
      previewSeen.add(v.slug);
    }
  }

  return (
    <>
      <HeroSection
        locale={lang}
        dict={dict.hero}
        showcaseVehicles={showcaseVehicles}
        aeroViewsDict={dict.simulator.aero.views}
        units={dict.simulator.units}
      />

      <SimulatorsShowcase locale={lang} dict={dict.home.simulators} />

      <QuickScenarios
        locale={lang}
        dict={dict.home.scenarios}
        dragPairLabel={`${dragA.model} vs ${dragB.model}`}
        dragHref={`/${lang}/simulator/drag?a=${dragA.slug}&b=${dragB.slug}`}
        brakeVehicleLabel={`${brakeCar.brand.name} ${brakeCar.model}`}
        brakeHref={`/${lang}/simulator/braking?vehicle=${brakeCar.slug}&spd=300&stops=5&bt=steel`}
        aeroVehicleLabel={`${aeroCar.brand.name} ${aeroCar.model}`}
        aeroHref={`/${lang}/simulator/aero?vehicle=${aeroCar.slug}&spd=vmax&wind=40`}
      />

      <EngineeringStackStrip dict={dict.home.engineering} />

      <FeaturedVehicles
        vehicles={previewFour}
        locale={lang}
        dict={dict.featured}
        cardDict={dict.card}
        units={dict.simulator.units}
      />
    </>
  );
}
