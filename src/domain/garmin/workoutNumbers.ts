import { formatIsoDayMonth, formatTimeRange, todayIsoDate } from '@/domain/dates';
import { addDays, shortWeekday } from '@/domain/planning/calendar';
import { workoutShortTitle, type TitleSource } from '@/domain/workouts/titles';

/** How many workouts the history chart shows. */
export const HISTORY_SIZE = 8;

export type WatchWorkout = TitleSource & { id: string; routineId: string; date: string };

/** An activity of the watch, with the app workout it is linked to (or none). */
export type WatchActivity = {
  id: string;
  startedAt: number;
  endedAt: number;
  durationSeconds: number | null;
  calories: number | null;
  averageHr: number | null;
  maxHr: number | null;
  zone1Seconds: number | null;
  zone2Seconds: number | null;
  zone3Seconds: number | null;
  zone4Seconds: number | null;
  zone5Seconds: number | null;
  workout: WatchWorkout | null;
};

export type LinkedActivity = WatchActivity & { workout: WatchWorkout };

function linked(activity: WatchActivity): activity is LinkedActivity {
  return activity.workout !== null;
}

/** The minutes in each of the five zones, rounded; null when the watch sent none. */
export function zoneMinutes(
  activity: Pick<
    WatchActivity,
    'zone1Seconds' | 'zone2Seconds' | 'zone3Seconds' | 'zone4Seconds' | 'zone5Seconds'
  >,
): number[] | null {
  const seconds = [
    activity.zone1Seconds,
    activity.zone2Seconds,
    activity.zone3Seconds,
    activity.zone4Seconds,
    activity.zone5Seconds,
  ];
  if (seconds.every((value) => value === null || value === 0)) return null;
  return seconds.map((value) => Math.round((value ?? 0) / 60));
}

/** The newest activity linked to a workout (the list comes newest first). */
export function lastWithWatch(activities: WatchActivity[]): LinkedActivity | null {
  return activities.find(linked) ?? null;
}

/** One chip per routine that has a workout with the watch, by name. */
export function routineChips(activities: WatchActivity[]): { key: string; label: string }[] {
  const names = new Map<string, string>();
  for (const activity of activities.filter(linked)) {
    if (!names.has(activity.workout.routineId)) {
      names.set(activity.workout.routineId, activity.workout.routineName);
    }
  }
  return [...names]
    .map(([key, label]) => ({ key, label }))
    .sort((a, b) => a.label.localeCompare(b.label, 'pt-BR'));
}

export const ALL_ROUTINES = 'all';

export type HistoryPoint = {
  workoutId: string;
  label: string;
  calories: number | null;
  averageHr: number | null;
};

/** The last 8 workouts with the watch of a chip, oldest first. Unlinked activities never enter. */
export function historyOf(activities: WatchActivity[], chip: string): HistoryPoint[] {
  return activities
    .filter(linked)
    .filter((activity) => chip === ALL_ROUTINES || activity.workout.routineId === chip)
    .slice(0, HISTORY_SIZE)
    .reverse()
    .map((activity) => ({
      workoutId: activity.workout.id,
      label: formatIsoDayMonth(activity.workout.date),
      calories: activity.calories,
      averageHr: activity.averageHr,
    }));
}

/** "Ficha B" or "Ficha A1": the title of the last workout's card. */
export function watchWorkoutTitle(workout: WatchWorkout): string {
  return workoutShortTitle(workout);
}

/** "ter, 08/12 · 61 min". */
export function watchWorkoutWhen(activity: LinkedActivity): string {
  const day = `${shortWeekday(activity.workout.date)}, ${formatIsoDayMonth(activity.workout.date)}`;
  const seconds = activity.durationSeconds ?? (activity.endedAt - activity.startedAt) / 1000;
  return `${day} · ${Math.round(seconds / 60)} min`;
}

/** "de hoje", "de ontem" or "de 06/12". */
function ofDay(date: string, now: number): string {
  const today = todayIsoDate(new Date(now));
  if (date === today) return 'de hoje';
  if (date === addDays(today, -1)) return 'de ontem';
  return `de ${formatIsoDayMonth(date)}`;
}

/** The notice of a workout of the app with no activity on the watch (mockup 261 Tela 4 A). */
export function noWatchText(
  workout: TitleSource & { date: string; startedAt: number; endedAt: number | null },
  now: number,
): string {
  return `O treino ${ofDay(workout.date, now)}, ${workoutShortTitle(workout)} (${formatTimeRange(workout.startedAt, workout.endedAt)}), não tem atividade no relógio. Os números dele ficam de fora.`;
}

/** Strength activities on the watch with no workout in the app, since a moment, newest first. */
export function onlyOnWatch(activities: WatchActivity[], sinceMs: number): WatchActivity[] {
  return activities.filter((activity) => !linked(activity) && activity.startedAt >= sinceMs);
}

/** "Musculação · sáb, 06/12". */
export function onlyOnWatchTitle(activity: WatchActivity): string {
  const date = todayIsoDate(new Date(activity.startedAt));
  return `Musculação · ${shortWeekday(date)}, ${formatIsoDayMonth(date)}`;
}

export function onlyOnWatchText(activity: WatchActivity): string {
  const seconds = activity.durationSeconds ?? (activity.endedAt - activity.startedAt) / 1000;
  return `Uma atividade de musculação no relógio, ${Math.round(seconds / 60)} min, sem treino no app nesse horário. Não entra nas médias.`;
}
