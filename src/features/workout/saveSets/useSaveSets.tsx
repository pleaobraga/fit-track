import { useEffect, useMemo, useRef, useState, type ReactElement } from 'react';

import { useDb } from '@/db/DbProvider';
import {
  saveWorkoutSets,
  workoutSetsOffers,
  type ExerciseSetsOffer,
  type WorkoutSetsOffers,
} from '@/db/repositories/routineSets';
import type { Db } from '@/db/types';
import { SAVE_SETS_TEXT, type SetsOffer } from '@/domain/routines/saveSets';
import { workoutTitleParts } from '@/domain/workouts/titles';
import type { Workout } from '@/domain/workouts/types';
import { reportError } from '@/errors/reportError';
import { useAttempt } from '@/errors/useAttempt';
import { useToast } from '@/ui/toast/useToast';

import { SaveSetsSheet, type SaveTarget } from './SaveSetsSheet';

type Read = { offers: WorkoutSetsOffers; error: unknown };

const NONE: Read = { offers: { placeName: null, items: [] }, error: null };

/** What the workout's exercises could update in the routine, or the error of finding out. */
function readOffers(db: Db, workoutId: string): Read {
  try {
    return { offers: workoutSetsOffers(db, workoutId), error: null };
  } catch (error) {
    return { ...NONE, error };
  }
}

export type SaveSets = {
  /** The offer of a workout exercise now; null when today matches the routine. */
  itemFor: (workoutExerciseId: string) => ExerciseSetsOffer | null;
  /** What was saved for a workout exercise from this screen, for the notice; null otherwise. */
  savedFor: (workoutExerciseId: string) => SetsOffer | null;
  /** Opens the sheet of a workout exercise that has an offer. */
  open: (workoutExerciseId: string) => void;
  sheetOpen: boolean;
  /** The sheet, to render once in the screen; null while closed. */
  sheet: ReactElement | null;
};

/**
 * "Atualizar as séries/cargas da ficha" for a screen of a workout: the offers, read again with every
 * change of `workout` (a new object after each write) and after a save; the sheet; and the save, with
 * its toast ("Séries atualizadas na ficha").
 */
export function useSaveSets(workout: Workout | null, screen: string): SaveSets {
  const db = useDb();
  const attempt = useAttempt(screen);
  const toast = useToast();
  const [reads, setReads] = useState(0);
  const read = useMemo(
    () => (workout === null ? NONE : readOffers(db, workout.id)),
    // `reads` reads the offers again after a save, which changes the routine and not the workout.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [db, workout, reads],
  );
  useEffect(() => {
    if (read.error !== null) {
      reportError(read.error, { screen, action: 'ler o que muda na ficha' });
    }
  }, [read.error, screen]);
  const [openId, setOpenId] = useState<string | null>(null);
  const [saved, setSaved] = useState<{ workoutExerciseId: string; offer: SetsOffer } | null>(null);
  const saving = useRef(false);

  const itemFor = (workoutExerciseId: string) =>
    read.offers.items.find((item) => item.workoutExerciseId === workoutExerciseId) ?? null;
  const openItem = openId === null ? null : itemFor(openId);

  const save = (target: SaveTarget) => {
    if (workout === null || openItem === null || saving.current) return;
    saving.current = true;
    const done = attempt('atualizar a ficha', () =>
      saveWorkoutSets(db, {
        workoutId: workout.id,
        workoutExerciseId: openItem.workoutExerciseId,
        target,
      }),
    );
    saving.current = false;
    if (!done) return;
    setSaved({ workoutExerciseId: openItem.workoutExerciseId, offer: openItem.offer });
    setOpenId(null);
    setReads((count) => count + 1);
    toast.show({ message: SAVE_SETS_TEXT.saved[openItem.offer.kind] });
  };

  return {
    itemFor,
    savedFor: (workoutExerciseId) =>
      saved?.workoutExerciseId === workoutExerciseId ? saved.offer : null,
    open: setOpenId,
    sheetOpen: openItem !== null,
    sheet:
      workout === null || openItem === null ? null : (
        <SaveSetsSheet
          visible
          item={openItem}
          routine={workoutTitleParts(workout)}
          placeName={workout.placeName}
          onSave={save}
          onClose={() => setOpenId(null)}
        />
      ),
  };
}
