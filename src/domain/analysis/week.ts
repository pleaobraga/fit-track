import { MONTH_NAMES, parseIsoDate, weekdayName } from '../dates';
import { addDays, isoWeekday, MONTH_ABBREVIATIONS, mondayOf } from '../planning/calendar';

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

/** The days of the week before `monday` that the week shown is compared with. */
export type PreviousWeekRange = {
  from: string;
  to: string;
  /** The weekday of today ("quarta") when the range stops there; null when it is the whole week. */
  until: string | null;
};

/**
 * The week of today, Monday to Saturday, is compared with the week before up to the same weekday
 * (today minus 7 days), so a week that has just begun is not set against a full one. On Sunday and
 * for any past week the whole week before is used.
 */
export function previousWeekRange(monday: string, today: string): PreviousWeekRange {
  const from = shiftWeek(monday, -1);
  if (monday === mondayOf(today) && isoWeekday(today) < 7) {
    return { from, to: addDays(today, -7), until: weekdayName(parseIsoDate(today)) };
  }
  return { from, to: weekEnd(from), until: null };
}
