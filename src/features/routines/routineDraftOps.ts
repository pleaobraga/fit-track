import type { LoadType } from '@/domain/loadType';
import type { Measure } from '@/domain/measure';
import { normalizeVariationName } from '@/domain/routines/recurrence';
import type {
  Recurrence,
  RoutineDraft,
  RoutineExerciseDraft,
  SetDraft,
  VariationDraft,
} from '@/domain/routines/types';
import {
  joinExercises,
  moveGroup,
  normalizeGroups,
  separateGroup,
  setGroupKind,
  setGroupMembers,
} from '@/domain/routines/groups';
import { serializeTechnique } from '@/domain/techniques/codec';
import type { GroupKind, Technique } from '@/domain/techniques/types';

export type SetKind = SetDraft['kind'];

/** How many work sets an exercise starts with when it is added to a routine. */
const INITIAL_WORK_SETS = 2;

/** The rest days a routine starts with, and a routine switched to rest days without any before. */
export const DEFAULT_REST_DAYS = 3;

/** A routine that is being created: one empty variation, resting 3 days between workouts. */
export function newRoutineDraft(today: string): RoutineDraft {
  return {
    name: '',
    restSeconds: null,
    recurrence: { type: 'rest_days', restDays: DEFAULT_REST_DAYS },
    startDate: today,
    variations: [{ exercises: [] }],
  };
}

function normalizedRecurrence(recurrence: Recurrence) {
  return recurrence.type === 'rest_days'
    ? recurrence
    : { type: recurrence.type, weekdays: [...new Set(recurrence.weekdays)].sort((a, b) => a - b) };
}

/**
 * Everything the user can edit, as text: two drafts with the same key are the same routine.
 * Names of exercises and groups come from the exercise itself, so only the id counts.
 */
export function draftKey(draft: RoutineDraft): string {
  return JSON.stringify({
    name: draft.name,
    restSeconds: draft.restSeconds,
    recurrence: normalizedRecurrence(draft.recurrence),
    startDate: draft.startDate,
    variations: draft.variations.map((variation, index) => ({
      // Typing the automatic label back is no change: the label follows the routine name.
      name: normalizeVariationName(variation.name, draft.name, index, draft.variations.length),
      exercises: variation.exercises.map((exercise) => ({
        exerciseId: exercise.exerciseId,
        sets: exercise.sets.map((set) => {
          const values = [set.kind, set.loadGrams, set.reps, set.seconds ?? null];
          const technique = serializeTechnique(set.technique);
          return technique === null ? values : [...values, technique];
        }),
        ...(exercise.group ? { group: [exercise.group.key, exercise.group.kind] } : {}),
      })),
    })),
  });
}

/**
 * A new exercise for a variation: two work sets, with no load and no repetitions or time planned.
 * It is measured, and its load written, the way the exercise is registered.
 */
export function newRoutineExercise(exercise: {
  id: string;
  name: string;
  groupName: string;
  measure: Measure;
  loadType: LoadType;
}): RoutineExerciseDraft {
  return {
    exerciseId: exercise.id,
    exerciseName: exercise.name,
    groupName: exercise.groupName,
    measure: exercise.measure,
    loadType: exercise.loadType,
    sets: Array.from({ length: INITIAL_WORK_SETS }, () => ({
      kind: 'work' as const,
      loadGrams: null,
      reps: null,
    })),
  };
}

function inRange(index: number, length: number): boolean {
  return Number.isInteger(index) && index >= 0 && index < length;
}

function withVariation(
  draft: RoutineDraft,
  index: number,
  change: (variation: VariationDraft) => VariationDraft,
): RoutineDraft {
  if (!inRange(index, draft.variations.length)) return draft;
  return {
    ...draft,
    variations: draft.variations.map((variation, i) =>
      i === index ? change(variation) : variation,
    ),
  };
}

function withExercise(
  draft: RoutineDraft,
  variationIndex: number,
  exerciseIndex: number,
  change: (exercise: RoutineExerciseDraft) => RoutineExerciseDraft,
): RoutineDraft {
  return withVariation(draft, variationIndex, (variation) =>
    inRange(exerciseIndex, variation.exercises.length)
      ? {
          ...variation,
          exercises: variation.exercises.map((exercise, i) =>
            i === exerciseIndex ? change(exercise) : exercise,
          ),
        }
      : variation,
  );
}

/**
 * The text typed in the name field of a variation; the repository cleans it up on saving.
 * `null` takes the custom name away, so the variation goes back to its automatic label.
 */
export function setVariationNameAt(
  draft: RoutineDraft,
  index: number,
  name: string | null,
): RoutineDraft {
  return withVariation(draft, index, (variation) => ({ ...variation, name }));
}

/**
 * A copy of the variation right after it, without a name so it does not repeat the original's.
 * The caller selects the copy, at `index + 1`.
 */
export function duplicateVariationAt(draft: RoutineDraft, index: number): RoutineDraft {
  const original = draft.variations[index];
  if (!original) return draft;
  const copy: VariationDraft = {
    name: null,
    exercises: original.exercises.map((exercise) => ({
      ...exercise,
      sets: exercise.sets.map((set) => ({ ...set })),
    })),
  };
  return {
    ...draft,
    variations: [
      ...draft.variations.slice(0, index + 1),
      copy,
      ...draft.variations.slice(index + 1),
    ],
  };
}

/** Removes a variation unless it is the last one. Gives the selection to keep as well. */
export function removeVariationAt(
  draft: RoutineDraft,
  index: number,
  selected: number,
): { draft: RoutineDraft; selected: number } {
  if (draft.variations.length <= 1 || !inRange(index, draft.variations.length)) {
    return { draft, selected };
  }
  const variations = draft.variations.filter((_, i) => i !== index);
  const kept = index < selected ? selected - 1 : selected;
  return { draft: { ...draft, variations }, selected: Math.min(kept, variations.length - 1) };
}

export function appendExercises(
  draft: RoutineDraft,
  variationIndex: number,
  added: RoutineExerciseDraft[],
): RoutineDraft {
  return withVariation(draft, variationIndex, (variation) => ({
    ...variation,
    exercises: [...variation.exercises, ...added],
  }));
}

/**
 * Gives the exercise this load type in every variation that has it, keeping the planned numbers.
 * The draft itself comes back when nothing changes. The type is not part of `draftKey`: it is
 * written on the exercise, not on the routine, so this never makes the draft dirty.
 */
export function setLoadTypeFor(
  draft: RoutineDraft,
  exerciseId: string,
  loadType: LoadType,
): RoutineDraft {
  const changes = (exercise: RoutineExerciseDraft) =>
    exercise.exerciseId === exerciseId && exercise.loadType !== loadType;
  if (!draft.variations.some((variation) => variation.exercises.some(changes))) return draft;
  return {
    ...draft,
    variations: draft.variations.map((variation) => ({
      ...variation,
      exercises: variation.exercises.map((exercise) =>
        changes(exercise) ? { ...exercise, loadType } : exercise,
      ),
    })),
  };
}

/**
 * Gives the exercise this measure in every variation that has it, keeping the planned numbers.
 * Mirrors `setLoadTypeFor`: not part of `draftKey`, so changing it never marks the routine dirty.
 */
export function setMeasureFor(
  draft: RoutineDraft,
  exerciseId: string,
  measure: Measure,
): RoutineDraft {
  const changes = (exercise: RoutineExerciseDraft) =>
    exercise.exerciseId === exerciseId && exercise.measure !== measure;
  if (!draft.variations.some((variation) => variation.exercises.some(changes))) return draft;
  return {
    ...draft,
    variations: draft.variations.map((variation) => ({
      ...variation,
      exercises: variation.exercises.map((exercise) =>
        changes(exercise) ? { ...exercise, measure } : exercise,
      ),
    })),
  };
}

export function removeExerciseAt(
  draft: RoutineDraft,
  variationIndex: number,
  exerciseIndex: number,
): RoutineDraft {
  return withVariation(draft, variationIndex, (variation) => ({
    ...variation,
    exercises: normalizeGroups(variation.exercises.filter((_, i) => i !== exerciseIndex)),
  }));
}

/** Takes the exercise out of `from` and puts it at `to`, as dragging a row does. */
export function moveExerciseAt(
  draft: RoutineDraft,
  variationIndex: number,
  from: number,
  to: number,
): RoutineDraft {
  return withVariation(draft, variationIndex, (variation) => {
    const { length } = variation.exercises;
    const moved = variation.exercises[from];
    if (!moved || !inRange(from, length) || !inRange(to, length)) return variation;
    const rest = variation.exercises.filter((_, i) => i !== from);
    return {
      ...variation,
      exercises: normalizeGroups([...rest.slice(0, to), moved, ...rest.slice(to)]),
    };
  });
}

/** A warm-up goes after the last warm-up (first, if there is none); a work set at the end. */
export function addSetAt(
  draft: RoutineDraft,
  variationIndex: number,
  exerciseIndex: number,
  kind: SetKind,
): RoutineDraft {
  const created: SetDraft = { kind, loadGrams: null, reps: null };
  return withExercise(draft, variationIndex, exerciseIndex, (exercise) => {
    if (kind === 'work') return { ...exercise, sets: [...exercise.sets, created] };
    const lastWarmup = exercise.sets.map((set) => set.kind).lastIndexOf('warmup');
    return {
      ...exercise,
      sets: [
        ...exercise.sets.slice(0, lastWarmup + 1),
        created,
        ...exercise.sets.slice(lastWarmup + 1),
      ],
    };
  });
}

/** What a planned set can change; a field left out keeps its value, including the other measure's. */
export type SetPatch = { loadGrams?: number | null; reps?: number | null; seconds?: number | null };

export function updateSetAt(
  draft: RoutineDraft,
  variationIndex: number,
  exerciseIndex: number,
  setIndex: number,
  patch: SetPatch,
): RoutineDraft {
  return withExercise(draft, variationIndex, exerciseIndex, (exercise) => ({
    ...exercise,
    sets: exercise.sets.map((set, i) => (i === setIndex ? { ...set, ...patch } : set)),
  }));
}

export function removeSetAt(
  draft: RoutineDraft,
  variationIndex: number,
  exerciseIndex: number,
  setIndex: number,
): RoutineDraft {
  return withExercise(draft, variationIndex, exerciseIndex, (exercise) => ({
    ...exercise,
    sets: exercise.sets.filter((_, i) => i !== setIndex),
  }));
}

/** Puts a whole set in place of the one at `setIndex` (a technique changed with its summary). */
export function replaceSetAt(
  draft: RoutineDraft,
  variationIndex: number,
  exerciseIndex: number,
  setIndex: number,
  set: SetDraft,
): RoutineDraft {
  return withExercise(draft, variationIndex, exerciseIndex, (exercise) => ({
    ...exercise,
    sets: exercise.sets.map((item, i) => (i === setIndex ? set : item)),
  }));
}

/** Today's technique of a planned set, from the technique sheet; null takes it off. */
export function setTechniqueAt(
  draft: RoutineDraft,
  variationIndex: number,
  exerciseIndex: number,
  setIndex: number,
  technique: Technique | null,
): RoutineDraft {
  return withExercise(draft, variationIndex, exerciseIndex, (exercise) => ({
    ...exercise,
    sets: exercise.sets.map((set, i) => {
      if (i !== setIndex) return set;
      if (technique === null) {
        const { technique: _removed, ...rest } = set;
        return rest;
      }
      return { ...set, technique };
    }),
  }));
}

function withExercises(
  draft: RoutineDraft,
  variationIndex: number,
  change: (exercises: RoutineExerciseDraft[]) => RoutineExerciseDraft[],
): RoutineDraft {
  return withVariation(draft, variationIndex, (variation) => {
    const exercises = change(variation.exercises);
    return exercises === variation.exercises ? variation : { ...variation, exercises };
  });
}

/** "Juntar" (mockup 230): the exercises at `indexes` become a group of `kind`. */
export function joinExercisesAt(
  draft: RoutineDraft,
  variationIndex: number,
  indexes: readonly number[],
  kind: GroupKind,
): RoutineDraft {
  return withExercises(draft, variationIndex, (list) => joinExercises(list, indexes, kind));
}

export function separateGroupAt(draft: RoutineDraft, variationIndex: number, key: number) {
  return withExercises(draft, variationIndex, (list) => separateGroup(list, key));
}

export function setGroupKindAt(
  draft: RoutineDraft,
  variationIndex: number,
  key: number,
  kind: GroupKind,
): RoutineDraft {
  return withExercises(draft, variationIndex, (list) => setGroupKind(list, key, kind));
}

export function setGroupMembersAt(
  draft: RoutineDraft,
  variationIndex: number,
  key: number,
  indexes: readonly number[],
): RoutineDraft {
  return withExercises(draft, variationIndex, (list) => setGroupMembers(list, key, indexes));
}

/** Drags a whole group so it starts at `toIndex`. */
export function moveGroupAt(
  draft: RoutineDraft,
  variationIndex: number,
  key: number,
  toIndex: number,
): RoutineDraft {
  return withExercises(draft, variationIndex, (list) => moveGroup(list, key, toIndex));
}
