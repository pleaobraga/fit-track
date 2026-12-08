import { workDiff, type Diff } from './comparison';
import type { SliceWorkout } from './slices';
import { roundedKilograms, setsWork } from './work';

/** One part of a stacked bar: a muscle group (routine screen) or an exercise (group screen). */
export type StackKey = { key: string; label: string };

export type StackedPoint = {
  workoutId: string;
  date: string;
  /** Work in gram-reps. */
  total: number;
  /** Work in gram-reps by group or exercise id; only the parts with work. */
  parts: Map<string, number>;
  /** Against the point before, null for the first. */
  diff: Diff | null;
};

type By = 'group' | 'exercise';

const keyOf = (set: SliceWorkout['sets'][number], by: By) =>
  by === 'group' ? set.groupId : set.exerciseId;

/**
 * The work of each workout split by muscle group or by exercise (mockup 200), oldest first, each
 * with the difference to the workout before. Only done work sets by reps count; a workout with
 * nothing done is a zero. The differences compare the kilograms as they are shown.
 */
export function stackedPoints(sessions: readonly SliceWorkout[], by: By): StackedPoint[] {
  const sorted = [...sessions].sort((a, b) => a.startedAt - b.startedAt);
  let before: number | null = null;
  return sorted.map((session) => {
    const parts = new Map<string, number>();
    for (const set of session.sets) {
      const work = setsWork([set]);
      if (work <= 0) continue;
      const key = keyOf(set, by);
      parts.set(key, (parts.get(key) ?? 0) + work);
    }
    const total = [...parts.values()].reduce((sum, work) => sum + work, 0);
    const diff =
      before === null
        ? null
        : workDiff((roundedKilograms(total) - roundedKilograms(before)) * 1000);
    before = total;
    return { workoutId: session.workoutId, date: session.date, total, parts, diff };
  });
}

/** The name of every group or exercise in the sessions, by its id (the newest name wins). */
export function stackLabels(sessions: readonly SliceWorkout[], by: By): Map<string, string> {
  const labels = new Map<string, string>();
  for (const session of sessions) {
    for (const set of session.sets) {
      labels.set(keyOf(set, by), by === 'group' ? set.groupName : set.exerciseName);
    }
  }
  return labels;
}

/** The parts with work in the points, the biggest in the period first (the bottom of the bars). */
export function stackOrder(
  points: readonly StackedPoint[],
  labels: ReadonlyMap<string, string>,
): StackKey[] {
  const totals = new Map<string, number>();
  for (const point of points) {
    for (const [key, work] of point.parts) totals.set(key, (totals.get(key) ?? 0) + work);
  }
  return [...totals.entries()]
    .sort((a, b) => b[1] - a[1])
    .map(([key]) => ({ key, label: labels.get(key) ?? key }));
}

/** The colour of the part at `index`: the palette in order, again from the start after the last. */
export function stackColor(index: number, palette: readonly { color: string }[]): string {
  const length = palette.length;
  return palette[((index % length) + length) % length]?.color ?? '';
}

/** "24/11", and "3/11" for the 3rd: one date under each bar. */
export function shortDate(iso: string): string {
  const [, month, day] = iso.split('-');
  return `${Number(day)}/${month}`;
}
