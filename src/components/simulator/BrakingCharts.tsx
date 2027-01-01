'use client';

import { useMemo, useRef, useState, type PointerEvent } from 'react';
import type { Locale } from '@/i18n/config';
import type { Dictionary } from '@/i18n/get-dictionary';
import type {
  BrakingDistancePoint,
  BrakingResult,
} from '@/lib/physics/braking';
import { BRAKING_CONSTANTS } from '@/lib/physics/braking';

interface BrakingChartsProps {
  result: BrakingResult;
  locale: Locale;
  dict: Dictionary['simulator'];
}

type BrakingChartTab = 'distance' | 'thermal';

const SVG_W = 760;
const SVG_H = 310;
const PAD = { top: 26, right: 56, bottom: 36, left: 56 };
const PLOT_W = SVG_W - PAD.left - PAD.right;
const PLOT_H = SVG_H - PAD.top - PAD.bottom;
const BASELINE_Y = PAD.top + PLOT_H;

function niceCeil(value: number, step: number): number {
  return Math.max(step, Math.ceil(value / step) * step);
}

function buildPath(coords: Array<{ x: number; y: number }>): string {
  if (coords.length === 0) return '';
  return coords
    .map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`)
    .join(' ');
}

export function BrakingCharts({
  result,
  locale,
  dict,
}: BrakingChartsProps) {
  const bDict = dict.braking;
  const numLocale = locale === 'tr' ? 'tr-TR' : 'en-US';
  const [activeTab, setActiveTab] = useState<BrakingChartTab>('distance');
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);
  const svgRef = useRef<SVGSVGElement | null>(null);

  const { distanceSeries, repeatStops, reactionDistanceM, inputs } = result;

  // --- Distance Chart Scales (tight ~106% fit so curves fill plot area cleanly) ---
  const maxDistAxis = useMemo(() => {
    const raw = Math.max(10, result.totalDistanceM);
    const step = raw <= 60 ? 2 : raw <= 160 ? 5 : 10;
    return niceCeil(raw * 1.06, step);
  }, [result.totalDistanceM]);
  const maxSpeedAxis = useMemo(
    () => niceCeil(Math.max(100, inputs.initialSpeedKmh) * 1.08, 40),
    [inputs.initialSpeedKmh]
  );
  const maxGAxis = useMemo(
    () => Math.max(1.5, Math.ceil(Math.max(1.4, result.peakDecelG) * 1.15 * 5) / 5),
    [result.peakDecelG]
  );

  const xForDist = (d: number) => PAD.left + (Math.max(0, d) / maxDistAxis) * PLOT_W;
  const yForSpeed = (v: number) =>
    BASELINE_Y - (Math.max(0, v) / maxSpeedAxis) * PLOT_H;
  const yForG = (g: number) =>
    BASELINE_Y - (Math.max(0, g) / maxGAxis) * PLOT_H;

  const reactionPoints = useMemo(
    () => distanceSeries.filter((p) => p.phase === 'reaction'),
    [distanceSeries]
  );
  const brakingPoints = useMemo(
    () => distanceSeries.filter((p) => p.phase === 'braking'),
    [distanceSeries]
  );

  const reactionSpeedPath = useMemo(
    () =>
      buildPath(
        reactionPoints.map((p) => ({
          x: xForDist(p.distanceM),
          y: yForSpeed(p.speedKmh),
        }))
      ),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [reactionPoints, maxDistAxis, maxSpeedAxis]
  );

  const brakingSpeedPath = useMemo(
    () =>
      buildPath(
        brakingPoints.map((p) => ({
          x: xForDist(p.distanceM),
          y: yForSpeed(p.speedKmh),
        }))
      ),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [brakingPoints, maxDistAxis, maxSpeedAxis]
  );

  const decelPath = useMemo(() => {
    // Exclude final standstill (0 G) point so the deceleration curve ends cleanly without a vertical drop
    const activeBraking = brakingPoints.filter((p) => p.decelG > 0);
    return buildPath(
      activeBraking.map((p) => ({
        x: xForDist(p.distanceM),
        y: yForG(p.decelG),
      }))
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [brakingPoints, maxDistAxis, maxGAxis]);

  const updateHoverFromClientX = (clientX: number) => {
    const svg = svgRef.current;
    if (!svg || distanceSeries.length === 0) return;

    const rect = svg.getBoundingClientRect();
    const relX = ((clientX - rect.left) / rect.width) * SVG_W;
    const clampedX = Math.max(PAD.left, Math.min(PAD.left + PLOT_W, relX));
    const targetDist = ((clampedX - PAD.left) / PLOT_W) * maxDistAxis;

    let nearest = 0;
    let bestDiff = Infinity;
    for (let i = 0; i < distanceSeries.length; i++) {
      const diff = Math.abs(distanceSeries[i].distanceM - targetDist);
      if (diff < bestDiff) {
        bestDiff = diff;
        nearest = i;
      }
    }
    setHoverIdx(nearest);
  };

  const handlePointerMove = (e: PointerEvent<SVGSVGElement>) => {
    if (activeTab !== 'distance') return;
    updateHoverFromClientX(e.clientX);
  };

  const handlePointerDown = (e: PointerEvent<SVGSVGElement>) => {
    if (activeTab !== 'distance') return;
    e.currentTarget.setPointerCapture(e.pointerId);
    updateHoverFromClientX(e.clientX);
  };

  // When pointer leaves chart, cleanly revert telemetry strip to the standstill summary
  const activePoint: BrakingDistancePoint =
    hoverIdx !== null && distanceSeries[hoverIdx]
      ? distanceSeries[hoverIdx]
      : {
          distanceM: result.totalDistanceM,
          timeSec: result.totalTimeSec,
          speedKmh: 0,
          decelG: result.avgDecelG,
          rotorTempC: result.peakRotorTempC,
          phase: 'braking',
        };

  const yTickRatios = [0, 0.25, 0.5, 0.75, 1];
  const distTickCount = 5;
  const distTicks = Array.from({ length: distTickCount + 1 }, (_, i) =>
    Math.round((maxDistAxis * i) / distTickCount)
  );

  // --- Thermal & Fade Chart Scales (Stops 1..5) ---
  const maxRepeatDist = useMemo(() => {
    const peak = repeatStops.reduce((m, s) => Math.max(m, s.brakingDistanceM), 40);
    return niceCeil(peak * 1.18, 10);
  }, [repeatStops]);

  const fadeThresholdC =
    inputs.brakeType === 'ccb'
      ? BRAKING_CONSTANTS.CCB_FADE_START_C
      : BRAKING_CONSTANTS.STEEL_FADE_START_C;

  const maxTempAxis = useMemo(() => {
    const peak = repeatStops.reduce((m, s) => Math.max(m, s.peakRotorTempC), fadeThresholdC + 100);
    return niceCeil(Math.max(peak, fadeThresholdC + 80) * 1.12, 100);
  }, [repeatStops, fadeThresholdC]);

  const xForStop = (idx: number) =>
    PAD.left + ((idx + 0.5) / Math.max(1, repeatStops.length)) * PLOT_W;
  const yForRepeatDist = (d: number) =>
    BASELINE_Y - (Math.max(0, d) / maxRepeatDist) * PLOT_H;
  const yForTemp = (c: number) =>
    BASELINE_Y - (Math.max(0, c) / maxTempAxis) * PLOT_H;

  const tempLinePath = useMemo(
    () =>
      buildPath(
        repeatStops.map((s, idx) => ({
          x: xForStop(idx),
          y: yForTemp(s.peakRotorTempC),
        }))
      ),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [repeatStops, maxTempAxis]
  );

  const fadeLineY = yForTemp(fadeThresholdC);
  const reactEndX = xForDist(reactionDistanceM);

  return (
    <section className="flex h-full min-h-0 flex-col overflow-hidden rounded-xl border border-silver/15 bg-anthracite">
      {/* Header: Single-Row Chart Tabs */}
      <div className="flex shrink-0 items-center border-b border-silver/15 px-3 py-2">
        <div
          className="inline-flex max-w-full flex-nowrap items-center gap-1 overflow-x-auto rounded-md border border-silver/20 bg-carbon p-0.5"
          role="tablist"
          aria-label="Braking charts"
        >
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'distance'}
            onClick={() => setActiveTab('distance')}
            className={`whitespace-nowrap rounded px-2.5 py-1 font-mono text-[11px] font-medium tracking-wide transition-colors ${
              activeTab === 'distance'
                ? 'bg-racing text-white'
                : 'text-silver hover:text-white'
            }`}
          >
            {bDict.charts.distanceTab}
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'thermal'}
            onClick={() => {
              setActiveTab('thermal');
              setHoverIdx(null);
            }}
            className={`whitespace-nowrap rounded px-2.5 py-1 font-mono text-[11px] font-medium tracking-wide transition-colors ${
              activeTab === 'thermal'
                ? 'bg-racing text-white'
                : 'text-silver hover:text-white'
            }`}
          >
            {bDict.charts.thermalTab}
          </button>
        </div>
      </div>

      {/* Live Telemetry Strip (Distance Chart) */}
      {activeTab === 'distance' && (
        <div className="grid shrink-0 grid-cols-2 divide-x divide-y divide-silver/15 border-b border-silver/15 bg-carbon/60 sm:grid-cols-4 sm:divide-y-0">
          <div className="px-3 py-2">
            <p className="font-mono text-[9.5px] uppercase tracking-[0.14em] text-silver">
              {bDict.charts.distanceLabel}
            </p>
            <p className="telemetry-num mt-0.5 font-mono text-xs font-semibold text-white sm:text-sm">
              {activePoint.distanceM.toLocaleString(numLocale, {
                minimumFractionDigits: 1,
                maximumFractionDigits: 1,
              })}{' '}
              <span className="text-[11px] font-normal text-silver">{dict.units.m}</span>
            </p>
          </div>

          <div className="px-3 py-2">
            <p className="flex items-center gap-1.5 font-mono text-[9.5px] uppercase tracking-[0.14em] text-silver">
              <span className="h-2 w-2 rounded-full bg-racing" />
              {bDict.charts.speedLabel}
            </p>
            <p className="telemetry-num mt-0.5 font-mono text-xs font-semibold text-white sm:text-sm">
              {Math.round(activePoint.speedKmh).toLocaleString(numLocale)}{' '}
              <span className="text-[11px] font-normal text-silver">{dict.units.kmh}</span>
            </p>
          </div>

          <div className="px-3 py-2">
            <p className="flex items-center gap-1.5 font-mono text-[9.5px] uppercase tracking-[0.14em] text-silver">
              <span className="h-2 w-2 rounded-full bg-sky-400" />
              {bDict.charts.decelLabel}
            </p>
            <p className="telemetry-num mt-0.5 font-mono text-xs font-semibold text-white sm:text-sm">
              {activePoint.decelG.toLocaleString(numLocale, {
                minimumFractionDigits: 2,
                maximumFractionDigits: 2,
              })}{' '}
              <span className="text-[11px] font-normal text-silver">G</span>
            </p>
          </div>

          <div className="px-3 py-2">
            <p className="font-mono text-[9.5px] uppercase tracking-[0.14em] text-silver">
              {bDict.charts.tempLabel}
            </p>
            <p className="telemetry-num mt-0.5 font-mono text-xs font-semibold text-white sm:text-sm">
              {activePoint.rotorTempC}
              <span className="ml-0.5 text-[11px] font-normal text-silver">°C</span>
            </p>
          </div>
        </div>
      )}

      {/* SVG Plot Area */}
      <div className="flex min-h-0 flex-1 items-center justify-center p-2.5 sm:p-3.5">
        {activeTab === 'distance' ? (
          <svg
            ref={svgRef}
            viewBox={`0 0 ${SVG_W} ${SVG_H}`}
            role="img"
            aria-label={bDict.charts.distanceTab}
            onPointerMove={handlePointerMove}
            onPointerDown={handlePointerDown}
            onPointerLeave={() => setHoverIdx(null)}
            className="h-auto max-h-full w-full cursor-crosshair touch-none select-none overflow-hidden"
          >
            {/* Shaded Reaction Zone if reactionTimeSec > 0 */}
            {reactionDistanceM > 0 && (
              <g>
                <rect
                  x={PAD.left}
                  y={PAD.top}
                  width={Math.max(0, reactEndX - PAD.left)}
                  height={PLOT_H}
                  fill="#F59E0B"
                  fillOpacity="0.1"
                />
                <line
                  x1={reactEndX}
                  y1={PAD.top}
                  x2={reactEndX}
                  y2={BASELINE_Y}
                  stroke="#F59E0B"
                  strokeOpacity="0.65"
                  strokeWidth="1.2"
                  strokeDasharray="4 3"
                />
                {reactEndX - PAD.left > 56 && (
                  <text
                    x={(PAD.left + reactEndX) / 2}
                    y={PAD.top + 14}
                    textAnchor="middle"
                    fill="#FBBF24"
                    fontSize="9.5"
                    fontFamily="var(--font-jetbrains-mono), monospace"
                  >
                    {bDict.charts.reactionZone}
                  </text>
                )}
              </g>
            )}

            {/* Horizontal Grid + Dual Y-Axes */}
            {yTickRatios.map((ratio) => {
              const y = BASELINE_Y - ratio * PLOT_H;
              const speedTick = Math.round(ratio * maxSpeedAxis);
              const gTick = (ratio * maxGAxis).toFixed(2);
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
                    fill="#38BDF8"
                    fontSize="10"
                    fontFamily="var(--font-jetbrains-mono), monospace"
                  >
                    {gTick}
                  </text>
                </g>
              );
            })}

            {/* Axis Titles */}
            <text
              x={PAD.left - 10}
              y={PAD.top - 10}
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
              y={PAD.top - 10}
              textAnchor="start"
              fill="#38BDF8"
              fontSize="10"
              fontWeight="600"
              fontFamily="var(--font-jetbrains-mono), monospace"
            >
              G
            </text>

            {/* Vertical Distance Ticks */}
            {distTicks.map((d) => {
              const x = xForDist(d);
              return (
                <g key={d}>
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
                    {d}
                    {dict.units.m}
                  </text>
                </g>
              );
            })}

            {/* Reaction Phase Speed Line (Amber Dashed) */}
            {reactionSpeedPath && (
              <path
                d={reactionSpeedPath}
                fill="none"
                stroke="#F59E0B"
                strokeWidth="2.2"
                strokeDasharray="5 4"
                strokeLinecap="round"
              />
            )}

            {/* Deceleration (G) Curve (Ice Blue) */}
            <path
              d={decelPath}
              fill="none"
              stroke="#38BDF8"
              strokeOpacity="0.9"
              strokeWidth="2"
              strokeLinejoin="round"
            />

            {/* Braking Speed Curve (Racing Red) */}
            <path
              d={brakingSpeedPath}
              fill="none"
              stroke="#DC2626"
              strokeWidth="2.6"
              strokeLinecap="round"
              strokeLinejoin="round"
            />

            {/* Clean Standstill Finish Line */}
            {result.totalDistanceM > 0 && (
              <g>
                <line
                  x1={xForDist(result.totalDistanceM)}
                  y1={PAD.top}
                  x2={xForDist(result.totalDistanceM)}
                  y2={BASELINE_Y}
                  stroke="#FAFAFA"
                  strokeOpacity="0.45"
                  strokeWidth="1.15"
                  strokeDasharray="3 3"
                />
                <circle
                  cx={xForDist(result.totalDistanceM)}
                  cy={BASELINE_Y}
                  r="3.5"
                  fill="#DC2626"
                  stroke="#0B0B0D"
                  strokeWidth="1.5"
                />
                <text
                  x={xForDist(result.totalDistanceM) - 6}
                  y={PAD.top + 12}
                  textAnchor="end"
                  fill="#E4E4E7"
                  fontSize="9.5"
                  fontWeight="600"
                  fontFamily="var(--font-jetbrains-mono), monospace"
                >
                  {bDict.charts.stopMarker}:{' '}
                  {result.totalDistanceM.toLocaleString(numLocale, {
                    minimumFractionDigits: 1,
                    maximumFractionDigits: 1,
                  })}{' '}
                  {dict.units.m}
                </text>
              </g>
            )}

            {/* Interactive Crosshair */}
            {hoverIdx !== null && (
              <g>
                <line
                  x1={xForDist(activePoint.distanceM)}
                  y1={PAD.top}
                  x2={xForDist(activePoint.distanceM)}
                  y2={BASELINE_Y}
                  stroke="#FAFAFA"
                  strokeOpacity="0.4"
                  strokeWidth="1"
                  strokeDasharray="3 3"
                />
                <circle
                  cx={xForDist(activePoint.distanceM)}
                  cy={yForG(activePoint.decelG)}
                  r="4.2"
                  fill="#38BDF8"
                  stroke="#0B0B0D"
                  strokeWidth="1.75"
                />
                <circle
                  cx={xForDist(activePoint.distanceM)}
                  cy={yForSpeed(activePoint.speedKmh)}
                  r="4.8"
                  fill={activePoint.phase === 'reaction' ? '#F59E0B' : '#DC2626'}
                  stroke="#0B0B0D"
                  strokeWidth="2"
                />
              </g>
            )}
          </svg>
        ) : (
          /* Thermal & Fade Progression Chart (1..5 Consecutive Stops) */
          <svg
            viewBox={`0 0 ${SVG_W} ${SVG_H}`}
            role="img"
            aria-label={bDict.charts.thermalTab}
            className="h-auto max-h-full w-full select-none overflow-hidden"
          >
            {/* Horizontal Grid + Dual Y-Axes (Distance m left, Temp °C right) */}
            {yTickRatios.map((ratio) => {
              const y = BASELINE_Y - ratio * PLOT_H;
              const distTick = Math.round(ratio * maxRepeatDist);
              const tempTick = Math.round(ratio * maxTempAxis);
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
                    {distTick}
                  </text>
                  <text
                    x={SVG_W - PAD.right + 10}
                    y={y + 3.5}
                    textAnchor="start"
                    fill="#F59E0B"
                    fontSize="10"
                    fontFamily="var(--font-jetbrains-mono), monospace"
                  >
                    {tempTick}°
                  </text>
                </g>
              );
            })}

            {/* Axis Titles */}
            <text
              x={PAD.left - 10}
              y={PAD.top - 10}
              textAnchor="end"
              fill="#E4E4E7"
              fontSize="10"
              fontWeight="600"
              fontFamily="var(--font-jetbrains-mono), monospace"
            >
              {dict.units.m}
            </text>
            <text
              x={SVG_W - PAD.right + 10}
              y={PAD.top - 10}
              textAnchor="start"
              fill="#F59E0B"
              fontSize="10"
              fontWeight="600"
              fontFamily="var(--font-jetbrains-mono), monospace"
            >
              °C
            </text>

            {/* Fade Onset Threshold Line */}
            <line
              x1={PAD.left}
              y1={fadeLineY}
              x2={SVG_W - PAD.right}
              y2={fadeLineY}
              stroke="#DC2626"
              strokeOpacity="0.6"
              strokeWidth="1.2"
              strokeDasharray="4 4"
            />
            <text
              x={PAD.left + 6}
              y={fadeLineY - 5}
              textAnchor="start"
              fill="#F87171"
              fontSize="9.5"
              fontFamily="var(--font-jetbrains-mono), monospace"
            >
              {bDict.charts.fadeThreshold} ({fadeThresholdC}°C)
            </text>

            {/* Braking Distance Bars per Stop (1..5) */}
            {repeatStops.map((stop, idx) => {
              const cx = xForStop(idx);
              const barW = 46;
              const barTop = yForRepeatDist(stop.brakingDistanceM);
              const barH = Math.max(2, BASELINE_Y - barTop);
              const isSelected = stop.stopNumber === inputs.consecutiveStops;

              return (
                <g key={stop.stopNumber}>
                  <rect
                    x={cx - barW / 2}
                    y={barTop}
                    width={barW}
                    height={barH}
                    rx="4"
                    fill={isSelected ? '#DC2626' : '#3F3F46'}
                    fillOpacity={isSelected ? '0.85' : '0.65'}
                  />
                  <text
                    x={cx}
                    y={barTop - 6}
                    textAnchor="middle"
                    fill={isSelected ? '#FAFAFA' : '#A1A1AA'}
                    fontSize="10"
                    fontWeight="600"
                    fontFamily="var(--font-jetbrains-mono), monospace"
                  >
                    {stop.brakingDistanceM.toFixed(1)}m
                  </text>
                  <text
                    x={cx}
                    y={BASELINE_Y + 18}
                    textAnchor="middle"
                    fill={isSelected ? '#FAFAFA' : '#A1A1AA'}
                    fontSize="10"
                    fontWeight={isSelected ? '700' : '400'}
                    fontFamily="var(--font-jetbrains-mono), monospace"
                  >
                    #{stop.stopNumber}
                  </text>
                </g>
              );
            })}

            {/* Peak Rotor Temperature Curve (Amber) */}
            <path
              d={tempLinePath}
              fill="none"
              stroke="#F59E0B"
              strokeWidth="2.4"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            {repeatStops.map((stop, idx) => {
              const cx = xForStop(idx);
              const cy = yForTemp(stop.peakRotorTempC);
              const isSelected = stop.stopNumber === inputs.consecutiveStops;
              return (
                <g key={`temp-${stop.stopNumber}`}>
                  <circle
                    cx={cx}
                    cy={cy}
                    r={isSelected ? '5.5' : '4'}
                    fill="#F59E0B"
                    stroke="#0B0B0D"
                    strokeWidth="2"
                  />
                  <text
                    x={cx}
                    y={cy - 9}
                    textAnchor="middle"
                    fill="#FBBF24"
                    fontSize="9.5"
                    fontWeight="600"
                    fontFamily="var(--font-jetbrains-mono), monospace"
                  >
                    {stop.peakRotorTempC}°C
                  </text>
                </g>
              );
            })}
          </svg>
        )}
      </div>

      {activeTab === 'distance' && (
        <div className="shrink-0 border-t border-silver/15 bg-carbon/40 px-3.5 py-1.5 text-right">
          <p className="text-[10.5px] text-silver/75">{bDict.charts.scrubHint}</p>
        </div>
      )}
    </section>
  );
}
