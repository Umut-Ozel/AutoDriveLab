import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { i18n, isValidLocale } from '@/i18n/config';
import { getDictionary } from '@/i18n/get-dictionary';
import { vehicleRepository } from '@/lib/repositories';
import { BrakingClient } from '@/components/simulator/BrakingClient';

export const dynamic = 'force-dynamic';

export async function generateMetadata({
  params,
}: {
  params: Promise<{ lang: string }>;
}): Promise<Metadata> {
  const { lang } = await params;
  const locale = isValidLocale(lang) ? lang : i18n.defaultLocale;
  const dict = await getDictionary(locale);

  return {
    title: dict.simulator.braking.title,
    description: dict.simulator.braking.subtitle,
  };
}

function getQueryParam(
  value: string | string[] | undefined
): string | undefined {
  if (Array.isArray(value)) return value[0];
  return value;
}

export default async function BrakingSimulatorPage({
  params,
  searchParams,
}: {
  params: Promise<{ lang: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { lang } = await params;

  if (!isValidLocale(lang)) {
    notFound();
  }

  const [dict, vehicles, resolvedSearchParams] = await Promise.all([
    getDictionary(lang),
    vehicleRepository.getVehicles(),
    searchParams,
  ]);

  if (vehicles.length === 0) {
    notFound();
  }

  const requestedSlug = getQueryParam(resolvedSearchParams.vehicle);
  const validSlugs = new Set(vehicles.map((v) => v.slug));
  const defaultVehicle = vehicles.find((v) => v.is_featured) ?? vehicles[0];

  const initialSlug =
    requestedSlug && (validSlugs.has(requestedSlug) || requestedSlug.startsWith('custom-'))
      ? requestedSlug
      : defaultVehicle.slug;

  const initialShareParams = {
    cv: getQueryParam(resolvedSearchParams.cv),
    spd: getQueryParam(resolvedSearchParams.spd),
    mu: getQueryParam(resolvedSearchParams.mu),
    bt: getQueryParam(resolvedSearchParams.bt),
    stops: getQueryParam(resolvedSearchParams.stops),
    react: getQueryParam(resolvedSearchParams.react),
  };

  return (
    <div className="mx-auto w-full max-w-[1600px] px-4 py-6 sm:px-6 lg:flex lg:h-[calc(100dvh-65px)] lg:flex-col lg:overflow-hidden lg:py-3">
      <BrakingClient
        vehicles={vehicles}
        initialSlug={initialSlug}
        initialShareParams={initialShareParams}
        locale={lang}
        dict={dict.simulator}
      />
    </div>
  );
}
