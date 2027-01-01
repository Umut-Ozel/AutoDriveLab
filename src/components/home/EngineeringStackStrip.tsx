import { Cpu, ShieldCheck, Thermometer, Wrench } from 'lucide-react';
import type { Dictionary } from '@/i18n/get-dictionary';

interface EngineeringStackStripProps {
  dict: Dictionary['home']['engineering'];
}

const ICONS = [Cpu, Thermometer, Wrench, ShieldCheck];

export function EngineeringStackStrip({ dict }: EngineeringStackStripProps) {
  return (
    <section className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8 lg:py-14">
      <div className="mb-6 flex flex-col gap-1 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="font-mono text-[11px] font-medium uppercase tracking-[0.2em] text-silver">
            {dict.eyebrow}
          </p>
          <h2 className="mt-1 text-xl font-semibold tracking-tight text-white sm:text-2xl">
            {dict.title}
          </h2>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {dict.items.map((item, idx) => {
          const Icon = ICONS[idx % ICONS.length];
          return (
            <div
              key={item.title}
              className="rounded-xl border border-silver/15 bg-anthracite/70 p-4"
            >
              <Icon className="h-4 w-4 text-racing" />
              <h3 className="mt-3 font-mono text-xs font-semibold text-white">
                {item.title}
              </h3>
              <p className="mt-1.5 text-xs leading-relaxed text-silver">
                {item.description}
              </p>
            </div>
          );
        })}
      </div>
    </section>
  );
}
