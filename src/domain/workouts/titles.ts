import { automaticVariationLabel, SHORT_LABEL_PATTERN } from '@/domain/routines/recurrence';

export type TitleSource = {
  routineName: string;
  variationIndex: number;
  variationLabel: string;
  variationCount: number;
};

/** True when the variation had a custom name that day: its label is not the automatic one. */
export function hasCustomVariationName(w: TitleSource): boolean {
  return (
    w.variationLabel !== automaticVariationLabel(w.routineName, w.variationIndex, w.variationCount)
  );
}

/** "variação A1" for an automatic label, the name itself ("Foco peito") for a custom one. */
export function variationMention(w: TitleSource): string {
  return hasCustomVariationName(w) ? w.variationLabel : `variação ${w.variationLabel}`;
}

/**
 * "Ficha A, variação A1" or "Ficha A, Foco peito"; a single variation adds only a name the user
 * gave it ("Ficha C, Pernas"), else the title is the routine name.
 */
export function workoutTitle(w: TitleSource): string {
  if (w.variationCount <= 1 && !hasCustomVariationName(w)) return w.routineName;
  return `${w.routineName}, ${variationMention(w)}`;
}

/**
 * "Ficha A1" for "Ficha X" routines with several variations, the label for other names;
 * a custom name reads like the full title.
 */
export function workoutShortTitle(w: TitleSource): string {
  if (hasCustomVariationName(w)) return workoutTitle(w);
  if (w.variationCount <= 1) return w.routineName;
  return SHORT_LABEL_PATTERN.test(w.routineName.trim())
    ? `Ficha ${w.variationLabel}`
    : w.variationLabel;
}
