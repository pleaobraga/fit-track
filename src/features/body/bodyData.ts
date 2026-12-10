import {
  daysBetween,
  nightsBetween,
  type GarminDay,
  type GarminNight,
} from '@/db/repositories/garminQueries';
import type { Db } from '@/db/types';
import { todayIsoDate } from '@/domain/dates';
import { addDays } from '@/domain/planning/calendar';

/** Everything the Saúde tab draws, read at once. Each section adds what it needs. */
export type BodyData = {
  today: string;
  /** The last 7 days ending today, oldest first, only those stored. */
  days: GarminDay[];
  nights: GarminNight[];
  /** Whether the phone holds any watch data at all yet. */
  empty: boolean;
};

export function getBodyData(db: Db, now: number): BodyData {
  const today = todayIsoDate(new Date(now));
  const from = addDays(today, -6);
  const days = daysBetween(db, from, today);
  const nights = nightsBetween(db, from, today);
  return { today, days, nights, empty: days.length === 0 && nights.length === 0 };
}
