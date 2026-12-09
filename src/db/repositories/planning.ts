import { and, asc, between, eq, isNull } from 'drizzle-orm';

import { todayIsoDate } from '@/domain/dates';
import { addDays, routineLetter } from '@/domain/planning/calendar';
import { buildPlan } from '@/domain/planning/plan';
import type { DoneFact, PlanInput, PlannedDay, PlanRoutine } from '@/domain/planning/types';
import { variationLabel } from '@/domain/routines/recurrence';
import type { RoutineDraft } from '@/domain/routines/types';
import { estimateWorkoutSeconds } from '@/domain/workouts/estimate';
import {
  workoutTitle,
  workoutTitleParts,
  type TitleParts,
  type TitleSource,
} from '@/domain/workouts/titles';
import type { WorkoutStatus } from '@/domain/workouts/types';

import { newId } from '../ids';
import { absences, routines, settings, workouts } from '../schema';
import { ValidationError, type Db } from '../types';
import { getRoutineDraftAt } from './placeRoutines';
import { lastUsedPlace, placeNames } from './places';
import { getRoutineDraft, listRoutines } from './routines';
import { getSettings, pauseDefaults, type Settings } from './settings';
import { hasWorkoutOn } from './workouts';

export type PlannedEntry = {
  kind: 'planned';
  routineId: string;
  variationIndex: number;
  title: string; // "Ficha A, variação A2"
  /** The same title as the name and the variation tag, for the screens that draw the tag. */
  titleParts: TitleParts;
  letter: string;
  groups: string[];
  exerciseCount: number;
  estimatedSeconds: number;
};

export type WorkoutEntry = {
  kind: 'workout';
  workoutId: string;
  title: string;
  titleParts: TitleParts;
  letter: string;
  status: WorkoutStatus;
  timesKnown: boolean;
  startedAt: number;
  endedAt: number | null;
  durationMs: number;
  estimatedSeconds: number;
  /** The place's name now; null for "sem local". */
  placeName: string | null;
};

export type AbsenceEntry = {
  kind: 'absence';
  routineId: string;
  title: string;
  titleParts: TitleParts;
  letter: string;
};

export type DayEntry = PlannedEntry | WorkoutEntry | AbsenceEntry;

/** One day of the calendar; no entries means a rest day (or a past day without a record). */
export type CalendarDay = { date: string; entries: DayEntry[] };

/** How far past today the calendar projects the plan. */
const MAX_PROJECTION_DAYS = 400;
/** How far ahead `getNextPlannedDates` looks. */
const NEXT_PLANNED_DAYS = 60;

const PLANNING_SINCE_KEY = 'planningSince';

function readPlanningSince(db: Db): string | null {
  const row = db.select().from(settings).where(eq(settings.key, PLANNING_SINCE_KEY)).get();
  return row?.value ?? null;
}

/**
 * The first day of planning: the day from which a day without a record becomes an automatic
 * absence. Stored the first time it is asked for, with `today`, and never changed after that.
 */
export function ensurePlanningSince(db: Db, today: string): string {
  const stored = readPlanningSince(db);
  if (stored !== null) return stored;
  const now = Date.now();
  db.insert(settings)
    .values({ key: PLANNING_SINCE_KEY, value: today, createdAt: now, updatedAt: now })
    .onConflictDoNothing()
    .run();
  return readPlanningSince(db) ?? today;
}

type PlanFacts = Omit<PlanInput, 'today' | 'until' | 'autoSince'>;

/** The active routines, every workout (in progress too) and the absences, as the engine reads them. */
function readFacts(db: Db): { input: PlanFacts; drafts: Map<string, RoutineDraft> } {
  const drafts = new Map<string, RoutineDraft>();
  const planRoutines: PlanRoutine[] = [];
  for (const item of listRoutines(db)) {
    const stored = getRoutineDraft(db, item.id);
    if (!stored) continue;
    const { draft } = stored;
    drafts.set(item.id, draft);
    planRoutines.push({
      id: item.id,
      recurrence: draft.recurrence,
      startDate: draft.startDate,
      variationCount: draft.variations.length,
    });
  }

  const done: DoneFact[] = db
    .select({
      date: workouts.date,
      routineId: workouts.routineId,
      variationIndex: workouts.variationIndex,
    })
    .from(workouts)
    .orderBy(asc(workouts.startedAt))
    .all();

  const absenceRows = db.select().from(absences).all();
  return {
    drafts,
    input: {
      routines: planRoutines,
      done,
      absences: absenceRows
        .filter((row) => row.dismissedAt === null)
        .map((row) => ({ date: row.date, routineId: row.routineId })),
      dismissed: absenceRows.filter((row) => row.dismissedAt !== null).map((row) => row.date),
    },
  };
}

/**
 * Records, as automatic absences, the past days that were planned and have no record. Days
 * before the first day of planning, and days whose absence was undone, are left alone.
 * Gives the number of absences created.
 */
export function recordMissedDays(db: Db, today: string): number {
  return db.transaction((tx) => {
    const autoSince = ensurePlanningSince(tx, today);
    const { missed } = buildPlan({ ...readFacts(tx).input, today, until: today, autoSince });
    const now = Date.now();
    // The unique index covers dismissed rows too, so a day with any row is never inserted again.
    const taken = new Set(
      tx
        .select({ date: absences.date })
        .from(absences)
        .all()
        .map((row) => row.date),
    );
    let created = 0;
    for (const fact of missed) {
      if (taken.has(fact.date)) continue;
      tx.insert(absences)
        .values({
          id: newId(),
          createdAt: now,
          updatedAt: now,
          date: fact.date,
          routineId: fact.routineId,
          automatic: true,
        })
        .run();
      taken.add(fact.date);
      created += 1;
    }
    return created;
  });
}

/**
 * Marks `date` as a day the routine was not done. A row already there for the day (one that
 * was undone, for instance) is reused, because there is one row per day. Throws
 * `ValidationError` for a day with a workout, a day after `today` and a routine that is
 * missing or archived.
 */
export function registerAbsence(
  db: Db,
  date: string,
  routineId: string,
  today: string = todayIsoDate(),
): void {
  db.transaction((tx) => {
    if (date > today) {
      throw new ValidationError('date', 'Não dá para marcar falta em um dia que ainda não chegou.');
    }
    if (tx.select({ id: workouts.id }).from(workouts).where(eq(workouts.date, date)).get()) {
      throw new ValidationError('date', 'Já existe um treino neste dia.');
    }
    const routine = tx.select().from(routines).where(eq(routines.id, routineId)).get();
    if (!routine || routine.archivedAt !== null) {
      throw new ValidationError('routine', 'Esta ficha não está disponível.');
    }

    const now = Date.now();
    tx.insert(absences)
      .values({
        id: newId(),
        createdAt: now,
        updatedAt: now,
        date,
        routineId,
        automatic: false,
        dismissedAt: null,
      })
      .onConflictDoUpdate({
        target: absences.date,
        set: { routineId, automatic: false, dismissedAt: null, updatedAt: now },
      })
      .run();
  });
}

/** Undoes the absence of the day. The row stays, so an automatic absence does not come back. */
export function undoAbsence(db: Db, date: string): void {
  const now = Date.now();
  db.update(absences)
    .set({ dismissedAt: now, updatedAt: now })
    .where(and(eq(absences.date, date), isNull(absences.dismissedAt)))
    .run();
}

/** How a routine's variation is named and counted in an entry; the data of the current routine. */
type EntryBuilder = {
  /** `atLastPlace`: today's entry, counted from the list of the last place. */
  planned: (day: PlannedDay, options?: { atLastPlace?: boolean }) => PlannedEntry | null;
  absence: (date: string, routineId: string) => AbsenceEntry | null;
};

function unique(values: string[]): string[] {
  return [...new Set(values)];
}

function titleSourceOf(draft: RoutineDraft, variationIndex: number): TitleSource {
  const variationCount = draft.variations.length;
  return {
    routineName: draft.name,
    variationIndex,
    variationLabel: variationLabel(
      draft.name,
      variationIndex,
      variationCount,
      draft.variations[variationIndex]?.name ?? null,
    ),
    variationCount,
  };
}

function entryBuilder(
  db: Db,
  facts: ReturnType<typeof readFacts>,
  userSettings: Settings,
): EntryBuilder {
  // Archived routines have no place in the plan, but their absences still show.
  const draftOf = (routineId: string): RoutineDraft | null => {
    const known = facts.drafts.get(routineId);
    if (known) return known;
    const stored = getRoutineDraft(db, routineId);
    if (stored) facts.drafts.set(routineId, stored.draft);
    return stored?.draft ?? null;
  };

  // Today's workout starts at the last place: count its list there (the routine's own without one).
  let lastPlaceId: string | null | undefined;
  const exercisesAtLastPlace = (routineId: string, variationIndex: number) => {
    if (lastPlaceId === undefined) lastPlaceId = lastUsedPlace(db)?.id ?? null;
    if (lastPlaceId === null) return undefined;
    return getRoutineDraftAt(db, routineId, lastPlaceId)?.draft.variations[variationIndex]
      ?.exercises;
  };

  return {
    planned: ({ routineId, variationIndex }, options) => {
      const draft = draftOf(routineId);
      const own = draft?.variations[variationIndex];
      if (!draft || !own) return null;
      const variation = options?.atLastPlace
        ? { ...own, exercises: exercisesAtLastPlace(routineId, variationIndex) ?? own.exercises }
        : own;
      return {
        kind: 'planned',
        routineId,
        variationIndex,
        title: workoutTitle(titleSourceOf(draft, variationIndex)),
        titleParts: workoutTitleParts(titleSourceOf(draft, variationIndex)),
        letter: routineLetter(draft.name),
        groups: unique(variation.exercises.map((item) => item.groupName)),
        exerciseCount: variation.exercises.length,
        estimatedSeconds: estimateWorkoutSeconds(variation.exercises, {
          secondsPerSet: userSettings.secondsPerSet,
          restSeconds: draft.restSeconds ?? userSettings.defaultRestSeconds,
          pauses: pauseDefaults(userSettings),
        }),
      };
    },
    absence: (date, routineId) => {
      const draft = draftOf(routineId);
      if (!draft) return null;
      // The variation whose turn it was that day: the one after the routine's last workout before it.
      const last = facts.input.done.findLast(
        (fact) => fact.routineId === routineId && fact.date < date,
      );
      const count = Math.max(1, draft.variations.length);
      const variationIndex = last ? (last.variationIndex + 1) % count : 0;
      return {
        kind: 'absence',
        routineId,
        title: workoutTitle(titleSourceOf(draft, variationIndex)),
        titleParts: workoutTitleParts(titleSourceOf(draft, variationIndex)),
        letter: routineLetter(draft.name),
      };
    },
  };
}

/**
 * One item per day from `from` to `to`, in order. A day shows its workouts (by start time); with
 * none, its absence; with neither, from `today` on, the planned workout, up to 400 days ahead.
 * A past day with no record has no entries.
 */
export function getCalendarDays(db: Db, from: string, to: string, today: string): CalendarDay[] {
  const facts = readFacts(db);
  const autoSince = readPlanningSince(db) ?? today;
  const lastProjected = addDays(today, MAX_PROJECTION_DAYS);
  const { planned } = buildPlan({
    ...facts.input,
    today,
    until: to < lastProjected ? to : lastProjected,
    autoSince,
  });
  const build = entryBuilder(db, facts, getSettings(db));

  const workoutsByDate = new Map<string, WorkoutEntry[]>();
  const rows = db
    .select()
    .from(workouts)
    .where(between(workouts.date, from, to))
    .orderBy(asc(workouts.startedAt))
    .all();
  const names = placeNames(
    db,
    rows.map((row) => row.placeId),
  );
  for (const row of rows) {
    const entry: WorkoutEntry = {
      kind: 'workout',
      workoutId: row.id,
      title: workoutTitle(row),
      titleParts: workoutTitleParts(row),
      letter: routineLetter(row.routineName),
      status: row.status,
      timesKnown: row.timesKnown,
      startedAt: row.startedAt,
      endedAt: row.endedAt,
      durationMs: row.elapsedMs,
      estimatedSeconds: row.estimatedSeconds,
      placeName: row.placeId === null ? null : (names.get(row.placeId) ?? null),
    };
    const day = workoutsByDate.get(row.date);
    if (day) day.push(entry);
    else workoutsByDate.set(row.date, [entry]);
  }
  const absencesByDate = new Map(facts.input.absences.map((fact) => [fact.date, fact]));
  const plannedByDate = new Map(planned.map((day) => [day.date, day]));

  const days: CalendarDay[] = [];
  for (let date = from; date <= to; date = addDays(date, 1)) {
    const workoutEntries = workoutsByDate.get(date);
    const absence = absencesByDate.get(date);
    const plannedDay = date >= today ? plannedByDate.get(date) : undefined;
    let entries: DayEntry[] = [];
    if (workoutEntries) {
      entries = workoutEntries;
    } else if (absence) {
      const entry = build.absence(date, absence.routineId);
      if (entry) entries = [entry];
    } else if (plannedDay) {
      const entry = build.planned(plannedDay, { atLastPlace: date === today });
      if (entry) entries = [entry];
    }
    days.push({ date, entries });
  }
  return days;
}

/** What is planned for today, or null: a rest day, or a day that already has a workout or an absence. */
export function getPlannedToday(db: Db, today: string): PlannedEntry | null {
  const facts = readFacts(db);
  const { planned } = buildPlan({
    ...facts.input,
    today,
    until: today,
    autoSince: readPlanningSince(db) ?? today,
  });
  const day = planned.find((item) => item.date === today);
  return day ? entryBuilder(db, facts, getSettings(db)).planned(day, { atLastPlace: true }) : null;
}

/** For each active routine, the first day from today to 60 days ahead on which it is planned. */
export function getNextPlannedDates(db: Db, today: string): Record<string, string> {
  const facts = readFacts(db);
  const { planned } = buildPlan({
    ...facts.input,
    today,
    until: addDays(today, NEXT_PLANNED_DAYS),
    autoSince: readPlanningSince(db) ?? today,
  });
  const next: Record<string, string> = {};
  for (const day of planned) {
    if (!(day.routineId in next)) next[day.routineId] = day.date;
  }
  return next;
}

/**
 * What the Today screen needs from the plan, from one read of the facts and one plan: what is
 * planned for today (as `getPlannedToday`), today's absence unless a workout of today overrides
 * it (as the absence of `getCalendarDays` for today) and the next planned day of each routine
 * (as `getNextPlannedDates`).
 */
export function getTodayPlan(
  db: Db,
  today: string,
): {
  planned: PlannedEntry | null;
  absenceToday: AbsenceEntry | null;
  nextDates: Record<string, string>;
} {
  const facts = readFacts(db);
  const { planned } = buildPlan({
    ...facts.input,
    today,
    until: addDays(today, NEXT_PLANNED_DAYS),
    autoSince: readPlanningSince(db) ?? today,
  });
  const build = entryBuilder(db, facts, getSettings(db));

  const plannedToday = planned.find((item) => item.date === today);
  const absence = facts.input.absences.find((fact) => fact.date === today);
  const nextDates: Record<string, string> = {};
  for (const day of planned) {
    if (!(day.routineId in nextDates)) nextDates[day.routineId] = day.date;
  }
  return {
    planned: plannedToday ? build.planned(plannedToday, { atLastPlace: true }) : null,
    absenceToday:
      absence && !hasWorkoutOn(db, today) ? build.absence(today, absence.routineId) : null,
    nextDates,
  };
}
