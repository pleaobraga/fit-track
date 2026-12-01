import { buildPlan } from './plan';
import type { AbsenceFact, DoneFact, PlanInput, PlanRoutine } from './types';

// 2026-11-30 is a Monday: 11-27 Fri, 11-28 Sat, 11-29 Sun, 11-30 Mon, 12-01 Tue, 12-02 Wed,
// 12-03 Thu, 12-04 Fri, 12-05 Sat, 12-06 Sun, 12-07 Mon, 12-08 Tue, 12-09 Wed.

function rest(id: string, restDays: number, startDate: string, variationCount = 1): PlanRoutine {
  return { id, recurrence: { type: 'rest_days', restDays }, startDate, variationCount };
}

function done(date: string, routineId: string, variationIndex = 0): DoneFact {
  return { date, routineId, variationIndex };
}

function absence(date: string, routineId: string): AbsenceFact {
  return { date, routineId };
}

function plan(overrides: Partial<PlanInput> & Pick<PlanInput, 'today' | 'until'>) {
  return buildPlan({
    routines: [],
    done: [],
    absences: [],
    dismissed: [],
    autoSince: overrides.today,
    ...overrides,
  });
}

/** The plan as `date routine` pairs, to compare whole projections at a glance. */
function summary(result: ReturnType<typeof buildPlan>): string[] {
  return result.planned.map((day) => `${day.date} ${day.routineId}`);
}

describe('buildPlan with routines resting a number of days', () => {
  it('alternates two routines with 3 rest days: A B — — A B — — A B', () => {
    const result = plan({
      routines: [rest('A', 3, '2026-11-30'), rest('B', 3, '2026-12-01')],
      today: '2026-11-30',
      until: '2026-12-09',
    });

    expect(summary(result)).toEqual([
      '2026-11-30 A',
      '2026-12-01 B',
      '2026-12-04 A',
      '2026-12-05 B',
      '2026-12-08 A',
      '2026-12-09 B',
    ]);
    expect(result.missed).toEqual([]);
  });

  it('moves everything one day after an absence, keeping the order', () => {
    const routines = [rest('A', 3, '2026-11-27'), rest('B', 3, '2026-11-28')];
    const expected = ['2026-11-28 A', '2026-11-29 B', '2026-12-02 A', '2026-12-03 B'];

    // The absence is today: nothing is planned today, the rest shifts.
    const onTheDay = plan({
      routines,
      absences: [absence('2026-11-27', 'A')],
      today: '2026-11-27',
      until: '2026-12-03',
    });
    expect(summary(onTheDay)).toEqual(expected);

    // The absence is yesterday: the projection from today is the same.
    const afterwards = plan({
      routines,
      absences: [absence('2026-11-27', 'A')],
      today: '2026-11-28',
      until: '2026-12-03',
    });
    expect(summary(afterwards)).toEqual(expected);
  });

  it('counts the rest from the day the workout was really done', () => {
    const result = plan({
      routines: [rest('A', 3, '2026-11-30')],
      done: [done('2026-12-02', 'A')],
      today: '2026-12-03',
      until: '2026-12-09',
    });

    expect(summary(result)).toEqual(['2026-12-06 A']);
  });

  it('keeps the routine that was left behind due for the next day', () => {
    const result = plan({
      routines: [rest('A', 3, '2026-11-30'), rest('B', 3, '2026-11-30')],
      done: [done('2026-11-30', 'B')],
      today: '2026-11-30',
      until: '2026-12-05',
    });

    expect(summary(result)).toEqual(['2026-12-01 A', '2026-12-04 B', '2026-12-05 A']);
  });

  it('plans nothing today once a workout was done today', () => {
    const result = plan({
      routines: [rest('A', 3, '2026-11-30')],
      done: [done('2026-11-30', 'A')],
      today: '2026-11-30',
      until: '2026-12-04',
    });

    expect(summary(result)).toEqual(['2026-12-04 A']);
  });

  it('plans nothing today when the workout done today is of a routine outside the plan', () => {
    const result = plan({
      routines: [rest('A', 3, '2026-11-30')],
      done: [done('2026-11-30', 'archived')],
      today: '2026-11-30',
      until: '2026-12-01',
    });

    expect(summary(result)).toEqual(['2026-12-01 A']);
  });

  it('plans nothing today once today has an absence', () => {
    const result = plan({
      routines: [rest('A', 3, '2026-11-30')],
      absences: [absence('2026-11-30', 'A')],
      today: '2026-11-30',
      until: '2026-12-02',
    });

    expect(summary(result)).toEqual(['2026-12-01 A']);
  });

  it('picks the routine due for longer, then the first in the list', () => {
    const dueForLonger = plan({
      routines: [rest('A', 3, '2026-12-01'), rest('B', 3, '2026-11-30')],
      today: '2026-12-01',
      until: '2026-12-02',
    });
    expect(summary(dueForLonger)).toEqual(['2026-12-01 B', '2026-12-02 A']);

    const tieAB = plan({
      routines: [rest('A', 3, '2026-12-01'), rest('B', 3, '2026-12-01')],
      today: '2026-12-01',
      until: '2026-12-02',
    });
    expect(summary(tieAB)).toEqual(['2026-12-01 A', '2026-12-02 B']);

    const tieBA = plan({
      routines: [rest('B', 3, '2026-12-01'), rest('A', 3, '2026-12-01')],
      today: '2026-12-01',
      until: '2026-12-02',
    });
    expect(summary(tieBA)).toEqual(['2026-12-01 B', '2026-12-02 A']);
  });

  it('plans nothing before the start date of a routine', () => {
    const result = plan({
      routines: [rest('A', 3, '2026-12-03')],
      today: '2026-11-30',
      until: '2026-12-04',
    });

    expect(summary(result)).toEqual(['2026-12-03 A']);
  });

  it('alternates variations along the projection', () => {
    const result = plan({
      routines: [rest('A', 1, '2026-11-20', 2)],
      done: [done('2026-11-27', 'A', 0)],
      today: '2026-11-30',
      until: '2026-12-04',
    });

    expect(result.planned).toEqual([
      { date: '2026-11-30', routineId: 'A', variationIndex: 1 },
      { date: '2026-12-02', routineId: 'A', variationIndex: 0 },
      { date: '2026-12-04', routineId: 'A', variationIndex: 1 },
    ]);
  });

  it('starts at the first variation when the routine was never done', () => {
    const result = plan({
      routines: [rest('A', 3, '2026-11-30', 3)],
      today: '2026-11-30',
      until: '2026-11-30',
    });

    expect(result.planned).toEqual([{ date: '2026-11-30', routineId: 'A', variationIndex: 0 }]);
  });

  it('lists past planned days without any record as missed, from autoSince on', () => {
    const result = plan({
      routines: [rest('A', 3, '2026-11-30')],
      today: '2026-12-03',
      until: '2026-12-03',
      autoSince: '2026-12-01',
    });

    expect(result.missed).toEqual([
      { date: '2026-12-01', routineId: 'A' },
      { date: '2026-12-02', routineId: 'A' },
    ]);
    // Absences do not move the due date, so A is still the plan for today.
    expect(summary(result)).toEqual(['2026-12-03 A']);
  });

  it('does not list a dismissed day, nor a day with a workout or an absence, as missed', () => {
    const input = {
      routines: [rest('A', 3, '2026-11-30')],
      absences: [absence('2026-12-01', 'A')],
      done: [done('2026-12-02', 'A')],
      today: '2026-12-04',
      until: '2026-12-04',
      autoSince: '2026-11-30',
    };

    const withDismissed = plan({ ...input, dismissed: ['2026-11-30'] });
    expect(withDismissed.missed).toEqual([]);

    // The same facts without the dismissal: Monday is the only missed day.
    const withoutDismissed = plan(input);
    expect(withoutDismissed.missed).toEqual([{ date: '2026-11-30', routineId: 'A' }]);
  });

  it('shows no planned day before today', () => {
    const result = plan({
      routines: [rest('A', 0, '2026-11-30')],
      today: '2026-12-03',
      until: '2026-12-04',
      autoSince: '2026-11-30',
    });

    expect(result.planned.every((day) => day.date >= '2026-12-03')).toBe(true);
    expect(result.missed.map((day) => day.date)).toEqual([
      '2026-11-30',
      '2026-12-01',
      '2026-12-02',
    ]);
  });

  it('counts two workouts on the same day, each for its routine', () => {
    const result = plan({
      routines: [rest('A', 3, '2026-11-30'), rest('B', 3, '2026-11-30')],
      done: [done('2026-11-30', 'A'), done('2026-11-30', 'B')],
      today: '2026-12-01',
      until: '2026-12-05',
    });

    expect(summary(result)).toEqual(['2026-12-04 A', '2026-12-05 B']);
  });

  it('counts a workout from before the simulated days', () => {
    const result = plan({
      routines: [rest('A', 3, '2026-01-01')],
      done: [done('2026-11-01', 'A')],
      today: '2026-11-30',
      until: '2026-12-01',
    });

    // Done long ago: due since 2026-11-05, so it is planned today.
    expect(summary(result)).toEqual(['2026-11-30 A']);
  });

  it('ignores routines on fixed weekdays', () => {
    const weekdays: PlanRoutine = {
      id: 'W',
      recurrence: { type: 'weekdays', weekdays: [1, 3, 5] },
      startDate: '2026-11-30',
      variationCount: 1,
    };
    const result = plan({
      routines: [weekdays, rest('A', 3, '2026-11-30')],
      today: '2026-11-30',
      until: '2026-12-04',
    });

    expect(summary(result)).toEqual(['2026-11-30 A', '2026-12-04 A']);
  });

  it('returns nothing with no routines', () => {
    expect(plan({ today: '2026-11-30', until: '2026-12-09' })).toEqual({
      planned: [],
      missed: [],
    });
  });
});
