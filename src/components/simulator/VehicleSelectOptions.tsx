import type { VehicleWithBrand } from '@/types/vehicle';

interface VehicleSelectOptionsProps {
  customVehicles: VehicleWithBrand[];
  catalogVehicles: VehicleWithBrand[];
  customGroupLabel: string;
  catalogGroupLabel: string;
  powerUnit?: string;
}

export function VehicleSelectOptions({
  customVehicles,
  catalogVehicles,
  customGroupLabel,
  catalogGroupLabel,
  powerUnit = 'HP',
}: VehicleSelectOptionsProps) {
  if (customVehicles.length === 0) {
    return (
      <>
        {catalogVehicles.map((item) => (
          <option
            key={item.id}
            value={item.slug}
            className="bg-carbon text-white"
          >
            {item.brand.name} {item.model} {item.trim} ({item.year})
          </option>
        ))}
      </>
    );
  }

  return (
    <>
      <optgroup label={customGroupLabel} className="bg-carbon text-sky-300">
        {customVehicles.map((item) => (
          <option
            key={item.id}
            value={item.slug}
            className="bg-carbon text-white"
          >
            ★ {item.model} ({item.horsepower} {powerUnit})
          </option>
        ))}
      </optgroup>
      <optgroup label={catalogGroupLabel} className="bg-carbon text-silver">
        {catalogVehicles.map((item) => (
          <option
            key={item.id}
            value={item.slug}
            className="bg-carbon text-white"
          >
            {item.brand.name} {item.model} {item.trim} ({item.year})
          </option>
        ))}
      </optgroup>
    </>
  );
}
