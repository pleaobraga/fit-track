import { SHORT_LABEL_PATTERN } from '@/domain/routines/recurrence';

type TitleSource = { routineName: string; variationLabel: string; variationCount: number };

/** "Ficha A, variação A1" with several variations, otherwise just the routine name. */
export function workoutTitle(w: TitleSource): string {
  if (w.variationCount <= 1) return w.routineName;
  return `${w.routineName}, variação ${w.variationLabel}`;
}

/** "Ficha A1" for "Ficha X" routines with several variations, the label for other names. */
export function workoutShortTitle(w: TitleSource): string {
  if (w.variationCount <= 1) return w.routineName;
  return SHORT_LABEL_PATTERN.test(w.routineName.trim())
    ? `Ficha ${w.variationLabel}`
    : w.variationLabel;
}
