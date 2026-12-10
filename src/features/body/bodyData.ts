import {
  activitiesBetween,
  activityOfWorkout,
  dayStartMs,
  daysBetween,
  latestEndedWorkout,
  lastRecoverySource,
  trainedDaysBetween,
  workoutsWithNightScore,
  nightsBetween,
  type GarminDay,
  type GarminNight,
} from '@/db/repositories/garminQueries';
import { workOfWorkouts } from '@/db/repositories/workoutQueries';
import type { Db } from '@/db/types';
import { todayIsoDate } from '@/domain/dates';
import { weekCalories, type WeekCalories } from '@/domain/garmin/calories';
import { recoveryOf, type Recovery } from '@/domain/garmin/recovery';
import { sevenNights, type NightBar } from '@/domain/garmin/sleep';
import { sleepCross, type SleepCross } from '@/domain/garmin/sleepCross';
import { vitalsOf, type Vitals } from '@/domain/garmin/vitals';
import { waitingForWatch } from '@/domain/garmin/link';
import {
  lastWithWatch,
  noWatchText,
  onlyOnWatch,
  type LinkedActivity,
  type WatchActivity,
} from '@/domain/garmin/workoutNumbers';
import { addDays } from '@/domain/planning/calendar';

/** Everything the Saúde tab draws, read at once. Each section adds what it needs. */
export type BodyData = {
  today: string;
  /** The last 7 days ending today, oldest first, only those stored. */
  days: GarminDay[];
  nights: GarminNight[];
  /** Whether the phone holds any watch data at all yet. */
  empty: boolean;
  recovery: Recovery;
  vitals: Vitals | null;
  tonight: GarminNight | null;
  nightBars: NightBar[];
  cross: SleepCross | null;
  activities: WatchActivity[];
  lastWorkout: LinkedActivity | null;
  noWatch: string | null;
  onlyOnWatch: WatchActivity[];
  calories: WeekCalories;
};

/** The notice of the last ended workout when the watch has no activity for it and none is coming. */
function noWatchOf(db: Db, now: number): string | null {
  const workout = latestEndedWorkout(db);
  if (workout === null || !workout.timesKnown || workout.endedAt === null) return null;
  const hasActivity = activityOfWorkout(db, workout.id) !== null;
  if (hasActivity || waitingForWatch(workout, hasActivity, now)) return null;
  return noWatchText(workout, now);
}

/** The sleep-and-work sentence, over every workout since the watch data starts. */
function crossOf(db: Db): SleepCross | null {
  const list = workoutsWithNightScore(db).filter((workout) => workout.nightScore !== null);
  const work = workOfWorkouts(
    db,
    list.map((workout) => workout.id),
  );
  return sleepCross(list.map((workout) => ({ ...workout, work: work.get(workout.id) ?? 0 })));
}

export function getBodyData(db: Db, now: number): BodyData {
  const today = todayIsoDate(new Date(now));
  const from = addDays(today, -6);
  const days = daysBetween(db, from, today);
  const nights = nightsBetween(db, from, today);
  // Every strength activity since the watch data starts, newest first.
  const activities = activitiesBetween(db, '0000-01-01', today);
  const trained = trainedDaysBetween(db, from, today);
  return {
    today,
    days,
    nights,
    empty: days.length === 0 && nights.length === 0,
    recovery: recoveryOf(lastRecoverySource(db), now),
    vitals: vitalsOf(days, today),
    tonight: nights.find((night) => night.date === today) ?? null,
    nightBars: sevenNights(nights, trained, today),
    cross: crossOf(db),
    activities,
    lastWorkout: lastWithWatch(activities),
    noWatch: noWatchOf(db, now),
    onlyOnWatch: onlyOnWatch(activities, dayStartMs(from)),
    calories: weekCalories(days, trained, today),
  };
}
