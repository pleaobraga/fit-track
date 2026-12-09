import type { ReactElement } from 'react';

import { draftVariationLabels } from '@/domain/routines/recurrence';
import type { RoutineDraft } from '@/domain/routines/types';
import { workoutTitleParts } from '@/domain/workouts/titles';
import { TapRoutineTitle } from '@/ui/fullText/TapToReadWhole';

/**
 * The bar's title of a routine changed at a place: the routine with its variation tag, as in mockup 92
 * ("Ficha A neste local" does not fit beside "✓ Salvar" in 360 dp; mockup 203 · 1). Cut, a tap shows
 * it whole (mockup 223).
 */
export function PlaceRoutineTitle({
  draft,
  variationIndex,
  testID,
}: {
  draft: RoutineDraft;
  variationIndex: number;
  testID: string;
}): ReactElement {
  return (
    <TapRoutineTitle
      testID={testID}
      parts={workoutTitleParts({
        routineName: draft.name,
        variationIndex,
        variationLabel: draftVariationLabels(draft)[variationIndex] ?? '',
        variationCount: draft.variations.length,
      })}
      variant="heading"
      numberOfLines={1}
      tagWraps
    />
  );
}

/** The route's params of /place-routine/[placeId]/[routineId]/[variation]. */
export function placeRoutineParams(params: {
  placeId?: string | string[];
  routineId?: string | string[];
  variation?: string | string[];
}): { placeId: string; routineId: string; variationIndex: number } {
  const first = (value: string | string[] | undefined) =>
    (Array.isArray(value) ? value[0] : value) ?? '';
  const variation = first(params.variation);
  return {
    placeId: first(params.placeId),
    routineId: first(params.routineId),
    // Not a number: a position no variation has, so the list is not found.
    variationIndex: /^\d+$/.test(variation) ? Number(variation) : -1,
  };
}
