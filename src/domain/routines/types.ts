import type { LoadType } from '@/domain/loadType';
import type { Measure } from '@/domain/measure';
import type { ExerciseGroup } from '@/domain/routines/groups';
import type { Technique } from '@/domain/techniques/types';

/** Weekdays are numbered 1 = Monday ... 7 = Sunday. */
export type Recurrence =
  { type: 'rest_days'; restDays: number } | { type: 'weekdays'; weekdays: number[] };

export type SetDraft = {
  kind: 'warmup' | 'work';
  loadGrams: number | null;
  reps: number | null;
  /** Planned time of a set of a timed exercise; undefined in drafts made before the measure. */
  seconds?: number | null;
  /** Parts, extras and ways of a work set; absent or null for a plain set (and in older drafts). */
  technique?: Technique | null;
};

export type RoutineExerciseDraft = {
  exerciseId: string;
  exerciseName: string;
  groupName: string;
  /** The exercise's measure; undefined in drafts made before it means 'reps'. */
  measure?: Measure;
  /** The exercise's load type, as it is now; undefined in drafts and snapshots made before it means 'total'. */
  loadType?: LoadType;
  sets: SetDraft[];
  /** Its group of exercises (bi-set and so on); absent or null outside a group. */
  group?: ExerciseGroup | null;
};

/** `name` undefined or null means the automatic label. */
export type VariationDraft = { name?: string | null; exercises: RoutineExerciseDraft[] };

export type RoutineDraft = {
  name: string;
  restSeconds: number | null;
  recurrence: Recurrence;
  startDate: string;
  variations: VariationDraft[];
};
