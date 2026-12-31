'use client';

import { useMemo, useRef, useState, type PointerEvent } from 'react';
import { sampleSimulationAtTime } from '@/lib/engineering/simulation';
import type { DynoPoint } from '@/lib/engineering/dyno';
import type { SimulationModuleProps } from './types';

type TelemetryView = 'accel' | 'dyno';

const SVG_W = 760;
const SVG_H = 310;
const PAD = { top: 26, right: 56, bottom: 36, left: 56 };
const PLOT_W = SVG_W - PAD.left - PAD.right;
const PLOT_H = SVG_H - PAD.top - PAD.bottom;
const BASELINE_Y = PAD.top + PLOT_H;
const ACCEL_MAX_TIME = 25;

function niceCeil(value: number, step: number): number {
  return Math.max(step, Math.ceil(value / step) * step);
}

function buildPath(coords: Array<{ x: number; y: number }>): string {
  if (coords.length === 0) return '';
  return coords
    .map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`)
    .join(' ');
}

function sampleDynoAtRpm(points: DynoPoint[], rpm: number): DynoPoint | null {
  if (points.length === 0) return null;
  if (rpm < points[0].rpm || rpm > points[points.length - 1].rpm) {
    return null;
  }

  let lo = 0;
  let hi = points.length - 1;
  while (lo + 1 < hi) {
    const mid = (lo + hi) >> 1;
    if (points[mid].rpm <= rpm) {
      lo = mid;
    } else {
      hi = mid;
    }
  }

  const a = points[lo];
  const b = points[hi];
  const span = b.rpm - a.rpm;
  const frac = span > 0 ? (rpm - a.rpm) / span : 0;

  return {
    rpm: Math.round(rpm),
    torqueNm: Math.round((a.torqueNm + (b.torqueNm - a.torqueNm) * frac) * 10) / 10,
    powerKw: Math.round((a.powerKw + (b.powerKw - a.powerKw) * frac) * 10) / 10,
    powerPs: Math.round((a.powerPs + (b.powerPs - a.powerPs) * frac) * 10) / 10,
  };
}

export function TelemetryComparisonModule({
  vehicleA,
  vehicleB,
  simA,
  simB,
  curveA,
  curveB,
  locale,
  dict,
}: SimulationModuleProps) {
  const tDict = dict.simulationLab.telemetry;
  const gearPrefix = dict.simulationLab.drag.gearPrefix;
  const numLocale = locale === 'tr' ? 'tr-TR' : 'en-US';

  const [view, setView] = useState<TelemetryView>('accel');
  const [scrubTime, setScrubTime] = useState<number | null>(null);
  const [scrubRpm, setScrubRpm] = useState<number | null>(null);

  const accelSvgRef = useRef<SVGSVGElement | null>(null);
  const dynoSvgRef = useRef<SVGSVGElement | null>(null);

  // --- Acceleration Chart Data (0..25s) ---
  const seriesA = useMemo(
    () => simA.timeSeries.filter((p) => p.timeSec <= ACCEL_MAX_TIME + 0.01),
    [simA.timeSeries]
  );
  const seriesB = useMemo(
    () => simB.timeSeries.filter((p) => p.timeSec <= ACCEL_MAX_TIME + 0.01),
    [simB.timeSeries]
  );

  const maxSpeedAxis = useMemo(() => {
    const peakA = seriesA.reduce((m, p) => Math.max(m, p.speedKmh), 200);
    const peakB = seriesB.reduce((m, p) => Math.max(m, p.speedKmh), 200);
    return niceCeil(Math.max(peakA, peakB) * 1.08, 50);
  }, [seriesA, seriesB]);

  const xForTime = (t: number) => PAD.left + (t / ACCEL_MAX_TIME) * PLOT_W;
  const yForSpeed = (v: number) =>
    BASELINE_Y - (Math.max(0, v) / maxSpeedAxis) * PLOT_H;

  const speedPathA = useMemo(
    () =>
      buildPath(
        seriesA.map((pt) => ({
          x: xForTime(pt.timeSec),
          y: yForSpeed(pt.speedKmh),
        }))
      ),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [seriesA, maxSpeedAxis]
  );

  const speedPathB = useMemo(
    () =>
      buildPath(
        seriesB.map((pt) => ({
          x: xForTime(pt.timeSec),
          y: yForSpeed(pt.speedKmh),
        }))
      ),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [seriesB, maxSpeedAxis]
  );

  const activeTime = scrubTime ?? 10;
  const sampleA = useMemo(
    () => sampleSimulationAtTime(seriesA, activeTime),
    [seriesA, activeTime]
  );
  const sampleB = useMemo(
    () => sampleSimulationAtTime(seriesB, activeTime),
    [seriesB, activeTime]
  );

  // --- Dyno Chart Data (Power PS & Torque Nm vs RPM) ---
  const minRpm = useMemo(
    () => Math.min(curveA.idleRpm, curveB.idleRpm),
    [curveA.idleRpm, curveB.idleRpm]
  );
  const maxRpm = useMemo(
    () => niceCeil(Math.max(curveA.maxRpm, curveB.maxRpm), 1000),
    [curveA.maxRpm, curveB.maxRpm]
  );
  const maxPowerAxis = useMemo(
    () =>
      niceCeil(
        Math.max(curveA.peakPower.powerPs, curveB.peakPower.powerPs) * 1.12,
        100
      ),
    [curveA.peakPower.powerPs, curveB.peakPower.powerPs]
  );
  const maxTorqueAxis = useMemo(
    () =>
      niceCeil(
        Math.max(curveA.peakTorque.torqueNm, curveB.peakTorque.torqueNm) * 1.12,
        100
      ),
    [curveA.peakTorque.torqueNm, curveB.peakTorque.torqueNm]
  );

  const xForRpm = (rpm: number) =>
    PAD.left + ((rpm - minRpm) / Math.max(1, maxRpm - minRpm)) * PLOT_W;
  const yForPower = (ps: number) =>
    BASELINE_Y - (Math.max(0, ps) / maxPowerAxis) * PLOT_H;
  const yForTorque = (nm: number) =>
    BASELINE_Y - (Math.max(0, nm) / maxTorqueAxis) * PLOT_H;

  const powerPathA = useMemo(
    () =>
      buildPath(
        curveA.points.map((p) => ({
          x: xForRpm(p.rpm),
          y: yForPower(p.powerPs),
        }))
      ),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [curveA.points, minRpm, maxRpm, maxPowerAxis]
  );
  const powerPathB = useMemo(
    () =>
      buildPath(
        curveB.points.map((p) => ({
          x: xForRpm(p.rpm),
          y: yForPower(p.powerPs),
        }))
      ),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [curveB.points, minRpm, maxRpm, maxPowerAxis]
  );
  const torquePathA = useMemo(
    () =>
      buildPath(
        curveA.points.map((p) => ({
          x: xForRpm(p.rpm),
          y: yForTorque(p.torqueNm),
        }))
      ),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [curveA.points, minRpm, maxRpm, maxTorqueAxis]
  );
  const torquePathB = useMemo(
    () =>
      buildPath(
        curveB.points.map((p) => ({
          x: xForRpm(p.rpm),
          y: yForTorque(p.torqueNm),
        }))
      ),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [curveB.points, minRpm, maxRpm, maxTorqueAxis]
  );

  const defaultRpm = Math.round((minRpm + Math.min(curveA.redlineRpm, curveB.redlineRpm)) * 0.55);
  const activeRpm = scrubRpm ?? defaultRpm;
  const dynoA = useMemo(
    () => sampleDynoAtRpm(curveA.points, activeRpm),
    [curveA.points, activeRpm]
  );
  const dynoB = useMemo(
    () => sampleDynoAtRpm(curveB.points, activeRpm),
    [curveB.points, activeRpm]
  );

  // --- Pointer Handlers ---
  const handleAccelPointer = (e: PointerEvent<SVGSVGElement>) => {
    const svg = accelSvgRef.current;
    if (!svg) return;
    const rect = svg.getBoundingClientRect();
    const relX = ((e.clientX - rect.left) / rect.width) * SVG_W;
    const clamped = Math.max(PAD.left, Math.min(PAD.left + PLOT_W, relX));
    const t = ((clamped - PAD.left) / PLOT_W) * ACCEL_MAX_TIME;
    setScrubTime(Math.round(t * 10) / 10);
  };

  const handleDynoPointer = (e: PointerEvent<SVGSVGElement>) => {
    const svg = dynoSvgRef.current;
    if (!svg) return;
    const rect = svg.getBoundingClientRect();
    const relX = ((e.clientX - rect.left) / rect.width) * SVG_W;
    const clamped = Math.max(PAD.left, Math.min(PAD.left + PLOT_W, relX));
    const rpm = minRpm + ((clamped - PAD.left) / PLOT_W) * (maxRpm - minRpm);
    setScrubRpm(Math.round(rpm / 50) * 50);
  };

  const yTickRatios = [0, 0.25, 0.5, 0.75, 1];
  const timeTicks = [0, 5, 10, 15, 20, 25];
  const rpmTicks = useMemo(() => {
    const span = maxRpm - minRpm;
    const step = span > 10000 ? 3000 : span > 6000 ? 2000 : 1000;
    const ticks: number[] = [];
    for (let r = Math.ceil(minRpm / step) * step; r <= maxRpm; r += step) {
      ticks.push(r);
    }
    return ticks;
  }, [minRpm, maxRpm]);

  const speedDelta = Math.round(sampleA.speedKmh - sampleB.speedKmh);

  return (
    <div className="space-y-4">
      {/* Sub-view Switcher */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div
          className="inline-flex flex-wrap items-center gap-1 rounded-md border border-silver/20 bg-carbon p-1"
          role="tablist"
          aria-label="Telemetry chart mode"
        >
          <button
            type="button"
            role="tab"
            aria-selected={view === 'accel'}
            onClick={() => setView('accel')}
            className={`rounded px-3 py-1.5 font-mono text-[11px] font-medium transition-colors sm:text-xs ${
              view === 'accel'
                ? 'bg-racing text-white'
                : 'text-silver hover:text-white'
            }`}
          >
            {tDict.accelTab}
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={view === 'dyno'}
            onClick={() => setView('dyno')}
            className={`rounded px-3 py-1.5 font-mono text-[11px] font-medium transition-colors sm:text-xs ${
              view === 'dyno'
                ? 'bg-racing text-white'
                : 'text-silver hover:text-white'
            }`}
          >
            {tDict.dynoTab}
          </button>
        </div>

        {view === 'dyno' && (
          <div className="flex flex-wrap items-center gap-3 font-mono text-[11px] text-silver">
            <span className="inline-flex items-center gap-1.5">
              <span className="h-0.5 w-4 bg-white" />
              {tDict.solidPower}
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-0.5 w-4 border-t border-dashed border-silver" />
              {tDict.dashedTorque}
            </span>
          </div>
        )}
      </div>

      {/* Live Telemetry Readout Bar */}
      <div className="overflow-hidden rounded-xl border border-silver/15 bg-carbon/70">
        {view === 'accel' ? (
          <div className="grid grid-cols-2 divide-x divide-y divide-silver/15 border-b border-silver/15 sm:grid-cols-4 sm:divide-y-0">
            <div className="px-3.5 py-2.5">
              <p className="font-mono text-[10px] uppercase tracking-[0.15em] text-silver">
                {tDict.timeLabel}
              </p>
              <p className="telemetry-num mt-0.5 font-mono text-sm font-semibold text-white">
                {activeTime.toLocaleString(numLocale, {
                  minimumFractionDigits: 1,
                  maximumFractionDigits: 1,
                })}{' '}
                <span className="text-xs font-normal text-silver">{dict.units.sec}</span>
              </p>
            </div>

            <div className="px-3.5 py-2.5">
              <p className="flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-[0.15em] text-silver">
                <span className="h-2 w-2 rounded-full bg-racing" />
                {vehicleA.model}
              </p>
              <p className="telemetry-num mt-0.5 font-mono text-sm font-semibold text-white">
                {Math.round(sampleA.speedKmh)} {dict.units.kmh}
                <span className="ml-1.5 text-xs font-normal text-silver">
                  · {gearPrefix}{sampleA.gear} · {Math.round(sampleA.distanceM)}m
                </span>
              </p>
            </div>

            <div className="px-3.5 py-2.5">
              <p className="flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-[0.15em] text-silver">
                <span className="h-2 w-2 rounded-full bg-sky-400" />
                {vehicleB.model}
              </p>
              <p className="telemetry-num mt-0.5 font-mono text-sm font-semibold text-white">
                {Math.round(sampleB.speedKmh)} {dict.units.kmh}
                <span className="ml-1.5 text-xs font-normal text-silver">
                  · {gearPrefix}{sampleB.gear} · {Math.round(sampleB.distanceM)}m
                </span>
              </p>
            </div>

            <div className="px-3.5 py-2.5">
              <p className="font-mono text-[10px] uppercase tracking-[0.15em] text-silver">
                {tDict.deltaLabel} (A − B)
              </p>
              <p
                className={`telemetry-num mt-0.5 font-mono text-sm font-semibold ${
                  speedDelta > 0
                    ? 'text-racing'
                    : speedDelta < 0
                      ? 'text-sky-300'
                      : 'text-silver'
                }`}
              >
                {speedDelta > 0 ? `+${speedDelta}` : speedDelta} {dict.units.kmh}
              </p>
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-1 divide-y divide-silver/15 border-b border-silver/15 sm:grid-cols-3 sm:divide-x sm:divide-y-0">
            <div className="px-3.5 py-2.5">
              <p className="font-mono text-[10px] uppercase tracking-[0.15em] text-silver">
                {tDict.rpmLabel}
              </p>
              <p className="telemetry-num mt-0.5 font-mono text-sm font-semibold text-white">
                {activeRpm.toLocaleString(numLocale)}{' '}
                <span className="text-xs font-normal text-silver">RPM</span>
              </p>
            </div>

            <div className="px-3.5 py-2.5">
              <p className="flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-[0.15em] text-silver">
                <span className="h-2 w-2 rounded-full bg-racing" />
                {vehicleA.model}
              </p>
              <p className="telemetry-num mt-0.5 font-mono text-sm font-semibold text-white">
                {dynoA ? `${Math.round(dynoA.powerPs)} ${dict.units.hp}` : '—'}
                <span className="ml-2 text-xs font-normal text-silver">
                  {dynoA ? `${Math.round(dynoA.torqueNm)} ${dict.units.nm}` : ''}
                </span>
              </p>
            </div>

            <div className="px-3.5 py-2.5">
              <p className="flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-[0.15em] text-silver">
                <span className="h-2 w-2 rounded-full bg-sky-400" />
                {vehicleB.model}
              </p>
              <p className="telemetry-num mt-0.5 font-mono text-sm font-semibold text-white">
                {dynoB ? `${Math.round(dynoB.powerPs)} ${dict.units.hp}` : '—'}
                <span className="ml-2 text-xs font-normal text-silver">
                  {dynoB ? `${Math.round(dynoB.torqueNm)} ${dict.units.nm}` : ''}
                </span>
              </p>
            </div>
          </div>
        )}

        {/* SVG Chart Surface */}
        <div className="p-3 sm:p-4">
          {view === 'accel' ? (
            <svg
              ref={accelSvgRef}
              viewBox={`0 0 ${SVG_W} ${SVG_H}`}
              role="img"
              aria-label={tDict.accelTab}
              onPointerMove={handleAccelPointer}
              onPointerDown={(e) => {
                e.currentTarget.setPointerCapture(e.pointerId);
                handleAccelPointer(e);
              }}
              onPointerLeave={() => setScrubTime(null)}
              className="h-auto w-full cursor-crosshair touch-none select-none overflow-hidden"
            >
              {yTickRatios.map((ratio) => {
                const y = BASELINE_Y - ratio * PLOT_H;
                const spdTick = Math.round(ratio * maxSpeedAxis);
                return (
                  <g key={ratio}>
                    <line
                      x1={PAD.left}
                      y1={y}
                      x2={SVG_W - PAD.right}
                      y2={y}
                      stroke="#A1A1AA"
                      strokeOpacity={ratio === 0 ? '0.28' : '0.1'}
                      strokeWidth="1"
                    />
                    <text
                      x={PAD.left - 10}
                      y={y + 3.5}
                      textAnchor="end"
                      fill="#A1A1AA"
                      fontSize="10"
                      fontFamily="var(--font-jetbrains-mono), monospace"
                    >
                      {spdTick}
                    </text>
                  </g>
                );
              })}

              <text
                x={PAD.left - 10}
                y={PAD.top - 10}
                textAnchor="end"
                fill="#E4E4E7"
                fontSize="10"
                fontWeight="600"
                fontFamily="var(--font-jetbrains-mono), monospace"
              >
                {dict.units.kmh}
              </text>

              {timeTicks.map((t) => {
                const x = xForTime(t);
                return (
                  <g key={t}>
                    <line
                      x1={x}
                      y1={PAD.top}
                      x2={x}
                      y2={BASELINE_Y}
                      stroke="#A1A1AA"
                      strokeOpacity="0.08"
                      strokeWidth="1"
                    />
                    <text
                      x={x}
                      y={BASELINE_Y + 18}
                      textAnchor="middle"
                      fill="#A1A1AA"
                      fontSize="10"
                      fontFamily="var(--font-jetbrains-mono), monospace"
                    >
                      {t}
                      {dict.units.sec}
                    </text>
                  </g>
                );
              })}

              {/* Vehicle B Curve (Ice Blue) */}
              <path
                d={speedPathB}
                fill="none"
                stroke="#38BDF8"
                strokeWidth="2.4"
                strokeLinecap="round"
                strokeLinejoin="round"
              />

              {/* Vehicle A Curve (Racing Red) */}
              <path
                d={speedPathA}
                fill="none"
                stroke="#DC2626"
                strokeWidth="2.6"
                strokeLinecap="round"
                strokeLinejoin="round"
              />

              {/* Scrub Crosshair */}
              <g>
                <line
                  x1={xForTime(activeTime)}
                  y1={PAD.top}
                  x2={xForTime(activeTime)}
                  y2={BASELINE_Y}
                  stroke="#FAFAFA"
                  strokeOpacity={scrubTime !== null ? '0.45' : '0.2'}
                  strokeWidth="1"
                  strokeDasharray="3 3"
                />
                <circle
                  cx={xForTime(activeTime)}
                  cy={yForSpeed(sampleB.speedKmh)}
                  r="4.5"
                  fill="#38BDF8"
                  stroke="#0B0B0D"
                  strokeWidth="2"
                />
                <circle
                  cx={xForTime(activeTime)}
                  cy={yForSpeed(sampleA.speedKmh)}
                  r="4.8"
                  fill="#DC2626"
                  stroke="#0B0B0D"
                  strokeWidth="2"
                />
              </g>
            </svg>
          ) : (
            <svg
              ref={dynoSvgRef}
              viewBox={`0 0 ${SVG_W} ${SVG_H}`}
              role="img"
              aria-label={tDict.dynoTab}
              onPointerMove={handleDynoPointer}
              onPointerDown={(e) => {
                e.currentTarget.setPointerCapture(e.pointerId);
                handleDynoPointer(e);
              }}
              onPointerLeave={() => setScrubRpm(null)}
              className="h-auto w-full cursor-crosshair touch-none select-none overflow-hidden"
            >
              {yTickRatios.map((ratio) => {
                const y = BASELINE_Y - ratio * PLOT_H;
                const powerTick = Math.round(ratio * maxPowerAxis);
                const torqueTick = Math.round(ratio * maxTorqueAxis);
                return (
                  <g key={ratio}>
                    <line
                      x1={PAD.left}
                      y1={y}
                      x2={SVG_W - PAD.right}
                      y2={y}
                      stroke="#A1A1AA"
                      strokeOpacity={ratio === 0 ? '0.28' : '0.1'}
                      strokeWidth="1"
                    />
                    <text
                      x={PAD.left - 10}
                      y={y + 3.5}
                      textAnchor="end"
                      fill="#E4E4E7"
                      fontSize="10"
                      fontFamily="var(--font-jetbrains-mono), monospace"
                    >
                      {powerTick}
                    </text>
                    <text
                      x={SVG_W - PAD.right + 10}
                      y={y + 3.5}
                      textAnchor="start"
                      fill="#A1A1AA"
                      fontSize="10"
                      fontFamily="var(--font-jetbrains-mono), monospace"
                    >
                      {torqueTick}
                    </text>
                  </g>
                );
              })}

              <text
                x={PAD.left - 10}
                y={PAD.top - 10}
                textAnchor="end"
                fill="#E4E4E7"
                fontSize="10"
                fontWeight="600"
                fontFamily="var(--font-jetbrains-mono), monospace"
              >
                {dict.units.hp}
              </text>
              <text
                x={SVG_W - PAD.right + 10}
                y={PAD.top - 10}
                textAnchor="start"
                fill="#A1A1AA"
                fontSize="10"
                fontWeight="600"
                fontFamily="var(--font-jetbrains-mono), monospace"
              >
                {dict.units.nm}
              </text>

              {rpmTicks.map((r) => {
                const x = xForRpm(r);
                return (
                  <g key={r}>
                    <line
                      x1={x}
                      y1={PAD.top}
                      x2={x}
                      y2={BASELINE_Y}
                      stroke="#A1A1AA"
                      strokeOpacity="0.08"
                      strokeWidth="1"
                    />
                    <text
                      x={x}
                      y={BASELINE_Y + 18}
                      textAnchor="middle"
                      fill="#A1A1AA"
                      fontSize="10"
                      fontFamily="var(--font-jetbrains-mono), monospace"
                    >
                      {r >= 1000 ? `${(r / 1000).toFixed(r % 1000 === 0 ? 0 : 1)}k` : r}
                    </text>
                  </g>
                );
              })}

              {/* Torque Dashed Curves */}
              <path
                d={torquePathB}
                fill="none"
                stroke="#38BDF8"
                strokeOpacity="0.55"
                strokeWidth="1.6"
                strokeDasharray="4 4"
              />
              <path
                d={torquePathA}
                fill="none"
                stroke="#DC2626"
                strokeOpacity="0.6"
                strokeWidth="1.6"
                strokeDasharray="4 4"
              />

              {/* Power Solid Curves */}
              <path
                d={powerPathB}
                fill="none"
                stroke="#38BDF8"
                strokeWidth="2.4"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              <path
                d={powerPathA}
                fill="none"
                stroke="#DC2626"
                strokeWidth="2.6"
                strokeLinecap="round"
                strokeLinejoin="round"
              />

              {/* Scrub Crosshair */}
              <g>
                <line
                  x1={xForRpm(activeRpm)}
                  y1={PAD.top}
                  x2={xForRpm(activeRpm)}
                  y2={BASELINE_Y}
                  stroke="#FAFAFA"
                  strokeOpacity={scrubRpm !== null ? '0.45' : '0.2'}
                  strokeWidth="1"
                  strokeDasharray="3 3"
                />
                {dynoB && (
                  <circle
                    cx={xForRpm(activeRpm)}
                    cy={yForPower(dynoB.powerPs)}
                    r="4.5"
                    fill="#38BDF8"
                    stroke="#0B0B0D"
                    strokeWidth="2"
                  />
                )}
                {dynoA && (
                  <circle
                    cx={xForRpm(activeRpm)}
                    cy={yForPower(dynoA.powerPs)}
                    r="4.8"
                    fill="#DC2626"
                    stroke="#0B0B0D"
                    strokeWidth="2"
                  />
                )}
              </g>
            </svg>
          )}
        </div>

        <div className="border-t border-silver/15 bg-carbon/50 px-4 py-2 text-right">
          <p className="text-[11px] text-silver/75">{tDict.scrubHint}</p>
        </div>
      </div>
    </div>
  );
}
