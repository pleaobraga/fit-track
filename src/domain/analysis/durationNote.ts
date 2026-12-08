import { formatTimeRange } from '@/domain/dates';
import type { Workout } from '@/domain/workouts/types';

const MS_PER_SECOND = 1000;

/**
 * The note of the "Duração" of an analysed workout (mockup 196, option 1): the time on its own line
 * and, under it, how far the duration was from the estimate. More time is worse ("up", drawn red),
 * less is better ("down", green). The minutes are compared as the screen writes them.
 */
export type DurationNote = {
  /** "06:34 – 07:22"; null for a workout without its times. */
  firstLine: string | null;
  /** "7 min a mais" / "5 min a menos"; null when there is nothing to colour. */
  lead: { text: string; direction: 'up' | 'down' } | null;
  rest: string;
};

/** The minutes `formatMinutes` writes for these seconds. */
function shownMinutes(seconds: number): number {
  return seconds <= 0 ? 0 : Math.max(1, Math.round(seconds / 60));
}

export function durationNote(
  workout: Pick<Workout, 'timesKnown' | 'startedAt' | 'endedAt' | 'elapsedMs' | 'estimatedSeconds'>,
): DurationNote {
  if (!workout.timesKnown) return { firstLine: null, lead: null, rest: 'horário não informado' };
  const firstLine = formatTimeRange(workout.startedAt, workout.endedAt);
  const delta =
    shownMinutes(workout.elapsedMs / MS_PER_SECOND) - shownMinutes(workout.estimatedSeconds);
  if (delta === 0) return { firstLine, lead: null, rest: 'igual ao previsto' };
  return {
    firstLine,
    lead: {
      text: `${Math.abs(delta)} min a ${delta > 0 ? 'mais' : 'menos'}`,
      direction: delta > 0 ? 'up' : 'down',
    },
    rest: 'que o previsto',
  };
}
