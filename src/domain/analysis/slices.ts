import type { LoadType } from '@/domain/loadType';
import type { Measure } from '@/domain/measure';
import type { TitleParts } from '@/domain/workouts/titles';
import type { SetKind } from '@/domain/workouts/types';
import type { Technique } from '@/domain/techniques/types';

/** What the row of places needs of a workout: when it was and where. */
export type PlacedSession = {
  date: string; // yyyy-mm-dd
  startedAt: number;
  /** Null for "sem local". */
  placeId: string | null;
  /** The place's name now; null for "sem local". */
  placeName: string | null;
};

/** A done work set, with the exercise and the muscle group it is in now. */
export type SliceSet = {
  exerciseId: string;
  exerciseName: string;
  groupId: string;
  groupName: string;
  kind: SetKind;
  measure: Measure;
  loadGrams: number | null;
  reps: number | null;
  completedAt: number | null;
  loadType: LoadType;
  technique?: Technique | null;
};

/**
 * An ended workout seen by the evolution of a routine or of a muscle group: its done work sets (of
 * the group only, for a group) and what its card in the list shows.
 */
export type SliceWorkout = PlacedSession & {
  workoutId: string;
  routineId: string;
  routineName: string;
  titleParts: TitleParts;
  timesKnown: boolean;
  elapsedMs: number;
  sets: SliceSet[];
};
