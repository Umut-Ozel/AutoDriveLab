import { Flame, Gauge, Timer, Zap } from 'lucide-react';
import type { Dictionary } from '@/i18n/get-dictionary';
import type { VehicleWithBrand } from '@/types/vehicle';

interface TelemetryStripProps {
  vehicle: VehicleWithBrand;
  dict: Dictionary['detail'];
  cardDict: Dictionary['card'];
}

export function TelemetryStrip({
  vehicle,
  dict,
  cardDict,
}: TelemetryStripProps) {
  const items = [
    {
      label: dict.labels.horsepower,
      value: `${vehicle.horsepower}`,
      unit: cardDict.hp,
      icon: Zap,
    },
    {
      label: dict.labels.torque,
      value: `${vehicle.torque_nm}`,
      unit: cardDict.torque,
      icon: Flame,
    },
    {
      label: dict.labels.zeroToHundred,
      value: vehicle.zero_to_hundred_sec.toFixed(1),
      unit: cardDict.seconds,
      icon: Timer,
    },
    {
      label: dict.labels.topSpeed,
      value: `${vehicle.specs.top_speed_kmh}`,
      unit: 'km/h',
      icon: Gauge,
    },
  ];

  return (
    <section aria-label={dict.telemetryTitle}>
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        {items.map((item) => {
          const Icon = item.icon;
          return (
            <div
              key={item.label}
              className="rounded-lg border border-silver/15 bg-anthracite p-5"
            >
              <div className="flex items-center justify-between">
                <span className="font-mono text-[11px] uppercase tracking-[0.16em] text-silver">
                  {item.label}
                </span>
                <Icon className="h-4 w-4 text-silver" strokeWidth={1.75} />
              </div>
              <p className="telemetry-num mt-3 font-mono text-2xl font-semibold text-white sm:text-3xl">
                {item.value}
                <span className="ml-1.5 text-sm font-normal text-silver">
                  {item.unit}
                </span>
              </p>
            </div>
          );
        })}
      </div>
    </section>
  );
}
