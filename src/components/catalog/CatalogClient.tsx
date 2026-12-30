'use client';

import { useMemo, useState } from 'react';
import { Search, X } from 'lucide-react';
import type { Locale } from '@/i18n/config';
import type { Dictionary } from '@/i18n/get-dictionary';
import type { Brand, VehicleWithBrand } from '@/types/vehicle';
import { VehicleCard } from './VehicleCard';
import { Button } from '@/components/ui/Button';

interface CatalogClientProps {
  vehicles: VehicleWithBrand[];
  brands: Brand[];
  locale: Locale;
  dict: Dictionary['catalog'];
  cardDict: Dictionary['card'];
}

export function CatalogClient({
  vehicles,
  brands,
  locale,
  dict,
  cardDict,
}: CatalogClientProps) {
  const [selectedBrand, setSelectedBrand] = useState<string>('all');
  const [query, setQuery] = useState<string>('');

  const filteredVehicles = useMemo(() => {
    const normalizedQuery = query.trim().toLowerCase();

    return vehicles.filter((vehicle) => {
      const matchesBrand =
        selectedBrand === 'all' || vehicle.brand.slug === selectedBrand;

      if (!matchesBrand) return false;
      if (!normalizedQuery) return true;

      const searchable = [
        vehicle.brand.name,
        vehicle.model,
        vehicle.trim,
        String(vehicle.year),
        vehicle.specs.engine.tr,
        vehicle.specs.engine.en,
        vehicle.body_type,
      ]
        .join(' ')
        .toLowerCase();

      return searchable.includes(normalizedQuery);
    });
  }, [vehicles, selectedBrand, query]);

  const handleReset = () => {
    setSelectedBrand('all');
    setQuery('');
  };

  return (
    <div className="space-y-8">
      {/* Filter & Search Control Panel */}
      <div className="rounded-lg border border-silver/15 bg-anthracite p-4 sm:p-5">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          {/* Search Input */}
          <div className="relative flex-1 lg:max-w-md">
            <Search
              className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-silver"
              aria-hidden="true"
            />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={dict.searchPlaceholder}
              className="min-h-[44px] w-full rounded-md border border-silver/20 bg-carbon py-2.5 pl-10 pr-9 text-sm text-white placeholder:text-silver/70 transition-colors focus:border-silver/50 focus:outline-none"
            />
            {query && (
              <button
                type="button"
                onClick={() => setQuery('')}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded p-1 text-silver transition-colors hover:text-white"
                aria-label="Clear search"
              >
                <X className="h-4 w-4" />
              </button>
            )}
          </div>

          {/* Results Count */}
          <p className="font-mono text-xs text-silver">
            <span className="telemetry-num font-semibold text-white">
              {filteredVehicles.length}
            </span>{' '}
            {dict.resultsCount}
          </p>
        </div>

        {/* Brand Filter Pills */}
        <div
          className="mt-4 flex flex-wrap items-center gap-2 border-t border-silver/15 pt-4"
          role="group"
          aria-label="Brand filters"
        >
          <button
            type="button"
            onClick={() => setSelectedBrand('all')}
            className={`min-h-[38px] rounded-md px-3.5 py-2 font-mono text-xs font-medium tracking-wide transition-colors ${
              selectedBrand === 'all'
                ? 'bg-racing text-white'
                : 'border border-silver/20 bg-carbon text-silver hover:border-silver/40 hover:text-white'
            }`}
          >
            {dict.allBrands}
          </button>

          {brands.map((brand) => {
            const isActive = selectedBrand === brand.slug;
            return (
              <button
                key={brand.id}
                type="button"
                onClick={() => setSelectedBrand(brand.slug)}
                className={`min-h-[38px] rounded-md px-3.5 py-2 font-mono text-xs font-medium tracking-wide transition-colors ${
                  isActive
                    ? 'bg-racing text-white'
                    : 'border border-silver/20 bg-carbon text-silver hover:border-silver/40 hover:text-white'
                }`}
              >
                {brand.name}
              </button>
            );
          })}
        </div>
      </div>

      {/* Results Grid or Empty State */}
      {filteredVehicles.length > 0 ? (
        <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
          {filteredVehicles.map((vehicle) => (
            <VehicleCard
              key={vehicle.id}
              vehicle={vehicle}
              locale={locale}
              dict={cardDict}
            />
          ))}
        </div>
      ) : (
        <div className="flex flex-col items-center justify-center rounded-lg border border-silver/15 bg-anthracite px-6 py-16 text-center">
          <p className="text-lg font-semibold text-white">
            {dict.noResultsTitle}
          </p>
          <p className="mt-2 max-w-md text-sm text-silver">
            {dict.noResultsDesc}
          </p>
          <Button
            variant="primary"
            onClick={handleReset}
            className="mt-6"
          >
            {dict.resetFilters}
          </Button>
        </div>
      )}
    </div>
  );
}
