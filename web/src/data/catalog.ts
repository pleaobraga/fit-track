import {
  listExercises,
  getExercise,
  type ExerciseDetail,
  type ExerciseListItem,
} from '@/db/repositories/exercises';
import {
  daysBetween,
  nightsBetween,
  type GarminDay,
  type GarminNight,
} from '@/db/repositories/garminQueries';
import { listExerciseSettings } from '@/db/repositories/machineSettings';
import { getCalendarDays, type CalendarDay } from '@/db/repositories/planning';
import { listPlaces, type PlaceListItem } from '@/db/repositories/places';
import { getRoutineDraft, listRoutines, type RoutineListItem } from '@/db/repositories/routines';
import { listWorkoutHistory, type HistoryItem } from '@/db/repositories/workoutQueries';
import { listExerciseSessions } from '@/db/repositories/analysisQueries';
import type { Db } from '@/db/types';
import type { MachineSetting } from '@/domain/machineSettings';
import { monthGrid } from '@/domain/planning/calendar';
import type { RoutineDraft } from '@/domain/routines/types';

/** A month of the calendar: its weeks (Monday first) and what each day holds. */
export function calendarMonth(db: Db, year: number, month: number, today: string) {
  const weeks = monthGrid(year, month);
  const from = weeks[0]?.[0] ?? today;
  const to = weeks.at(-1)?.at(-1) ?? today;
  const days = new Map<string, CalendarDay>(
    getCalendarDays(db, from, to, today).map((day) => [day.date, day]),
  );
  return { weeks, days };
}

export type RoutineCard = RoutineListItem & { draft: RoutineDraft | null };

/** Every routine, active first then archived, each with its current content. */
export function routinesCatalog(db: Db): RoutineCard[] {
  return [...listRoutines(db), ...listRoutines(db, { archived: true })].map((routine) => ({
    ...routine,
    draft: getRoutineDraft(db, routine.id)?.draft ?? null,
  }));
}

export type ExerciseCard = {
  detail: ExerciseDetail;
  /** The machine settings: the default list and each place's own. */
  settings: { placeName: string | null; settings: MachineSetting[] }[];
  /** The newest sessions of the exercise, newest first. */
  sessions: ReturnType<typeof listExerciseSessions>;
};

/** Every exercise, active first then archived. */
export function exercisesCatalog(db: Db): ExerciseListItem[] {
  return [...listExercises(db), ...listExercises(db, { archived: true })];
}

/** One exercise: where it is used, its machine settings and its last sessions. */
export function exerciseCard(db: Db, id: string): ExerciseCard | null {
  const detail = getExercise(db, id);
  if (!detail) return null;
  const stored = listExerciseSettings(db, id);
  const settings = [
    ...(stored.defaults.length > 0 ? [{ placeName: null, settings: stored.defaults }] : []),
    ...stored.places.map((place) => ({ placeName: place.placeName, settings: place.settings })),
  ];
  const sessions = listExerciseSessions(db, id).slice(-8).reverse();
  return { detail, settings, sessions };
}

export type PlaceCard = {
  place: PlaceListItem;
  /** The exercises with settings saved in this place, by name. */
  machines: { exerciseId: string; name: string; settings: MachineSetting[] }[];
  workouts: HistoryItem[];
};

/** Every place. */
export function placesCatalog(db: Db): PlaceListItem[] {
  return listPlaces(db);
}

/** One place: the settings saved there and the workouts done there. */
export function placeCard(db: Db, id: string): PlaceCard | null {
  const place = listPlaces(db).find((item) => item.id === id);
  if (!place) return null;
  const machines = exercisesCatalog(db).flatMap((exercise) => {
    const own = listExerciseSettings(db, exercise.id).places.find((item) => item.placeId === id);
    return own && own.settings.length > 0
      ? [{ exerciseId: exercise.id, name: exercise.name, settings: own.settings }]
      : [];
  });
  const workouts = listWorkoutHistory(db, 'all').filter((item) => item.placeName === place.name);
  return { place, machines, workouts };
}

/** The watch's days and nights in a range, oldest first. */
export function healthRange(
  db: Db,
  from: string,
  to: string,
): { days: GarminDay[]; nights: GarminNight[] } {
  return { days: daysBetween(db, from, to), nights: nightsBetween(db, from, to) };
}
