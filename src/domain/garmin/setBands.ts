import type { SetKind, Workout } from '@/domain/workouts/types';

import { maxOf, sliceSamples, type Samples } from './heartRate';

/** A watch mark shorter than this is a wrong press: that set takes the app's times. */
export const SHORTEST_MARK_MS = 5_000;
/** With the app's times, a set lasts at least this long. */
export const SHORTEST_SET_MS = 10_000;
/** A gap longer than this between readings breaks the line. */
export const LINE_GAP_MS = 30_000;

/** A set done in the app, in the order it was done. */
export type DoneSet = {
  exerciseId: string;
  /** The exercise's place in the workout (its index). */
  exerciseIndex: number;
  kind: SetKind;
  /** "A1", "A2" for warm-ups, "T1", "T2" for work sets, counted within the exercise. */
  label: string;
  completedAt: number;
  /** The exercise's group today (a bi-set done in rounds), or null. */
  groupKey: number | null;
};

export type SetBand = DoneSet & { start: number; end: number };

export type ExerciseBand = {
  exerciseId: string;
  exerciseIndex: number;
  start: number;
  end: number;
};

/**
 * The done sets of a workout in the order they were done. A set in parts is one set. Which
 * exercise and which set each is always comes from the app.
 */
export function doneSetsOf(workout: Pick<Workout, 'exercises'>): DoneSet[] {
  const sets: DoneSet[] = [];
  workout.exercises.forEach((exercise, exerciseIndex) => {
    let warmups = 0;
    let works = 0;
    for (const set of exercise.sets) {
      if (set.completedAt === null) continue;
      const label = set.kind === 'warmup' ? `A${(warmups += 1)}` : `T${(works += 1)}`;
      sets.push({
        exerciseId: exercise.exerciseId,
        exerciseIndex,
        kind: set.kind,
        label,
        completedAt: set.completedAt,
        groupKey: exercise.group?.key ?? null,
      });
    }
  });
  return sets.sort((a, b) => a.completedAt - b.completedAt);
}

/**
 * The window of each set from the app's times alone. A set starts one rest after the set before
 * (at least 10 s before its end), and never before that set ended. Inside a round of a group the
 * next exercise has no rest: it starts where the exercise before it in the round ended.
 */
function appWindows(
  sets: DoneSet[],
  workoutStart: number,
  restSeconds: number,
): [number, number][] {
  return sets.map((set, index) => {
    const end = set.completedAt;
    if (index === 0) return [workoutStart, end];
    const previous = sets[index - 1]!;
    const sameRound =
      set.groupKey !== null &&
      previous.groupKey === set.groupKey &&
      previous.exerciseIndex < set.exerciseIndex;
    const afterRest = Math.min(previous.completedAt + restSeconds * 1000, end - SHORTEST_SET_MS);
    const start = Math.max(workoutStart, previous.completedAt, sameRound ? 0 : afterRest);
    return [start, end];
  });
}

/**
 * The stretch of the line each set covers. The app's done sets and the watch's set marks are
 * crossed by order: the k-th of one is the k-th of the other. With as many marks as sets, each
 * band is the watch's own start and end (a mark under 5 s gives way to the app's window for that
 * set); with a different number, the marks are left out and every band comes from the app.
 */
export function setBands(
  sets: DoneSet[],
  marks: [number, number][],
  workout: { startedAt: number; restSeconds: number },
): SetBand[] {
  const windows = appWindows(sets, workout.startedAt, workout.restSeconds);
  const useMarks = marks.length === sets.length;
  return sets.map((set, index) => {
    const mark = useMarks ? marks[index] : undefined;
    const [start, end] =
      mark !== undefined && mark[1] - mark[0] >= SHORTEST_MARK_MS ? mark : windows[index]!;
    return { ...set, start, end };
  });
}

/**
 * An exercise's band runs from the start of its first set to the end of its last; when another
 * exercise's set comes between (a group done in rounds), the band is cut there.
 */
export function exerciseBands(bands: SetBand[]): ExerciseBand[] {
  const out: ExerciseBand[] = [];
  for (const band of [...bands].sort((a, b) => a.start - b.start)) {
    const last = out[out.length - 1];
    if (last !== undefined && last.exerciseId === band.exerciseId) {
      last.end = Math.max(last.end, band.end);
    } else {
      out.push({
        exerciseId: band.exerciseId,
        exerciseIndex: band.exerciseIndex,
        start: band.start,
        end: band.end,
      });
    }
  }
  return out;
}

/** The highest reading of a set, from the raw samples; null with no reading in it. */
export function peakOf(samples: Samples, band: { start: number; end: number }): number | null {
  return maxOf(sliceSamples(samples, band.start, band.end));
}

/**
 * The line drawn `width` dp wide between two moments: at most one point per dp, the average of
 * the readings that fall in it, and a new segment after a gap of more than 30 s with no reading
 * (or more than two readings, or two points, when those are longer).
 */
export function thinLine(
  samples: Samples,
  from: number,
  to: number,
  width: number,
): { at: number; value: number }[][] {
  const span = Math.max(to - from, 1);
  const buckets = new Map<number, { sum: number; count: number; at: number }>();
  const stepMs = samples.stepSeconds * 1000;
  samples.values.forEach((value, index) => {
    if (value === null) return;
    const at = samples.startedAt + index * stepMs;
    if (at < from || at > to) return;
    const bucket = Math.min(Math.floor(((at - from) / span) * width), Math.max(width - 1, 0));
    const current = buckets.get(bucket) ?? { sum: 0, count: 0, at };
    buckets.set(bucket, { sum: current.sum + value, count: current.count + 1, at: current.at });
  });
  const points = [...buckets.entries()]
    .sort(([a], [b]) => a - b)
    .map(([, bucket]) => ({ at: bucket.at, value: bucket.sum / bucket.count }));
  // A gap is longer than 30 s, than two readings (a night's come every 2 minutes) and than two
  // points of the thinned line (a long workout puts more than 30 s in each dp).
  const gap = Math.max(LINE_GAP_MS, 2 * stepMs, (2 * span) / Math.max(width, 1));
  const segments: { at: number; value: number }[][] = [];
  for (const point of points) {
    const segment = segments[segments.length - 1];
    const previous = segment?.[segment.length - 1];
    if (segment === undefined || previous === undefined || point.at - previous.at > gap) {
      segments.push([point]);
    } else {
      segment.push(point);
    }
  }
  return segments;
}
