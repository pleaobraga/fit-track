import { MONTH_ABBREVIATIONS } from '@/domain/planning/calendar';

const LOAD_STEPS_GRAMS = [2500, 5000, 10000, 20000, 50000, 100000, 200000, 500000];
const SECONDS_STEPS = [5, 10, 15, 30, 60, 120, 300, 600, 1800, 3600];

const GRAMS_PER_KILO = 1000;
const MIN_WORK_STEP_KILOS = 2;
const MIN_TOTAL_STEP_SECONDS = 10;
const MAX_MONTH_LABELS = 6;

/**
 * Three ticks `[base, base + step, base + 2 × step]` for a line chart: the smallest step whose base
 * (the highest multiple of the step strictly below the lowest value, 0 when there is none) leaves
 * the top strictly above the highest value, so no point touches the top line, where the label sits.
 */
function lineTicks(values: readonly number[], steps: readonly number[]): number[] {
  if (values.length === 0) return [];
  const lowest = Math.min(...values);
  const highest = Math.max(...values);
  let ticks: number[] = [];
  for (const step of steps) {
    const base = Math.max(0, (Math.ceil(lowest / step) - 1) * step);
    ticks = [base, base + step, base + 2 * step];
    if (base + 2 * step > highest) return ticks;
  }
  return ticks;
}

/**
 * `[0, top / 2, top]` for a bar chart, in the input unit. The top is the highest value rounded up
 * to a multiple of `max(2 × 10^(digits − 2), minStep)` of `unit`, where `digits` counts the integer
 * part of the highest value in `unit`. All zero gives `[0]`.
 */
function barTicks(values: readonly number[], unit: number, minStep: number): number[] {
  if (values.length === 0) return [];
  const highest = Math.max(...values) / unit;
  if (highest <= 0) return [0];
  const digits = Math.max(1, String(Math.floor(highest)).length);
  const step = Math.max(2 * 10 ** (digits - 2), minStep);
  const top = Math.ceil(highest / step) * step;
  return [0, (top / 2) * unit, top * unit];
}

/** Vertical axis of the line chart of loads, in grams. */
export function loadTicks(valuesGrams: readonly number[]): number[] {
  return lineTicks(valuesGrams, LOAD_STEPS_GRAMS);
}

/** Vertical axis of the line chart of set times, in seconds. */
export function secondsTicks(values: readonly number[]): number[] {
  return lineTicks(values, SECONDS_STEPS);
}

/** Vertical axis of the bar chart of work, in gram-reps. */
export function workTicks(values: readonly number[]): number[] {
  return barTicks(values, GRAMS_PER_KILO, MIN_WORK_STEP_KILOS);
}

/** Vertical axis of the bar chart of total time, in seconds. */
export function totalSecondsTicks(values: readonly number[]): number[] {
  return barTicks(values, 1, MIN_TOTAL_STEP_SECONDS);
}

/** `count` positions spread evenly from `left` to `right`; a single one goes in the middle. */
export function xPositions(count: number, left: number, right: number): number[] {
  if (count <= 0) return [];
  if (count === 1) return [(left + right) / 2];
  const gap = (right - left) / (count - 1);
  return Array.from({ length: count }, (_, index) => left + index * gap);
}

/** Vertical position of a value: the first tick is at `bottom`, the last at `top`. */
export function yPosition(
  value: number,
  ticks: readonly number[],
  top: number,
  bottom: number,
): number {
  const first = ticks[0];
  const last = ticks[ticks.length - 1];
  if (first === undefined || last === undefined || first === last) return bottom;
  return bottom + ((value - first) / (last - first)) * (top - bottom);
}

/**
 * The month abbreviation without the dot ("set") on the first point of each month, `null` on the
 * others; with more than six labels, one in every `ceil(n / 6)` stays, from the first.
 */
export function monthLabels(dates: readonly string[]): (string | null)[] {
  let previousMonth: string | null = null;
  const labels = dates.map((date) => {
    const month = date.slice(0, 7);
    if (month === previousMonth) return null;
    previousMonth = month;
    const abbreviation = MONTH_ABBREVIATIONS[Number(date.slice(5, 7)) - 1] ?? '';
    return abbreviation.replace('.', '');
  });
  const count = labels.filter((label) => label !== null).length;
  if (count <= MAX_MONTH_LABELS) return labels;
  const every = Math.ceil(count / MAX_MONTH_LABELS);
  let seen = -1;
  return labels.map((label) => {
    if (label === null) return null;
    seen += 1;
    return seen % every === 0 ? label : null;
  });
}
