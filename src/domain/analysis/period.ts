import { addMonths } from '@/domain/planning/calendar';

export type Period = '1m' | '3m' | '6m' | 'all';

export const PERIOD_OPTIONS: { value: Period; label: string }[] = [
  { value: '1m', label: '1 mês' },
  { value: '3m', label: '3 meses' },
  { value: '6m', label: '6 meses' },
  { value: 'all', label: 'Tudo' },
];

const MONTHS_BACK: Record<Exclude<Period, 'all'>, number> = { '1m': 1, '3m': 3, '6m': 6 };

/** The first day of the period: the same day 1, 3 or 6 months before `today`; null for everything. */
export function periodStart(period: Period, today: string): string | null {
  if (period === 'all') return null;
  return addMonths(today, -MONTHS_BACK[period]);
}

/** Whether a `yyyy-mm-dd` day falls inside the period that ends today. */
export function inPeriod(date: string, period: Period, today: string): boolean {
  const start = periodStart(period, today);
  return start === null || date >= start;
}
