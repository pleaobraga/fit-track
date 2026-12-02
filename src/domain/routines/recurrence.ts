import type { Recurrence, RoutineDraft } from '@/domain/routines/types';
import { cleanName } from '@/domain/text';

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

/** Longest custom name a variation can have. */
export const VARIATION_NAME_MAX_LENGTH = 20;

/**
 * The label a variation has without a custom name: "A1" for "Ficha A" (just "A" with a single
 * variation), or only the number ("1", "2") for any other routine name.
 */
export function automaticVariationLabel(routineName: string, index: number, total: number): string {
  const short = SHORT_LABEL_PATTERN.exec(routineName.trim())?.[1];
  if (short === undefined) return String(index + 1);
  return total === 1 ? short : `${short}${index + 1}`;
}

/**
 * The automatic label of other routine names before it was shortened: the whole name and the
 * number ("Peito e costas 1"), the name alone with a single variation. Workouts stored then keep
 * it, so a stored label equal to this one is still an automatic label, not a name the user chose.
 */
export function legacyAutomaticVariationLabel(
  routineName: string,
  index: number,
  total: number,
): string {
  const name = routineName.trim();
  const short = SHORT_LABEL_PATTERN.exec(name)?.[1];
  if (total === 1) return short ?? name;
  return short === undefined ? `${name} ${index + 1}` : `${short}${index + 1}`;
}

/** Labels a variation: its custom name when it has one, otherwise the automatic label. */
export function variationLabel(
  routineName: string,
  index: number,
  total: number,
  name: string | null,
): string {
  return name ?? automaticVariationLabel(routineName, index, total);
}

/** The label of each variation of a draft, in order. */
export function draftVariationLabels(draft: Pick<RoutineDraft, 'name' | 'variations'>): string[] {
  const total = draft.variations.length;
  return draft.variations.map((variation, index) =>
    variationLabel(draft.name, index, total, variation.name ?? null),
  );
}

/**
 * What to store as the name of a variation: null when nothing was typed or the text is
 * the automatic label (so the label follows the routine name), otherwise the cleaned
 * text, which is '' when the field was emptied.
 */
export function normalizeVariationName(
  typed: string | null | undefined,
  routineName: string,
  index: number,
  total: number,
): string | null {
  if (typed === null || typed === undefined) return null;
  const cleaned = cleanName(typed);
  return cleaned === automaticVariationLabel(routineName, index, total) ? null : cleaned;
}

/** Whether the editor opens with the variations shown: more than one, or one with a custom name. */
export function showsVariations(draft: Pick<RoutineDraft, 'name' | 'variations'>): boolean {
  const total = draft.variations.length;
  return (
    total > 1 ||
    draft.variations.some(
      (variation, index) =>
        normalizeVariationName(variation.name, draft.name, index, total) !== null,
    )
  );
}
