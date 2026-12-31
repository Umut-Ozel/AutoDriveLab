import Image from 'next/image';
import { ArrowRight, ChevronDown } from 'lucide-react';
import type { Locale } from '@/i18n/config';
import type { Dictionary } from '@/i18n/get-dictionary';
import { Button } from '@/components/ui/Button';

interface HeroSectionProps {
  locale: Locale;
  dict: Dictionary['hero'];
  stats: {
    vehicleCount: number;
    brandCount: number;
    fastestZeroToHundred: number;
  };
  secondsUnit: string;
}

export function HeroSection({
  locale,
  dict,
  stats,
  secondsUnit,
}: HeroSectionProps) {
  return (
    <section className="relative overflow-hidden border-b border-silver/15 bg-carbon bg-cockpit-grid">
      {/* Subtle radial depth behind studio car */}
      <div
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_70%_50%,rgba(24,24,27,0.85),rgba(11,11,13,0.96)_70%)]"
        aria-hidden="true"
      />

      <div className="relative mx-auto grid max-w-7xl grid-cols-1 items-center gap-12 px-4 py-16 sm:px-6 sm:py-24 lg:grid-cols-12 lg:gap-10 lg:px-8 lg:py-28">
        {/* Left: Copy & Primary Action */}
        <div className="lg:col-span-6">
          <div className="inline-flex items-center gap-2 rounded-full border border-silver/20 bg-anthracite/80 px-3.5 py-1">
            <span className="h-1.5 w-1.5 rounded-full bg-racing" />
            <span className="font-mono text-[11px] font-medium uppercase tracking-[0.2em] text-silver">
              {dict.eyebrow}
            </span>
          </div>

          <h1 className="mt-6 text-3xl font-semibold tracking-tight text-white sm:text-5xl lg:text-6xl lg:leading-[1.08]">
            {dict.titleLine1}
            <span className="block text-silver">{dict.titleLine2}</span>
          </h1>

          <p className="mt-6 max-w-xl text-base leading-relaxed text-silver sm:text-lg">
            {dict.subtitle}
          </p>

          <div className="mt-8 flex flex-wrap items-center gap-3.5">
            <Button href={`/${locale}/catalog`} variant="primary">
              {dict.primaryCta}
              <ArrowRight className="h-4 w-4" />
            </Button>

            <Button href="#featured" variant="secondary">
              {dict.secondaryCta}
              <ChevronDown className="h-4 w-4" />
            </Button>
          </div>

          {/* Cockpit Telemetry Counters */}
          <div className="mt-10 grid max-w-md grid-cols-3 divide-x divide-silver/15 border-t border-silver/15 pt-6 sm:mt-12">
            <div className="pr-3 sm:pr-4">
              <p className="telemetry-num font-mono text-xl font-semibold text-white sm:text-2xl">
                {String(stats.vehicleCount).padStart(2, '0')}
              </p>
              <p className="mt-1 text-[11px] text-silver sm:text-xs">{dict.stats.vehicles}</p>
            </div>

            <div className="px-3 sm:px-4">
              <p className="telemetry-num font-mono text-xl font-semibold text-white sm:text-2xl">
                {String(stats.brandCount).padStart(2, '0')}
              </p>
              <p className="mt-1 text-[11px] text-silver sm:text-xs">{dict.stats.brands}</p>
            </div>

            <div className="pl-3 sm:pl-4">
              <p className="telemetry-num font-mono text-xl font-semibold text-white sm:text-2xl">
                {stats.fastestZeroToHundred.toFixed(1)}
                <span className="ml-0.5 text-xs font-normal text-silver sm:text-sm">
                  {secondsUnit}
                </span>
              </p>
              <p className="mt-1 text-[11px] text-silver sm:text-xs">{dict.stats.fastest}</p>
            </div>
          </div>
        </div>

        {/* Right: Studio Hero Frame */}
        <div className="lg:col-span-6">
          <div className="relative overflow-hidden rounded-xl border border-silver/15 bg-anthracite shadow-2xl">
            <div className="relative aspect-[16/10] w-full">
              <Image
                src="/images/vehicles/porsche-911-gt3.jpg"
                alt="Porsche 911 GT3 (992)"
                fill
                priority
                sizes="(max-width: 1024px) 100vw, 50vw"
                className="object-cover"
              />
              <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-carbon/90 via-transparent to-transparent" />
            </div>

            <div className="flex items-center justify-between border-t border-silver/15 bg-anthracite/95 px-5 py-3.5">
              <div>
                <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-silver">
                  PORSCHE
                </p>
                <p className="text-sm font-semibold text-white">
                  911 GT3 (992)
                </p>
              </div>
              <div className="flex items-center gap-4 font-mono text-xs text-silver">
                <span className="telemetry-num text-white">510 HP</span>
                <span className="h-3 w-px bg-silver/20" />
                <span className="telemetry-num text-white">3.4{secondsUnit}</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
