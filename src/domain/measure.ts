import { formatSeconds } from '@/domain/duration';
import { formatClock } from '@/domain/workouts/estimate';

/** What a set is measured by: repetitions, or the seconds it lasted (a plank). */
export type Measure = 'reps' | 'time';

export const MIN_SET_SECONDS = 1;
export const MAX_SET_SECONDS = 5999; // 99 min 59 s
export const TIME_STEP_SECONDS = 5;

/** A time of a set as whole seconds within the limits. */
export function clampSetSeconds(seconds: number): number {
  return Math.min(MAX_SET_SECONDS, Math.max(MIN_SET_SECONDS, Math.floor(seconds)));
}

/** Whole seconds between two timestamps in milliseconds; never negative. */
export function elapsedSeconds(startedAt: number, now: number): number {
  return Math.max(0, Math.floor((now - startedAt) / 1000));
}

/**
 * A time of a set, or a sum of them, as the stopwatch shows it: "0:45", "1:10", "99:59"; the minutes
 * of a sum may pass 59 ("75:00"). No unit: the screen says "min" where it has room for it.
 */
export function formatSetTime(seconds: number): string {
  return formatClock(seconds);
}

/**
 * The same time in words for a screen reader, which would read "1:10" badly: "45 s", "1 min 10 s",
 * "2 min".
 */
export function spokenSetTime(seconds: number): string {
  return formatSeconds(seconds);
}
