import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ArrowLeft, ArrowLeftRight, Gauge } from 'lucide-react';
import { i18n, isValidLocale } from '@/i18n/config';
import { getDictionary } from '@/i18n/get-dictionary';
import { vehicleRepository } from '@/lib/repositories';
import { getLocalizedText } from '@/types/vehicle';
import { getEngineCurve } from '@/lib/engineering/dyno';
import { Badge } from '@/components/ui/Badge';
import { VehicleGallery } from '@/components/vehicle/VehicleGallery';
import { TelemetryStrip } from '@/components/vehicle/TelemetryStrip';
import { DynoChart } from '@/components/vehicle/DynoChart';
import { TechnicalSpecsGrid } from '@/components/vehicle/TechnicalSpecsGrid';

export const revalidate = 60;

export async function generateStaticParams() {
  const vehicles = await vehicleRepository.getVehicles();
  return i18n.locales.flatMap((lang) =>
    vehicles.map((vehicle) => ({
      lang,
      slug: vehicle.slug,
    }))
  );
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ lang: string; slug: string }>;
}): Promise<Metadata> {
  const { lang, slug } = await params;
  const locale = isValidLocale(lang) ? lang : i18n.defaultLocale;
  const vehicle = await vehicleRepository.getVehicleBySlug(slug);

  if (!vehicle) {
    return { title: { absolute: 'AutoDriveLab' } };
  }

  return {
    title: `${vehicle.brand.name} ${vehicle.model} ${vehicle.trim} (${vehicle.year})`,
    description: getLocalizedText(vehicle.tagline, locale),
  };
}

export default async function VehicleDetailPage({
  params,
}: {
  params: Promise<{ lang: string; slug: string }>;
}) {
  const { lang, slug } = await params;

  if (!isValidLocale(lang)) {
    notFound();
  }

  const [dict, vehicle] = await Promise.all([
    getDictionary(lang),
    vehicleRepository.getVehicleBySlug(slug),
  ]);

  if (!vehicle) {
    notFound();
  }

  const vehicleTitle = `${vehicle.brand.name} ${vehicle.model} ${vehicle.trim}`;
  const engineCurve = getEngineCurve(vehicle);

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 sm:py-14 lg:px-8">
      {/* Top Action Bar: Back to Catalog & Compare */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          href={`/${lang}/catalog`}
          className="inline-flex items-center gap-2 rounded-md border border-silver/20 bg-anthracite px-4 py-2 font-mono text-xs font-medium tracking-wide text-white transition-colors hover:border-silver/40 hover:bg-anthracite/80"
        >
          <ArrowLeft className="h-4 w-4 text-silver" />
          {dict.detail.backToCatalog}
        </Link>

        <div className="flex flex-wrap items-center gap-2.5">
          <Link
            href={`/${lang}/simulator/acceleration?vehicle=${vehicle.slug}`}
            className="inline-flex items-center gap-2 rounded-md border border-silver/20 bg-anthracite px-4 py-2 font-mono text-xs font-medium tracking-wide text-white transition-colors hover:border-silver/40 hover:bg-anthracite/80"
          >
            <Gauge className="h-3.5 w-3.5 text-silver" />
            {dict.detail.simulateVehicle}
          </Link>

          <Link
            href={`/${lang}/compare?a=${vehicle.slug}`}
            className="inline-flex items-center gap-2 rounded-md border border-racing bg-racing px-4 py-2 font-mono text-xs font-medium tracking-wide text-white shadow-[0_0_20px_rgba(220,38,38,0.22)] transition-colors hover:bg-racing-hover"
          >
            <ArrowLeftRight className="h-3.5 w-3.5" />
            {dict.detail.compareVehicle}
          </Link>
        </div>
      </div>

      {/* Top Gallery & Summary */}
      <div className="mt-8 grid grid-cols-1 items-start gap-8 lg:grid-cols-12">
        <div className="lg:col-span-7">
          <VehicleGallery
            vehicle={vehicle}
            vehicleId={vehicle.id}
            vehicleSlug={vehicle.slug}
            vehicleTitle={vehicleTitle}
            gallery={vehicle.gallery}
            model3dUrl={vehicle.model3dUrl}
            dict={dict.detail.gallery}
          />
        </div>

        <div className="flex flex-col justify-between rounded-xl border border-silver/15 bg-anthracite p-6 sm:p-8 lg:col-span-5">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <Badge>{vehicle.year}</Badge>
              <Badge>{vehicle.specs.drivetrain}</Badge>
              <Badge>{dict.detail.fuelTypes[vehicle.specs.fuel_type]}</Badge>
            </div>

            <Link
              href={`/${lang}/brands/${vehicle.brand.slug}`}
              className="mt-5 inline-block font-mono text-xs font-medium uppercase tracking-[0.2em] text-silver transition-colors hover:text-white"
            >
              {vehicle.brand.name}
            </Link>
            <h1 className="mt-1.5 text-3xl font-semibold tracking-tight text-white sm:text-4xl">
              {vehicle.model}{' '}
              <span className="font-normal text-silver">{vehicle.trim}</span>
            </h1>

            <p className="mt-4 text-sm font-medium text-white/90">
              {getLocalizedText(vehicle.tagline, lang)}
            </p>

            <div className="mt-6 border-t border-silver/15 pt-5">
              <p className="font-mono text-[11px] uppercase tracking-[0.18em] text-silver">
                {dict.detail.overview}
              </p>
              <p className="mt-2.5 text-sm leading-relaxed text-silver">
                {getLocalizedText(vehicle.description, lang)}
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Telemetry Strip */}
      <div className="mt-8">
        <TelemetryStrip
          vehicle={vehicle}
          dict={dict.detail}
          cardDict={dict.card}
        />
      </div>

      {/* Interactive Dyno Curve */}
      <div className="mt-10">
        <DynoChart
          curve={engineCurve}
          locale={lang}
          dict={dict.detail.dyno}
        />
      </div>

      {/* Full Technical Specs */}
      <div className="mt-12">
        <TechnicalSpecsGrid
          vehicle={vehicle}
          locale={lang}
          dict={dict.detail}
        />
      </div>
    </div>
  );
}
