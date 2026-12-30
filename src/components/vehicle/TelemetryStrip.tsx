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
      <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        {items.map((item) => {
          const Icon = item.icon;
          return (
            <div
              key={item.label}
              className="rounded-lg border border-silver/15 bg-anthracite p-4 sm:p-5"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="truncate font-mono text-[10px] uppercase tracking-[0.14em] text-silver sm:text-[11px] sm:tracking-[0.16em]">
                  {item.label}
                </span>
                <Icon className="h-4 w-4 shrink-0 text-silver" strokeWidth={1.75} />
              </div>
              <p className="telemetry-num mt-2.5 font-mono text-xl font-semibold text-white sm:mt-3 sm:text-3xl">
                {item.value}
                <span className="ml-1 text-xs font-normal text-silver sm:ml-1.5 sm:text-sm">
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
