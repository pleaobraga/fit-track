/** Weekdays are numbered 1 = Monday ... 7 = Sunday. */
export type Recurrence =
  { type: 'rest_days'; restDays: number } | { type: 'weekdays'; weekdays: number[] };

export type SetDraft = {
  kind: 'warmup' | 'work';
  loadGrams: number | null;
  reps: number | null;
};

export type RoutineExerciseDraft = {
  exerciseId: string;
  exerciseName: string;
  groupName: string;
  sets: SetDraft[];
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
