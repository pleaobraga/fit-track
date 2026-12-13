import type { GarminActivity } from '@/db/repositories/garminQueries';
import { getGarminState } from '@/db/repositories/garminState';
import type { Db } from '@/db/types';
import {
  averageOf,
  decodeSamples,
  maxOf,
  sliceSamples,
  type Samples,
} from '@/domain/garmin/heartRate';
import {
  doneSetsOf,
  exerciseBands,
  peakOf,
  setBands,
  type ExerciseBand,
  type SetBand,
} from '@/domain/garmin/setBands';
import type { HeartRateZones } from '@/domain/garmin/types';
import { zoneMinutes } from '@/domain/garmin/workoutNumbers';
import type { Workout } from '@/domain/workouts/types';

/** What one exercise did to the heart: its average and peak over its own sets. */
export type ExerciseHeart = {
  exerciseId: string;
  name: string;
  index: number;
  bands: SetBand[];
  average: number | null;
  peak: number | null;
  /** The peak of each work set, in order. */
  peaks: (number | null)[];
  seconds: number;
};

export type WorkoutHeart = {
  samples: Samples;
  from: number;
  to: number;
  average: number | null;
  max: number | null;
  bands: SetBand[];
  blocks: ExerciseBand[];
  exercises: ExerciseHeart[];
  /** The five zone floors, when the watch sent them; else null. */
  zones: HeartRateZones | null;
  /** Minutes in each zone, Z1 to Z5, from the watch; null when it sent none. */
  zoneMinutes: number[] | null;
};

function parseMarks(text: string | null): [number, number][] {
  if (text === null) return [];
  try {
    const value: unknown = JSON.parse(text);
    return Array.isArray(value)
      ? value.filter(
          (item): item is [number, number] =>
            Array.isArray(item) && typeof item[0] === 'number' && typeof item[1] === 'number',
        )
      : [];
  } catch {
    return [];
  }
}

/**
 * The heart rate of a workout, as the app's "Batimento no treino" card reads it: the samples of
 * the watch, each set as a band (the watch's marks when they match the sets, the app's times
 * otherwise) and each exercise's average and peak. Null when the watch sent no heart rate.
 */
export function workoutHeart(
  db: Db,
  workout: Workout,
  activity: GarminActivity,
): WorkoutHeart | null {
  if (activity.hrSamples === null || activity.hrStartedAt === null) return null;
  const samples = decodeSamples(activity.hrSamples, activity.hrStartedAt, 1);
  const max = activity.maxHr ?? maxOf(samples);
  if (max === null) return null;
  const bands = setBands(doneSetsOf(workout), parseMarks(activity.setMarks), workout);
  const exercises = workout.exercises.flatMap((exercise, index): ExerciseHeart[] => {
    const own = bands.filter((band) => band.exerciseId === exercise.exerciseId);
    if (own.length === 0) return [];
    const inSets = own.flatMap((band) => sliceSamples(samples, band.start, band.end).values);
    const readings = { startedAt: 0, stepSeconds: 1, values: inSets };
    return [
      {
        exerciseId: exercise.exerciseId,
        name: exercise.exerciseName,
        index,
        bands: own,
        average: averageOf(readings),
        peak: maxOf(readings),
        peaks: own.filter((band) => band.kind === 'work').map((band) => peakOf(samples, band)),
        seconds: Math.round(own.reduce((sum, band) => sum + (band.end - band.start), 0) / 1000),
      },
    ];
  });
  return {
    samples,
    from: activity.startedAt,
    to: activity.endedAt,
    average: activity.averageHr ?? averageOf(samples),
    max,
    bands,
    blocks: exerciseBands(bands),
    exercises,
    zones: getGarminState(db).zones,
    zoneMinutes: zoneMinutes(activity),
  };
}
