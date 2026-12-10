import {
  dayOn,
  firstWorkoutOn,
  nightOn,
  type GarminDay,
  type GarminNight,
} from '@/db/repositories/garminQueries';
import type { Db } from '@/db/types';
import { decodeSamples, NIGHT_STEP_SECONDS, type Samples } from '@/domain/garmin/heartRate';
import { workoutShortTitle } from '@/domain/workouts/titles';

export type NightData = {
  night: GarminNight;
  day: GarminDay | null;
  samples: Samples | null;
  workout: { id: string; title: string; startedAt: number; timesKnown: boolean } | null;
};

export function getNight(db: Db, date: string): NightData | null {
  const night = nightOn(db, date);
  if (night === null) return null;
  const workout = firstWorkoutOn(db, date);
  return {
    night,
    day: dayOn(db, date),
    samples:
      night.hrSamples === null || night.hrStartedAt === null
        ? null
        : decodeSamples(night.hrSamples, night.hrStartedAt, NIGHT_STEP_SECONDS),
    workout:
      workout === null
        ? null
        : {
            id: workout.id,
            title: workoutShortTitle(workout),
            startedAt: workout.startedAt,
            timesKnown: workout.timesKnown,
          },
  };
}
