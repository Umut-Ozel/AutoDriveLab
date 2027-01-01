'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Flag, Play, RotateCcw, Trophy } from 'lucide-react';
import {
  getDistanceMilestone,
  sampleSimulationAtTime,
  type TimeSeriesPoint,
} from '@/lib/engineering/simulation';
import type { SimulationModuleProps } from './types';

type RaceDistance = 400 | 1000;
type PlaybackSpeed = 1 | 0.5;
type RaceStatus = 'ready' | 'racing' | 'finished';

const MARKERS_BY_DISTANCE: Record<RaceDistance, number[]> = {
  400: [0, 100, 200, 300, 400],
  1000: [0, 250, 500, 750, 1000],
};

function formatNum(value: number | null, locale: string, decimals = 2): string {
  if (value === null || !Number.isFinite(value)) return '—';
  return value.toLocaleString(locale, {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  });
}

function CarSilhouette({ accent }: { accent: 'a' | 'b' }) {
  const bodyStroke = accent === 'a' ? '#DC2626' : '#38BDF8';
  const cabinFill = accent === 'a' ? 'rgba(220,38,38,0.22)' : 'rgba(56,189,248,0.22)';
  const headGlow = accent === 'a' ? '#FCA5A5' : '#E0F2FE';

  return (
    <svg
      viewBox="0 0 64 22"
      className="h-5 w-14 shrink-0 sm:h-6 sm:w-16"
      aria-hidden="true"
    >
      {/* Aerodynamic GT silhouette */}
      <path
        d="M4 15.5 L7 10.5 L18 9.2 L28 4.8 L43 4.8 L54 9.5 L60.5 11.2 L61 15.5 L55 15.5 A4.2 4.2 0 0 0 46.6 15.5 L19.4 15.5 A4.2 4.2 0 0 0 11 15.5 Z"
        fill="#111114"
        stroke={bodyStroke}
        strokeWidth="1.4"
        strokeLinejoin="round"
      />
      {/* Cockpit canopy */}
      <path
        d="M21 9.4 L29 6 L41.5 6 L49 9.4 Z"
        fill={cabinFill}
      />
      {/* Wheels */}
      <circle cx="15.2" cy="16" r="3.4" fill="#0B0B0D" stroke="#A1A1AA" strokeWidth="1.2" />
      <circle cx="50.8" cy="16" r="3.4" fill="#0B0B0D" stroke="#A1A1AA" strokeWidth="1.2" />
      {/* LED Headlight & Taillight */}
      <line x1="58.5" y1="11.6" x2="61.5" y2="12.2" stroke={headGlow} strokeWidth="1.8" strokeLinecap="round" />
      <line x1="4.5" y1="12.5" x2="7.5" y2="12.5" stroke="#DC2626" strokeWidth="1.6" strokeLinecap="round" />
    </svg>
  );
}

export function DragStripModule({
  vehicleA,
  vehicleB,
  simA,
  simB,
  locale,
  dict,
  compact = false,
  initialDistance = 400,
  onDistanceChange,
}: SimulationModuleProps) {
  const dragDict = dict.simulationLab.drag;
  const numLocale = locale === 'tr' ? 'tr-TR' : 'en-US';

  const [distance, setDistance] = useState<RaceDistance>(initialDistance);
  const [playbackSpeed, setPlaybackSpeed] = useState<PlaybackSpeed>(1);
  const [status, setStatus] = useState<RaceStatus>('ready');
  const [elapsedSec, setElapsedSec] = useState(0);

  const rafRef = useRef<number | null>(null);
  const lastFrameRef = useRef<number | null>(null);
  const elapsedRef = useRef(0);
  const speedRef = useRef<PlaybackSpeed>(playbackSpeed);

  useEffect(() => {
    speedRef.current = playbackSpeed;
  }, [playbackSpeed]);

  const milestoneA = useMemo(
    () => getDistanceMilestone(simA, distance),
    [simA, distance]
  );
  const milestoneB = useMemo(
    () => getDistanceMilestone(simB, distance),
    [simB, distance]
  );

  const maxSimTime = useMemo(() => {
    const lastA = simA.timeSeries[simA.timeSeries.length - 1]?.timeSec ?? 25;
    const lastB = simB.timeSeries[simB.timeSeries.length - 1]?.timeSec ?? 25;
    const finishA = milestoneA?.timeSec ?? lastA;
    const finishB = milestoneB?.timeSec ?? lastB;
    return Math.max(finishA, finishB);
  }, [simA, simB, milestoneA, milestoneB]);

  const cancelAnimation = useCallback(() => {
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    lastFrameRef.current = null;
  }, []);

  const resetRace = useCallback(() => {
    cancelAnimation();
    elapsedRef.current = 0;
    setElapsedSec(0);
    setStatus('ready');
  }, [cancelAnimation]);

  // Reset cleanly whenever vehicles or track distance change
  useEffect(() => {
    resetRace();
  }, [vehicleA.slug, vehicleB.slug, distance, resetRace]);

  useEffect(() => cancelAnimation, [cancelAnimation]);

  const startRace = useCallback(() => {
    cancelAnimation();

    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    if (prefersReducedMotion) {
      elapsedRef.current = maxSimTime;
      setElapsedSec(maxSimTime);
      setStatus('finished');
      return;
    }

    elapsedRef.current = 0;
    setElapsedSec(0);
    setStatus('racing');

    const step = (now: number) => {
      if (lastFrameRef.current === null) {
        lastFrameRef.current = now;
      }
      const deltaSec = Math.min(0.1, (now - lastFrameRef.current) / 1000);
      lastFrameRef.current = now;

      const nextTime = elapsedRef.current + deltaSec * speedRef.current;

      if (nextTime >= maxSimTime) {
        elapsedRef.current = maxSimTime;
        setElapsedSec(maxSimTime);
        setStatus('finished');
        cancelAnimation();
        return;
      }

      elapsedRef.current = nextTime;
      setElapsedSec(nextTime);
      rafRef.current = requestAnimationFrame(step);
    };

    rafRef.current = requestAnimationFrame(step);
  }, [cancelAnimation, maxSimTime]);

  // Live sampled telemetry points
  const pointA: TimeSeriesPoint = useMemo(() => {
    if (status === 'ready') {
      return {
        timeSec: 0,
        speedKmh: 0,
        rpm: simA.idleRpm,
        gear: 1,
        distanceM: 0,
        accelerationG: 0,
        isShifting: false,
      };
    }
    const clampedT = milestoneA ? Math.min(elapsedSec, milestoneA.timeSec) : elapsedSec;
    return sampleSimulationAtTime(simA.timeSeries, clampedT);
  }, [status, simA, elapsedSec, milestoneA]);

  const pointB: TimeSeriesPoint = useMemo(() => {
    if (status === 'ready') {
      return {
        timeSec: 0,
        speedKmh: 0,
        rpm: simB.idleRpm,
        gear: 1,
        distanceM: 0,
        accelerationG: 0,
        isShifting: false,
      };
    }
    const clampedT = milestoneB ? Math.min(elapsedSec, milestoneB.timeSec) : elapsedSec;
    return sampleSimulationAtTime(simB.timeSeries, clampedT);
  }, [status, simB, elapsedSec, milestoneB]);

  const progressA = Math.min(1, Math.max(0, pointA.distanceM / distance));
  const progressB = Math.min(1, Math.max(0, pointB.distanceM / distance));

  // Determine race winner, time gap, and distance gap at the winner's crossing instant
  const outcome = useMemo(() => {
    const timeA = milestoneA?.timeSec ?? null;
    const timeB = milestoneB?.timeSec ?? null;

    if (timeA === null && timeB === null) {
      return {
        winner: 'tie' as const,
        timeGapSec: 0,
        distanceGapM: 0,
      };
    }

    if (timeA !== null && (timeB === null || timeA < timeB - 0.005)) {
      const bAtFinishA = sampleSimulationAtTime(simB.timeSeries, timeA);
      return {
        winner: 'a' as const,
        timeGapSec: timeB !== null ? Math.round((timeB - timeA) * 100) / 100 : 0,
        distanceGapM: Math.max(0, Math.round((distance - bAtFinishA.distanceM) * 10) / 10),
      };
    }

    if (timeB !== null && (timeA === null || timeB < timeA - 0.005)) {
      const aAtFinishB = sampleSimulationAtTime(simA.timeSeries, timeB);
      return {
        winner: 'b' as const,
        timeGapSec: timeA !== null ? Math.round((timeA - timeB) * 100) / 100 : 0,
        distanceGapM: Math.max(0, Math.round((distance - aAtFinishB.distanceM) * 10) / 10),
      };
    }

    return {
      winner: 'tie' as const,
      timeGapSec: 0,
      distanceGapM: 0,
    };
  }, [milestoneA, milestoneB, simA, simB, distance]);

  const markers = MARKERS_BY_DISTANCE[distance];
  const hasStarted = status !== 'ready';

  const aCrossed =
    hasStarted && milestoneA !== null && elapsedSec >= milestoneA.timeSec - 1e-4;
  const bCrossed =
    hasStarted && milestoneB !== null && elapsedSec >= milestoneB.timeSec - 1e-4;

  const aZeroTo100 =
    hasStarted && simA.zeroTo100Sec !== null && elapsedSec >= simA.zeroTo100Sec
      ? simA.zeroTo100Sec
      : null;
  const bZeroTo100 =
    hasStarted && simB.zeroTo100Sec !== null && elapsedSec >= simB.zeroTo100Sec
      ? simB.zeroTo100Sec
      : null;

  const aZeroTo200 =
    hasStarted && simA.zeroTo200Sec !== null && elapsedSec >= simA.zeroTo200Sec
      ? simA.zeroTo200Sec
      : null;
  const bZeroTo200 =
    hasStarted && simB.zeroTo200Sec !== null && elapsedSec >= simB.zeroTo200Sec
      ? simB.zeroTo200Sec
      : null;

  const aFinishTime = aCrossed && milestoneA ? milestoneA.timeSec : null;
  const bFinishTime = bCrossed && milestoneB ? milestoneB.timeSec : null;
  const aTrapSpeed = aCrossed && milestoneA ? milestoneA.trapSpeedKmh : null;
  const bTrapSpeed = bCrossed && milestoneB ? milestoneB.trapSpeedKmh : null;

  const aWon = aCrossed && outcome.winner === 'a';
  const bWon = bCrossed && outcome.winner === 'b';

  const nameA = `${vehicleA.brand.name} ${vehicleA.model}`;
  const nameB = `${vehicleB.brand.name} ${vehicleB.model}`;
  const winnerName =
    outcome.winner === 'a'
      ? `${vehicleA.brand.name} ${vehicleA.model} ${vehicleA.trim}`
      : outcome.winner === 'b'
        ? `${vehicleB.brand.name} ${vehicleB.model} ${vehicleB.trim}`
        : dragDict.tieResult;

  const statusLabel =
    status === 'racing'
      ? dragDict.racing
      : status === 'finished'
        ? dragDict.finished
        : dragDict.ready;

  return (
    <div
      className={
        compact
          ? 'flex flex-col gap-3 lg:h-full lg:min-h-0 lg:justify-between'
          : 'space-y-5'
      }
    >
      {/* Control Bar */}
      <div
        className={`flex shrink-0 flex-wrap items-center justify-between gap-2.5 rounded-lg border border-silver/15 bg-carbon/80 ${
          compact ? 'px-3 py-2 sm:px-3.5' : 'p-3 sm:px-4'
        }`}
      >
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={startRace}
            className="inline-flex min-h-[38px] items-center gap-2 rounded-md border border-racing bg-racing px-4 py-1.5 font-mono text-xs font-semibold tracking-wide text-white shadow-[0_0_18px_rgba(220,38,38,0.28)] transition-colors hover:bg-racing-hover focus:outline-none focus-visible:ring-2 focus-visible:ring-racing"
          >
            <Play className="h-3.5 w-3.5 fill-current" />
            {status === 'finished' ? dragDict.restart : dragDict.start}
          </button>

          <button
            type="button"
            onClick={resetRace}
            disabled={status === 'ready'}
            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-md border border-silver/20 bg-anthracite px-3.5 py-1.5 font-mono text-xs font-medium text-white transition-colors hover:border-silver/40 disabled:cursor-not-allowed disabled:opacity-40"
          >
            <RotateCcw className="h-3.5 w-3.5 text-silver" />
            {dragDict.reset}
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 sm:gap-3">
          {/* Distance Toggle */}
          <div className="inline-flex items-center rounded-md border border-silver/20 bg-anthracite p-0.5">
            {([400, 1000] as const).map((dist) => (
              <button
                key={dist}
                type="button"
                onClick={() => {
                  setDistance(dist);
                  onDistanceChange?.(dist);
                }}
                className={`rounded px-2.5 py-1 font-mono text-[11px] font-medium transition-colors ${
                  distance === dist
                    ? 'bg-racing text-white'
                    : 'text-silver hover:text-white'
                }`}
              >
                {dist}m
              </button>
            ))}
          </div>

          {/* Playback Speed Toggle */}
          <div
            className="inline-flex items-center rounded-md border border-silver/20 bg-anthracite p-0.5"
            aria-label={dragDict.speed}
          >
            {([1, 0.5] as const).map((spd) => (
              <button
                key={spd}
                type="button"
                onClick={() => setPlaybackSpeed(spd)}
                className={`rounded px-2.5 py-1 font-mono text-[11px] font-medium transition-colors ${
                  playbackSpeed === spd
                    ? 'bg-silver/20 text-white'
                    : 'text-silver hover:text-white'
                }`}
              >
                {spd}x
              </button>
            ))}
          </div>

          {/* Live Race Clock */}
          <div className="flex items-center gap-2 rounded-md border border-silver/15 bg-anthracite px-3 py-1.5">
            <span
              className={`h-2 w-2 rounded-full ${
                status === 'racing'
                  ? 'animate-pulse bg-racing'
                  : status === 'finished'
                    ? 'bg-emerald-400'
                    : 'bg-silver/50'
              }`}
              aria-hidden="true"
            />
            <span className="hidden font-mono text-[10px] uppercase tracking-wider text-silver sm:inline">
              {statusLabel}
            </span>
            <span className="telemetry-num font-mono text-xs font-semibold text-white">
              {formatNum(elapsedSec, numLocale, 2)} {dict.units.sec}
            </span>
          </div>
        </div>
      </div>

      {/* Horizontal 2-Lane Asphalt Drag Track */}
      <div
        className={`relative overflow-hidden rounded-xl border border-silver/20 bg-[#0D0D10] bg-cockpit-grid ${
          compact ? 'lg:flex lg:min-h-0 lg:flex-1 lg:flex-col' : ''
        }`}
      >
        {/* Top Distance Scale Ruler — exact same horizontal inset (px-5 sm:px-9) as track & gridlines */}
        <div
          className={`relative shrink-0 border-b border-silver/15 bg-carbon/85 px-5 sm:px-9 ${
            compact ? 'py-1.5' : 'py-2'
          }`}
        >
          <div className="relative h-4">
            {markers.map((m) => {
              const pct = (m / distance) * 100;
              const isStart = m === 0;
              const isEnd = m === distance;
              return (
                <span
                  key={m}
                  style={{ left: `${pct}%` }}
                  className={`telemetry-num absolute top-0 font-mono text-[10px] font-medium tracking-wider ${
                    isEnd
                      ? '-translate-x-full text-racing'
                      : isStart
                        ? 'translate-x-0 text-silver'
                        : '-translate-x-1/2 text-silver/80'
                  }`}
                >
                  {m}m
                </span>
              );
            })}
          </div>
        </div>

        {/* Lanes Container */}
        <div
          className={`relative divide-y divide-dashed divide-silver/20 ${
            compact ? 'lg:grid lg:min-h-0 lg:flex-1 lg:grid-rows-2' : ''
          }`}
        >
          {/* Background Vertical Distance Gridlines */}
          <div className="pointer-events-none absolute inset-y-0 left-5 right-5 z-0 sm:left-9 sm:right-9">
            {markers.map((m) => {
              const pct = (m / distance) * 100;
              const isFinish = m === distance;
              return (
                <div
                  key={m}
                  style={{ left: `${pct}%` }}
                  className={`absolute inset-y-0 ${
                    isFinish
                      ? 'w-2 -translate-x-1/2 bg-[repeating-linear-gradient(180deg,#FAFAFA_0px,#FAFAFA_5px,#0B0B0D_5px,#0B0B0D_10px)] opacity-60'
                      : 'w-px bg-silver/15'
                  }`}
                />
              );
            })}
          </div>

          {/* Lane A (Top — Racing Red) */}
          <DragLane
            accent="a"
            slotTag="A"
            vehicleName={nameA}
            trim={vehicleA.trim}
            progress={progressA}
            speedKmh={pointA.speedKmh}
            gear={pointA.gear}
            gearPrefix={dragDict.gearPrefix}
            speedUnit={dict.units.kmh}
            isWinner={aWon}
            winnerLabel={dragDict.winner}
            finishTimeSec={aFinishTime}
            secUnit={dict.units.sec}
            numLocale={numLocale}
            compact={compact}
          />

          {/* Lane B (Bottom — Ice Blue / White) */}
          <DragLane
            accent="b"
            slotTag="B"
            vehicleName={nameB}
            trim={vehicleB.trim}
            progress={progressB}
            speedKmh={pointB.speedKmh}
            gear={pointB.gear}
            gearPrefix={dragDict.gearPrefix}
            speedUnit={dict.units.kmh}
            isWinner={bWon}
            winnerLabel={dragDict.winner}
            finishTimeSec={bFinishTime}
            secUnit={dict.units.sec}
            numLocale={numLocale}
            compact={compact}
          />
        </div>
      </div>

      {/* Finish Banner (Fixed-Height Reserved Slot -> Zero Layout Shift) & Telemetry Summary */}
      <div
        className={`shrink-0 rounded-xl border transition-colors duration-300 motion-reduce:transition-none ${
          status === 'finished'
            ? outcome.winner === 'a'
              ? 'border-racing/50 bg-racing/[0.07]'
              : outcome.winner === 'b'
                ? 'border-sky-400/50 bg-sky-400/[0.07]'
                : 'border-silver/25 bg-carbon/70'
            : 'border-silver/15 bg-carbon/50'
        }`}
      >
        {/* Fixed-Height Result / Standby Header Strip */}
        <div
          className={`flex flex-wrap items-center justify-between gap-2.5 border-b border-silver/15 px-4 ${
            compact ? 'min-h-[48px] py-2' : 'min-h-[56px] py-3 sm:px-5'
          }`}
        >
          {status === 'finished' ? (
            <>
              <div className="animate-telemetry-in flex items-center gap-2.5">
                <span
                  className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border ${
                    outcome.winner === 'a'
                      ? 'border-racing/40 bg-racing/20 text-racing'
                      : outcome.winner === 'b'
                        ? 'border-sky-400/40 bg-sky-400/20 text-sky-300'
                        : 'border-silver/25 bg-anthracite text-silver'
                  }`}
                >
                  {outcome.winner === 'tie' ? (
                    <Flag className="h-3.5 w-3.5" />
                  ) : (
                    <Trophy className="h-3.5 w-3.5" />
                  )}
                </span>
                <div className="flex flex-wrap items-baseline gap-x-2">
                  <span className="font-mono text-[10px] uppercase tracking-[0.16em] text-silver">
                    {distance}m {dragDict.winner}:
                  </span>
                  <span className="text-xs font-semibold text-white sm:text-sm">
                    {winnerName}
                  </span>
                </div>
              </div>

              {outcome.winner !== 'tie' && (
                <div className="animate-telemetry-in flex flex-wrap items-center gap-2">
                  <span className="telemetry-num rounded-md border border-silver/20 bg-carbon/90 px-2.5 py-1 font-mono text-[11px] font-semibold text-white">
                    <span className="mr-1.5 text-[10px] font-normal uppercase text-silver">
                      {dragDict.timeGap}:
                    </span>
                    −{formatNum(outcome.timeGapSec, numLocale, 2)} {dict.units.sec}
                  </span>
                  <span className="telemetry-num rounded-md border border-silver/20 bg-carbon/90 px-2.5 py-1 font-mono text-[11px] font-semibold text-white">
                    <span className="mr-1.5 text-[10px] font-normal uppercase text-silver">
                      {dragDict.distanceGap}:
                    </span>
                    {formatNum(outcome.distanceGapM, numLocale, 1)} {dragDict.unitM}
                  </span>
                </div>
              )}
            </>
          ) : (
            <>
              <div className="flex items-center gap-2">
                <span
                  className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-silver/15 bg-anthracite ${
                    status === 'racing' ? 'text-racing' : 'text-silver/60'
                  }`}
                >
                  <Flag className="h-3.5 w-3.5" />
                </span>
                <span className="font-mono text-[11px] uppercase tracking-[0.16em] text-silver">
                  {distance}m · {statusLabel}
                </span>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <span className="telemetry-num rounded-md border border-silver/15 bg-carbon/70 px-2.5 py-1 font-mono text-[11px] text-silver/70">
                  {dragDict.timeGap}: —
                </span>
                <span className="telemetry-num rounded-md border border-silver/15 bg-carbon/70 px-2.5 py-1 font-mono text-[11px] text-silver/70">
                  {dragDict.distanceGap}: —
                </span>
              </div>
            </>
          )}
        </div>

        {/* Side-by-Side Live Run Telemetry Table (reveals as milestones are crossed) */}
        <div className="grid grid-cols-2 divide-x divide-y divide-silver/15 sm:grid-cols-4 sm:divide-y-0">
          <TelemetrySplitCell
            label={dragDict.zeroTo100}
            valA={aZeroTo100}
            valB={bZeroTo100}
            unit={dict.units.sec}
            decimals={2}
            lowerBetter
            numLocale={numLocale}
          />
          <TelemetrySplitCell
            label={dragDict.zeroTo200}
            valA={aZeroTo200}
            valB={bZeroTo200}
            unit={dict.units.sec}
            decimals={2}
            lowerBetter
            numLocale={numLocale}
          />
          <TelemetrySplitCell
            label={`${distance}m ${dragDict.finishTime}`}
            valA={aFinishTime}
            valB={bFinishTime}
            unit={dict.units.sec}
            decimals={2}
            lowerBetter
            numLocale={numLocale}
          />
          <TelemetrySplitCell
            label={dragDict.trapSpeed}
            valA={aTrapSpeed}
            valB={bTrapSpeed}
            unit={dict.units.kmh}
            decimals={1}
            lowerBetter={false}
            numLocale={numLocale}
          />
        </div>
      </div>
    </div>
  );
}

interface DragLaneProps {
  accent: 'a' | 'b';
  slotTag: 'A' | 'B';
  vehicleName: string;
  trim: string;
  progress: number;
  speedKmh: number;
  gear: number;
  gearPrefix: string;
  speedUnit: string;
  isWinner: boolean;
  winnerLabel: string;
  finishTimeSec: number | null;
  secUnit: string;
  numLocale: string;
  compact?: boolean;
}

function DragLane({
  accent,
  slotTag,
  vehicleName,
  trim,
  progress,
  speedKmh,
  gear,
  gearPrefix,
  speedUnit,
  isWinner,
  winnerLabel,
  finishTimeSec,
  secUnit,
  numLocale,
  compact = false,
}: DragLaneProps) {
  const isRed = accent === 'a';
  const pct = Math.min(100, Math.max(0, progress * 100));
  const pillOnLeft = pct > 58;

  return (
    <div
      className={`relative z-10 flex flex-col justify-center px-5 transition-colors duration-300 motion-reduce:transition-none sm:px-9 ${
        compact ? 'py-2.5 sm:py-3' : 'py-3.5 sm:py-4'
      } ${
        isWinner
          ? isRed
            ? 'bg-racing/[0.08]'
            : 'bg-sky-400/[0.08]'
          : ''
      }`}
    >
      {/* Lane Identity Header — right padding keeps winner badge & finish time clear of the checkered line */}
      <div
        className={`flex flex-wrap items-center justify-between gap-2 pr-4 sm:pr-6 ${
          compact ? 'mb-2' : 'mb-3'
        }`}
      >
        <div className="inline-flex min-w-0 items-center gap-2 rounded-md border border-silver/15 bg-carbon/90 px-2.5 py-1">
          <span
            className={`h-2.5 w-1 shrink-0 rounded-full ${
              isRed ? 'bg-racing' : 'bg-sky-400'
            }`}
            aria-hidden="true"
          />
          <span
            className={`font-mono text-[10px] font-bold uppercase ${
              isRed ? 'text-racing' : 'text-sky-300'
            }`}
          >
            {slotTag}
          </span>
          <span className="truncate text-xs font-semibold text-white">
            {vehicleName}{' '}
            <span className="font-normal text-silver">{trim}</span>
          </span>
        </div>

        {(isWinner || finishTimeSec !== null) && (
          <div className="animate-telemetry-in flex items-center gap-2 rounded-md border border-silver/15 bg-carbon/95 px-2 py-0.5 backdrop-blur-sm">
            {isWinner && (
              <span
                className={`inline-flex items-center gap-1 rounded px-1.5 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-wider ${
                  isRed
                    ? 'border border-racing/40 bg-racing/20 text-racing'
                    : 'border border-sky-400/40 bg-sky-400/20 text-sky-200'
                }`}
              >
                <Trophy className="h-3 w-3" />
                {winnerLabel}
              </span>
            )}
            {finishTimeSec !== null && (
              <span className="telemetry-num font-mono text-xs font-semibold text-white">
                {formatNum(finishTimeSec, numLocale, 2)} {secUnit}
              </span>
            )}
          </div>
        )}
      </div>

      {/* Track Strip — exact 0%..100% alignment with distance ruler & vertical gridlines */}
      <div className="relative h-11 sm:h-12">
        {/* Progress Glow Trail */}
        <div
          className={`pointer-events-none absolute left-0 top-1/2 h-1.5 -translate-y-1/2 rounded-full ${
            isRed
              ? 'bg-gradient-to-r from-racing/10 via-racing/50 to-racing shadow-[0_0_12px_rgba(220,38,38,0.5)]'
              : 'bg-gradient-to-r from-sky-400/10 via-sky-400/50 to-sky-300 shadow-[0_0_12px_rgba(56,189,248,0.45)]'
          }`}
          style={{ width: `${pct}%` }}
        />

        {/* Moving Vehicle Capsule + Live Floating Telemetry Pill */}
        <div
          className="absolute top-1/2 -translate-y-1/2 will-change-transform"
          style={{
            left: `${pct}%`,
            transform: `translate(-${pct}%, -50%)`,
          }}
        >
          <div className="relative flex items-center">
            <CarSilhouette accent={accent} />

            {/* Live Speed + Gear Pill */}
            <div
              className={`pointer-events-none absolute top-1/2 -translate-y-1/2 whitespace-nowrap rounded border bg-carbon/90 px-2 py-0.5 font-mono text-[10px] font-semibold backdrop-blur-sm sm:text-[11px] ${
                isRed
                  ? 'border-racing/45 text-white'
                  : 'border-sky-400/45 text-sky-100'
              } ${pillOnLeft ? 'right-full mr-2' : 'left-full ml-2'}`}
            >
              <span className="telemetry-num">
                {Math.round(speedKmh)} {speedUnit}
              </span>
              <span className="mx-1 text-silver/60">·</span>
              <span className={isRed ? 'text-racing' : 'text-sky-300'}>
                {gearPrefix}
                {gear}
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

interface TelemetrySplitCellProps {
  label: string;
  valA: number | null;
  valB: number | null;
  unit: string;
  decimals: number;
  lowerBetter: boolean;
  numLocale: string;
}

function TelemetrySplitCell({
  label,
  valA,
  valB,
  unit,
  decimals,
  lowerBetter,
  numLocale,
}: TelemetrySplitCellProps) {
  const aWins =
    valA !== null &&
    valB !== null &&
    (lowerBetter ? valA < valB - 0.005 : valA > valB + 0.05);
  const bWins =
    valA !== null &&
    valB !== null &&
    (lowerBetter ? valB < valA - 0.005 : valB > valA + 0.05);

  return (
    <div className="px-3.5 py-3 sm:px-4">
      <p className="font-mono text-[10px] uppercase tracking-[0.16em] text-silver">
        {label}
      </p>
      <div className="mt-1.5 space-y-1">
        <div className="flex items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1.5 font-mono text-[10px] text-silver">
            <span className="h-1.5 w-1.5 rounded-full bg-racing" />A
          </span>
          <span
            className={`telemetry-num font-mono text-xs font-semibold sm:text-sm ${
              aWins ? 'text-white' : 'text-silver'
            }`}
          >
            {formatNum(valA, numLocale, decimals)}
            {valA !== null && (
              <span className="ml-1 text-[10px] font-normal text-silver">
                {unit}
              </span>
            )}
          </span>
        </div>

        <div className="flex items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1.5 font-mono text-[10px] text-silver">
            <span className="h-1.5 w-1.5 rounded-full bg-sky-400" />B
          </span>
          <span
            className={`telemetry-num font-mono text-xs font-semibold sm:text-sm ${
              bWins ? 'text-white' : 'text-silver'
            }`}
          >
            {formatNum(valB, numLocale, decimals)}
            {valB !== null && (
              <span className="ml-1 text-[10px] font-normal text-silver">
                {unit}
              </span>
            )}
          </span>
        </div>
      </div>
    </div>
  );
}
