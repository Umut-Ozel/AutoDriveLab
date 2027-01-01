import { ArrowRight, Plus } from 'lucide-react';
import type { Locale } from '@/i18n/config';
import type { Dictionary } from '@/i18n/get-dictionary';
import type { VehicleWithBrand } from '@/types/vehicle';
import { Button } from '@/components/ui/Button';
import { HeroTelemetryShowcase } from './HeroTelemetryShowcase';

interface HeroSectionProps {
  locale: Locale;
  dict: Dictionary['hero'];
  showcaseVehicles: VehicleWithBrand[];
  aeroViewsDict: Dictionary['simulator']['aero']['views'];
  units: Dictionary['simulator']['units'];
}

export function HeroSection({
  locale,
  dict,
  showcaseVehicles,
  aeroViewsDict,
  units,
}: HeroSectionProps) {
  return (
    <section className="relative overflow-hidden border-b border-silver/15 bg-carbon bg-cockpit-grid">
      <div
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_72%_45%,rgba(220,38,38,0.10),rgba(11,11,13,0.95)_62%)]"
        aria-hidden="true"
      />

      <div className="relative mx-auto grid max-w-7xl grid-cols-1 items-center gap-8 px-4 py-12 sm:px-6 sm:py-16 lg:grid-cols-[minmax(0,1.02fr)_minmax(0,1fr)] lg:gap-10 lg:px-8 lg:py-20">
        {/* Left: Engineering Value Proposition & Primary Actions */}
        <div>
          <div className="inline-flex items-center gap-2 rounded-full border border-silver/20 bg-anthracite/85 px-3.5 py-1">
            <span className="h-1.5 w-1.5 rounded-full bg-racing" />
            <span className="font-mono text-[10.5px] font-medium uppercase tracking-[0.18em] text-silver">
              {dict.eyebrow}
            </span>
          </div>

          <h1 className="mt-5 text-3xl font-semibold tracking-tight text-white sm:text-5xl lg:text-[54px] lg:leading-[1.06]">
            {dict.titleLine1}
            <span className="block text-silver">{dict.titleLine2}</span>
          </h1>

          <p className="mt-5 max-w-xl text-sm leading-relaxed text-silver sm:text-base">
            {dict.subtitle}
          </p>

          <div className="mt-7 flex flex-wrap items-center gap-3">
            <Button href={`/${locale}/simulator`} variant="primary">
              {dict.primaryCta}
              <ArrowRight className="h-4 w-4" />
            </Button>

            <Button
              href={`/${locale}/simulator/acceleration?custom=1`}
              variant="secondary"
            >
              <Plus className="h-4 w-4 text-racing" />
              {dict.secondaryCta.replace(/^\+\s*/, '')}
            </Button>
          </div>
        </div>

        {/* Right: Interactive Live 3D Telemetry Showcase Card */}
        <div className="min-w-0">
          {showcaseVehicles.length > 0 && (
            <HeroTelemetryShowcase
              vehicles={showcaseVehicles}
              locale={locale}
              dict={dict.showcase}
              aeroViewsDict={aeroViewsDict}
              units={units}
            />
          )}
        </div>
      </div>
    </section>
  );
}
