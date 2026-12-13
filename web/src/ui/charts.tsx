import { useState, type ReactNode } from 'react';

import { xPositions, yPosition } from '@/domain/analysis/chartScale';

import { cn } from './cn';

/** A tick of work (gram-reps): "800 kg", "12 t", "1.200 t". */
export function workTick(value: number): string {
  const kilos = value / 1000;
  if (kilos < 1000) return `${Math.round(kilos)} kg`;
  return `${(kilos / 1000).toLocaleString('pt-BR', { maximumFractionDigits: kilos < 10000 ? 1 : 0 })} t`;
}

/** One bar: its value, the label under it and what the pointer shows over it. */
export type Bar = { key: string; label: string; value: number; title: string; strong?: boolean };

/**
 * Bars over a horizontal grid of `ticks` (the first is 0), labels under them. With many bars only
 * some labels show, so they never collide. `onSelect` makes each bar a button.
 */
export function BarChart({
  bars,
  ticks,
  tickLabel,
  height = 220,
  onSelect,
  selected,
}: {
  bars: Bar[];
  ticks: number[];
  tickLabel: (value: number) => string;
  height?: number;
  onSelect?: (key: string) => void;
  selected?: string | null;
}) {
  const top = ticks.at(-1) || 1;
  const at = (value: number) => `${Math.min(1, value / top) * 100}%`;
  const every = Math.max(1, Math.ceil(bars.length / 11));
  return (
    <div>
      <div className="flex gap-3" style={{ height }}>
        <div className="relative w-14 flex-none text-right text-[11.5px] text-text-faint">
          {ticks.map((tick) => (
            <span
              key={tick}
              className="absolute right-0 translate-y-1/2"
              style={{ bottom: at(tick) }}
            >
              {tickLabel(tick)}
            </span>
          ))}
        </div>
        <div className="flex min-w-0 flex-1 flex-col">
          <div className="relative flex flex-1 items-end gap-[2%] border-b border-line-2">
            {ticks.map((tick) => (
              <span
                key={tick}
                className="absolute inset-x-0 border-t border-line-1"
                style={{ bottom: at(tick) }}
              />
            ))}
            {bars.map((bar) => {
              const on = selected === bar.key;
              const body = (
                <div
                  className={cn(
                    'absolute inset-x-0 bottom-0 rounded-t-[3px] transition-colors',
                    on || bar.strong ? 'bg-accent' : 'bg-accent-dim',
                    onSelect && 'group-hover:bg-accent',
                  )}
                  style={{ height: bar.value > 0 ? `max(2px, ${at(bar.value)})` : 0 }}
                />
              );
              return onSelect ? (
                <button
                  key={bar.key}
                  type="button"
                  title={bar.title}
                  aria-label={bar.title}
                  aria-pressed={on}
                  onClick={() => onSelect(bar.key)}
                  className="group relative h-full flex-1 focus-visible:outline-2 focus-visible:outline-accent"
                >
                  {body}
                </button>
              ) : (
                <div key={bar.key} title={bar.title} className="relative h-full flex-1">
                  {body}
                </div>
              );
            })}
          </div>
        </div>
      </div>
      <div className="mt-2 ml-[68px] flex gap-[2%] text-center text-[11.5px] text-text-faint">
        {bars.map((bar, index) => (
          <span key={bar.key} className="flex-1 overflow-visible whitespace-nowrap">
            {index % every === 0 ? bar.label : ''}
          </span>
        ))}
      </div>
    </div>
  );
}

/** One point of a line: the label under it, its value and what the pointer shows. */
export type LinePoint = { key: string; label: string | null; value: number; title: string };

const W = 1000;
const PAD_TOP = 14;
const PAD_BOTTOM = 10;

/**
 * A line over three ticks, each point a dot you can point at or choose. The newest point is drawn
 * stronger, as in the app's evolution chart.
 */
export function LineChart({
  points,
  ticks,
  tickLabel,
  height = 240,
  color = 'var(--c-accent)',
  selected,
  onSelect,
  valueOf,
}: {
  points: LinePoint[];
  ticks: number[];
  tickLabel: (value: number) => string;
  height?: number;
  color?: string;
  selected?: string | null;
  onSelect?: (key: string) => void;
  valueOf?: (point: LinePoint) => ReactNode;
}) {
  const [hover, setHover] = useState<string | null>(null);
  const xs = xPositions(points.length, 24, W - 24);
  const ys = points.map((point) => yPosition(point.value, ticks, PAD_TOP, height - PAD_BOTTOM));
  // yPosition already counts from the top: the first tick sits at the bottom edge.
  const flip = (y: number) => y;
  const shown = points.find((point) => point.key === (hover ?? selected)) ?? points.at(-1);
  const shownIndex = shown ? points.indexOf(shown) : -1;
  return (
    <div className="flex gap-3">
      <div
        className="relative w-14 flex-none text-right text-[11.5px] text-text-faint"
        style={{ height }}
      >
        {ticks.map((tick) => (
          <span
            key={tick}
            className="absolute right-0 -translate-y-1/2"
            style={{ top: flip(yPosition(tick, ticks, PAD_TOP, height - PAD_BOTTOM)) }}
          >
            {tickLabel(tick)}
          </span>
        ))}
      </div>
      <div className="relative min-w-0 flex-1">
        <svg
          viewBox={`0 0 ${W} ${height}`}
          preserveAspectRatio="none"
          className="block w-full"
          style={{ height }}
        >
          {ticks.map((tick) => {
            const y = flip(yPosition(tick, ticks, PAD_TOP, height - PAD_BOTTOM));
            return (
              <line
                key={tick}
                x1={0}
                x2={W}
                y1={y}
                y2={y}
                stroke="var(--c-line1)"
                strokeWidth={1}
                vectorEffect="non-scaling-stroke"
              />
            );
          })}
          {points.length > 1 && (
            <polyline
              points={points.map((_, index) => `${xs[index]},${flip(ys[index] ?? 0)}`).join(' ')}
              fill="none"
              stroke={color}
              strokeWidth={2.5}
              vectorEffect="non-scaling-stroke"
              strokeLinejoin="round"
            />
          )}
        </svg>
        {points.map((point, index) => {
          const on = index === shownIndex;
          return (
            <button
              key={point.key}
              type="button"
              aria-label={point.title}
              title={point.title}
              onMouseEnter={() => setHover(point.key)}
              onMouseLeave={() => setHover(null)}
              onFocus={() => setHover(point.key)}
              onBlur={() => setHover(null)}
              onClick={() => onSelect?.(point.key)}
              className="absolute size-6 -translate-x-1/2 -translate-y-1/2 rounded-full focus-visible:outline-2 focus-visible:outline-accent"
              style={{ left: `${((xs[index] ?? 0) / W) * 100}%`, top: flip(ys[index] ?? 0) }}
            >
              <span
                className={cn(
                  'absolute inset-0 m-auto rounded-full border-2',
                  on ? 'size-3.5' : 'size-2.5',
                )}
                style={{ background: on ? color : 'var(--c-surface1)', borderColor: color }}
              />
            </button>
          );
        })}
        {shown && valueOf && shownIndex >= 0 && (
          <div
            className="pointer-events-none absolute -translate-x-1/2 -translate-y-full rounded-[10px] border border-line-2 bg-surface-2 px-2.5 py-1 text-[13px] font-semibold whitespace-nowrap shadow-lg"
            style={{
              left: `clamp(60px, ${((xs[shownIndex] ?? 0) / W) * 100}%, calc(100% - 60px))`,
              top: flip(ys[shownIndex] ?? 0) - 12,
            }}
          >
            {valueOf(shown)}
          </div>
        )}
        <div className="relative mt-2 h-4 text-[11.5px] text-text-faint">
          {points.map((point, index) =>
            point.label ? (
              <span
                key={point.key}
                className="absolute -translate-x-1/2 whitespace-nowrap"
                style={{ left: `${((xs[index] ?? 0) / W) * 100}%` }}
              >
                {point.label}
              </span>
            ) : null,
          )}
        </div>
      </div>
    </div>
  );
}

/** One stacked bar: the total and the work of each part, by part key. */
export type StackBar = {
  key: string;
  label: string;
  parts: Map<string, number>;
  total: number;
  title: string;
};

/** Bars split by part (a muscle group or an exercise), each part in its colour, the legend under them. */
export function StackedBars({
  bars,
  order,
  colors,
  ticks,
  tickLabel,
  height = 240,
  onSelect,
  selected,
}: {
  bars: StackBar[];
  order: { key: string; label: string }[];
  colors: string[];
  ticks: number[];
  tickLabel: (value: number) => string;
  height?: number;
  onSelect?: (key: string) => void;
  selected?: string | null;
}) {
  const top = ticks.at(-1) || 1;
  const pct = (value: number) => `${Math.min(1, value / top) * 100}%`;
  const color = (index: number) => colors[index % colors.length] ?? 'var(--c-accent)';
  const every = Math.max(1, Math.ceil(bars.length / 14));
  return (
    <div>
      <div className="flex gap-3" style={{ height }}>
        <div className="relative w-14 flex-none text-right text-[11.5px] text-text-faint">
          {ticks.map((tick) => (
            <span
              key={tick}
              className="absolute right-0 translate-y-1/2"
              style={{ bottom: pct(tick) }}
            >
              {tickLabel(tick)}
            </span>
          ))}
        </div>
        <div className="relative flex flex-1 items-end gap-[2%] border-b border-line-2">
          {ticks.map((tick) => (
            <span
              key={tick}
              className="absolute inset-x-0 border-t border-line-1"
              style={{ bottom: pct(tick) }}
            />
          ))}
          {bars.map((bar) => (
            <button
              key={bar.key}
              type="button"
              title={bar.title}
              aria-label={bar.title}
              aria-pressed={selected === bar.key}
              onClick={() => onSelect?.(bar.key)}
              className={cn(
                'relative flex h-full max-w-14 flex-1 flex-col-reverse focus-visible:outline-2 focus-visible:outline-accent',
                selected && selected !== bar.key && 'opacity-45',
              )}
            >
              {order.map((part, index) => {
                const value = bar.parts.get(part.key) ?? 0;
                return value > 0 ? (
                  <span
                    key={part.key}
                    className="block w-full first:rounded-t-[3px]"
                    style={{ height: pct(value), background: color(index) }}
                  />
                ) : null;
              })}
            </button>
          ))}
        </div>
      </div>
      <div className="mt-2 ml-[68px] flex gap-[2%] text-center text-[11.5px] text-text-faint">
        {bars.map((bar, index) => (
          <span key={bar.key} className="max-w-14 flex-1 truncate">
            {index % every === 0 ? bar.label : ''}
          </span>
        ))}
      </div>
      <ul className="mt-4 flex flex-wrap gap-x-5 gap-y-2 text-[13.5px] text-text-secondary">
        {order.map((part, index) => (
          <li key={part.key} className="flex items-center gap-2">
            <span className="size-3 rounded-[3px]" style={{ background: color(index) }} />
            {part.label}
          </li>
        ))}
      </ul>
    </div>
  );
}
