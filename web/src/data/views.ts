import {
  getWorkoutAnalysis,
  listWorkSetsBetween,
  type WorkoutAnalysis,
} from '@/db/repositories/analysisQueries';
import { activityOfWorkout, type GarminActivity } from '@/db/repositories/garminQueries';
import { getPlannedToday, type PlannedEntry } from '@/db/repositories/planning';
import {
  listWorkoutHistory,
  type HistoryFilter,
  type HistoryItem,
} from '@/db/repositories/workoutQueries';
import type { Db } from '@/db/types';
import type { Diff } from '@/domain/analysis/comparison';
import { exerciseWorkAgainst } from '@/domain/analysis/exerciseAgainst';
import { previousWeekRange, shiftWeek, weekEnd } from '@/domain/analysis/week';
import { weekVolume, type WeekVolume } from '@/domain/analysis/weekVolume';
import { mondayOf } from '@/domain/planning/calendar';

/** How many weeks the chart of the first page shows. */
export const CHART_WEEKS = 12;
/** How many workouts the first page lists. */
export const RECENT_WORKOUTS = 5;

export type HomeView = {
  today: string;
  /** This week against the week before (up to the same weekday). */
  week: { monday: string; sameWeekday: boolean; volume: WeekVolume };
  /** The work of each of the last weeks, oldest first; the last one is this week. */
  weeks: { monday: string; work: number }[];
  /** The latest ended workout. */
  last: HistoryItem | null;
  /** What is planned for today; null on a rest day or once today has a workout. */
  planned: PlannedEntry | null;
  recent: HistoryItem[];
};

/** Everything the first page shows, read from a copy with the app's own queries (all of them read only). */
export function homeView(db: Db, today: string): HomeView {
  const monday = mondayOf(today);
  const { from, to, sameWeekday } = previousWeekRange(monday, today);
  const volume = weekVolume(
    listWorkSetsBetween(db, monday, weekEnd(monday)),
    listWorkSetsBetween(db, from, to),
  );
  const weeks = Array.from({ length: CHART_WEEKS }, (_, index) => {
    const start = shiftWeek(monday, index - (CHART_WEEKS - 1));
    return {
      monday: start,
      work:
        index === CHART_WEEKS - 1
          ? volume.work
          : weekVolume(listWorkSetsBetween(db, start, weekEnd(start)), []).work,
    };
  });
  const history = listWorkoutHistory(db, 'all');
  return {
    today,
    week: { monday, sameWeekday, volume },
    weeks,
    last: history[0] ?? null,
    planned: getPlannedToday(db, today),
    recent: history.slice(0, RECENT_WORKOUTS),
  };
}

/** The workouts of the Treinos page, newest first. */
export function workoutsView(db: Db, filter: HistoryFilter): HistoryItem[] {
  return listWorkoutHistory(db, filter);
}

export type WorkoutDetail = WorkoutAnalysis & {
  /** Each exercise against the same exercise the previous time, by workout exercise id. */
  exerciseDiffs: Map<string, Diff | null>;
  /** What the watch recorded; null without Garmin data for this workout. */
  activity: GarminActivity | null;
};

/** One ended workout as the Treinos page shows it; null for a missing one or the one in progress. */
export function workoutDetail(db: Db, id: string): WorkoutDetail | null {
  const analysis = getWorkoutAnalysis(db, id);
  if (!analysis) return null;
  return {
    ...analysis,
    exerciseDiffs: exerciseWorkAgainst(analysis.workout, analysis.previous),
    activity: activityOfWorkout(db, id),
  };
}
