import { formatIsoDayMonth } from '@/domain/dates';
import { addDays, shortWeekday } from '@/domain/planning/calendar';

export const HISTORY_METRICS = [
  'recovery',
  'body-battery',
  'hrv',
  'resting',
  'sleep',
  'calories',
] as const;
export type HistoryMetric = (typeof HISTORY_METRICS)[number];

export function isHistoryMetric(value: string): value is HistoryMetric {
  return (HISTORY_METRICS as readonly string[]).includes(value);
}

export type PeriodKey = '7' | '30' | '90';
export const PERIODS: { value: PeriodKey; label: string; days: number }[] = [
  { value: '7', label: '7 dias', days: 7 },
  { value: '30', label: '30 dias', days: 30 },
  { value: '90', label: '3 meses', days: 90 },
];

/** "Média de 30 dias", "Média de 3 meses". */
export function periodAverageLabel(period: PeriodKey): string {
  return `Média de ${PERIODS.find((item) => item.value === period)?.label ?? '30 dias'}`;
}

/**
 * The days of a period ending today, oldest first, never before the first day the watch data
 * may cover (the first workout's day).
 */
export function periodDates(today: string, days: number, firstDay: string): string[] {
  const dates: string[] = [];
  for (let index = days - 1; index >= 0; index -= 1) {
    const date = addDays(today, -index);
    if (date >= firstDay) dates.push(date);
  }
  return dates;
}

/** The value of each day of the period, null for a day with none (a hole in the line). */
export function seriesOn(dates: string[], values: Map<string, number | null>): (number | null)[] {
  return dates.map((date) => values.get(date) ?? null);
}

/** The average of the days that have a value; null with none. */
export function averageOfDays(values: (number | null)[]): number | null {
  const present = values.filter((value): value is number => value !== null);
  if (present.length === 0) return null;
  return present.reduce((sum, value) => sum + value, 0) / present.length;
}

export type BandWord = 'abaixo' | 'acima' | 'no normal';

/** A value against its normal band; the edges are inside. Null without a band. */
export function bandWord(value: number, low: number | null, high: number | null): BandWord | null {
  if (low === null || high === null) return null;
  if (value < low) return 'abaixo';
  if (value > high) return 'acima';
  return 'no normal';
}

/** Where each day sits across `width`: by its place in the period, so a hole stays a hole. */
export function xPositions(count: number, width: number): number[] {
  if (count <= 1) return [width / 2];
  return Array.from({ length: count }, (_, index) => (index / (count - 1)) * width);
}

/** The line's segments: runs of days with a value, each point with its x. */
export function lineSegments(
  values: (number | null)[],
  xs: number[],
): { x: number; value: number }[][] {
  const segments: { x: number; value: number }[][] = [];
  let current: { x: number; value: number }[] | null = null;
  values.forEach((value, index) => {
    if (value === null) {
      current = null;
      return;
    }
    if (current === null) {
      current = [];
      segments.push(current);
    }
    current.push({ x: xs[index] ?? 0, value });
  });
  return segments;
}

/** "qui, 10/12"; today in the calories list is "hoje, 10/12". */
export function historyDay(date: string, today: string, todayWord = false): string {
  return `${todayWord && date === today ? 'hoje' : shortWeekday(date)}, ${formatIsoDayMonth(date)}`;
}

/** The three dates under a chart: the first, the middle and "hoje". */
export function axisDates(dates: string[], today: string): string[] {
  if (dates.length === 0) return [];
  const first = dates[0]!;
  const middle = dates[Math.floor((dates.length - 1) / 2)]!;
  const last = dates[dates.length - 1]!;
  const label = (date: string) => (date === today ? 'hoje' : formatIsoDayMonth(date));
  return dates.length < 3
    ? [label(first), label(last)]
    : [label(first), label(middle), label(last)];
}
