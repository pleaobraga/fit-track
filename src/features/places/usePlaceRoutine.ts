import { useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';

import { useDb } from '@/db/DbProvider';
import { getRoutineDraftAt, type RoutineAtPlace } from '@/db/repositories/placeRoutines';
import { getPlace } from '@/db/repositories/places';
import { getRoutineDraft } from '@/db/repositories/routines';
import { nextVariationIndex } from '@/db/repositories/workouts';
import type { RoutineDraft } from '@/domain/routines/types';
import { reportError } from '@/errors/reportError';

type Read = {
  routine: RoutineDraft | null;
  atPlace: RoutineAtPlace | null;
  placeName: string | null;
  /** The variation whose turn it is: where the screen opens. */
  nextIndex: number;
};

const NOTHING: Read = { routine: null, atPlace: null, placeName: null, nextIndex: 0 };

/**
 * A routine seen at a place: the routine itself, as it is at the place, and the place, read on focus and
 * whenever the place changes; a read that fails is reported (screen, 'ler a ficha no local').
 */
export function usePlaceRoutine(
  routineId: string,
  placeId: string,
  screen: string,
): Read & { reload: () => void } {
  const db = useDb();
  const [read, setRead] = useState<Read>(NOTHING);

  const reload = useCallback(() => {
    try {
      const routine = getRoutineDraft(db, routineId)?.draft ?? null;
      if (routine === null) throw new Error(`Routine not found: ${routineId}`);
      const atPlace = getRoutineDraftAt(db, routineId, placeId);
      setRead({
        routine,
        atPlace,
        placeName: getPlace(db, placeId)?.name ?? null,
        nextIndex: nextVariationIndex(db, routineId, routine.variations.length),
      });
    } catch (error) {
      reportError(error, { screen, action: 'ler a ficha no local' });
      setRead(NOTHING);
    }
  }, [db, routineId, placeId, screen]);
  useFocusEffect(reload);

  return { ...read, reload };
}
