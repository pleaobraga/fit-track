import type { Recurrence } from '@/domain/routines/types';

const FULL_NAMES = ['segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado', 'domingo'];
const SHORT_NAMES = ['seg', 'ter', 'qua', 'qui', 'sex', 'sáb', 'dom'];
const WEEKEND_START = 6;

/** Describes how often a routine repeats, e.g. "a cada 4 dias" or "toda seg, qua e sex". */
export function describeRecurrence(recurrence: Recurrence): string {
  if (recurrence.type === 'rest_days') {
    return recurrence.restDays === 0 ? 'todo dia' : `a cada ${recurrence.restDays + 1} dias`;
  }
  const days = [...new Set(recurrence.weekdays)].sort((a, b) => a - b);
  const [first] = days;
  if (first === undefined) return '';
  if (days.length === FULL_NAMES.length) return 'todo dia';
  const article = first >= WEEKEND_START ? 'todo' : 'toda';
  if (days.length === 1) return `${article} ${FULL_NAMES[first - 1]}`;
  const names = days.map((day) => SHORT_NAMES[day - 1]);
  const last = names[names.length - 1];
  return `${article} ${names.slice(0, -1).join(', ')} e ${last}`;
}

/** Matches routine names like "Ficha A"; the first group is the short label. */
export const SHORT_LABEL_PATTERN = /^Ficha (.{1,3})$/;

/**
 * Labels a variation of a routine: "A1" for "Ficha A", or the whole name plus the
 * number for other names. With a single variation the number is left out.
 */
export function variationLabel(routineName: string, index: number, total: number): string {
  const name = routineName.trim();
  const short = SHORT_LABEL_PATTERN.exec(name)?.[1];
  if (total === 1) return short ?? name;
  return short === undefined ? `${name} ${index + 1}` : `${short}${index + 1}`;
}
