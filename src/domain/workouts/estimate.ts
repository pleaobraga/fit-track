import { pauseSecondsOf } from '@/domain/techniques/summary';
import type { PauseDefaults, Technique } from '@/domain/techniques/types';

/** Sets times the time per set, plus the rest between sets (none after the last one). */
export function estimateSeconds(
  setCount: number,
  secondsPerSet: number,
  restSeconds: number,
): number {
  if (setCount <= 0) return 0;
  return setCount * secondsPerSet + (setCount - 1) * restSeconds;
}

/** "49 min", "75 min": rounded to the nearest minute, at least 1 when there is some time (a workout's time; an estimate uses `formatEstimate`). */
export function formatMinutes(seconds: number): string {
  if (seconds <= 0) return '0 min';
  return `${Math.max(1, Math.round(seconds / 60))} min`;
}

/**
 * A time estimate: "49 min" under an hour (as `formatMinutes`), then hours and minutes: "1 h",
 * "1 h 15 min", "21 h 22 min". Rounded to the minute first, so 59 min 30 s is "1 h".
 */
export function formatEstimate(seconds: number): string {
  if (seconds <= 0) return '0 min';
  const minutes = Math.max(1, Math.round(seconds / 60));
  if (minutes < 60) return `${minutes} min`;
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  return rest === 0 ? `${hours} h` : `${hours} h ${rest} min`;
}

/** What the estimate of a list of exercises needs of each: its sets and its group. */
export type EstimateExercise = {
  sets: readonly { technique?: Technique | null }[];
  group?: { key: number } | null;
};

/**
 * The estimate of a list of exercises (proposal 6): one set time per set; the short pause times the
 * parts minus one of each set in parts; one rest between sets, except inside a group of exercises,
 * where a round (one set of each member) has no rest and only the rounds are rested. A list with no
 * technique and no group gives `estimateSeconds` of its sets.
 */
export function estimateWorkoutSeconds(
  exercises: readonly EstimateExercise[],
  options: { secondsPerSet: number; restSeconds: number; pauses: PauseDefaults },
): number {
  const { secondsPerSet, restSeconds, pauses } = options;
  let sets = 0;
  let pauseSeconds = 0;
  let rests = 0;
  let runs = 0;
  let index = 0;
  while (index < exercises.length) {
    const key = exercises[index]?.group?.key ?? null;
    let end = index + 1;
    while (key !== null && end < exercises.length && exercises[end]?.group?.key === key) end += 1;
    const run = exercises.slice(index, end);
    const counts = run.map((exercise) => exercise.sets.length);
    const runSets = counts.reduce((sum, count) => sum + count, 0);
    for (const exercise of run) {
      for (const set of exercise.sets) {
        const parts = set.technique?.parts;
        if (parts) pauseSeconds += pauseSecondsOf(parts, pauses) * (parts.items.length - 1);
      }
    }
    if (runSets > 0) {
      sets += runSets;
      rests += (run.length > 1 ? Math.max(...counts) : runSets) - 1;
      runs += 1;
    }
    index = end;
  }
  if (sets === 0) return 0;
  return sets * secondsPerSet + pauseSeconds + (rests + runs - 1) * restSeconds;
}
