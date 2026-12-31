import type { MetadataRoute } from 'next';
import { i18n } from '@/i18n/config';
import { vehicleRepository } from '@/lib/repositories';
import { SIMULATION_REGISTRY } from '@/lib/simulations';

export const revalidate = 3600;

const SITE_URL =
  process.env.NEXT_PUBLIC_SITE_URL?.replace(/\/+$/, '') ||
  'https://autodrivelab.vercel.app';

function buildLocalizedEntries(
  pathSuffix: string,
  options: {
    lastModified?: Date;
    changeFrequency?: MetadataRoute.Sitemap[number]['changeFrequency'];
    priority?: number;
  } = {}
): MetadataRoute.Sitemap {
  const normalized = pathSuffix === '/' ? '' : pathSuffix;
  const alternates = {
    languages: Object.fromEntries(
      i18n.locales.map((locale) => [
        locale,
        `${SITE_URL}/${locale}${normalized}`,
      ])
    ),
  };

  return i18n.locales.map((locale) => ({
    url: `${SITE_URL}/${locale}${normalized}`,
    lastModified: options.lastModified ?? new Date(),
    changeFrequency: options.changeFrequency,
    priority: options.priority,
    alternates,
  }));
}

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const now = new Date();
  const entries: MetadataRoute.Sitemap = [];

  // 1. Static core routes (TR & EN)
  entries.push(
    ...buildLocalizedEntries('/', {
      lastModified: now,
      changeFrequency: 'weekly',
      priority: 1.0,
    }),
    ...buildLocalizedEntries('/catalog', {
      lastModified: now,
      changeFrequency: 'daily',
      priority: 0.9,
    }),
    ...buildLocalizedEntries('/brands', {
      lastModified: now,
      changeFrequency: 'weekly',
      priority: 0.8,
    }),
    ...buildLocalizedEntries('/compare', {
      lastModified: now,
      changeFrequency: 'weekly',
      priority: 0.8,
    }),
    ...buildLocalizedEntries('/simulator', {
      lastModified: now,
      changeFrequency: 'weekly',
      priority: 0.85,
    })
  );

  // 2. Active simulation routes from central registry (TR & EN)
  for (const sim of SIMULATION_REGISTRY) {
    if (sim.status !== 'active') continue;
    entries.push(
      ...buildLocalizedEntries(sim.href, {
        lastModified: now,
        changeFrequency: 'weekly',
        priority: 0.8,
      })
    );
  }

  // 3. Dynamic vehicles & brands from Supabase (graceful fallback on error)
  try {
    const [vehicles, brands] = await Promise.all([
      vehicleRepository.getVehicles(),
      vehicleRepository.getBrands(),
    ]);

    for (const vehicle of vehicles) {
      const updated = vehicle.created_at ? new Date(vehicle.created_at) : now;
      entries.push(
        ...buildLocalizedEntries(`/catalog/${vehicle.slug}`, {
          lastModified: Number.isNaN(updated.getTime()) ? now : updated,
          changeFrequency: 'weekly',
          priority: 0.85,
        })
      );
    }

    for (const brand of brands) {
      entries.push(
        ...buildLocalizedEntries(`/brands/${brand.slug}`, {
          lastModified: now,
          changeFrequency: 'weekly',
          priority: 0.75,
        })
      );
    }
  } catch (err) {
    console.warn(
      '[sitemap] Failed to fetch dynamic vehicles/brands; continuing with static routes:',
      err instanceof Error ? err.message : err
    );
  }

  return entries;
}
