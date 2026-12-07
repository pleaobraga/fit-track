import {
  automaticVariationLabel,
  legacyAutomaticVariationLabel,
  SHORT_LABEL_PATTERN,
} from '@/domain/routines/recurrence';

export type TitleSource = {
  routineName: string;
  variationIndex: number;
  variationLabel: string;
  variationCount: number;
};

/**
 * True when the variation had a custom name that day: its label is not the automatic one. A
 * workout stored before the automatic label of other names was shortened has the old form
 * ("Peito e costas 1"), which is automatic too.
 */
export function hasCustomVariationName(w: TitleSource): boolean {
  return (
    w.variationLabel !==
      automaticVariationLabel(w.routineName, w.variationIndex, w.variationCount) &&
    w.variationLabel !==
      legacyAutomaticVariationLabel(w.routineName, w.variationIndex, w.variationCount)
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
 * "Ficha A1" for "Ficha X" routines with several variations, "Peito e costas 1" for other names;
 * a custom name reads like the full title.
 */
export function workoutShortTitle(w: TitleSource): string {
  if (hasCustomVariationName(w)) return workoutTitle(w);
  if (w.variationCount <= 1) return w.routineName;
  if (SHORT_LABEL_PATTERN.test(w.routineName.trim())) return `Ficha ${w.variationLabel}`;
  // The number alone says nothing in a top bar: the old form, the routine name and the number.
  return legacyAutomaticVariationLabel(w.routineName, w.variationIndex, w.variationCount);
}

/** A title in two parts: the routine name, and the variation to show beside it as a tag (or none). */
export type TitleParts = { name: string; variation: string | null };

/**
 * The parts of `workoutTitle`, for the screens that draw the variation as a tag: "Ficha A" + "A1",
 * "Ficha A" + "Foco peito", or "Ficha C" alone. They come from the data, never from splitting the
 * title text: a routine named "Peito, ombro e tríceps" keeps its whole name.
 */
export function workoutTitleParts(w: TitleSource): TitleParts {
  if (w.variationCount <= 1 && !hasCustomVariationName(w)) {
    return { name: w.routineName, variation: null };
  }
  return { name: w.routineName, variation: w.variationLabel };
}
