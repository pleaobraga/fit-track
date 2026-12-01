import { todayIsoDate } from '@/domain/dates';

/**
 * Whether a workout was launched afterwards for a past day: its record was created on a later
 * local day than the day it is dated. A live workout is created on its own day. Such a workout
 * can never be reopened, since it would run on the wrong day.
 */
export function isPastEntry(workout: { createdAt: number; date: string }): boolean {
  return todayIsoDate(new Date(workout.createdAt)) > workout.date;
}
