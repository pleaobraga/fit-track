import { formatIsoDayMonth } from '@/domain/dates';
import { formatLoad } from '@/domain/load';
import { workLoadGrams, type LoadType } from '@/domain/loadType';
import { formatSetTime, spokenSetTime, type Measure } from '@/domain/measure';
import { candidateWork, formatWork } from '@/domain/analysis/work';
import { heaviestPartLoad } from '@/domain/techniques/summary';
import type { Technique } from '@/domain/techniques/types';
import type { TitleParts } from '@/domain/workouts/titles';
import type { SetKind } from '@/domain/workouts/types';

import type { Period } from './period';
import { ordinal } from './position';

export type SessionSet = {
  kind: SetKind;
  measure: Measure;
  loadGrams: number;
  reps: number | null;
  seconds: number | null;
  completedAt: number;
  /** How `loadGrams` was written. */
  loadType: LoadType;
  /** Its parts, extras and ways; absent or null for a plain set. */
  technique?: Technique | null;
};

/**
 * One ended workout with at least one done work set of the exercise: a workout where only its
 * warm-up was done is not a session, because the exercise was not done.
 */
export type ExerciseSession = {
  workoutId: string;
  date: string; // yyyy-mm-dd
  startedAt: number;
  title: string; // workoutTitle: "Ficha A, Foco peito"
  /** The same title in two parts, for the screens that draw the variation as a tag. */
  titleParts: TitleParts;
  /** The workout's place; null for "sem local". */
  placeId: string | null;
  /** The place's name now; null for "sem local". */
  placeName: string | null;
  routineName: string;
  variationLabel: string;
  position: number; // 1-based, the order it was done in
  sets: SessionSet[]; // its done sets, warm-up included, in list order
};

/** A session seen through one measure: reps (load and work) or time. */
export type EvolutionPoint = {
  workoutId: string;
  date: string;
  title: string;
  titleParts: TitleParts; // copied from its session
  placeName: string | null; // copied from its session
  position: number;
  maxValue: number; // reps: heaviest load in grams; time: longest set in seconds
  companion: number; // reps: reps of that heaviest set; time: load in grams of that longest set
  total: number; // reps: work in gram-reps; time: total seconds
  workSets: SessionSet[]; // its done work sets of that measure, in order
};

/** The heaviest load; a tie goes to the most reps, then to the first. Null for no sets. */
export function heaviestSet<T extends { loadGrams: number; reps: number | null }>(
  sets: readonly T[],
): T | null {
  let best: T | null = null;
  for (const set of sets) {
    if (
      best === null ||
      set.loadGrams > best.loadGrams ||
      (set.loadGrams === best.loadGrams && (set.reps ?? 0) > (best.reps ?? 0))
    ) {
      best = set;
    }
  }
  return best;
}

/** The most seconds; a tie goes to the heaviest load, then to the first. Null for no sets. */
export function longestSet<T extends { loadGrams: number; seconds: number | null }>(
  sets: readonly T[],
): T | null {
  let best: T | null = null;
  for (const set of sets) {
    if (
      best === null ||
      (set.seconds ?? 0) > (best.seconds ?? 0) ||
      ((set.seconds ?? 0) === (best.seconds ?? 0) && set.loadGrams > best.loadGrams)
    ) {
      best = set;
    }
  }
  return best;
}

function workSetsOf(session: ExerciseSession, measure: Measure): SessionSet[] {
  return session.sets.filter((set) => set.kind === 'work' && set.measure === measure);
}

/** The measures that have done work sets in the sessions, "reps" before "time". */
export function measuresIn(sessions: readonly ExerciseSession[]): Measure[] {
  const measures: Measure[] = [];
  for (const measure of ['reps', 'time'] as const) {
    if (sessions.some((session) => workSetsOf(session, measure).length > 0)) {
      measures.push(measure);
    }
  }
  return measures;
}

/**
 * The set with its load as the total: a set recorded per side shows double, exact and never capped
 * (`workLoadGrams`, not `convertLoad`), and the set takes the 'total' type. What every analysis
 * shows, whatever the exercise's type now and the type the set was recorded with. Display only: the
 * work of a point is counted on the sets as recorded.
 */
export function inTotal(set: SessionSet): SessionSet {
  return {
    ...set,
    loadGrams: workLoadGrams(set.loadGrams, set.loadType),
    loadType: 'total',
  };
}

/**
 * A set in parts as its heaviest done part (its load and repetitions), so the heaviest of a session
 * compares parts, not the first load the row keeps. A plain set as it is.
 */
export function atPeak(set: SessionSet): SessionSet {
  const items = (set.technique?.parts?.items ?? []).filter((part) => part.completedAt !== null);
  if (items.length === 0) return set;
  const peak = heaviestPartLoad(items);
  const part = items.find((item) => (item.loadGrams ?? 0) === peak);
  return { ...set, loadGrams: peak, reps: part?.reps ?? set.reps };
}

/**
 * One point per session that has a done work set of the measure, oldest first. A session with only
 * warm-up sets of that measure, or whose work sets are of the other measure, gives no point. A bodyweight session is a point at 0 kg and 0 work.
 *
 * The loads of `maxValue` (reps) and `companion` (time) are totals: a set recorded per side is
 * doubled (`inTotal`) before the heaviest is chosen. `workSets` stay as recorded; `total` is the
 * work, each set by its own type.
 */
export function evolutionPoints(
  sessions: readonly ExerciseSession[],
  measure: Measure,
): EvolutionPoint[] {
  const ordered = [...sessions].sort(
    (a, b) => a.date.localeCompare(b.date) || a.startedAt - b.startedAt,
  );
  const points: EvolutionPoint[] = [];
  for (const session of ordered) {
    const workSets = workSetsOf(session, measure);
    if (workSets.length === 0) continue;
    const shown = workSets.map((set) => inTotal(atPeak(set)));
    const common = {
      workoutId: session.workoutId,
      date: session.date,
      title: session.title,
      titleParts: session.titleParts,
      placeName: session.placeName,
      position: session.position,
      workSets,
    };
    if (measure === 'reps') {
      const heaviest = heaviestSet(shown);
      points.push({
        ...common,
        maxValue: heaviest?.loadGrams ?? 0,
        companion: heaviest?.reps ?? 0,
        total: workSets.reduce((sum, set) => sum + candidateWork(set), 0),
      });
    } else {
      const longest = longestSet(shown);
      points.push({
        ...common,
        maxValue: longest?.seconds ?? 0,
        companion: longest?.loadGrams ?? 0,
        total: workSets.reduce((sum, set) => sum + (set.seconds ?? 0), 0),
      });
    }
  }
  return points;
}

/** The position of the previous point when it differs from the point's own; null for the first and for no change. */
export function positionChanges(points: readonly EvolutionPoint[]): (number | null)[] {
  return points.map((point, index) => {
    const previous = points[index - 1];
    return previous !== undefined && previous.position !== point.position
      ? previous.position
      : null;
  });
}

const PERIOD_PHRASES: Record<Period, string> = {
  '1m': 'em 1 mês',
  '3m': 'em 3 meses',
  '6m': 'em 6 meses',
  all: 'desde o início',
};

/** The last point against the first, the amount written by `amountOf`. */
function changeText(
  points: readonly EvolutionPoint[],
  period: Period,
  measure: Measure,
  amountOf: (value: number, measure: Measure) => string,
): string {
  const first = points[0];
  const last = points[points.length - 1];
  if (first === undefined || last === undefined) return '';
  if (points.length === 1) return 'primeiro registro';
  const phrase = PERIOD_PHRASES[period];
  const difference = last.maxValue - first.maxValue;
  if (difference === 0) return `${measure === 'reps' ? 'mesma carga' : 'mesmo tempo'} ${phrase}`;
  const amount = amountOf(Math.abs(difference), measure);
  return `${amount} a ${difference > 0 ? 'mais' : 'menos'} ${phrase}`;
}

/** The last point against the first: "5 kg a mais em 3 meses", "mesma carga em 6 meses", "primeiro registro". */
export function describeChange(
  points: readonly EvolutionPoint[],
  period: Period,
  measure: Measure,
): string {
  return changeText(points, period, measure, formatMax);
}

/** The same sentence with a time in words ("15 s a mais em 3 meses"), for a screen reader. */
export function spokenChange(
  points: readonly EvolutionPoint[],
  period: Period,
  measure: Measure,
): string {
  return changeText(points, period, measure, spokenMax);
}

/** "75 kg" for a load in grams, "0:50" for seconds. */
export function formatMax(value: number, measure: Measure): string {
  return measure === 'reps' ? `${formatLoad(value)} kg` : formatSetTime(value);
}

/** "1.300 kg" for work in gram-reps, "1:35" for seconds. */
export function formatTotal(value: number, measure: Measure): string {
  return measure === 'reps' ? formatWork(value) : formatSetTime(value);
}

/** The same as `formatMax` with a time in words ("50 s"), for a screen reader. */
export function spokenMax(value: number, measure: Measure): string {
  return measure === 'reps' ? formatMax(value, measure) : spokenSetTime(value);
}

/** The same as `formatTotal` with a time in words ("1 min 35 s"), for a screen reader. */
export function spokenTotal(value: number, measure: Measure): string {
  return measure === 'reps' ? formatTotal(value, measure) : spokenSetTime(value);
}

/** One set as the list writes it: "70 × 10" by reps, "0:50" or "10 kg × 0:45" by time. */
export function setLine(set: SessionSet): string {
  const parts = (set.technique?.parts?.items ?? []).filter((part) => part.completedAt !== null);
  // A set in parts: its first load and the repetitions of each part, "47,6 × 8+6+5".
  if (set.measure === 'reps' && parts.length > 0) {
    return `${formatLoad(set.loadGrams)} × ${parts.map((part) => part.reps ?? 0).join('+')}`;
  }
  if (set.measure === 'reps') return `${formatLoad(set.loadGrams)} × ${set.reps ?? 0}`;
  const time = formatSetTime(set.seconds ?? 0);
  return set.loadGrams > 0 ? `${formatLoad(set.loadGrams)} kg × ${time}` : time;
}

/** What goes between two sets of a line: ", " by reps, " · " by time (the sets of a line share a measure). */
export function setsSeparator(sets: readonly SessionSet[]): string {
  return sets[0]?.measure === 'time' ? ' · ' : ', ';
}

/**
 * "70 × 10, 75 × 8" by reps (load without unit, as the screens do); "0:50 · 10 kg × 0:45" by time.
 * Every load is the total, a set recorded per side doubled; no mark.
 */
export function setsLine(sets: readonly SessionSet[]): string {
  return sets.map((set) => setLine(inTotal(set))).join(setsSeparator(sets));
}

/**
 * The sets of a line for a screen reader: a timed set is read in words ("50 s, 10 kg por 1 min
 * 15 s"), which the clock of `setsLine` would not be; sets by repetitions read as the line does.
 */
export function spokenSetsLine(sets: readonly SessionSet[]): string {
  if (sets[0]?.measure !== 'time') return setsLine(sets);
  return sets
    .map((set) => {
      const { loadGrams, seconds } = inTotal(set);
      const time = spokenSetTime(seconds ?? 0);
      return loadGrams > 0 ? `${formatLoad(loadGrams)} kg por ${time}` : time;
    })
    .join(', ');
}

export const CHART_TITLES: Record<Measure, { max: string; total: string; totalPrefix: string }> = {
  reps: { max: 'Maior carga por treino', total: 'Trabalho por treino', totalPrefix: 'trabalho' },
  time: { max: 'Maior tempo por treino', total: 'Tempo total por treino', totalPrefix: 'total' },
};

export type ChartMark = {
  value: number;
  hollow: boolean;
  label: string;
  spoken: string;
  /** Parts of a stacked bar, from the base up (mockup 200). */
  slices?: { value: number; color: string }[];
};

/** What a chart draws for each point: its value, whether it is hollow (outside the usual position) and its labels. */
export function chartMarks(
  points: readonly EvolutionPoint[],
  measure: Measure,
  chart: 'max' | 'total',
  usual: number | null,
): ChartMark[] {
  return points.map((point) => {
    const value = chart === 'max' ? point.maxValue : point.total;
    const text = chart === 'max' ? formatMax(value, measure) : formatTotal(value, measure);
    const day = formatIsoDayMonth(point.date);
    // A time is read in words ("1 min 35 s"): a screen reader reads "1:35" badly.
    const said = measure === 'time' ? spokenSetTime(value) : text;
    const hollow = usual !== null && point.position !== usual;
    return {
      value,
      hollow,
      label: `${day}: ${text}`,
      spoken: hollow
        ? `${day}: ${said}, feito em ${ordinal(point.position)}, fora da posição de sempre`
        : `${day}: ${said}`,
    };
  });
}
