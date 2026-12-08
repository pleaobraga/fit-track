import { pairsOf } from '@/domain/routines/placeRoutine';
import { setsOffer, type SetsOffer } from '@/domain/routines/saveSets';
import type { RoutineExerciseDraft } from '@/domain/routines/types';
import type { Workout } from '@/domain/workouts/types';

import type { Db } from '../types';
import { getRoutineDraftAt, savePlaceVariation } from './placeRoutines';
import { getRoutineDraft, saveRoutine } from './routines';
import { getWorkout } from './workouts';

/** One exercise of a workout whose sets (or loads) can update the routine. */
export type ExerciseSetsOffer = {
  workoutExerciseId: string;
  exerciseName: string;
  offer: SetsOffer;
  /** The workout has a place and the exercise is in the routine's own list: "Onde salvar" is asked. */
  canChoosePlace: boolean;
};

export type WorkoutSetsOffers = {
  /** The place's name now; null for "sem local". */
  placeName: string | null;
  /** In the order of the workout. */
  items: ExerciseSetsOffer[];
};

/** Where the entry of an offer lives: its index in the list the workout started from, and in the routine's. */
type Located = ExerciseSetsOffer & { baseIndex: number; routineIndex: number | null };

type Parts = {
  workout: Workout;
  /** The list the workout started from, as it is now: the place's own one, else the routine's variation. */
  base: RoutineExerciseDraft[];
  /** The place has its own list for the workout's variation. */
  own: boolean;
  items: Located[];
};

/** The index in `list` of the n-th occurrence of the exercise, n being its occurrence in `base` at `index`. */
function sameOccurrence(
  base: readonly RoutineExerciseDraft[],
  index: number,
  list: readonly RoutineExerciseDraft[],
): number | null {
  const exerciseId = base[index]?.exerciseId;
  const occurrence = base.slice(0, index).filter((entry) => entry.exerciseId === exerciseId).length;
  let seen = 0;
  for (let at = 0; at < list.length; at += 1) {
    if (list[at]?.exerciseId !== exerciseId) continue;
    if (seen === occurrence) return at;
    seen += 1;
  }
  return null;
}

function readParts(db: Db, workoutId: string): Parts | null {
  const workout = getWorkout(db, workoutId);
  if (!workout) return null;
  const atPlace = getRoutineDraftAt(db, workout.routineId, workout.placeId);
  const base = atPlace?.draft.variations[workout.variationIndex]?.exercises;
  if (!atPlace || !base) return null;
  const own = atPlace.own[workout.variationIndex] ?? false;
  const routineList = own
    ? (getRoutineDraftAt(db, workout.routineId, null)?.draft.variations[workout.variationIndex]
        ?.exercises ?? [])
    : base;

  const located: Located[] = [];
  pairsOf(base, workout.exercises).forEach((pair, baseIndex) => {
    const entry = base[baseIndex];
    const exercise = pair === null ? undefined : workout.exercises[pair];
    if (entry === undefined || exercise === undefined) return;
    const offer = setsOffer(entry, exercise);
    if (offer === null) return;
    const routineIndex = own ? sameOccurrence(base, baseIndex, routineList) : baseIndex;
    located.push({
      workoutExerciseId: exercise.id,
      exerciseName: exercise.exerciseName,
      offer,
      canChoosePlace: workout.placeId !== null && routineIndex !== null,
      baseIndex,
      routineIndex,
    });
  });
  const order = new Map(workout.exercises.map((exercise, index) => [exercise.id, index]));
  located.sort(
    (a, b) => (order.get(a.workoutExerciseId) ?? 0) - (order.get(b.workoutExerciseId) ?? 0),
  );
  return { workout, base, own, items: located };
}

/**
 * The exercises of a workout whose sets or loads differ from the list it started from (the place's own
 * list as it is now, else the routine's variation), each with what saving would write (`setsOffer`). An
 * exercise swapped in or added has no entry there, so it has no offer. None for an unknown workout or a
 * routine or variation that is gone.
 */
export function workoutSetsOffers(db: Db, workoutId: string): WorkoutSetsOffers {
  const parts = readParts(db, workoutId);
  if (parts === null) return { placeName: null, items: [] };
  return {
    placeName: parts.workout.placeName,
    items: parts.items.map(({ workoutExerciseId, exerciseName, offer, canChoosePlace }) => ({
      workoutExerciseId,
      exerciseName,
      offer,
      canChoosePlace,
    })),
  };
}

function withSets(
  list: readonly RoutineExerciseDraft[],
  index: number,
  sets: RoutineExerciseDraft['sets'],
): RoutineExerciseDraft[] {
  return list.map((entry, at) => (at === index ? { ...entry, sets } : entry));
}

/**
 * "Salvar" of the sheet: the exercise's planned sets become the offer's `next`, all or nothing.
 * - 'routine': in the routine's variation, through saveRoutine (a new version). A place with its own
 *   list gets them in that list too (user, 08/12/2026: "o mais importante é a ficha do local").
 * - 'place': only in the place's own list, through savePlaceVariation (made from the routine's when
 *   the place had none).
 * Error when the exercise has nothing to save, or for 'routine' when it is only in the place's list,
 * or for 'place' without place.
 */
export function saveWorkoutSets(
  db: Db,
  input: { workoutId: string; workoutExerciseId: string; target: 'routine' | 'place' },
  now: number = Date.now(),
): void {
  db.transaction((tx) => {
    const parts = readParts(tx, input.workoutId);
    const item = parts?.items.find((entry) => entry.workoutExerciseId === input.workoutExerciseId);
    if (!parts || !item) {
      throw new Error(`Nothing to save for workout exercise ${input.workoutExerciseId}`);
    }
    const { workout, base, own } = parts;
    const placeId = workout.placeId;
    const variationIndex = workout.variationIndex;

    if (input.target === 'routine') {
      if (item.routineIndex === null) {
        throw new Error(`Not in the routine: workout exercise ${input.workoutExerciseId}`);
      }
      const stored = getRoutineDraft(tx, workout.routineId);
      const variation = stored?.draft.variations[variationIndex];
      if (!stored || !variation) throw new Error(`Routine not found: ${workout.routineId}`);
      const variations = stored.draft.variations.map((entry, index) =>
        index === variationIndex
          ? {
              ...entry,
              exercises: withSets(entry.exercises, item.routineIndex ?? -1, item.offer.next),
            }
          : entry,
      );
      saveRoutine(tx, { id: workout.routineId, draft: { ...stored.draft, variations } }, now);
      if (!own || placeId === null) return;
    } else if (placeId === null) {
      throw new Error(`Workout without place: ${input.workoutId}`);
    }
    if (placeId === null) return;
    savePlaceVariation(
      tx,
      {
        routineId: workout.routineId,
        placeId,
        variationIndex,
        exercises: withSets(base, item.baseIndex, item.offer.next),
      },
      now,
    );
  });
}
