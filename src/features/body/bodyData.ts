import {
  daysBetween,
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
import { recoveryOf, type Recovery } from '@/domain/garmin/recovery';
import { sevenNights, type NightBar } from '@/domain/garmin/sleep';
import { sleepCross, type SleepCross } from '@/domain/garmin/sleepCross';
import { vitalsOf, type Vitals } from '@/domain/garmin/vitals';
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
};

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
  return {
    today,
    days,
    nights,
    empty: days.length === 0 && nights.length === 0,
    recovery: recoveryOf(lastRecoverySource(db), now),
    vitals: vitalsOf(days, today),
    tonight: nights.find((night) => night.date === today) ?? null,
    nightBars: sevenNights(nights, trainedDaysBetween(db, from, today), today),
    cross: crossOf(db),
  };
}
