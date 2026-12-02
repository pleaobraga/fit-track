import { MONTH_NAMES, parseIsoDate } from '../dates';
import { addDays, MONTH_ABBREVIATIONS, mondayOf } from '../planning/calendar';

/** The Monday `weeks` weeks after `monday` (before, when negative). */
export function shiftWeek(monday: string, weeks: number): string {
  return addDays(monday, weeks * 7);
}

/** The Sunday that ends the week of `monday`. */
export function weekEnd(monday: string): string {
  return addDays(monday, 6);
}

/** "30 nov a 6 dez"; "7 a 13 dez" when the week fits in one month. */
export function formatWeekRange(monday: string): string {
  const start = parseIsoDate(monday);
  const end = parseIsoDate(weekEnd(monday));
  const endMonth = (MONTH_ABBREVIATIONS[end.getMonth()] ?? '').replace('.', '');
  if (start.getMonth() === end.getMonth()) {
    return `${start.getDate()} a ${end.getDate()} ${endMonth}`;
  }
  const startMonth = (MONTH_ABBREVIATIONS[start.getMonth()] ?? '').replace('.', '');
  return `${start.getDate()} ${startMonth} a ${end.getDate()} ${endMonth}`;
}

/** "30 de novembro a 6 de dezembro"; "7 a 13 de dezembro": the range for a screen reader. */
export function spokenWeekRange(monday: string): string {
  const start = parseIsoDate(monday);
  const end = parseIsoDate(weekEnd(monday));
  const endText = `${end.getDate()} de ${MONTH_NAMES[end.getMonth()]}`;
  if (start.getMonth() === end.getMonth()) {
    return `${start.getDate()} a ${endText}`;
  }
  return `${start.getDate()} de ${MONTH_NAMES[start.getMonth()]} a ${endText}`;
}

/**
 * The line under the range: "esta semana", "semana passada", or, for an older week, the year it
 * belongs to (the year of its Thursday, which holds most of its days).
 */
export function weekCaption(monday: string, today: string): string {
  const thisMonday = mondayOf(today);
  if (monday === thisMonday) {
    return 'esta semana';
  }
  if (monday === shiftWeek(thisMonday, -1)) {
    return 'semana passada';
  }
  return String(parseIsoDate(addDays(monday, 3)).getFullYear());
}

/** Whether a later week can be shown: false for the week of `today` (and any later one). */
export function hasNextWeek(monday: string, today: string): boolean {
  return monday < mondayOf(today);
}

/** Where the right arrow leads: the next Monday, or null when that is the week of `today` (null follows today). */
export function nextWeekChoice(monday: string, today: string): string | null {
  const next = shiftWeek(monday, 1);
  return next >= mondayOf(today) ? null : next;
}
