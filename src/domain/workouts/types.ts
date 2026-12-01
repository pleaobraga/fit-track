import type { Measure } from '@/domain/measure';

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
};

export type WorkoutExercise = {
  id: string;
  exerciseId: string;
  exerciseName: string;
  groupName: string;
  originalExerciseName: string | null;
  /** The exercise's measure now: what its new sets come with. Each set keeps its own. */
  defaultMeasure: Measure;
  skipped: boolean;
  sets: WorkoutSet[];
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
  /** True for a workout launched afterwards for a past day; it can never be reopened. */
  pastEntry: boolean;
  exercises: WorkoutExercise[];
};
