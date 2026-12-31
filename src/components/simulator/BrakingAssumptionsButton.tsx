'use client';

import { useEffect, useState } from 'react';
import { Info, X } from 'lucide-react';
import type { Dictionary } from '@/i18n/get-dictionary';
import {
  BRAKING_CONSTANTS,
  SURFACE_MU_PRESETS,
} from '@/lib/physics/braking';

interface BrakingAssumptionsButtonProps {
  dict: Dictionary['simulator']['braking']['assumptions'];
}

export function BrakingAssumptionsButton({
  dict,
}: BrakingAssumptionsButtonProps) {
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open]);

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="inline-flex items-center gap-1.5 rounded border border-silver/20 bg-anthracite px-2.5 py-1 font-mono text-[10px] font-medium text-silver transition-colors hover:border-silver/45 hover:text-white"
      >
        <Info className="h-3 w-3 text-sky-400" />
        <span>{dict.button}</span>
      </button>

      {open && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          aria-label={dict.title}
          onClick={() => setOpen(false)}
        >
          <div
            className="animate-telemetry-in w-full max-w-lg overflow-hidden rounded-xl border border-silver/20 bg-anthracite shadow-[0_24px_64px_rgba(0,0,0,0.75)]"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Modal Header */}
            <div className="flex items-center justify-between gap-3 border-b border-silver/15 bg-carbon/80 px-5 py-3.5">
              <div className="flex items-center gap-2">
                <Info className="h-4 w-4 text-sky-400" />
                <h2 className="font-mono text-xs font-semibold uppercase tracking-[0.18em] text-white">
                  {dict.title}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label={dict.close}
                className="flex h-7 w-7 items-center justify-center rounded border border-silver/20 bg-anthracite text-silver transition-colors hover:border-silver/40 hover:text-white"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>

            {/* Modal Body */}
            <div className="space-y-3.5 p-5 text-xs leading-relaxed text-silver">
              <div className="grid grid-cols-2 gap-2.5 rounded-lg border border-silver/15 bg-carbon/60 p-3 font-mono text-[11px]">
                <div>
                  <p className="text-[9.5px] uppercase tracking-wider text-silver/70">
                    {dict.airDensityLabel}
                  </p>
                  <p className="telemetry-num mt-0.5 font-semibold text-white">
                    ρ = {BRAKING_CONSTANTS.AIR_DENSITY_KG_M3} kg/m³
                  </p>
                </div>
                <div>
                  <p className="text-[9.5px] uppercase tracking-wider text-silver/70">
                    {dict.timeStepLabel}
                  </p>
                  <p className="telemetry-num mt-0.5 font-semibold text-white">
                    dt = {BRAKING_CONSTANTS.DT_SEC} s (100 Hz)
                  </p>
                </div>
                <div>
                  <p className="text-[9.5px] uppercase tracking-wider text-silver/70">
                    {dict.surfaceMuLabel}
                  </p>
                  <p className="telemetry-num mt-0.5 font-semibold text-white">
                    {SURFACE_MU_PRESETS.dry.toFixed(2)} /{' '}
                    {SURFACE_MU_PRESETS.wet.toFixed(2)} /{' '}
                    {SURFACE_MU_PRESETS.snow.toFixed(2)}
                  </p>
                </div>
                <div>
                  <p className="text-[9.5px] uppercase tracking-wider text-silver/70">
                    {dict.frontBiasLabel}
                  </p>
                  <p className="telemetry-num mt-0.5 font-semibold text-white">
                    {Math.round(BRAKING_CONSTANTS.FRONT_BRAKE_BIAS * 100)}% /{' '}
                    {Math.round((1 - BRAKING_CONSTANTS.FRONT_BRAKE_BIAS) * 100)}%
                  </p>
                </div>
              </div>

              <div className="space-y-1">
                <p className="font-mono text-[10px] font-semibold uppercase tracking-[0.16em] text-white">
                  {dict.thermalTitle}
                </p>
                <p>{dict.thermalDesc}</p>
              </div>

              <div className="space-y-1 border-t border-silver/15 pt-3">
                <p className="font-mono text-[10px] font-semibold uppercase tracking-[0.16em] text-white">
                  {dict.fallbackTitle}
                </p>
                <p>{dict.fallbackDesc}</p>
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
