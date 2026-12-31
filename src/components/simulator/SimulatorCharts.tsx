'use client';

import { useMemo, useRef, useState, type PointerEvent } from 'react';
import { Activity } from 'lucide-react';
import type { Locale } from '@/i18n/config';
import type { Dictionary } from '@/i18n/get-dictionary';
import type {
  SimulationResult,
  TimeSeriesPoint,
} from '@/lib/engineering/simulation';

interface SimulatorChartsProps {
  result: SimulationResult;
  locale: Locale;
  dict: Dictionary['simulator'];
  compact?: boolean;
}

type ChartTab = 'time' | 'sawtooth';

const SVG_W = 760;
const SVG_H = 320;
const PAD = { top: 28, right: 56, bottom: 38, left: 56 };
const PLOT_W = SVG_W - PAD.left - PAD.right;
const PLOT_H = SVG_H - PAD.top - PAD.bottom;

function niceCeil(value: number, step: number): number {
  return Math.max(step, Math.ceil(value / step) * step);
}

function buildPath(coords: Array<{ x: number; y: number }>): string {
  if (coords.length === 0) return '';
  return coords
    .map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`)
    .join(' ');
}

export function SimulatorCharts({
  result,
  locale,
  dict,
  compact = false,
}: SimulatorChartsProps) {
  const [activeTab, setActiveTab] = useState<ChartTab>('time');
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);
  const svgRef = useRef<SVGSVGElement | null>(null);

  const numLocale = locale === 'tr' ? 'tr-TR' : 'en-US';
  const baselineY = PAD.top + PLOT_H;

  const { timeSeries, sawtoothSegments, redlineRpm, effectiveShiftRpm } = result;

  // --- Time Chart Scales ---
  const maxTime = 25;
  const maxSpeedTime = useMemo(() => {
    const peak = timeSeries.reduce((m, p) => Math.max(m, p.speedKmh), 200);
    return niceCeil(peak * 1.08, 50);
  }, [timeSeries]);

  const maxRpmAxis = useMemo(() => {
    return niceCeil(redlineRpm * 1.08, 1000);
  }, [redlineRpm]);

  const xForTime = (t: number) => PAD.left + (t / maxTime) * PLOT_W;
  const yForSpeed = (v: number) =>
    baselineY - (Math.max(0, v) / maxSpeedTime) * PLOT_H;
  const yForRpm = (rpm: number) =>
    baselineY - (Math.max(0, rpm) / maxRpmAxis) * PLOT_H;

  const speedPath = useMemo(
    () =>
      buildPath(
        timeSeries.map((pt) => ({
          x: xForTime(pt.timeSec),
          y: yForSpeed(pt.speedKmh),
        }))
      ),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [timeSeries, maxSpeedTime]
  );

  const rpmPath = useMemo(
    () =>
      buildPath(
        timeSeries.map((pt) => ({
          x: xForTime(pt.timeSec),
          y: yForRpm(pt.rpm),
        }))
      ),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [timeSeries, maxRpmAxis]
  );

  // --- Sawtooth Chart Scales ---
  const maxSawtoothSpeed = useMemo(() => {
    const lastSeg = sawtoothSegments[sawtoothSegments.length - 1];
    const peak = Math.max(
      lastSeg?.endSpeedKmh ?? 250,
      result.theoreticalTopSpeedKmh
    );
    return niceCeil(peak * 1.06, 50);
  }, [sawtoothSegments, result.theoreticalTopSpeedKmh]);

  const xForSawSpeed = (v: number) =>
    PAD.left + (Math.max(0, v) / maxSawtoothSpeed) * PLOT_W;

  const sawtoothSpeedTicks = useMemo(() => {
    const step = maxSawtoothSpeed > 350 ? 100 : 50;
    const ticks: number[] = [];
    for (let s = 0; s <= maxSawtoothSpeed; s += step) {
      ticks.push(s);
    }
    return ticks;
  }, [maxSawtoothSpeed]);

  // --- Interactive Scrubbing for Time Chart ---
  const updateHoverFromClientX = (clientX: number) => {
    const svg = svgRef.current;
    if (!svg || timeSeries.length === 0) return;

    const rect = svg.getBoundingClientRect();
    const relX = ((clientX - rect.left) / rect.width) * SVG_W;
    const clampedX = Math.max(PAD.left, Math.min(PAD.left + PLOT_W, relX));
    const targetTime = ((clampedX - PAD.left) / PLOT_W) * maxTime;

    let nearest = 0;
    let bestDist = Infinity;
    for (let i = 0; i < timeSeries.length; i++) {
      const dist = Math.abs(timeSeries[i].timeSec - targetTime);
      if (dist < bestDist) {
        bestDist = dist;
        nearest = i;
      }
    }
    setHoverIdx(nearest);
  };

  const handlePointerMove = (e: PointerEvent<SVGSVGElement>) => {
    if (activeTab !== 'time') return;
    updateHoverFromClientX(e.clientX);
  };

  const handlePointerDown = (e: PointerEvent<SVGSVGElement>) => {
    if (activeTab !== 'time') return;
    e.currentTarget.setPointerCapture(e.pointerId);
    updateHoverFromClientX(e.clientX);
  };

  const handlePointerLeave = () => {
    setHoverIdx(null);
  };

  const activePoint: TimeSeriesPoint =
    hoverIdx !== null && timeSeries[hoverIdx]
      ? timeSeries[hoverIdx]
      : timeSeries[timeSeries.length - 1] ?? {
          timeSec: 0,
          speedKmh: 0,
          rpm: 0,
          gear: 1,
          distanceM: 0,
          accelerationG: 0,
          isShifting: false,
        };

  const yTickRatios = [0, 0.25, 0.5, 0.75, 1];
  const timeTicks = [0, 5, 10, 15, 20, 25];

  const redlineY = yForRpm(redlineRpm);
  const shiftY = yForRpm(effectiveShiftRpm);

  return (
    <section
      className={`overflow-hidden rounded-xl border border-silver/15 bg-anthracite ${
        compact ? 'flex h-full min-h-0 flex-col' : ''
      }`}
    >
      {/* Header: Tabs + Physics Badge */}
      <div
        className={`flex flex-col gap-2.5 border-b border-silver/15 sm:flex-row sm:items-center sm:justify-between ${
          compact ? 'px-3.5 py-2.5' : 'p-4 sm:p-5'
        }`}
      >
        <div
          className="inline-flex flex-wrap items-center gap-1 rounded-md border border-silver/20 bg-carbon p-1"
          role="tablist"
          aria-label="Simulation charts"
        >
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'time'}
            onClick={() => setActiveTab('time')}
            className={`rounded px-3 py-1.5 font-mono text-[11px] font-medium tracking-wide transition-colors sm:text-xs ${
              activeTab === 'time'
                ? 'bg-racing text-white'
                : 'text-silver hover:text-white'
            }`}
          >
            {dict.charts.timeTab}
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'sawtooth'}
            onClick={() => {
              setActiveTab('sawtooth');
              setHoverIdx(null);
            }}
            className={`rounded px-3 py-1.5 font-mono text-[11px] font-medium tracking-wide transition-colors sm:text-xs ${
              activeTab === 'sawtooth'
                ? 'bg-racing text-white'
                : 'text-silver hover:text-white'
            }`}
          >
            {dict.charts.sawtoothTab}
          </button>
        </div>

        <span className="inline-flex self-start items-center gap-1.5 rounded border border-silver/20 bg-carbon px-2.5 py-1 font-mono text-[10px] font-medium text-silver sm:self-auto">
          <Activity className="h-3 w-3 text-racing" />
          {dict.physicsBadge}
        </span>
      </div>

      {/* Live Telemetry Strip (Time Chart) */}
      {activeTab === 'time' && (
        <div className="grid grid-cols-2 divide-x divide-y divide-silver/15 border-b border-silver/15 bg-carbon/60 sm:grid-cols-5 sm:divide-y-0">
          <div className="px-3.5 py-2.5">
            <p className="font-mono text-[10px] uppercase tracking-[0.15em] text-silver">
              {dict.charts.timeLabel}
            </p>
            <p className="telemetry-num mt-0.5 font-mono text-sm font-semibold text-white sm:text-base">
              {activePoint.timeSec.toLocaleString(numLocale, {
                minimumFractionDigits: 1,
                maximumFractionDigits: 1,
              })}
              <span className="ml-1 text-xs font-normal text-silver">
                {dict.units.sec}
              </span>
            </p>
          </div>

          <div className="px-3.5 py-2.5">
            <p className="flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-[0.15em] text-silver">
              <span className="h-2 w-2 rounded-full bg-racing" />
              {dict.charts.speedLabel}
            </p>
            <p className="telemetry-num mt-0.5 font-mono text-sm font-semibold text-white sm:text-base">
              {Math.round(activePoint.speedKmh).toLocaleString(numLocale)}
              <span className="ml-1 text-xs font-normal text-silver">
                {dict.units.kmh}
              </span>
            </p>
          </div>

          <div className="px-3.5 py-2.5">
            <p className="flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-[0.15em] text-silver">
              <span className="h-2 w-2 rounded-full bg-zinc-200" />
              {dict.charts.rpmLabel}
            </p>
            <p className="telemetry-num mt-0.5 font-mono text-sm font-semibold text-white sm:text-base">
              {activePoint.rpm.toLocaleString(numLocale)}
            </p>
          </div>

          <div className="px-3.5 py-2.5">
            <p className="font-mono text-[10px] uppercase tracking-[0.15em] text-silver">
              {dict.charts.gearLabel}
            </p>
            <p className="telemetry-num mt-0.5 font-mono text-sm font-semibold text-white sm:text-base">
              G{activePoint.gear}
            </p>
          </div>

          <div className="col-span-2 px-3.5 py-2.5 sm:col-span-1">
            <p className="font-mono text-[10px] uppercase tracking-[0.15em] text-silver">
              {dict.charts.distanceLabel}
            </p>
            <p className="telemetry-num mt-0.5 font-mono text-sm font-semibold text-white sm:text-base">
              {Math.round(activePoint.distanceM).toLocaleString(numLocale)}
              <span className="ml-1 text-xs font-normal text-silver">
                {dict.units.m}
              </span>
            </p>
          </div>
        </div>
      )}

      {/* SVG Plot Area */}
      <div
        className={
          compact
            ? 'flex min-h-0 flex-1 items-center justify-center p-2.5 sm:p-3.5'
            : 'p-3 sm:p-5'
        }
      >
        {activeTab === 'time' ? (
          <svg
            ref={svgRef}
            viewBox={`0 0 ${SVG_W} ${SVG_H}`}
            role="img"
            aria-label={dict.charts.timeTab}
            onPointerMove={handlePointerMove}
            onPointerDown={handlePointerDown}
            onPointerLeave={handlePointerLeave}
            className={`w-full cursor-crosshair touch-none select-none overflow-hidden ${
              compact ? 'max-h-full h-auto' : 'h-auto'
            }`}
          >
            {/* Horizontal Grid + Dual Y-Axis */}
            {yTickRatios.map((ratio) => {
              const y = baselineY - ratio * PLOT_H;
              const speedTick = Math.round(ratio * maxSpeedTime);
              const rpmTick = Math.round((ratio * maxRpmAxis) / 100) * 100;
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
                    fill="#DC2626"
                    fontSize="10"
                    fontFamily="var(--font-jetbrains-mono), monospace"
                  >
                    {speedTick}
                  </text>
                  <text
                    x={SVG_W - PAD.right + 10}
                    y={y + 3.5}
                    textAnchor="start"
                    fill="#A1A1AA"
                    fontSize="10"
                    fontFamily="var(--font-jetbrains-mono), monospace"
                  >
                    {rpmTick >= 1000 ? `${(rpmTick / 1000).toFixed(1)}k` : rpmTick}
                  </text>
                </g>
              );
            })}

            {/* Axis Titles */}
            <text
              x={PAD.left - 10}
              y={PAD.top - 12}
              textAnchor="end"
              fill="#DC2626"
              fontSize="10"
              fontWeight="600"
              fontFamily="var(--font-jetbrains-mono), monospace"
            >
              {dict.units.kmh}
            </text>
            <text
              x={SVG_W - PAD.right + 10}
              y={PAD.top - 12}
              textAnchor="start"
              fill="#E4E4E7"
              fontSize="10"
              fontWeight="600"
              fontFamily="var(--font-jetbrains-mono), monospace"
            >
              RPM
            </text>

            {/* Vertical Time Ticks */}
            {timeTicks.map((t) => {
              const x = xForTime(t);
              return (
                <g key={t}>
                  <line
                    x1={x}
                    y1={PAD.top}
                    x2={x}
                    y2={baselineY}
                    stroke="#A1A1AA"
                    strokeOpacity="0.08"
                    strokeWidth="1"
                  />
                  <text
                    x={x}
                    y={baselineY + 18}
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

            {/* RPM Sawtooth Curve (Metallic Silver) */}
            <path
              d={rpmPath}
              fill="none"
              stroke="#E4E4E7"
              strokeOpacity="0.85"
              strokeWidth="1.75"
              strokeLinejoin="round"
            />

            {/* Speed Curve (Racing Red) */}
            <path
              d={speedPath}
              fill="none"
              stroke="#DC2626"
              strokeWidth="2.5"
              strokeLinecap="round"
              strokeLinejoin="round"
            />

            {/* Interactive Crosshair */}
            {hoverIdx !== null && (
              <g>
                <line
                  x1={xForTime(activePoint.timeSec)}
                  y1={PAD.top}
                  x2={xForTime(activePoint.timeSec)}
                  y2={baselineY}
                  stroke="#FAFAFA"
                  strokeOpacity="0.4"
                  strokeWidth="1"
                  strokeDasharray="3 3"
                />
                <circle
                  cx={xForTime(activePoint.timeSec)}
                  cy={yForRpm(activePoint.rpm)}
                  r="4.5"
                  fill="#E4E4E7"
                  stroke="#0B0B0D"
                  strokeWidth="1.75"
                />
                <circle
                  cx={xForTime(activePoint.timeSec)}
                  cy={yForSpeed(activePoint.speedKmh)}
                  r="5"
                  fill="#DC2626"
                  stroke="#0B0B0D"
                  strokeWidth="2"
                />
              </g>
            )}
          </svg>
        ) : (
          /* Sawtooth Gear / Speed Diagram */
          <svg
            viewBox={`0 0 ${SVG_W} ${SVG_H}`}
            role="img"
            aria-label={dict.charts.sawtoothTab}
            className={`w-full select-none overflow-hidden ${
              compact ? 'max-h-full h-auto' : 'h-auto'
            }`}
          >
            {/* Redline Band */}
            <rect
              x={PAD.left}
              y={PAD.top}
              width={PLOT_W}
              height={Math.max(0, redlineY - PAD.top)}
              fill="#DC2626"
              fillOpacity="0.12"
            />

            {/* Horizontal RPM Grid */}
            {yTickRatios.map((ratio) => {
              const y = baselineY - ratio * PLOT_H;
              const rpmTick = Math.round((ratio * maxRpmAxis) / 100) * 100;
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
                    {rpmTick >= 1000 ? `${(rpmTick / 1000).toFixed(1)}k` : rpmTick}
                  </text>
                </g>
              );
            })}

            {/* Axis Titles */}
            <text
              x={PAD.left - 10}
              y={PAD.top - 12}
              textAnchor="end"
              fill="#E4E4E7"
              fontSize="10"
              fontWeight="600"
              fontFamily="var(--font-jetbrains-mono), monospace"
            >
              RPM
            </text>
            <text
              x={SVG_W - PAD.right}
              y={baselineY + 32}
              textAnchor="end"
              fill="#A1A1AA"
              fontSize="10"
              fontFamily="var(--font-jetbrains-mono), monospace"
            >
              {dict.charts.speedLabel} ({dict.units.kmh})
            </text>

            {/* Vertical Speed Ticks */}
            {sawtoothSpeedTicks.map((spd) => {
              const x = xForSawSpeed(spd);
              return (
                <g key={spd}>
                  <line
                    x1={x}
                    y1={PAD.top}
                    x2={x}
                    y2={baselineY}
                    stroke="#A1A1AA"
                    strokeOpacity="0.08"
                    strokeWidth="1"
                  />
                  <text
                    x={x}
                    y={baselineY + 18}
                    textAnchor="middle"
                    fill="#A1A1AA"
                    fontSize="10"
                    fontFamily="var(--font-jetbrains-mono), monospace"
                  >
                    {spd}
                  </text>
                </g>
              );
            })}

            {/* Redline Horizontal Line */}
            <line
              x1={PAD.left}
              y1={redlineY}
              x2={SVG_W - PAD.right}
              y2={redlineY}
              stroke="#DC2626"
              strokeWidth="1.25"
              strokeDasharray="4 4"
            />
            <text
              x={SVG_W - PAD.right + 8}
              y={redlineY + 3}
              textAnchor="start"
              fill="#DC2626"
              fontSize="9.5"
              fontFamily="var(--font-jetbrains-mono), monospace"
            >
              {dict.charts.redlineLine}
            </text>

            {/* Shift RPM Horizontal Line (if below redline) */}
            {effectiveShiftRpm < redlineRpm && (
              <g>
                <line
                  x1={PAD.left}
                  y1={shiftY}
                  x2={SVG_W - PAD.right}
                  y2={shiftY}
                  stroke="#E4E4E7"
                  strokeOpacity="0.55"
                  strokeWidth="1"
                  strokeDasharray="3 3"
                />
                <text
                  x={SVG_W - PAD.right + 8}
                  y={shiftY + 3}
                  textAnchor="start"
                  fill="#E4E4E7"
                  fontSize="9.5"
                  fontFamily="var(--font-jetbrains-mono), monospace"
                >
                  {dict.charts.shiftRpmLine}
                </text>
              </g>
            )}

            {/* Sawtooth Gear Segments & Shift Drop Connectors */}
            {sawtoothSegments.map((seg) => {
              const x1 = xForSawSpeed(seg.startSpeedKmh);
              const y1 = yForRpm(seg.startRpm);
              const x2 = xForSawSpeed(seg.endSpeedKmh);
              const y2 = yForRpm(seg.endRpm);
              const midX = (x1 + x2) / 2;
              const midY = (y1 + y2) / 2;

              return (
                <g key={seg.gear}>
                  {/* Gear acceleration ramp */}
                  <line
                    x1={x1}
                    y1={y1}
                    x2={x2}
                    y2={y2}
                    stroke="#DC2626"
                    strokeWidth="2.5"
                    strokeLinecap="round"
                  />

                  {/* Shift drop vertical connector */}
                  {seg.dropToRpm !== null && (
                    <line
                      x1={x2}
                      y1={y2}
                      x2={x2}
                      y2={yForRpm(seg.dropToRpm)}
                      stroke="#A1A1AA"
                      strokeOpacity="0.5"
                      strokeWidth="1.25"
                      strokeDasharray="3 3"
                    />
                  )}

                  {/* Peak dot */}
                  <circle
                    cx={x2}
                    cy={y2}
                    r="3.5"
                    fill="#0B0B0D"
                    stroke="#DC2626"
                    strokeWidth="2"
                  />

                  {/* Gear Label */}
                  <text
                    x={midX}
                    y={midY - 8}
                    textAnchor="middle"
                    fill="#FAFAFA"
                    fontSize="10"
                    fontWeight="600"
                    fontFamily="var(--font-jetbrains-mono), monospace"
                  >
                    G{seg.gear}
                  </text>
                </g>
              );
            })}
          </svg>
        )}
      </div>

      {/* Footer Hint */}
      {activeTab === 'time' && (
        <div className="border-t border-silver/15 bg-carbon/40 px-4 py-2.5 text-right sm:px-6">
          <p className="text-[11px] text-silver/75">{dict.charts.scrubHint}</p>
        </div>
      )}
    </section>
  );
}
