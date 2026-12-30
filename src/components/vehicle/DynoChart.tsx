'use client';

import { useMemo, useRef, useState, type PointerEvent } from 'react';
import { Activity } from 'lucide-react';
import type { Locale } from '@/i18n/config';
import type { Dictionary } from '@/i18n/get-dictionary';
import type { DynoPoint, EngineCurve } from '@/lib/engineering/dyno';

interface DynoChartProps {
  curve: EngineCurve;
  locale: Locale;
  dict: Dictionary['detail']['dyno'];
}

type PowerUnit = 'ps' | 'kw';

const SVG_WIDTH = 760;
const SVG_HEIGHT = 320;
const PAD = { top: 28, right: 56, bottom: 38, left: 56 };
const PLOT_W = SVG_WIDTH - PAD.left - PAD.right;
const PLOT_H = SVG_HEIGHT - PAD.top - PAD.bottom;

function niceCeil(value: number, step: number): number {
  return Math.max(step, Math.ceil(value / step) * step);
}

function buildPolylinePath(coords: Array<{ x: number; y: number }>): string {
  if (coords.length === 0) return '';
  return coords
    .map((pt, idx) => `${idx === 0 ? 'M' : 'L'} ${pt.x.toFixed(1)} ${pt.y.toFixed(1)}`)
    .join(' ');
}

function buildAreaPath(
  coords: Array<{ x: number; y: number }>,
  baselineY: number
): string {
  if (coords.length === 0) return '';
  const line = buildPolylinePath(coords);
  const last = coords[coords.length - 1];
  const first = coords[0];
  return `${line} L ${last.x.toFixed(1)} ${baselineY.toFixed(1)} L ${first.x.toFixed(1)} ${baselineY.toFixed(1)} Z`;
}

export function DynoChart({ curve, locale, dict }: DynoChartProps) {
  const [powerUnit, setPowerUnit] = useState<PowerUnit>('ps');
  const [activeIndex, setActiveIndex] = useState<number | null>(null);
  const svgRef = useRef<SVGSVGElement | null>(null);

  const { points, idleRpm, redlineRpm, maxRpm, peakTorque, peakPower } = curve;

  const numLocale = locale === 'tr' ? 'tr-TR' : 'en-US';

  // Compute Y-axis ceilings.
  // In PS/BG mode, Power & Torque share the same Y-axis max so the curves cross
  // at the physically exact 7023.5 RPM point!
  const { powerMax, torqueMax } = useMemo(() => {
    const rawTorqueMax = peakTorque.torqueNm;
    const rawPowerMax =
      powerUnit === 'ps' ? peakPower.powerPs : peakPower.powerKw;

    if (powerUnit === 'ps') {
      const sharedMax = niceCeil(Math.max(rawTorqueMax, rawPowerMax) * 1.12, 100);
      return { powerMax: sharedMax, torqueMax: sharedMax };
    }

    return {
      powerMax: niceCeil(rawPowerMax * 1.15, 100),
      torqueMax: niceCeil(rawTorqueMax * 1.12, 100),
    };
  }, [peakTorque.torqueNm, peakPower.powerPs, peakPower.powerKw, powerUnit]);

  const rpmSpan = Math.max(1, maxRpm - idleRpm);

  const xForRpm = (rpm: number) =>
    PAD.left + ((rpm - idleRpm) / rpmSpan) * PLOT_W;

  const yForPower = (val: number) =>
    PAD.top + PLOT_H - (Math.max(0, val) / powerMax) * PLOT_H;

  const yForTorque = (val: number) =>
    PAD.top + PLOT_H - (Math.max(0, val) / torqueMax) * PLOT_H;

  const powerCoords = useMemo(
    () =>
      points.map((pt) => ({
        x: xForRpm(pt.rpm),
        y: yForPower(powerUnit === 'ps' ? pt.powerPs : pt.powerKw),
      })),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [points, powerUnit, powerMax, idleRpm, rpmSpan]
  );

  const torqueCoords = useMemo(
    () =>
      points.map((pt) => ({
        x: xForRpm(pt.rpm),
        y: yForTorque(pt.torqueNm),
      })),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [points, torqueMax, idleRpm, rpmSpan]
  );

  const baselineY = PAD.top + PLOT_H;
  const powerLinePath = useMemo(() => buildPolylinePath(powerCoords), [powerCoords]);
  const powerAreaPath = useMemo(
    () => buildAreaPath(powerCoords, baselineY),
    [powerCoords, baselineY]
  );
  const torqueLinePath = useMemo(
    () => buildPolylinePath(torqueCoords),
    [torqueCoords]
  );
  const torqueAreaPath = useMemo(
    () => buildAreaPath(torqueCoords, baselineY),
    [torqueCoords, baselineY]
  );

  // Horizontal grid ticks (5 steps)
  const yTickRatios = [0, 0.25, 0.5, 0.75, 1];

  // Clean RPM X-axis ticks
  const xTicks = useMemo(() => {
    const step = maxRpm >= 12000 ? 3000 : 1000;
    const ticks: number[] = [];
    const startTick = Math.ceil(idleRpm / step) * step;
    for (let rpm = startTick; rpm <= maxRpm; rpm += step) {
      ticks.push(rpm);
    }
    return ticks;
  }, [idleRpm, maxRpm]);

  const redlineX = xForRpm(redlineRpm);
  const maxRpmX = xForRpm(maxRpm);

  const peakPowerVal =
    powerUnit === 'ps' ? peakPower.powerPs : peakPower.powerKw;
  const peakPowerCoord = {
    x: xForRpm(peakPower.rpm),
    y: yForPower(peakPowerVal),
  };
  const peakTorqueCoord = {
    x: xForRpm(peakTorque.rpm),
    y: yForTorque(peakTorque.torqueNm),
  };

  // Interactive pointer / touch scrubbing
  const updateActiveFromClientX = (clientX: number) => {
    const svg = svgRef.current;
    if (!svg || points.length === 0) return;

    const rect = svg.getBoundingClientRect();
    const relativeX = ((clientX - rect.left) / rect.width) * SVG_WIDTH;
    const clampedX = Math.max(PAD.left, Math.min(PAD.left + PLOT_W, relativeX));
    const targetRpm = idleRpm + ((clampedX - PAD.left) / PLOT_W) * rpmSpan;

    let nearestIdx = 0;
    let minDist = Infinity;
    for (let i = 0; i < points.length; i++) {
      const dist = Math.abs(points[i].rpm - targetRpm);
      if (dist < minDist) {
        minDist = dist;
        nearestIdx = i;
      }
    }

    setActiveIndex(nearestIdx);
  };

  const handlePointerMove = (e: PointerEvent<SVGSVGElement>) => {
    updateActiveFromClientX(e.clientX);
  };

  const handlePointerDown = (e: PointerEvent<SVGSVGElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    updateActiveFromClientX(e.clientX);
  };

  const handlePointerLeave = () => {
    setActiveIndex(null);
  };

  const activePoint: DynoPoint =
    activeIndex !== null && points[activeIndex]
      ? points[activeIndex]
      : peakPower;

  const activeX = xForRpm(activePoint.rpm);
  const activePowerY = yForPower(
    powerUnit === 'ps' ? activePoint.powerPs : activePoint.powerKw
  );
  const activeTorqueY = yForTorque(activePoint.torqueNm);

  const activePowerUnitLabel = powerUnit === 'ps' ? dict.unitPs : dict.unitKw;
  const formatInt = (v: number) => Math.round(v).toLocaleString(numLocale);

  return (
    <section
      aria-label={dict.title}
      className="overflow-hidden rounded-xl border border-silver/15 bg-anthracite"
    >
      {/* Header: Title, Physics Honesty Badge & Unit Toggle */}
      <div className="flex flex-col gap-4 border-b border-silver/15 p-5 sm:flex-row sm:items-center sm:justify-between sm:p-6">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <p className="font-mono text-[11px] font-medium uppercase tracking-[0.2em] text-silver">
              {dict.eyebrow}
            </p>
            <span className="inline-flex items-center gap-1.5 rounded border border-silver/20 bg-carbon px-2 py-0.5 font-mono text-[10px] font-medium text-silver">
              <Activity className="h-3 w-3 text-racing" />
              {curve.source === 'measured'
                ? dict.measuredBadge
                : dict.physicsBadge}
            </span>
          </div>
          <h2 className="mt-1.5 text-lg font-semibold tracking-tight text-white sm:text-xl">
            {dict.title}
          </h2>
          <p className="mt-0.5 text-xs text-silver">
            {dict.archetypes[curve.archetype]}
          </p>
        </div>

        {/* Power Unit Toggle (BG/PS | kW) */}
        <div
          className="inline-flex self-start rounded-md border border-silver/20 bg-carbon p-0.5 sm:self-auto"
          role="group"
          aria-label="Power unit"
        >
          <button
            type="button"
            onClick={() => setPowerUnit('ps')}
            className={`rounded px-3 py-1.5 font-mono text-xs font-semibold tracking-wider transition-colors ${
              powerUnit === 'ps'
                ? 'bg-racing text-white'
                : 'text-silver hover:text-white'
            }`}
          >
            {dict.unitPs}
          </button>
          <button
            type="button"
            onClick={() => setPowerUnit('kw')}
            className={`rounded px-3 py-1.5 font-mono text-xs font-semibold tracking-wider transition-colors ${
              powerUnit === 'kw'
                ? 'bg-racing text-white'
                : 'text-silver hover:text-white'
            }`}
          >
            {dict.unitKw}
          </button>
        </div>
      </div>

      {/* Live Telemetry Readout Strip */}
      <div className="grid grid-cols-2 divide-x divide-y divide-silver/15 border-b border-silver/15 bg-carbon/60 sm:grid-cols-4 sm:divide-y-0">
        <div className="px-4 py-3">
          <p className="font-mono text-[10px] uppercase tracking-[0.16em] text-silver">
            {dict.rpmLabel}
          </p>
          <p className="telemetry-num mt-1 font-mono text-base font-semibold text-white sm:text-lg">
            {formatInt(activePoint.rpm)}
            <span className="ml-1 text-xs font-normal text-silver">RPM</span>
          </p>
        </div>

        <div className="px-4 py-3">
          <p className="flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-[0.16em] text-silver">
            <span className="h-2 w-2 rounded-full bg-zinc-200" />
            {dict.torqueLabel}
          </p>
          <p className="telemetry-num mt-1 font-mono text-base font-semibold text-white sm:text-lg">
            {formatInt(activePoint.torqueNm)}
            <span className="ml-1 text-xs font-normal text-silver">
              {dict.unitNm}
            </span>
          </p>
        </div>

        <div className="px-4 py-3">
          <p className="flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-[0.16em] text-silver">
            <span className="h-2 w-2 rounded-full bg-racing" />
            {dict.powerPsLabel}
          </p>
          <p className="telemetry-num mt-1 font-mono text-base font-semibold text-white sm:text-lg">
            {formatInt(activePoint.powerPs)}
            <span className="ml-1 text-xs font-normal text-silver">
              {dict.unitPs}
            </span>
          </p>
        </div>

        <div className="px-4 py-3">
          <p className="font-mono text-[10px] uppercase tracking-[0.16em] text-silver">
            {dict.powerKwLabel}
          </p>
          <p className="telemetry-num mt-1 font-mono text-base font-semibold text-white sm:text-lg">
            {formatInt(activePoint.powerKw)}
            <span className="ml-1 text-xs font-normal text-silver">
              {dict.unitKw}
            </span>
          </p>
        </div>
      </div>

      {/* Interactive SVG Dyno Plot */}
      <div className="p-3 sm:p-5">
        <svg
          ref={svgRef}
          viewBox={`0 0 ${SVG_WIDTH} ${SVG_HEIGHT}`}
          role="img"
          aria-label={dict.title}
          onPointerMove={handlePointerMove}
          onPointerDown={handlePointerDown}
          onPointerLeave={handlePointerLeave}
          className="h-auto w-full cursor-crosshair touch-none select-none overflow-visible"
        >
          <defs>
            <linearGradient id="dynoPowerFill" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#DC2626" stopOpacity="0.24" />
              <stop offset="100%" stopColor="#DC2626" stopOpacity="0.0" />
            </linearGradient>
            <linearGradient id="dynoTorqueFill" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#E4E4E7" stopOpacity="0.14" />
              <stop offset="100%" stopColor="#E4E4E7" stopOpacity="0.0" />
            </linearGradient>
          </defs>

          {/* Redline Zone Shading */}
          {redlineX < maxRpmX && (
            <g>
              <rect
                x={redlineX}
                y={PAD.top}
                width={Math.max(0, maxRpmX - redlineX)}
                height={PLOT_H}
                fill="#DC2626"
                fillOpacity="0.12"
              />
              <line
                x1={redlineX}
                y1={PAD.top}
                x2={redlineX}
                y2={baselineY}
                stroke="#DC2626"
                strokeWidth="1.25"
                strokeDasharray="4 4"
                strokeOpacity="0.8"
              />
            </g>
          )}

          {/* Horizontal Grid Lines & Dual Y-Axis Labels */}
          {yTickRatios.map((ratio) => {
            const y = baselineY - ratio * PLOT_H;
            const powerLabel = Math.round(ratio * powerMax);
            const torqueLabel = Math.round(ratio * torqueMax);
            return (
              <g key={ratio}>
                <line
                  x1={PAD.left}
                  y1={y}
                  x2={SVG_WIDTH - PAD.right}
                  y2={y}
                  stroke="#A1A1AA"
                  strokeOpacity={ratio === 0 ? '0.28' : '0.1'}
                  strokeWidth="1"
                />
                {/* Left Y-Axis: Power */}
                <text
                  x={PAD.left - 10}
                  y={y + 3.5}
                  textAnchor="end"
                  fill="#DC2626"
                  fillOpacity="0.9"
                  fontSize="10"
                  fontFamily="var(--font-jetbrains-mono), monospace"
                >
                  {powerLabel}
                </text>
                {/* Right Y-Axis: Torque */}
                <text
                  x={SVG_WIDTH - PAD.right + 10}
                  y={y + 3.5}
                  textAnchor="start"
                  fill="#A1A1AA"
                  fontSize="10"
                  fontFamily="var(--font-jetbrains-mono), monospace"
                >
                  {torqueLabel}
                </text>
              </g>
            );
          })}

          {/* Axis Unit Headers */}
          <text
            x={PAD.left - 10}
            y={PAD.top - 12}
            textAnchor="end"
            fill="#DC2626"
            fontSize="10"
            fontWeight="600"
            fontFamily="var(--font-jetbrains-mono), monospace"
          >
            {activePowerUnitLabel}
          </text>
          <text
            x={SVG_WIDTH - PAD.right + 10}
            y={PAD.top - 12}
            textAnchor="start"
            fill="#E4E4E7"
            fontSize="10"
            fontWeight="600"
            fontFamily="var(--font-jetbrains-mono), monospace"
          >
            {dict.unitNm}
          </text>

          {/* Vertical RPM Grid Lines & Labels */}
          {xTicks.map((rpm) => {
            const x = xForRpm(rpm);
            const label = rpm === 0 ? '0' : `${(rpm / 1000).toFixed(0)}k`;
            return (
              <g key={rpm}>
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
                  {label}
                </text>
              </g>
            );
          })}

          {/* Area Fills */}
          <path d={torqueAreaPath} fill="url(#dynoTorqueFill)" />
          <path d={powerAreaPath} fill="url(#dynoPowerFill)" />

          {/* Torque Curve (Metallic Silver) */}
          <path
            d={torqueLinePath}
            fill="none"
            stroke="#E4E4E7"
            strokeWidth="2.25"
            strokeLinecap="round"
            strokeLinejoin="round"
          />

          {/* Power Curve (Racing Red) */}
          <path
            d={powerLinePath}
            fill="none"
            stroke="#DC2626"
            strokeWidth="2.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />

          {/* Peak Torque Marker */}
          <g>
            <circle
              cx={peakTorqueCoord.x}
              cy={peakTorqueCoord.y}
              r="4.5"
              fill="#0B0B0D"
              stroke="#E4E4E7"
              strokeWidth="2"
            />
          </g>

          {/* Peak Power Marker */}
          <g>
            <circle
              cx={peakPowerCoord.x}
              cy={peakPowerCoord.y}
              r="4.5"
              fill="#0B0B0D"
              stroke="#DC2626"
              strokeWidth="2"
            />
          </g>

          {/* Interactive Crosshair (shown while hovering/scrubbing) */}
          {activeIndex !== null && (
            <g>
              <line
                x1={activeX}
                y1={PAD.top}
                x2={activeX}
                y2={baselineY}
                stroke="#FAFAFA"
                strokeOpacity="0.4"
                strokeWidth="1"
                strokeDasharray="3 3"
              />
              <circle
                cx={activeX}
                cy={activeTorqueY}
                r="5.5"
                fill="#E4E4E7"
                stroke="#0B0B0D"
                strokeWidth="2"
              />
              <circle
                cx={activeX}
                cy={activePowerY}
                r="5.5"
                fill="#DC2626"
                stroke="#0B0B0D"
                strokeWidth="2"
              />
            </g>
          )}
        </svg>
      </div>

      {/* Peak Summary & Legend Footer */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-silver/15 bg-carbon/40 px-4 py-3.5 sm:px-6">
        <div className="flex flex-wrap items-center gap-x-5 gap-y-2 font-mono text-xs">
          <span className="inline-flex items-center gap-2 text-white">
            <span className="h-2.5 w-2.5 rounded-full bg-racing" />
            <span className="text-silver">{dict.peakPower}:</span>
            <span className="telemetry-num font-semibold">
              {formatInt(peakPowerVal)} {activePowerUnitLabel}
            </span>
            <span className="telemetry-num text-silver">
              @ {formatInt(peakPower.rpm)} RPM
            </span>
          </span>

          <span className="inline-flex items-center gap-2 text-white">
            <span className="h-2.5 w-2.5 rounded-full bg-zinc-200" />
            <span className="text-silver">{dict.peakTorque}:</span>
            <span className="telemetry-num font-semibold">
              {formatInt(peakTorque.torqueNm)} {dict.unitNm}
            </span>
            <span className="telemetry-num text-silver">
              @ {formatInt(peakTorque.rpm)} RPM
            </span>
          </span>

          <span className="inline-flex items-center gap-2 text-white">
            <span className="h-2.5 w-2.5 rounded-sm border border-racing bg-racing/25" />
            <span className="text-silver">{dict.redline}:</span>
            <span className="telemetry-num font-semibold">
              {formatInt(redlineRpm)} RPM
            </span>
          </span>
        </div>

        <p className="text-[11px] text-silver/75">{dict.scrubHint}</p>
      </div>
    </section>
  );
}
