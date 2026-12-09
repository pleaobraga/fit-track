import { eq } from 'drizzle-orm';

import { addDays } from '@/domain/planning/calendar';
import * as plan from '@/domain/planning/plan';
import { absences, workouts } from '@/db/schema';
import type { Db } from '@/db/types';
import { ValidationError } from '@/db/types';
import { exerciseDraft, saveTestRoutine, seededDb } from '@/testing/routineFixtures';
import { startTestWorkout, withSecondWorkoutOn } from '@/testing/workoutFixtures';

import {
  ensurePlanningSince,
  getCalendarDays,
  getNextPlannedDates,
  getPlannedToday,
  getTodayPlan,
  recordMissedDays,
  registerAbsence,
  undoAbsence,
} from './planning';
import { getRoutineDraftAt, savePlaceVariation } from './placeRoutines';
import { createPlace, setWorkoutPlace } from './places';
import { archiveRoutine } from './routines';
import { nextVariationIndex } from './workouts';

// 2026-11-30 is a Monday: 11-30 Mon, 12-01 Tue, 12-02 Wed, 12-03 Thu, 12-04 Fri, 12-05 Sat,
// 12-06 Sun. "Ficha A" (the fixture) rests 3 days and has the variations A1 (4 exercises) and A2.

const HOUR = 60 * 60 * 1000;

function atDay(iso: string, hour = 18): number {
  const [year, month, day] = iso.split('-').map(Number);
  return new Date(year ?? 0, (month ?? 1) - 1, day ?? 1, hour, 0).getTime();
}

/** A workout that started on `iso`, in progress unless `status` says otherwise. */
function workoutOn(
  db: Db,
  routineId: string,
  iso: string,
  opts: {
    hour?: number;
    variationIndex?: number;
    status?: 'completed' | 'incomplete' | 'in_progress';
  } = {},
): string {
  const now = atDay(iso, opts.hour);
  const id = startTestWorkout(db, { routineId, variationIndex: opts.variationIndex, now });
  const status = opts.status ?? 'completed';
  if (status !== 'in_progress') {
    db.update(workouts)
      .set({ status, endedAt: now + HOUR })
      .where(eq(workouts.id, id))
      .run();
  }
  return id;
}

function fixedWeekday(db: Db, name: string, weekday: number): string {
  return saveTestRoutine(db, {
    name,
    recurrence: { type: 'weekdays', weekdays: [weekday] },
    startDate: '2026-10-01',
  });
}

describe('ensurePlanningSince', () => {
  it('stores the first day of planning once', () => {
    const db = seededDb();

    expect(ensurePlanningSince(db, '2026-12-01')).toBe('2026-12-01');
    expect(ensurePlanningSince(db, '2026-12-08')).toBe('2026-12-01');
  });
});

describe('recordMissedDays', () => {
  it('records nothing as missed before planning started', () => {
    const db = seededDb();
    // Due since 11-23, but this is the first time the app opens.
    saveTestRoutine(db, { startDate: '2026-11-23' });

    expect(recordMissedDays(db, '2026-12-01')).toBe(0);
    expect(db.select().from(absences).all()).toEqual([]);
    expect(
      getCalendarDays(db, '2026-11-23', '2026-11-30', '2026-12-01').flatMap((d) => d.entries),
    ).toEqual([]);
  });

  it('records one automatic absence per missed planned day, and nothing the second time', () => {
    const db = seededDb();
    const routineId = saveTestRoutine(db);
    ensurePlanningSince(db, '2026-11-30');

    expect(recordMissedDays(db, '2026-12-02')).toBe(2);
    const rows = db.select().from(absences).all();
    expect(rows.map((row) => [row.date, row.routineId, row.automatic, row.dismissedAt])).toEqual([
      ['2026-11-30', routineId, true, null],
      ['2026-12-01', routineId, true, null],
    ]);

    expect(recordMissedDays(db, '2026-12-02')).toBe(0);
    expect(db.select().from(absences).all()).toHaveLength(2);
  });

  it('does not bring back an absence that was undone', () => {
    const db = seededDb();
    saveTestRoutine(db);
    ensurePlanningSince(db, '2026-11-30');
    recordMissedDays(db, '2026-12-02');

    undoAbsence(db, '2026-12-01');

    expect(recordMissedDays(db, '2026-12-02')).toBe(0);
    const rows = db.select().from(absences).all();
    expect(rows).toHaveLength(2);
    expect(rows.find((row) => row.date === '2026-12-01')?.dismissedAt).not.toBeNull();
    const days = getCalendarDays(db, '2026-11-30', '2026-12-01', '2026-12-02');
    expect(days.map((day) => [day.date, day.entries.map((entry) => entry.kind)])).toEqual([
      ['2026-11-30', ['absence']],
      ['2026-12-01', []],
    ]);
  });

  describe('after five weeks without opening the app', () => {
    // Routines A to F on Monday to Saturday; no workout since planning started 35 days ago.
    function sixDaysAWeek(today: string) {
      const db = seededDb();
      ['A', 'B', 'C', 'D', 'E', 'F'].forEach((letter, index) =>
        fixedWeekday(db, `Ficha ${letter}`, index + 1),
      );
      ensurePlanningSince(db, addDays(today, -35));
      return db;
    }

    /** The planned letter of each day, `-` for a day without one, `x` for an absence. */
    function letters(db: Db, from: string, to: string, today: string): string {
      return getCalendarDays(db, from, to, today)
        .map((day) => {
          const [entry] = day.entries;
          if (!entry) return '-';
          return entry.kind === 'absence' ? 'x' : entry.letter;
        })
        .join('');
    }

    it('shows each routine once, on its own day, when today is a Monday', () => {
      const today = '2026-12-28';
      const db = sixDaysAWeek(today);

      // Every one of the 35 days went by without a record: one automatic absence each.
      expect(recordMissedDays(db, today)).toBe(35);
      expect(recordMissedDays(db, today)).toBe(0);

      expect(letters(db, '2026-12-28', '2027-01-03', today)).toBe('ABCDEF-');
      expect(letters(db, '2027-01-04', '2027-01-04', today)).toBe('A');
    });

    it('delays only this week when today is a Wednesday', () => {
      const today = '2026-12-30';
      const db = sixDaysAWeek(today);

      expect(recordMissedDays(db, today)).toBe(35);
      expect(recordMissedDays(db, today)).toBe(0);

      // Monday and Tuesday of this week are absences; Wed to Sun are A to E, next Monday is F.
      expect(letters(db, '2026-12-28', '2027-01-03', today)).toBe('xxABCDE');
      expect(letters(db, '2027-01-04', '2027-01-11', today)).toBe('FABCDEFA');
    });
  });
});

describe('registerAbsence', () => {
  it('registers an absence for today and refuses a day with a workout or a future day', () => {
    const db = seededDb();
    const routineId = saveTestRoutine(db);
    workoutOn(db, routineId, '2026-11-30');

    registerAbsence(db, '2026-12-01', routineId, '2026-12-01');

    const row = db.select().from(absences).get();
    expect(row).toMatchObject({
      date: '2026-12-01',
      routineId,
      automatic: false,
      dismissedAt: null,
    });
    const [today] = getCalendarDays(db, '2026-12-01', '2026-12-01', '2026-12-01');
    expect(today?.entries).toEqual([
      {
        kind: 'absence',
        routineId,
        title: 'Ficha A, variação A2',
        titleParts: { name: 'Ficha A', variation: 'A2' },
        letter: 'A',
      },
    ]);

    expect(() => registerAbsence(db, '2026-11-30', routineId, '2026-12-01')).toThrow(
      new ValidationError('date', 'Já existe um treino neste dia.'),
    );
    expect(() => registerAbsence(db, '2026-12-02', routineId, '2026-12-01')).toThrow(
      ValidationError,
    );
    expect(db.select().from(absences).all()).toHaveLength(1);
  });

  it('refuses a day with a workout in progress', () => {
    const db = seededDb();
    const routineId = saveTestRoutine(db);
    workoutOn(db, routineId, '2026-12-01', { status: 'in_progress' });

    expect(() => registerAbsence(db, '2026-12-01', routineId, '2026-12-01')).toThrow(
      'Já existe um treino neste dia.',
    );
  });

  it('refuses a routine that is archived', () => {
    const db = seededDb();
    const routineId = saveTestRoutine(db);
    archiveRoutine(db, routineId);

    expect(() => registerAbsence(db, '2026-12-01', routineId, '2026-12-01')).toThrow(
      ValidationError,
    );
  });

  it('reactivates an undone absence when it is registered again', () => {
    const db = seededDb();
    const routineA = saveTestRoutine(db);
    const routineB = saveTestRoutine(db, { name: 'Ficha B' });

    registerAbsence(db, '2026-12-01', routineA, '2026-12-01');
    undoAbsence(db, '2026-12-01');
    expect(getCalendarDays(db, '2026-12-01', '2026-12-01', '2026-12-02')[0]?.entries).toEqual([]);

    registerAbsence(db, '2026-12-01', routineB, '2026-12-02');

    const rows = db.select().from(absences).all();
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({
      date: '2026-12-01',
      routineId: routineB,
      automatic: false,
      dismissedAt: null,
    });
    expect(getCalendarDays(db, '2026-12-01', '2026-12-01', '2026-12-02')[0]?.entries).toMatchObject(
      [{ kind: 'absence', routineId: routineB, letter: 'B' }],
    );
  });
});

describe('getCalendarDays', () => {
  it('shows past days with facts only, and the projection from today on', () => {
    const db = seededDb();
    const routineId = saveTestRoutine(db, { startDate: '2026-11-23' });
    const workoutId = workoutOn(db, routineId, '2026-11-24');

    const days = getCalendarDays(db, '2026-11-23', '2026-12-06', '2026-12-01');

    expect(days.map((day) => day.date)).toEqual([
      '2026-11-23',
      '2026-11-24',
      '2026-11-25',
      '2026-11-26',
      '2026-11-27',
      '2026-11-28',
      '2026-11-29',
      '2026-11-30',
      '2026-12-01',
      '2026-12-02',
      '2026-12-03',
      '2026-12-04',
      '2026-12-05',
      '2026-12-06',
    ]);
    const summary = days
      .filter((day) => day.entries.length > 0)
      .map((day) => [
        day.date,
        day.entries.map((entry) => [
          entry.kind,
          entry.kind === 'workout' ? entry.workoutId : entry.title,
        ]),
      ]);
    // The routine was due on the days in between, but they are past and have no record.
    expect(summary).toEqual([
      ['2026-11-24', [['workout', workoutId]]],
      ['2026-12-01', [['planned', 'Ficha A, variação A2']]],
      ['2026-12-05', [['planned', 'Ficha A, variação A1']]],
    ]);
  });

  it('gives the place of the workouts of a calendar day', () => {
    const db = seededDb();
    const routineId = saveTestRoutine(db);
    const place = createPlace(db, 'Smart Fit Centro');
    const placed = workoutOn(db, routineId, '2026-11-24');
    const unplaced = workoutOn(db, routineId, '2026-11-25');
    setWorkoutPlace(db, placed, place.id);

    const days = getCalendarDays(db, '2026-11-24', '2026-11-25', '2026-12-01');

    const placeOf = (index: number) => {
      const entry = days[index]?.entries[0];
      return entry?.kind === 'workout' ? [entry.workoutId, entry.placeName] : null;
    };
    expect(placeOf(0)).toEqual([placed, 'Smart Fit Centro']);
    expect(placeOf(1)).toEqual([unplaced, null]);
  });

  it('shows the workout, not the absence, on a day that has both', () => {
    const db = seededDb();
    const routineId = saveTestRoutine(db);
    registerAbsence(db, '2026-11-30', routineId, '2026-12-01');
    const workoutId = workoutOn(db, routineId, '2026-11-30');

    const [day] = getCalendarDays(db, '2026-11-30', '2026-11-30', '2026-12-01');

    expect(day?.entries).toHaveLength(1);
    expect(day?.entries[0]).toMatchObject({ kind: 'workout', workoutId, letter: 'A' });
  });

  it('shows two workouts on the same day, in the order they started', () => {
    const db = seededDb();
    const routineId = saveTestRoutine(db);
    const evening = workoutOn(db, routineId, '2026-11-30', { hour: 19, variationIndex: 1 });
    // Older data: a version that allowed two workouts on a day.
    const morning = withSecondWorkoutOn(db, '2026-11-30', () =>
      workoutOn(db, routineId, '2026-11-30', { hour: 7 }),
    );

    const [day] = getCalendarDays(db, '2026-11-30', '2026-11-30', '2026-12-01');

    expect(day?.entries.map((entry) => entry.kind === 'workout' && entry.workoutId)).toEqual([
      morning,
      evening,
    ]);
  });

  it('describes a workout with its status, times and estimate', () => {
    const db = seededDb();
    const routineId = saveTestRoutine(db);
    const id = workoutOn(db, routineId, '2026-11-30', { status: 'incomplete' });
    db.update(workouts)
      .set({ timesKnown: false, elapsedMs: 1_800_000 })
      .where(eq(workouts.id, id))
      .run();

    const [day] = getCalendarDays(db, '2026-11-30', '2026-11-30', '2026-12-01');

    expect(day?.entries).toEqual([
      {
        kind: 'workout',
        workoutId: id,
        title: 'Ficha A, variação A1',
        titleParts: { name: 'Ficha A', variation: 'A1' },
        letter: 'A',
        status: 'incomplete',
        timesKnown: false,
        startedAt: atDay('2026-11-30'),
        endedAt: atDay('2026-11-30') + HOUR,
        durationMs: 1_800_000,
        estimatedSeconds: 12 * 60 + 11 * 60,
        placeName: null,
      },
    ]);
  });

  it('leaves archived routines out of the plan and counts a workout in progress as done', () => {
    const db = seededDb();
    const routineId = saveTestRoutine(db);
    const archivedId = saveTestRoutine(db, { name: 'Ficha B' });
    archiveRoutine(db, archivedId);
    workoutOn(db, routineId, '2026-12-01', { status: 'in_progress' });

    const days = getCalendarDays(db, '2026-12-01', '2026-12-06', '2026-12-01');

    expect(
      days.flatMap((day) => day.entries.map((entry) => [day.date, entry.kind, entry.letter])),
    ).toEqual([
      ['2026-12-01', 'workout', 'A'],
      // Rested 3 days after the workout in progress; nothing planned for Ficha B (archived).
      ['2026-12-05', 'planned', 'A'],
    ]);
  });

  it('projects at most 400 days after today', () => {
    const db = seededDb();
    saveTestRoutine(db, { recurrence: { type: 'rest_days', restDays: 0 } });
    const today = '2026-12-01';

    const days = getCalendarDays(db, addDays(today, 399), addDays(today, 402), today);

    expect(days.map((day) => day.entries.length)).toEqual([1, 1, 0, 0]);
  });

  it('shows the absence of an archived routine', () => {
    const db = seededDb();
    const routineId = saveTestRoutine(db);
    registerAbsence(db, '2026-11-30', routineId, '2026-12-01');
    archiveRoutine(db, routineId);

    const [day] = getCalendarDays(db, '2026-11-30', '2026-11-30', '2026-12-01');

    expect(day?.entries).toEqual([
      {
        kind: 'absence',
        routineId,
        title: 'Ficha A, variação A1',
        titleParts: { name: 'Ficha A', variation: 'A1' },
        letter: 'A',
      },
    ]);
  });
});

describe('planned entries', () => {
  it('gives the title, letter, groups and estimate of a planned day', () => {
    const db = seededDb();
    const routineId = saveTestRoutine(db);

    expect(getPlannedToday(db, '2026-12-01')).toEqual({
      kind: 'planned',
      routineId,
      variationIndex: 0,
      title: 'Ficha A, variação A1',
      titleParts: { name: 'Ficha A', variation: 'A1' },
      letter: 'A',
      groups: ['Quadríceps', 'Costas', 'Bíceps'],
      exerciseCount: 4,
      // 4 exercises of 3 sets: 12 sets of 60 s with 60 s of rest between them.
      estimatedSeconds: 12 * 60 + 11 * 60,
    });
  });

  it('uses the default rest time from the settings when the routine has none', () => {
    const db = seededDb();
    saveTestRoutine(db, {
      restSeconds: null,
      variations: [{ exercises: [exerciseDraft(db, 'Agachamento livre')] }],
    });

    // 3 sets of 60 s and the default rest of 120 s between them.
    expect(getPlannedToday(db, '2026-12-01')).toMatchObject({
      title: 'Ficha A',
      titleParts: { name: 'Ficha A', variation: null },
      estimatedSeconds: 3 * 60 + 2 * 120,
    });
  });

  it('tells what is planned today, or nothing after a workout or an absence today', () => {
    const db = seededDb();
    const routineId = saveTestRoutine(db);
    const other = saveTestRoutine(db, { name: 'Ficha B', startDate: '2026-12-10' });

    expect(getPlannedToday(db, '2026-12-01')?.routineId).toBe(routineId);
    // Nothing is due on a day before every routine starts.
    expect(getPlannedToday(db, '2026-11-29')).toBeNull();

    workoutOn(db, routineId, '2026-12-01');
    expect(getPlannedToday(db, '2026-12-01')).toBeNull();

    registerAbsence(db, '2026-12-05', other, '2026-12-05');
    expect(getPlannedToday(db, '2026-12-05')).toBeNull();
  });

  it('tells the next planned day of each routine', () => {
    const db = seededDb();
    const routineA = saveTestRoutine(db);
    const routineB = saveTestRoutine(db, { name: 'Ficha B' });
    const routineC = saveTestRoutine(db, { name: 'Ficha C', startDate: '2027-06-01' });
    workoutOn(db, routineA, '2026-12-01');

    const next = getNextPlannedDates(db, '2026-12-01');

    // Today has A's workout, so B (due since the 30th) is planned tomorrow; A rests until 12-05.
    expect(next[routineB]).toBe('2026-12-02');
    expect(next[routineA]).toBe('2026-12-05');
    expect(next).not.toHaveProperty(routineC);
  });
});

describe('getTodayPlan', () => {
  function weekDb(): { db: Db; a: string } {
    const db = seededDb();
    const a = fixedWeekday(db, 'Ficha A', 1);
    fixedWeekday(db, 'Ficha B', 3);
    fixedWeekday(db, 'Ficha C', 5);
    return { db, a };
  }

  /** What the three separate reads give for the day. */
  function separately(db: Db, today: string) {
    const [first] = getCalendarDays(db, today, today, today)[0]?.entries ?? [];
    return {
      planned: getPlannedToday(db, today),
      absenceToday: first?.kind === 'absence' ? first : null,
      nextDates: getNextPlannedDates(db, today),
    };
  }

  it('gives what the separate reads give, on a planned day and on a rest day', () => {
    const { db } = weekDb();

    expect(getTodayPlan(db, '2026-11-30')).toEqual(separately(db, '2026-11-30'));
    expect(getTodayPlan(db, '2026-11-30').planned).not.toBeNull();

    const rest = seededDb();
    fixedWeekday(rest, 'Ficha B', 3);
    const restDay = getTodayPlan(rest, '2026-12-01');
    expect(restDay).toEqual(separately(rest, '2026-12-01'));
    expect(restDay.planned).toBeNull();
    expect(restDay.nextDates).not.toEqual({});
  });

  it('gives what the separate reads give with an absence today, and with a workout over it', () => {
    const { db, a } = weekDb();
    registerAbsence(db, '2026-11-30', a, '2026-11-30');

    const absent = getTodayPlan(db, '2026-11-30');
    expect(absent).toEqual(separately(db, '2026-11-30'));
    expect(absent.planned).toBeNull();
    expect(absent.absenceToday).toMatchObject({ kind: 'absence', routineId: a });

    workoutOn(db, a, '2026-11-30');
    const worked = getTodayPlan(db, '2026-11-30');
    expect(worked).toEqual(separately(db, '2026-11-30'));
    expect(worked.planned).toBeNull();
    expect(worked.absenceToday).toBeNull();
  });

  it('builds the plan once', () => {
    const { db } = weekDb();
    const build = jest.spyOn(plan, 'buildPlan');

    getTodayPlan(db, '2026-11-30');

    expect(build).toHaveBeenCalledTimes(1);
    build.mockRestore();
  });
});

describe('the variation of a planned day', () => {
  it('is the one the review screen opens', () => {
    const db = seededDb();
    const routineId = saveTestRoutine(db);

    workoutOn(db, routineId, '2026-11-30', { variationIndex: 0 });
    expect(getPlannedToday(db, '2026-12-04')?.variationIndex).toBe(
      nextVariationIndex(db, routineId, 2),
    );

    workoutOn(db, routineId, '2026-12-04', { variationIndex: 1, status: 'incomplete' });
    expect(getPlannedToday(db, '2026-12-08')?.variationIndex).toBe(
      nextVariationIndex(db, routineId, 2),
    );
  });

  it('counts a workout in progress, which nextVariationIndex does not', () => {
    const db = seededDb();
    const routineId = saveTestRoutine(db);

    // The planner assumes the workout in progress will be finished, so the next planned
    // workout already alternates from it; the review screen cannot open while one is running.
    workoutOn(db, routineId, '2026-12-01', { variationIndex: 0, status: 'in_progress' });

    expect(getPlannedToday(db, '2026-12-05')?.variationIndex).toBe(1);
    expect(nextVariationIndex(db, routineId, 2)).toBe(0);
  });
});

describe('planned entries at the last place', () => {
  /** Ficha A (A1 with four exercises) and a place whose A1 adds a chest exercise. */
  function withPlaceList(db: Db): { routineId: string; placeId: string } {
    const routineId = saveTestRoutine(db);
    const placeId = createPlace(db, 'Smart Fit Centro').id;
    const own = getRoutineDraftAt(db, routineId, null)?.draft.variations[0]?.exercises ?? [];
    savePlaceVariation(db, {
      routineId,
      placeId,
      variationIndex: 0,
      exercises: [...own, exerciseDraft(db, 'Supino reto com halteres')],
    });
    return { routineId, placeId };
  }

  /** The latest workout, of another routine so Ficha A's plan stays, at `placeId`. */
  function lastWorkoutAt(db: Db, placeId: string | null): void {
    const other = saveTestRoutine(db, { name: 'Ficha B', startDate: '2027-01-01' });
    setWorkoutPlace(db, workoutOn(db, other, '2026-11-29'), placeId);
  }

  it("counts today's planned workout from the list of the last place", () => {
    const db = seededDb();
    const { placeId } = withPlaceList(db);
    lastWorkoutAt(db, placeId);

    expect(getPlannedToday(db, '2026-12-01')).toMatchObject({
      groups: ['Quadríceps', 'Costas', 'Bíceps', 'Peito'],
      exerciseCount: 5,
      estimatedSeconds: 15 * 60 + 14 * 60,
    });
    expect(getTodayPlan(db, '2026-12-01').planned).toMatchObject({ exerciseCount: 5 });
  });

  it('keeps the routine list on a future day, and today when the last workout had no place', () => {
    const db = seededDb();
    const { placeId } = withPlaceList(db);
    lastWorkoutAt(db, placeId);

    const entries = getCalendarDays(db, '2026-12-01', '2026-12-10', '2026-12-01').flatMap((day) =>
      day.entries.map((entry) => [day.date, entry] as const),
    );
    const counts = entries.map(([date, entry]) => [
      date,
      entry.kind === 'planned' ? entry.exerciseCount : null,
    ]);
    expect(counts[0]).toEqual(['2026-12-01', 5]);
    expect(counts.slice(1).length).toBeGreaterThan(0);
    for (const [date, count] of counts.slice(1)) {
      if (date !== '2026-12-01' && count !== null) expect(count).not.toBe(5);
    }

    const noPlace = seededDb();
    withPlaceList(noPlace);
    lastWorkoutAt(noPlace, null);
    expect(getPlannedToday(noPlace, '2026-12-01')?.exerciseCount).toBe(4);
  });
});
