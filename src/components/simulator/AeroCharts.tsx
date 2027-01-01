'use client';

import { useMemo, useRef, useState, type PointerEvent } from 'react';
import type { Locale } from '@/i18n/config';
import type { Dictionary } from '@/i18n/get-dictionary';
import type { AeroPointMetrics, AeroResult } from '@/lib/physics/aero';

interface AeroChartsProps {
  result: AeroResult;
  locale: Locale;
  dict: Dictionary['simulator'];
}

const SVG_W = 760;
const SVG_H = 300;
const PAD = { top: 26, right: 26, bottom: 36, left: 56 };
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

export function AeroCharts({ result, locale, dict }: AeroChartsProps) {
  const cDict = dict.aero.chart;
  const numLocale = locale === 'tr' ? 'tr-TR' : 'en-US';
  const hpUnit = locale === 'tr' ? 'BG' : 'HP';

  const [hoverIdx, setHoverIdx] = useState<number | null>(null);
  const svgRef = useRef<SVGSVGElement | null>(null);

  const { powerCurve, wheelPowerHp, vmaxKmh, atTestSpeed } = result;

  const maxSpeedAxis = useMemo(() => {
    const last = powerCurve[powerCurve.length - 1]?.speedKmh ?? 360;
    return Math.max(300, last);
  }, [powerCurve]);

  const maxPowerAxis = useMemo(() => {
    const curveMax = powerCurve.reduce(
      (m, p) => Math.max(m, p.totalRequiredPowerHp),
      wheelPowerHp * 1.15
    );
    return niceCeil(Math.min(curveMax, wheelPowerHp * 1.55), 100);
  }, [powerCurve, wheelPowerHp]);

  const xForSpeed = (s: number) =>
    PAD.left + (Math.max(0, Math.min(maxSpeedAxis, s)) / maxSpeedAxis) * PLOT_W;
  const yForPower = (hp: number) =>
    BASELINE_Y - (Math.max(0, Math.min(maxPowerAxis, hp)) / maxPowerAxis) * PLOT_H;

  const aeroPath = useMemo(
    () =>
      buildPath(
        powerCurve.map((p) => ({
          x: xForSpeed(p.speedKmh),
          y: yForPower(p.aeroPowerHp),
        }))
      ),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [powerCurve, maxSpeedAxis, maxPowerAxis]
  );

  const rollingPath = useMemo(
    () =>
      buildPath(
        powerCurve.map((p) => ({
          x: xForSpeed(p.speedKmh),
          y: yForPower(p.rollingPowerHp),
        }))
      ),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [powerCurve, maxSpeedAxis, maxPowerAxis]
  );

  const totalPath = useMemo(
    () =>
      buildPath(
        powerCurve.map((p) => ({
          x: xForSpeed(p.speedKmh),
          y: yForPower(p.totalRequiredPowerHp),
        }))
      ),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [powerCurve, maxSpeedAxis, maxPowerAxis]
  );

  const updateHover = (clientX: number) => {
    const svg = svgRef.current;
    if (!svg || powerCurve.length === 0) return;
    const rect = svg.getBoundingClientRect();
    const relX = ((clientX - rect.left) / rect.width) * SVG_W;
    const clampedX = Math.max(PAD.left, Math.min(PAD.left + PLOT_W, relX));
    const targetSpeed = ((clampedX - PAD.left) / PLOT_W) * maxSpeedAxis;

    let nearest = 0;
    let bestDiff = Infinity;
    for (let i = 0; i < powerCurve.length; i++) {
      const diff = Math.abs(powerCurve[i].speedKmh - targetSpeed);
      if (diff < bestDiff) {
        bestDiff = diff;
        nearest = i;
      }
    }
    setHoverIdx(nearest);
  };

  const handlePointerMove = (e: PointerEvent<SVGSVGElement>) =>
    updateHover(e.clientX);
  const handlePointerDown = (e: PointerEvent<SVGSVGElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    updateHover(e.clientX);
  };

  const activePoint: AeroPointMetrics =
    hoverIdx !== null && powerCurve[hoverIdx] ? powerCurve[hoverIdx] : atTestSpeed;

  const yTickRatios = [0, 0.25, 0.5, 0.75, 1];
  const speedTicks = useMemo(() => {
    const step = maxSpeedAxis > 360 ? 60 : 50;
    const ticks: number[] = [];
    for (let s = 0; s <= maxSpeedAxis; s += step) ticks.push(s);
    return ticks;
  }, [maxSpeedAxis]);

  const wheelPowerY = yForPower(wheelPowerHp);
  const vmaxX = xForSpeed(vmaxKmh);

  return (
    <div className="flex h-full min-h-0 flex-col">
      {/* Live Readout Strip */}
      <div className="grid shrink-0 grid-cols-2 divide-x divide-y divide-silver/15 border-b border-silver/15 bg-carbon/60 sm:grid-cols-4 sm:divide-y-0">
        <div className="px-3 py-2">
          <p className="font-mono text-[9.5px] uppercase tracking-[0.14em] text-silver">
            {cDict.speedLabel}
          </p>
          <p className="telemetry-num mt-0.5 font-mono text-xs font-semibold text-white sm:text-sm">
            {Math.round(activePoint.speedKmh)}{' '}
            <span className="text-[11px] font-normal text-silver">{dict.units.kmh}</span>
          </p>
        </div>

        <div className="px-3 py-2">
          <p className="flex items-center gap-1.5 font-mono text-[9.5px] uppercase tracking-[0.14em] text-silver">
            <span className="h-2 w-2 rounded-full bg-racing" />
            {cDict.aeroPower}
          </p>
          <p className="telemetry-num mt-0.5 font-mono text-xs font-semibold text-white sm:text-sm">
            {activePoint.aeroPowerHp.toLocaleString(numLocale, {
              minimumFractionDigits: 1,
              maximumFractionDigits: 1,
            })}{' '}
            <span className="text-[11px] font-normal text-silver">{hpUnit}</span>
          </p>
        </div>

        <div className="px-3 py-2">
          <p className="flex items-center gap-1.5 font-mono text-[9.5px] uppercase tracking-[0.14em] text-silver">
            <span className="h-2 w-2 rounded-full bg-violet-400" />
            {cDict.rollingPower}
          </p>
          <p className="telemetry-num mt-0.5 font-mono text-xs font-semibold text-white sm:text-sm">
            {activePoint.rollingPowerHp.toLocaleString(numLocale, {
              minimumFractionDigits: 1,
              maximumFractionDigits: 1,
            })}{' '}
            <span className="text-[11px] font-normal text-silver">{hpUnit}</span>
          </p>
        </div>

        <div className="px-3 py-2">
          <p className="flex items-center gap-1.5 font-mono text-[9.5px] uppercase tracking-[0.14em] text-silver">
            <span className="h-2 w-2 rounded-full bg-white" />
            {cDict.totalPower}
          </p>
          <p className="telemetry-num mt-0.5 font-mono text-xs font-semibold text-white sm:text-sm">
            {activePoint.totalRequiredPowerHp.toLocaleString(numLocale, {
              minimumFractionDigits: 1,
              maximumFractionDigits: 1,
            })}{' '}
            <span className="text-[11px] font-normal text-silver">{hpUnit}</span>
          </p>
        </div>
      </div>

      {/* SVG Plot Area */}
      <div className="flex min-h-0 flex-1 items-center justify-center p-2.5 sm:p-3.5">
        <svg
          ref={svgRef}
          viewBox={`0 0 ${SVG_W} ${SVG_H}`}
          role="img"
          aria-label={dict.aero.views.chartTab}
          onPointerMove={handlePointerMove}
          onPointerDown={handlePointerDown}
          onPointerLeave={() => setHoverIdx(null)}
          className="h-auto max-h-full w-full cursor-crosshair touch-none select-none overflow-hidden"
        >
          {/* Horizontal Grid */}
          {yTickRatios.map((ratio) => {
            const y = BASELINE_Y - ratio * PLOT_H;
            const pTick = Math.round(ratio * maxPowerAxis);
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
                  {pTick}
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
            {hpUnit}
          </text>

          {/* Vertical Speed Ticks */}
          {speedTicks.map((spd) => {
            const x = xForSpeed(spd);
            return (
              <g key={spd}>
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
                  {spd}
                </text>
              </g>
            );
          })}

          {/* Available Wheel Power Line (Sky Blue Dashed) */}
          <line
            x1={PAD.left}
            y1={wheelPowerY}
            x2={SVG_W - PAD.right}
            y2={wheelPowerY}
            stroke="#38BDF8"
            strokeWidth="1.6"
            strokeDasharray="5 4"
          />
          <text
            x={PAD.left + 6}
            y={wheelPowerY - 6}
            textAnchor="start"
            fill="#38BDF8"
            fontSize="9.5"
            fontWeight="600"
            fontFamily="var(--font-jetbrains-mono), monospace"
          >
            {cDict.wheelPower}: {wheelPowerHp} {hpUnit}
          </text>

          {/* Rolling Resistance Power Curve (Violet) */}
          <path
            d={rollingPath}
            fill="none"
            stroke="#A78BFA"
            strokeWidth="1.75"
            strokeLinecap="round"
          />

          {/* Aero Drag Power Curve (Racing Red) */}
          <path
            d={aeroPath}
            fill="none"
            stroke="#DC2626"
            strokeWidth="2.2"
            strokeLinecap="round"
          />

          {/* Total Required Power Curve (White) */}
          <path
            d={totalPath}
            fill="none"
            stroke="#FAFAFA"
            strokeWidth="2.5"
            strokeLinecap="round"
          />

          {/* Exact Vmax Equilibrium Intersection */}
          {vmaxKmh <= maxSpeedAxis && (
            <g>
              <line
                x1={vmaxX}
                y1={wheelPowerY}
                x2={vmaxX}
                y2={BASELINE_Y}
                stroke="#38BDF8"
                strokeOpacity="0.6"
                strokeWidth="1.25"
                strokeDasharray="3 3"
              />
              <circle
                cx={vmaxX}
                cy={wheelPowerY}
                r="5.5"
                fill="#38BDF8"
                stroke="#0B0B0D"
                strokeWidth="2"
              />
              <text
                x={vmaxX > SVG_W - PAD.right - 95 ? vmaxX - 8 : vmaxX + 8}
                y={wheelPowerY + 14}
                textAnchor={vmaxX > SVG_W - PAD.right - 95 ? 'end' : 'start'}
                fill="#E0F2FE"
                fontSize="10"
                fontWeight="700"
                fontFamily="var(--font-jetbrains-mono), monospace"
              >
                {cDict.vmaxMarker}: {vmaxKmh.toFixed(1)} {dict.units.kmh}
              </text>
            </g>
          )}

          {/* Active / Scrubbed Speed Crosshair */}
          <g>
            <line
              x1={xForSpeed(activePoint.speedKmh)}
              y1={PAD.top}
              x2={xForSpeed(activePoint.speedKmh)}
              y2={BASELINE_Y}
              stroke="#FAFAFA"
              strokeOpacity={hoverIdx !== null ? '0.45' : '0.22'}
              strokeWidth="1"
              strokeDasharray="3 3"
            />
            <circle
              cx={xForSpeed(activePoint.speedKmh)}
              cy={yForPower(activePoint.totalRequiredPowerHp)}
              r="4.5"
              fill="#FAFAFA"
              stroke="#0B0B0D"
              strokeWidth="2"
            />
            <circle
              cx={xForSpeed(activePoint.speedKmh)}
              cy={yForPower(activePoint.aeroPowerHp)}
              r="4"
              fill="#DC2626"
              stroke="#0B0B0D"
              strokeWidth="1.75"
            />
          </g>
        </svg>
      </div>

      <div className="shrink-0 border-t border-silver/15 bg-carbon/40 px-3.5 py-1.5 text-right">
        <p className="text-[10.5px] text-silver/75">{cDict.scrubHint}</p>
      </div>
    </div>
  );
}
