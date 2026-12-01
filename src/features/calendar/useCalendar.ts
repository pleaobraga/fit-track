import { useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useCallback, useState } from 'react';

import { useDb } from '@/db/DbProvider';
import { getCalendarDays, recordMissedDays, type CalendarDay } from '@/db/repositories/planning';
import { parseIsoDate, todayIsoDate } from '@/domain/dates';
import { addDays, monthGrid, weekDays } from '@/domain/planning/calendar';
import { reportError } from '@/errors/reportError';

import { useReloadOnWorkoutsChanged } from '../workout/useWorkout';

export type CalendarView = 'day' | 'week' | 'month';

const VIEWS: readonly CalendarView[] = ['day', 'week', 'month'];

export type Calendar = {
  view: CalendarView;
  /** The day the view is anchored on: the day itself, or any day of the week or month shown. */
  date: string;
  today: string;
  /** The days the current view shows: one, the 7 of the week, or the full weeks of the month. */
  days: CalendarDay[];
  setView(view: CalendarView): void;
  goTo(date: string, view?: CalendarView): void;
  previous(): void;
  next(): void;
};

function firstParam(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}

function viewFrom(value: string | undefined): CalendarView | null {
  return VIEWS.find((view) => view === value) ?? null;
}

function dateFrom(value: string | undefined): string | null {
  if (value === undefined || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
  // A day that does not exist (2026-02-31) rolls over to another one; only a round trip is valid.
  return todayIsoDate(parseIsoDate(value)) === value ? value : null;
}

/** The same day of the month `delta` months away, or the last day of that month when it is shorter. */
function addMonths(iso: string, delta: number): string {
  const date = parseIsoDate(iso);
  const lastDay = new Date(date.getFullYear(), date.getMonth() + delta + 1, 0).getDate();
  return todayIsoDate(
    new Date(date.getFullYear(), date.getMonth() + delta, Math.min(date.getDate(), lastDay)),
  );
}

function rangeOf(view: CalendarView, date: string): { from: string; to: string } {
  if (view === 'day') return { from: date, to: date };
  if (view === 'week') {
    const days = weekDays(date);
    return { from: days[0] ?? date, to: days[6] ?? date };
  }
  const anchor = parseIsoDate(date);
  const weeks = monthGrid(anchor.getFullYear(), anchor.getMonth() + 1);
  return { from: weeks[0]?.[0] ?? date, to: weeks[weeks.length - 1]?.[6] ?? date };
}

/**
 * What the calendar screen shows: the selected view, the day it is anchored on and the entries of
 * the days it covers. Opens on the week of today, or on the `view` and `date` of the route. Every
 * read first records the planned days that went by without a record; it reads again on focus and
 * on `notifyWorkoutsChanged`.
 */
export function useCalendar(): Calendar {
  const db = useDb();
  const params = useLocalSearchParams<{
    view?: string | string[];
    date?: string | string[];
  }>();
  const routeView = viewFrom(firstParam(params.view));
  const routeDate = dateFrom(firstParam(params.date));

  const [view, setViewState] = useState<CalendarView>(routeView ?? 'week');
  const [date, setDate] = useState<string>(() => routeDate ?? todayIsoDate());
  const [today, setToday] = useState<string>(() => todayIsoDate());
  const [days, setDays] = useState<CalendarDay[]>([]);

  // A tab that is already open can be sent to another day by a screen that pushes new params:
  // when they change, the view and day follow them (adjusting state while rendering, not in an effect).
  const [seenRoute, setSeenRoute] = useState({ view: routeView, date: routeDate });
  if (seenRoute.view !== routeView || seenRoute.date !== routeDate) {
    setSeenRoute({ view: routeView, date: routeDate });
    if (routeView) setViewState(routeView);
    if (routeDate) setDate(routeDate);
  }

  const reload = useCallback(() => {
    const now = todayIsoDate();
    try {
      // Planning is newer than the rest of the screen: when recording fails, the calendar still reads.
      try {
        recordMissedDays(db, now);
      } catch (error) {
        reportError(error, { screen: 'Calendário', action: 'registrar faltas' });
      }
      const { from, to } = rangeOf(view, date);
      setDays(getCalendarDays(db, from, to, now));
      setToday(now);
    } catch (error) {
      reportError(error, { screen: 'Calendário', action: 'carregar calendário' });
    }
  }, [db, view, date]);

  useFocusEffect(reload);
  useReloadOnWorkoutsChanged(reload);

  const goTo = useCallback((target: string, nextView?: CalendarView) => {
    setDate(target);
    if (nextView) setViewState(nextView);
  }, []);

  const step = useCallback(
    (direction: 1 | -1) => {
      setDate((current) =>
        view === 'month'
          ? addMonths(current, direction)
          : addDays(current, direction * (view === 'week' ? 7 : 1)),
      );
    },
    [view],
  );

  return {
    view,
    date,
    today,
    days,
    setView: setViewState,
    goTo,
    previous: useCallback(() => step(-1), [step]),
    next: useCallback(() => step(1), [step]),
  };
}
