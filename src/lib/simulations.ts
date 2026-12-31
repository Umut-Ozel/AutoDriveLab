import type { Locale } from '@/i18n/config';
import type { LocalizedText } from '@/types/vehicle';

export type SimulationStatus = 'active' | 'coming_soon';
export type SimulationIconKey = 'gauge' | 'flag' | 'disc' | 'wind';

export interface SimulationRegistryItem {
  id: 'acceleration' | 'drag' | 'braking' | 'aero';
  slug: string;
  /** Route path relative to `/${locale}` */
  href: string;
  title: LocalizedText;
  shortDescription: LocalizedText;
  tag: LocalizedText;
  icon: SimulationIconKey;
  status: SimulationStatus;
}

/**
 * Single source of truth for all AutoDriveLab simulation modules.
 * Consumed by both the Navbar dropdown and the `/simulator` Hub page.
 */
export const SIMULATION_REGISTRY: readonly SimulationRegistryItem[] = [
  {
    id: 'acceleration',
    slug: 'acceleration',
    href: '/simulator/acceleration',
    title: {
      tr: 'Vites Oranı & Hızlanma',
      en: 'Gear Ratio & Acceleration',
    },
    shortDescription: {
      tr: 'Gerçek tork eğrisi, şanzıman oranları, ağırlık ve Cd ayarlarıyla 0–25 sn hızlanma telemetrisi.',
      en: '0–25 s longitudinal acceleration telemetry with torque curve, gearbox, ballast, and Cd sandbox.',
    },
    tag: {
      tr: 'Aktarma & Dinamik',
      en: 'Drivetrain & Dynamics',
    },
    icon: 'gauge',
    status: 'active',
  },
  {
    id: 'drag',
    slug: 'drag',
    href: '/simulator/drag',
    title: {
      tr: 'Drag Pisti',
      en: 'Drag Strip',
    },
    shortDescription: {
      tr: 'İki aracı gerçek fizik motoruyla 400m veya 1000m pistte canlı yarıştır ve çıkış hızlarını kıyasla.',
      en: 'Race two vehicles head-to-head over 400m or 1000m with real-time physics telemetry and trap speeds.',
    },
    tag: {
      tr: 'Canlı 1v1 Yarış',
      en: 'Live 1v1 Run',
    },
    icon: 'flag',
    status: 'active',
  },
  {
    id: 'braking',
    slug: 'braking',
    href: '/simulator/braking',
    title: {
      tr: 'Frenleme & Durma Mesafesi',
      en: 'Braking & Stopping Distance',
    },
    shortDescription: {
      tr: '100–0 ve 200–0 km/h durma mesafesi, lastik tutuşu ve ağırlık transferi analizi.',
      en: '100–0 and 200–0 km/h stopping distance, tire grip, and weight transfer modeling.',
    },
    tag: {
      tr: 'Şasi & Fren',
      en: 'Chassis & Brakes',
    },
    icon: 'disc',
    status: 'coming_soon',
  },
  {
    id: 'aero',
    slug: 'aero',
    href: '/simulator/aero',
    title: {
      tr: 'Aero & Son Hız',
      en: 'Aero & Top Speed',
    },
    shortDescription: {
      tr: 'Hava direnci, yere basma kuvveti (downforce) ve yüksek hız güç gereksinimi simülasyonu.',
      en: 'Aerodynamic drag, downforce balance, and high-speed power demand modeling.',
    },
    tag: {
      tr: 'Aerodinamik',
      en: 'Aerodynamics',
    },
    icon: 'wind',
    status: 'coming_soon',
  },
] as const;

export function getSimulationHref(
  item: SimulationRegistryItem,
  locale: Locale
): string {
  return `/${locale}${item.href}`;
}
