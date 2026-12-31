'use client';

import { useEffect, useMemo, useState } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { ArrowLeftRight, ChevronDown } from 'lucide-react';
import type { Locale } from '@/i18n/config';
import type { Dictionary } from '@/i18n/get-dictionary';
import { getEngineCurve } from '@/lib/engineering/dyno';
import { runAccelerationSimulation } from '@/lib/engineering/simulation';
import type { VehicleWithBrand } from '@/types/vehicle';
import { DragStripModule } from '@/components/compare/simulation-lab/DragStripModule';

interface DragSimulatorClientProps {
  vehicles: VehicleWithBrand[];
  initialSlugA: string;
  initialSlugB: string;
  locale: Locale;
  compareDict: Dictionary['compare'];
}

export function DragSimulatorClient({
  vehicles,
  initialSlugA,
  initialSlugB,
  locale,
  compareDict,
}: DragSimulatorClientProps) {
  const router = useRouter();
  const pathname = usePathname();

  const [slugA, setSlugA] = useState(initialSlugA);
  const [slugB, setSlugB] = useState(initialSlugB);

  useEffect(() => {
    setSlugA(initialSlugA);
    setSlugB(initialSlugB);
  }, [initialSlugA, initialSlugB]);

  const vehicleMap = useMemo(
    () => new Map(vehicles.map((v) => [v.slug, v])),
    [vehicles]
  );

  const vehicleA = vehicleMap.get(slugA) ?? vehicles[0];
  const vehicleB = vehicleMap.get(slugB) ?? vehicles[1] ?? vehicles[0];

  const syncUrl = (nextA: string, nextB: string) => {
    const params = new URLSearchParams();
    params.set('a', nextA);
    params.set('b', nextB);
    router.replace(`${pathname}?${params.toString()}`, { scroll: false });
  };

  const handleChangeA = (nextSlug: string) => {
    setSlugA(nextSlug);
    syncUrl(nextSlug, slugB);
  };

  const handleChangeB = (nextSlug: string) => {
    setSlugB(nextSlug);
    syncUrl(slugA, nextSlug);
  };

  const handleSwap = () => {
    const nextA = vehicleB.slug;
    const nextB = vehicleA.slug;
    setSlugA(nextA);
    setSlugB(nextB);
    syncUrl(nextA, nextB);
  };

  const simA = useMemo(
    () => runAccelerationSimulation(vehicleA, { maxTimeSec: 36 }),
    [vehicleA]
  );
  const simB = useMemo(
    () => runAccelerationSimulation(vehicleB, { maxTimeSec: 36 }),
    [vehicleB]
  );
  const curveA = useMemo(() => getEngineCurve(vehicleA), [vehicleA]);
  const curveB = useMemo(() => getEngineCurve(vehicleB), [vehicleB]);

  return (
    <div className="flex flex-col gap-4 lg:h-full lg:min-h-0 lg:gap-3">
      {/* Slim Single-Row Vehicle A / Swap / Vehicle B Selector Strip */}
      <div className="grid shrink-0 grid-cols-1 items-center gap-2.5 rounded-xl border border-silver/15 bg-anthracite px-3.5 py-2.5 md:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] md:gap-3">
        {/* Vehicle A */}
        <div className="flex min-w-0 items-center gap-2.5">
          <label
            htmlFor="drag-vehicle-a"
            className="inline-flex shrink-0 items-center gap-1.5 font-mono text-[10px] font-semibold uppercase tracking-[0.16em] text-silver"
          >
            <span className="h-2 w-2 rounded-full bg-racing" />
            <span className="hidden sm:inline">{compareDict.vehicleA}</span>
            <span className="sm:hidden">A</span>
          </label>
          <div className="relative min-w-0 flex-1">
            <select
              id="drag-vehicle-a"
              value={vehicleA.slug}
              onChange={(e) => handleChangeA(e.target.value)}
              className="min-h-[36px] w-full appearance-none rounded-md border border-silver/20 bg-carbon py-1.5 pl-3 pr-8 text-xs font-medium text-white transition-colors focus:border-racing focus:outline-none sm:text-sm"
            >
              {vehicles.map((item) => (
                <option
                  key={item.id}
                  value={item.slug}
                  className="bg-carbon text-white"
                >
                  {item.brand.name} {item.model} {item.trim} ({item.year})
                </option>
              ))}
            </select>
            <ChevronDown
              className="pointer-events-none absolute right-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-silver"
              aria-hidden="true"
            />
          </div>
        </div>

        {/* Swap Button */}
        <div className="flex justify-center">
          <button
            type="button"
            onClick={handleSwap}
            aria-label={compareDict.swap}
            title={compareDict.swap}
            className="inline-flex h-9 items-center gap-2 rounded-md border border-racing bg-racing px-3 font-mono text-xs font-medium text-white shadow-[0_0_16px_rgba(220,38,38,0.22)] transition-transform duration-200 hover:bg-racing-hover active:scale-95 motion-reduce:transition-none md:w-9 md:justify-center md:rounded-full md:px-0"
          >
            <ArrowLeftRight className="h-3.5 w-3.5 shrink-0" />
            <span className="md:hidden">{compareDict.swap}</span>
          </button>
        </div>

        {/* Vehicle B */}
        <div className="flex min-w-0 items-center gap-2.5">
          <label
            htmlFor="drag-vehicle-b"
            className="inline-flex shrink-0 items-center gap-1.5 font-mono text-[10px] font-semibold uppercase tracking-[0.16em] text-silver"
          >
            <span className="h-2 w-2 rounded-full bg-sky-400" />
            <span className="hidden sm:inline">{compareDict.vehicleB}</span>
            <span className="sm:hidden">B</span>
          </label>
          <div className="relative min-w-0 flex-1">
            <select
              id="drag-vehicle-b"
              value={vehicleB.slug}
              onChange={(e) => handleChangeB(e.target.value)}
              className="min-h-[36px] w-full appearance-none rounded-md border border-silver/20 bg-carbon py-1.5 pl-3 pr-8 text-xs font-medium text-white transition-colors focus:border-sky-400 focus:outline-none sm:text-sm"
            >
              {vehicles.map((item) => (
                <option
                  key={item.id}
                  value={item.slug}
                  className="bg-carbon text-white"
                >
                  {item.brand.name} {item.model} {item.trim} ({item.year})
                </option>
              ))}
            </select>
            <ChevronDown
              className="pointer-events-none absolute right-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-silver"
              aria-hidden="true"
            />
          </div>
        </div>
      </div>

      {/* Shared Drag Strip Module in Compact Cockpit Mode */}
      <div className="rounded-xl border border-silver/15 bg-anthracite p-3.5 sm:p-4 lg:flex lg:min-h-0 lg:flex-1 lg:flex-col">
        <DragStripModule
          vehicleA={vehicleA}
          vehicleB={vehicleB}
          simA={simA}
          simB={simB}
          curveA={curveA}
          curveB={curveB}
          locale={locale}
          dict={compareDict}
          compact
        />
      </div>
    </div>
  );
}
