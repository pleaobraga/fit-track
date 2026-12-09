import { useCallback, useState } from 'react';

import { useDb } from '@/db/DbProvider';
import { getExercise } from '@/db/repositories/exercises';
import { getRoutineDraftAt, savePlaceVariation } from '@/db/repositories/placeRoutines';
import { getPlace } from '@/db/repositories/places';
import type { GroupKind } from '@/domain/techniques/types';
import type { Db } from '@/db/types';
import type { LoadType } from '@/domain/loadType';
import type { Measure } from '@/domain/measure';
import type { RoutineDraft, RoutineExerciseDraft, SetDraft } from '@/domain/routines/types';
import {
  addSetAt,
  appendExercises,
  draftKey,
  moveExerciseAt,
  newRoutineExercise,
  removeExerciseAt,
  removeSetAt,
  setLoadTypeFor,
  setMeasureFor,
  updateSetAt,
  replaceSetAt,
  joinExercisesAt,
  separateGroupAt,
  setGroupKindAt,
  setGroupMembersAt,
  moveGroupAt,
  type SetKind,
  type SetPatch,
} from '@/features/routines/routineDraftOps';

export type PlaceRoutineEditor = {
  /** The routine as it is at the place, with the variation's list as being changed; null when not found. */
  draft: RoutineDraft | null;
  variationIndex: number;
  placeName: string;
  /** The list of the variation at the place, as being changed. */
  exercises: RoutineExerciseDraft[];
  /** The routine, the place or the variation does not exist. */
  notFound: boolean;
  /** The list differs from what was last loaded or saved. */
  dirty: boolean;
  addExercises(ids: string[]): void;
  removeExercise(index: number): void;
  moveExercise(from: number, to: number): void;
  addSet(exerciseIndex: number, kind: SetKind): void;
  updateSet(exerciseIndex: number, setIndex: number, patch: SetPatch): void;
  /** The whole set at once: its technique changed, with the numbers that follow from it. */
  replaceSet(exerciseIndex: number, setIndex: number, set: SetDraft): void;
  /** "Juntar" (mockup 230): the exercises at `indexes` become a group of `kind`. */
  joinExercises(indexes: readonly number[], kind: GroupKind): void;
  separateGroup(key: number): void;
  setGroupKind(key: number, kind: GroupKind): void;
  setGroupMembers(key: number, indexes: readonly number[]): void;
  /** Drags a whole group so it starts at `toIndex` (counted before the move). */
  moveGroup(key: number, toIndex: number): void;
  removeSet(exerciseIndex: number, setIndex: number): void;
  /** After the exercise's load type was stored from its screen. */
  setLoadType(exerciseId: string, loadType: LoadType): void;
  /** After the exercise's measure was stored from its screen. */
  setMeasure(exerciseId: string, measure: Measure): void;
  /** savePlaceVariation of the variation's list; a ValidationError reaches the caller. */
  save(): { own: boolean };
};

type State = {
  key: string;
  draft: RoutineDraft | null;
  placeName: string;
  /** draftKey of the draft as last loaded or saved. */
  baseline: string;
};

function load(
  db: Db,
  routineId: string,
  placeId: string,
  variationIndex: number,
  key: string,
): State {
  const place = getPlace(db, placeId);
  const atPlace = place === null ? null : getRoutineDraftAt(db, routineId, placeId);
  const draft =
    atPlace !== null && atPlace.draft.variations[variationIndex] !== undefined
      ? atPlace.draft
      : null;
  return {
    key,
    draft,
    placeName: place?.name ?? '',
    baseline: draft === null ? '' : draftKey(draft),
  };
}

/**
 * The list of one variation of a routine at a place, kept while the user moves between the list and an
 * exercise. Saving writes only the place's list (savePlaceVariation); the routine never changes here.
 */
export function usePlaceRoutineEditor(
  routineId: string,
  placeId: string,
  variationIndex: number,
): PlaceRoutineEditor {
  const db = useDb();
  const key = `${routineId}|${placeId}|${variationIndex}`;
  const [stored, setStored] = useState(() => load(db, routineId, placeId, variationIndex, key));
  let state = stored;
  if (stored.key !== key) {
    state = load(db, routineId, placeId, variationIndex, key);
    setStored(state);
  }

  const change = useCallback(
    (update: (draft: RoutineDraft) => RoutineDraft) =>
      setStored((current) =>
        current.draft === null ? current : { ...current, draft: update(current.draft) },
      ),
    [],
  );

  const addExercises = useCallback(
    (ids: string[]) => {
      // Looked up before touching the list, so an unknown id changes nothing.
      const added = ids.map((exerciseId) => {
        const exercise = getExercise(db, exerciseId);
        if (!exercise) throw new Error(`Exercise not found: ${exerciseId}`);
        return newRoutineExercise({
          id: exercise.id,
          name: exercise.name,
          groupName: exercise.group.name,
          measure: exercise.measure,
          loadType: exercise.loadType,
        });
      });
      change((draft) => appendExercises(draft, variationIndex, added));
    },
    [db, change, variationIndex],
  );

  const draft = state.draft;
  const save = (): { own: boolean } => {
    if (draft === null) throw new Error(`Place list not found: ${key}`);
    const result = savePlaceVariation(db, {
      routineId,
      placeId,
      variationIndex,
      exercises: draft.variations[variationIndex]?.exercises ?? [],
    });
    setStored((current) => ({ ...current, baseline: draftKey(draft) }));
    return result;
  };

  return {
    draft,
    variationIndex,
    placeName: state.placeName,
    exercises: draft?.variations[variationIndex]?.exercises ?? [],
    notFound: draft === null,
    dirty: draft !== null && draftKey(draft) !== state.baseline,
    addExercises,
    removeExercise: (index) =>
      change((current) => removeExerciseAt(current, variationIndex, index)),
    moveExercise: (from, to) =>
      change((current) => moveExerciseAt(current, variationIndex, from, to)),
    addSet: (exerciseIndex, kind) =>
      change((current) => addSetAt(current, variationIndex, exerciseIndex, kind)),
    updateSet: (exerciseIndex, setIndex, patch) =>
      change((current) => updateSetAt(current, variationIndex, exerciseIndex, setIndex, patch)),
    joinExercises: (indexes, kind) =>
      change((current) => joinExercisesAt(current, variationIndex, indexes, kind)),
    separateGroup: (key) => change((current) => separateGroupAt(current, variationIndex, key)),
    setGroupKind: (key, kind) =>
      change((current) => setGroupKindAt(current, variationIndex, key, kind)),
    setGroupMembers: (key, indexes) =>
      change((current) => setGroupMembersAt(current, variationIndex, key, indexes)),
    moveGroup: (key, toIndex) =>
      change((current) => moveGroupAt(current, variationIndex, key, toIndex)),
    replaceSet: (exerciseIndex, setIndex, set) =>
      change((current) => replaceSetAt(current, variationIndex, exerciseIndex, setIndex, set)),
    removeSet: (exerciseIndex, setIndex) =>
      change((current) => removeSetAt(current, variationIndex, exerciseIndex, setIndex)),
    setLoadType: (exerciseId, loadType) =>
      change((current) => setLoadTypeFor(current, exerciseId, loadType)),
    setMeasure: (exerciseId, measure) =>
      change((current) => setMeasureFor(current, exerciseId, measure)),
    save,
  };
}
