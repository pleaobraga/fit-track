import {
  formatDayMonth,
  formatLongDate,
  MONTH_NAMES,
  parseIsoDate,
  todayIsoDate,
  weekdayName,
} from '../dates';

export const MONTH_ABBREVIATIONS: readonly string[] = [
  'jan.',
  'fev.',
  'mar.',
  'abr.',
  'mai.',
  'jun.',
  'jul.',
  'ago.',
  'set.',
  'out.',
  'nov.',
  'dez.',
];

const MS_PER_DAY = 24 * 60 * 60 * 1000;

/** The day `days` after `iso` (before, when negative). Works on calendar components, so daylight saving never shifts it. */
export function addDays(iso: string, days: number): string {
  const date = parseIsoDate(iso);
  return todayIsoDate(new Date(date.getFullYear(), date.getMonth(), date.getDate() + days));
}

/** The same day of the month `delta` months away, or the last day of that month when it is shorter. */
export function addMonths(iso: string, delta: number): string {
  const date = parseIsoDate(iso);
  const lastDay = new Date(date.getFullYear(), date.getMonth() + delta + 1, 0).getDate();
  return todayIsoDate(
    new Date(date.getFullYear(), date.getMonth() + delta, Math.min(date.getDate(), lastDay)),
  );
}

/** 1 = Monday ... 7 = Sunday. */
export function isoWeekday(iso: string): number {
  return parseIsoDate(iso).getDay() || 7;
}

/** The Monday of the week of `iso`; weeks start on Monday. */
export function mondayOf(iso: string): string {
  return addDays(iso, 1 - isoWeekday(iso));
}

/** The 7 days, Monday to Sunday, of the week of `iso`. */
export function weekDays(iso: string): string[] {
  const monday = mondayOf(iso);
  return Array.from({ length: 7 }, (_, index) => addDays(monday, index));
}

/** Full weeks (Monday to Sunday) that cover the month; `month` is 1-12. */
export function monthGrid(year: number, month: number): string[][] {
  const first = todayIsoDate(new Date(year, month - 1, 1));
  const last = todayIsoDate(new Date(year, month, 0));
  const weeks: string[][] = [];
  for (let monday = mondayOf(first); monday <= last; monday = addDays(monday, 7)) {
    weeks.push(weekDays(monday));
  }
  return weeks;
}

/** "30 de nov. a 6 de dez.", or "7 a 13 de dez." when the week fits in one month. */
export function formatWeekTitle(mondayIso: string): string {
  const start = parseIsoDate(mondayIso);
  const end = parseIsoDate(addDays(mondayIso, 6));
  const endText = `${end.getDate()} de ${MONTH_ABBREVIATIONS[end.getMonth()]}`;
  if (start.getMonth() === end.getMonth()) {
    return `${start.getDate()} a ${endText}`;
  }
  return `${start.getDate()} de ${MONTH_ABBREVIATIONS[start.getMonth()]} a ${endText}`;
}

/** "novembro de 2026"; `month` is 1-12. */
export function formatMonthTitle(year: number, month: number): string {
  return `${MONTH_NAMES[month - 1]} de ${year}`;
}

/** "quinta, 26 de novembro". */
export function formatDayTitle(iso: string): string {
  return formatLongDate(parseIsoDate(iso));
}

/** "seg", "ter", "qua", "qui", "sex", "sáb", "dom". */
export function shortWeekday(iso: string): string {
  return weekdayName(parseIsoDate(iso)).slice(0, 3);
}

/** The "X" of a routine named "Ficha X" (1 to 3 characters); otherwise the first letter, in capital. */
export function routineLetter(routineName: string): string {
  const name = routineName.trim();
  const match = /^Ficha (\S{1,3})$/.exec(name);
  return match?.[1] ?? name.charAt(0).toUpperCase();
}

/** "hoje", "amanhã", the weekday for 2 to 6 days ahead, and `dd/mm` for the rest. */
export function relativeDayLabel(iso: string, todayIso: string): string {
  const day = parseIsoDate(iso);
  const today = parseIsoDate(todayIso);
  // Compare whole calendar days: UTC midnights of the local components have no daylight-saving gaps.
  const distance = Math.round(
    (Date.UTC(day.getFullYear(), day.getMonth(), day.getDate()) -
      Date.UTC(today.getFullYear(), today.getMonth(), today.getDate())) /
      MS_PER_DAY,
  );
  if (distance === 0) return 'hoje';
  if (distance === 1) return 'amanhã';
  if (distance >= 2 && distance <= 6) return weekdayName(day);
  return formatDayMonth(day.getTime());
}
