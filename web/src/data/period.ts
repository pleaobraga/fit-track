import { MONTH_NAMES, parseIsoDate, weekdayName } from '@/domain/dates';
import { weekEnd, formatWeekRange } from '@/domain/analysis/week';
import { addDays, addMonths, mondayOf } from '@/domain/planning/calendar';

/** The size of the period every analysis of the site is seen through. */
export type PeriodKind = 'day' | 'week' | 'month' | 'year' | 'all';

export const PERIOD_KINDS: { value: PeriodKind; label: string }[] = [
  { value: 'day', label: 'Dia' },
  { value: 'week', label: 'Semana' },
  { value: 'month', label: 'Mês' },
  { value: 'year', label: 'Ano' },
  { value: 'all', label: 'Tudo' },
];

/** A period: its first and last day (yyyy-mm-dd, both inside); `null` ends for "Tudo". */
export type Period = { kind: PeriodKind; from: string | null; to: string | null };

/** The period of `kind` that holds the day `anchor`. */
export function periodOf(kind: PeriodKind, anchor: string): Period {
  switch (kind) {
    case 'day':
      return { kind, from: anchor, to: anchor };
    case 'week': {
      const monday = mondayOf(anchor);
      return { kind, from: monday, to: weekEnd(monday) };
    }
    case 'month': {
      const first = `${anchor.slice(0, 7)}-01`;
      return { kind, from: first, to: addDays(addMonths(first, 1), -1) };
    }
    case 'year':
      return { kind, from: `${anchor.slice(0, 4)}-01-01`, to: `${anchor.slice(0, 4)}-12-31` };
    case 'all':
      return { kind, from: null, to: null };
  }
}

/** The period `steps` periods after `period` (before, when negative); "Tudo" does not move. */
export function shiftPeriod(period: Period, steps: number): Period {
  if (period.from === null) return period;
  switch (period.kind) {
    case 'day':
      return periodOf('day', addDays(period.from, steps));
    case 'week':
      return periodOf('week', addDays(period.from, steps * 7));
    case 'month':
      return periodOf('month', addMonths(period.from, steps));
    case 'year':
      return periodOf('year', `${Number(period.from.slice(0, 4)) + steps}-01-01`);
    case 'all':
      return period;
  }
}

/** The period of the same size just before; null for "Tudo". */
export function previousPeriod(period: Period): Period | null {
  return period.from === null ? null : shiftPeriod(period, -1);
}

/** Whether the next period would start after `today` (nothing to see there yet). */
export function isLatest(period: Period, today: string): boolean {
  const next = shiftPeriod(period, 1);
  return next.from === null || next.from > today;
}

/** Whether a yyyy-mm-dd day falls inside the period. */
export function inPeriodRange(date: string, period: Period): boolean {
  return (period.from === null || date >= period.from) && (period.to === null || date <= period.to);
}

/** The period as the stepper says it: "sexta, 12 de dezembro", "7 a 13 dez", "dezembro de 2026". */
export function periodLabel(period: Period): string {
  if (period.from === null) return 'Todos os treinos';
  const date = parseIsoDate(period.from);
  switch (period.kind) {
    case 'day':
      return `${weekdayName(date)}, ${date.getDate()} de ${MONTH_NAMES[date.getMonth()]} de ${date.getFullYear()}`;
    case 'week':
      return `${formatWeekRange(period.from)} ${date.getFullYear()}`;
    case 'month':
      return `${MONTH_NAMES[date.getMonth()]} de ${date.getFullYear()}`;
    default:
      return String(date.getFullYear());
  }
}

/** The previous period as a comparison says it: "ontem", "a semana anterior", "novembro", "2025". */
export function previousLabel(period: Period): string | null {
  const previous = previousPeriod(period);
  if (!previous || previous.from === null) return null;
  const date = parseIsoDate(previous.from);
  switch (period.kind) {
    case 'day':
      return `${date.getDate()}/${String(date.getMonth() + 1).padStart(2, '0')}`;
    case 'week':
      return formatWeekRange(previous.from);
    case 'month':
      return MONTH_NAMES[date.getMonth()] ?? '';
    default:
      return String(date.getFullYear());
  }
}
