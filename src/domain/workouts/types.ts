import type { LoadType } from '@/domain/loadType';
import type { Measure } from '@/domain/measure';
import type { ExerciseGroup } from '@/domain/routines/groups';
import type { Technique } from '@/domain/techniques/types';

export type SetKind = 'warmup' | 'work';
export type WorkoutStatus = 'in_progress' | 'completed' | 'incomplete';

export type WorkoutSet = {
  id: string;
  kind: SetKind;
  measure: Measure;
  planned: boolean;
  plannedLoadGrams: number | null;
  plannedReps: number | null;
  plannedSeconds: number | null;
  loadGrams: number | null;
  reps: number | null;
  seconds: number | null;
  completedAt: number | null;
  /**
   * How its `loadGrams` is written. `plannedLoadGrams` is a number nobody converts: it is read in
   * the exercise's type now.
   */
  loadType: LoadType;
  /**
   * Its parts, extras and ways. `readWorkout` always fills it (null for a plain set); optional only
   * so sets built by hand before techniques stay valid. With parts, `plannedLoadGrams` /
   * `plannedReps` and `loadGrams` / `reps` are their summary (first load, summed repetitions).
   */
  technique?: Technique | null;
};

export type WorkoutExercise = {
  id: string;
  exerciseId: string;
  exerciseName: string;
  groupName: string;
  originalExerciseName: string | null;
  /** The exercise's measure now: what its new sets come with. Each set keeps its own. */
  defaultMeasure: Measure;
  /** The exercise's type now: what its sets to do are written in. */
  defaultLoadType: LoadType;
  skipped: boolean;
  sets: WorkoutSet[];
  /** Its group of exercises today; `readWorkout` always fills it (null outside a group). */
  group?: ExerciseGroup | null;
};

/** The workout clock. Timestamps are in milliseconds; `elapsedMs` counts closed segments only. */
export type Timing = {
  startedAt: number;
  endedAt: number | null;
  pausedAt: number | null;
  segmentStartedAt: number;
  elapsedMs: number;
  lastSetAt: number | null;
  elapsedAtLastSetMs: number;
};

export type Workout = Timing & {
  id: string;
  routineId: string;
  routineName: string;
  routineVersion: number;
  variationIndex: number;
  variationLabel: string;
  variationCount: number;
  restSeconds: number;
  estimatedSeconds: number;
  status: WorkoutStatus;
  date: string;
  currentPosition: number;
  /** False only for a workout logged afterwards, on a past day, without its times. */
  timesKnown: boolean;
  /** Null for "sem local". */
  placeId: string | null;
  /** The place's name now; null for "sem local". */
  placeName: string | null;
  /** True for a workout launched afterwards for a past day; it can never be reopened. */
  pastEntry: boolean;
  exercises: WorkoutExercise[];
};
