import type { Db } from '@/db/types';
import {
  listAnalysisExercises,
  listExerciseSessions,
  listGroupWorkSets,
  listRoutineWorkSets,
  listWorkSetsBetween,
  type AnalysisExerciseItem,
} from '@/db/repositories/analysisQueries';
import { getExercise } from '@/db/repositories/exercises';
import { listRoutines } from '@/db/repositories/routines';
import { listWorkoutHistory, type HistoryItem } from '@/db/repositories/workoutQueries';
import type { Diff } from '@/domain/analysis/comparison';
import { evolutionPoints, measuresIn, type EvolutionPoint } from '@/domain/analysis/evolution';
import type { SliceWorkout } from '@/domain/analysis/slices';
import { stackedPoints, stackLabels, stackOrder } from '@/domain/analysis/stackedEvolution';
import { weekVolume, type WeekVolume } from '@/domain/analysis/weekVolume';
import { MONTH_NAMES } from '@/domain/dates';
import { formatLoad } from '@/domain/load';
import type { LoadType } from '@/domain/loadType';
import type { Measure } from '@/domain/measure';
import { addDays, addMonths, MONTH_ABBREVIATIONS, shortWeekday } from '@/domain/planning/calendar';

import { inPeriodRange, previousPeriod, type Period } from './period';

const FIRST_DAY = '0000-01-01';
const LAST_DAY = '9999-12-31';

function ends(period: Period): [string, string] {
  return [period.from ?? FIRST_DAY, period.to ?? LAST_DAY];
}

/** One bar of the period's chart: a day of a week, a day of a month, a month of a year. */
export type Bucket = { key: string; label: string; from: string; to: string; work: number };

function bucketsOf(
  period: Period,
  firstDate: string | null,
  today: string,
): Omit<Bucket, 'work'>[] {
  const day = (date: string, label: string) => ({ key: date, label, from: date, to: date });
  if (period.kind === 'week' && period.from) {
    return Array.from({ length: 7 }, (_, index) => {
      const date = addDays(period.from as string, index);
      return day(date, `${shortWeekday(date)} ${Number(date.slice(8))}`);
    });
  }
  if (period.kind === 'month' && period.from && period.to) {
    const days: Omit<Bucket, 'work'>[] = [];
    for (let date = period.from; date <= period.to; date = addDays(date, 1)) {
      days.push(day(date, String(Number(date.slice(8)))));
    }
    return days;
  }
  const months = (first: string, last: string) => {
    const list: Omit<Bucket, 'work'>[] = [];
    for (let start = `${first.slice(0, 7)}-01`; start <= last; start = addMonths(start, 1)) {
      const month = Number(start.slice(5, 7)) - 1;
      list.push({
        key: start.slice(0, 7),
        label: `${(MONTH_ABBREVIATIONS[month] ?? '').replace('.', '')}${period.kind === 'all' ? ` ${start.slice(2, 4)}` : ''}`,
        from: start,
        to: addDays(addMonths(start, 1), -1),
      });
    }
    return list;
  };
  if (period.kind === 'year' && period.from && period.to) return months(period.from, period.to);
  if (period.kind === 'all' && firstDate) return months(firstDate, today);
  return [];
}

export type SummaryView = {
  volume: WeekVolume;
  /** The ended workouts of the period, newest first. */
  workouts: HistoryItem[];
  /** The bars of the chart (none for a day). */
  buckets: Bucket[];
  /** Minutes trained in the period (workouts with known times). */
  minutes: number;
  /** Against the period before; null for "Tudo" or a period before with no workout. */
  minutesDiff: Diff | null;
};

function minutesOf(items: HistoryItem[]): number {
  return Math.round(
    items.reduce((sum, item) => sum + (item.timesKnown ? item.durationMs : 0), 0) / 60000,
  );
}

/** Everything the summary of a period shows: the work, the groups, the workouts and the bars. */
export function summaryView(db: Db, period: Period, today: string): SummaryView {
  const [from, to] = ends(period);
  const previous = previousPeriod(period);
  const previousSets = previous ? listWorkSetsBetween(db, ...ends(previous)) : [];
  const sets = listWorkSetsBetween(db, from, to);
  const volume = weekVolume(sets, previousSets);
  const history = listWorkoutHistory(db, 'all');
  const workouts = history.filter((item) => inPeriodRange(item.date, period));
  const before = previous ? history.filter((item) => inPeriodRange(item.date, previous)) : [];
  const firstDate = history.at(-1)?.date ?? null;
  const buckets = bucketsOf(period, firstDate, today).map((bucket) => ({
    ...bucket,
    work: weekVolume(
      sets.filter((set) => {
        const date = workouts.find((item) => item.id === set.workoutId)?.date;
        return date !== undefined && date >= bucket.from && date <= bucket.to;
      }),
      [],
    ).work,
  }));
  const minutes = minutesOf(workouts);
  const beforeMinutes = minutesOf(before);
  return {
    volume,
    workouts,
    buckets,
    minutes,
    minutesDiff:
      before.length === 0 || minutes === beforeMinutes
        ? null
        : {
            direction: minutes > beforeMinutes ? 'up' : 'down',
            text: `${Math.abs(minutes - beforeMinutes)} min`,
            spoken: `${Math.abs(minutes - beforeMinutes)} minutos a ${minutes > beforeMinutes ? 'mais' : 'menos'}`,
          },
  };
}

/** A difference of load as the lists say it, "▲ 5 kg"; null below 0,1 kg. */
export function loadDiff(deltaGrams: number): Diff | null {
  if (Math.abs(deltaGrams) < 100) return null;
  const text = `${formatLoad(Math.abs(deltaGrams))} kg`;
  const up = deltaGrams > 0;
  return { direction: up ? 'up' : 'down', text, spoken: `${text} a ${up ? 'mais' : 'menos'}` };
}

export type ExerciseInPeriod = AnalysisExerciseItem & {
  /** Workouts of the period with a done work set of it. */
  sessions: number;
  /** The heaviest load of the period, as a total; 0 when none had a load. */
  best: number;
  /** The heaviest load of the first and of the last workout of the period. */
  change: Diff | null;
  measure: Measure;
};

/** The exercises done in the period, most done first, then by name. */
export function exercisesView(db: Db, period: Period): ExerciseInPeriod[] {
  const list: ExerciseInPeriod[] = [];
  for (const item of listAnalysisExercises(db)) {
    const sessions = listExerciseSessions(db, item.id).filter((session) =>
      inPeriodRange(session.date, period),
    );
    if (sessions.length === 0) continue;
    const measure = measuresIn(sessions)[0] ?? 'reps';
    const points = evolutionPoints(sessions, measure);
    const first = points[0];
    const last = points.at(-1);
    list.push({
      ...item,
      sessions: points.length,
      best: Math.max(0, ...points.map((point) => point.maxValue)),
      change:
        measure === 'reps' && first && last && points.length > 1
          ? loadDiff(last.maxValue - first.maxValue)
          : null,
      measure,
    });
  }
  return list.sort((a, b) => b.sessions - a.sessions || a.name.localeCompare(b.name, 'pt-BR'));
}

export type ExerciseView = {
  exercise: { id: string; name: string; groupName: string; measure: Measure; loadType: LoadType };
  measures: Measure[];
  measure: Measure;
  /** In the period, oldest first. */
  points: EvolutionPoint[];
  /** Every workout of all time, for the records. */
  allPoints: EvolutionPoint[];
};

/** One exercise in the period: its workouts, for a measure (the first it has when none is asked). */
export function exerciseView(
  db: Db,
  id: string,
  period: Period,
  asked: Measure | null,
): ExerciseView | null {
  const exercise = getExercise(db, id);
  if (!exercise) return null;
  const all = listExerciseSessions(db, id);
  const sessions = all.filter((session) => inPeriodRange(session.date, period));
  const measures = measuresIn(sessions.length > 0 ? sessions : all);
  const measure = asked && measures.includes(asked) ? asked : (measures[0] ?? exercise.measure);
  return {
    exercise: {
      id: exercise.id,
      name: exercise.name,
      groupName: exercise.group.name,
      measure: exercise.measure,
      loadType: exercise.loadType,
    },
    measures,
    measure,
    points: evolutionPoints(sessions, measure),
    allPoints: evolutionPoints(all, measure),
  };
}

export type StackView = {
  name: string;
  points: ReturnType<typeof stackedPoints>;
  /** The parts in the order of the stack, with their names. */
  keys: { key: string; label: string }[];
  workouts: SliceWorkout[];
};

function stackView(
  name: string,
  sessions: SliceWorkout[],
  period: Period,
  by: 'group' | 'exercise',
): StackView {
  const inside = sessions.filter((session) => inPeriodRange(session.date, period));
  const points = stackedPoints(inside, by);
  const labels = stackLabels(inside, by);
  return {
    name,
    points,
    keys: stackOrder(points, labels),
    workouts: inside,
  };
}

/** A muscle group in the period: the work of each workout, split by exercise. */
export function groupView(db: Db, groupId: string, name: string, period: Period): StackView {
  return stackView(name, listGroupWorkSets(db, groupId), period, 'exercise');
}

export type RoutineChoice = {
  id: string;
  name: string;
  variations: string[];
  workoutCount: number;
};

/** The routines with at least one workout, archived ones too. */
export function routinesView(db: Db): RoutineChoice[] {
  return [...listRoutines(db), ...listRoutines(db, { archived: true })]
    .filter((routine) => routine.workoutCount > 0)
    .map((routine) => ({
      id: routine.id,
      name: routine.name,
      variations: routine.variationLabels,
      workoutCount: routine.workoutCount,
    }));
}

/** A variation of a routine in the period: the work of each workout, split by muscle group. */
export function routineView(
  db: Db,
  routine: RoutineChoice,
  variation: number,
  period: Period,
): StackView {
  const label = routine.variations[variation];
  return stackView(
    label && routine.variations.length > 1 ? `${routine.name} · ${label}` : routine.name,
    listRoutineWorkSets(db, routine.id, variation),
    period,
    'group',
  );
}

/** "dezembro" for a yyyy-mm key. */
export function monthName(key: string): string {
  return MONTH_NAMES[Number(key.slice(5, 7)) - 1] ?? '';
}
