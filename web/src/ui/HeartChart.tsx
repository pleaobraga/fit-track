import { useRef, useState } from 'react';

import { thinLine, type SetBand } from '@/domain/garmin/setBands';
import type { Samples } from '@/domain/garmin/heartRate';
import type { HeartRateZones } from '@/domain/garmin/types';

const W = 1000;
const ZONE_VARS = ['--c-zone1', '--c-zone2', '--c-zone3', '--c-zone4', '--c-zone5'];

/** A shaded stretch of the chart: an exercise of the workout or a set of an exercise. */
export type Band = {
  key: string;
  start: number;
  end: number;
  color: string;
  opacity: number;
  label?: string;
  labelColor?: string;
  peak?: number | null;
};

function clock(ms: number): string {
  const date = new Date(ms);
  return `${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}`;
}

function nearest(samples: Samples, at: number): number | null {
  const index = Math.round((at - samples.startedAt) / (samples.stepSeconds * 1000));
  for (let off = 0; off < 30; off += 1) {
    const value = samples.values[index - off] ?? samples.values[index + off];
    if (value != null) return value;
  }
  return null;
}

/**
 * The heart rate between two moments, with the zone floors as dashed lines (each in its colour),
 * bands under the line and, over each band, its label and its peak. Pointing at the chart shows
 * the time and the beats there.
 */
export function HeartChart({
  samples,
  from,
  to,
  height = 260,
  bands = [],
  zones,
  onBand,
  label,
}: {
  samples: Samples;
  from: number;
  to: number;
  height?: number;
  bands?: Band[];
  zones?: HeartRateZones | null;
  onBand?: (key: string) => void;
  label: string;
}) {
  const box = useRef<HTMLDivElement>(null);
  const [pointer, setPointer] = useState<number | null>(null);
  const segments = thinLine(samples, from, to, W);
  const values = segments.flat().map((point) => point.value);
  const low = Math.max(40, Math.floor((Math.min(...values, 200) - 8) / 10) * 10);
  const high = Math.ceil((Math.max(...values, 60) + 8) / 10) * 10;
  const top = 26;
  const bottom = height - 4;
  const x = (at: number) => ((at - from) / Math.max(to - from, 1)) * W;
  const y = (beats: number) => bottom - ((beats - low) / Math.max(high - low, 1)) * (bottom - top);
  const ticks = [low, Math.round((low + high) / 20) * 10, high];
  const minutes = (to - from) / 60_000;
  const every = minutes > 90 ? 20 : minutes > 40 ? 10 : 5;
  const times: number[] = [];
  const firstTick = Math.ceil(from / (every * 60_000)) * every * 60_000;
  for (let at = firstTick; at <= to; at += every * 60_000) times.push(at);
  const at = pointer === null ? null : from + (pointer / W) * (to - from);
  const beats = at === null ? null : nearest(samples, at);
  const pct = (value: number) => `${(value / W) * 100}%`;
  // A band may start before the watch's recording (or end after it): only the part inside is drawn.
  const shown = bands
    .filter((band) => band.end > from && band.start < to)
    .map((band) => ({ ...band, start: Math.max(band.start, from), end: Math.min(band.end, to) }));

  return (
    <div className="flex gap-3">
      <div
        className="relative w-9 flex-none text-right text-[11.5px] text-text-faint"
        style={{ height }}
      >
        {ticks.map((tick) => (
          <span key={tick} className="absolute right-0 -translate-y-1/2" style={{ top: y(tick) }}>
            {tick}
          </span>
        ))}
      </div>
      <div className="relative min-w-0 flex-1">
        <div
          ref={box}
          className="relative overflow-hidden"
          style={{ height }}
          onMouseMove={(event) => {
            const rect = box.current?.getBoundingClientRect();
            if (rect) setPointer(((event.clientX - rect.left) / rect.width) * W);
          }}
          onMouseLeave={() => setPointer(null)}
        >
          {shown.map((band) => (
            <button
              key={band.key}
              type="button"
              tabIndex={onBand ? 0 : -1}
              aria-hidden={onBand ? undefined : true}
              aria-label={band.label}
              onClick={() => onBand?.(band.key)}
              className="absolute inset-y-0 focus-visible:outline-2 focus-visible:outline-accent"
              style={{
                left: pct(x(band.start)),
                width: pct(Math.max(2, x(band.end) - x(band.start))),
                background: band.color,
                opacity: band.opacity,
                cursor: onBand ? 'pointer' : 'default',
              }}
            />
          ))}
          <svg
            viewBox={`0 0 ${W} ${height}`}
            preserveAspectRatio="none"
            className="pointer-events-none absolute inset-0 h-full w-full"
            role="img"
            aria-label={label}
          >
            {ticks.map((tick) => (
              <line
                key={tick}
                x1={0}
                x2={W}
                y1={y(tick)}
                y2={y(tick)}
                stroke="var(--c-line1)"
                vectorEffect="non-scaling-stroke"
              />
            ))}
            {zones?.floors.map((floor, index) =>
              floor > low && floor < high ? (
                <line
                  key={floor}
                  x1={0}
                  x2={W}
                  y1={y(floor)}
                  y2={y(floor)}
                  stroke={`var(${ZONE_VARS[index]})`}
                  strokeDasharray="5 6"
                  strokeOpacity={0.7}
                  vectorEffect="non-scaling-stroke"
                />
              ) : null,
            )}
            {segments.map((segment, index) => (
              <polyline
                key={index}
                points={segment.map((point) => `${x(point.at)},${y(point.value)}`).join(' ')}
                fill="none"
                stroke="var(--c-danger)"
                strokeWidth={2}
                strokeLinejoin="round"
                vectorEffect="non-scaling-stroke"
              />
            ))}
            {pointer !== null && (
              <line
                x1={pointer}
                x2={pointer}
                y1={top - 10}
                y2={bottom}
                stroke="var(--c-text-muted)"
                strokeDasharray="3 4"
                vectorEffect="non-scaling-stroke"
              />
            )}
          </svg>
          {zones?.floors.map((floor, index) =>
            floor > low && floor < high ? (
              <span
                key={floor}
                className="pointer-events-none absolute right-1 -translate-y-full text-[11px] font-semibold"
                style={{ top: y(floor), color: `var(${ZONE_VARS[index]})` }}
              >
                Z{index + 1}
              </span>
            ) : null,
          )}
          {shown.map((band) =>
            band.label || band.peak ? (
              <span
                key={band.key}
                className="pointer-events-none absolute top-0 flex -translate-x-1/2 flex-col items-center text-[11.5px] leading-3.5 font-semibold whitespace-nowrap"
                style={{ left: pct((x(band.start) + x(band.end)) / 2) }}
              >
                {band.peak != null && <span className="text-text">{band.peak}</span>}
                {band.label && <span style={{ color: band.labelColor }}>{band.label}</span>}
              </span>
            ) : null,
          )}
          {at !== null && pointer !== null && (
            <div
              className="pointer-events-none absolute top-2 -translate-x-1/2 rounded-[10px] border border-line-2 bg-surface-2 px-2.5 py-1 text-[13px] whitespace-nowrap shadow-lg"
              style={{ left: `clamp(50px, ${pct(pointer)}, calc(100% - 50px))` }}
            >
              <span className="font-semibold">{beats ?? '—'} bpm</span>
              <span className="ml-1.5 text-text-muted">{clock(at)}</span>
            </div>
          )}
        </div>
        <div className="relative mt-1.5 h-4 text-[11.5px] text-text-faint">
          {times.map((time) => (
            <span key={time} className="absolute -translate-x-1/2" style={{ left: pct(x(time)) }}>
              {clock(time)}
            </span>
          ))}
        </div>
      </div>
    </div>
  );
}

/** The bands of a workout: every exercise, the chosen one in the accent and the others in turns. */
export function exerciseBandsFor(
  blocks: { exerciseId: string; exerciseIndex: number; start: number; end: number }[],
  chosen: string | null,
  nameOf: (id: string) => string,
): Band[] {
  return blocks.map((block, index) => ({
    key: `${block.exerciseId}:${index}`,
    start: block.start,
    end: block.end,
    color: block.exerciseId === chosen ? 'var(--c-accent)' : 'var(--c-surface3)',
    opacity: block.exerciseId === chosen ? 0.25 : block.exerciseIndex % 2 ? 0.55 : 0.25,
    label: nameOf(block.exerciseId),
  }));
}

/** The bands of one exercise: each set in its kind's colour, its label and the peak of a work set. */
export function setBandsFor(bands: SetBand[], peakOf: (band: SetBand) => number | null): Band[] {
  return bands.map((band) => {
    const color = band.kind === 'warmup' ? 'var(--c-warmup-set)' : 'var(--c-work-set)';
    return {
      key: band.label,
      start: band.start,
      end: band.end,
      color,
      opacity: 0.2,
      label: band.label,
      labelColor: color,
      peak: band.kind === 'work' ? peakOf(band) : null,
    };
  });
}
