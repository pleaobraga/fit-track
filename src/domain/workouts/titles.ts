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

/** Splits "Ficha A, variação A1" or "Ficha A, Foco peito" into routine name + compact variation tag. */
export function splitTitleVariation(title: string): { name: string; variation: string | null } {
  const autoSep = ', variação ';
  const autoIdx = title.indexOf(autoSep);
  if (autoIdx !== -1) {
    return { name: title.slice(0, autoIdx), variation: title.slice(autoIdx + autoSep.length) };
  }
  const sep = ', ';
  const idx = title.indexOf(sep);
  if (idx !== -1) {
    return { name: title.slice(0, idx), variation: title.slice(idx + sep.length) };
  }
  return { name: title, variation: null };
}
