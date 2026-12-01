import { buildPlan } from './plan';
import type { AbsenceFact, DoneFact, PlanInput, PlanRoutine } from './types';

// Weeks start on Monday. 2026-11-30 is a Monday: 11-30 Mon, 12-01 Tue, 12-02 Wed, 12-03 Thu,
// 12-04 Fri, 12-05 Sat, 12-06 Sun, 12-07 Mon, 12-08 Tue, 12-09 Wed, 12-10 Thu, 12-11 Fri,
// 12-12 Sat, 12-13 Sun, 12-14 Mon.

const MON = 1;
const TUE = 2;
const WED = 3;
const THU = 4;
const FRI = 5;
const SAT = 6;
const SUN = 7;

function fixed(id: string, weekdays: number[], startDate: string, variationCount = 1): PlanRoutine {
  return { id, recurrence: { type: 'weekdays', weekdays }, startDate, variationCount };
}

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

describe('buildPlan with routines on fixed weekdays', () => {
  const week = [fixed('A', [MON], '2026-11-30'), fixed('B', [WED], '2026-11-30')];
  const abc = [
    fixed('A', [MON], '2026-11-30'),
    fixed('B', [WED], '2026-11-30'),
    fixed('C', [FRI], '2026-11-30'),
  ];

  it('plans each routine on its marked days when nothing is missed', () => {
    const result = plan({ routines: abc, today: '2026-11-30', until: '2026-12-07' });

    expect(summary(result)).toEqual([
      '2026-11-30 A',
      '2026-12-02 B',
      '2026-12-04 C',
      '2026-12-07 A',
    ]);
    expect(result.missed).toEqual([]);
  });

  it('plans a routine with several marked days on each of them', () => {
    const result = plan({
      routines: [fixed('A', [MON, THU], '2026-11-30')],
      today: '2026-11-30',
      until: '2026-12-08',
    });

    expect(summary(result)).toEqual(['2026-11-30 A', '2026-12-03 A', '2026-12-07 A']);
  });

  it('shifts the whole week one day after an absence, keeping the gaps', () => {
    const input = {
      routines: abc,
      absences: [absence('2026-11-30', 'A')],
      until: '2026-12-07',
    };
    // As planned, before the absence: Mon A, Wed B, Fri C, Mon A.
    expect(summary(plan({ ...input, absences: [], today: '2026-11-30' }))).toEqual([
      '2026-11-30 A',
      '2026-12-02 B',
      '2026-12-04 C',
      '2026-12-07 A',
    ]);

    // The absence is today, or yesterday: the projection is the same.
    const expected = ['2026-12-01 A', '2026-12-03 B', '2026-12-05 C', '2026-12-07 A'];
    expect(summary(plan({ ...input, today: '2026-11-30' }))).toEqual(expected);
    expect(summary(plan({ ...input, today: '2026-12-01' }))).toEqual(expected);
  });

  it('carries what did not fit into the next week, which starts late', () => {
    const routines = ['A', 'B', 'C', 'D', 'E', 'F'].map((id, index) =>
      fixed(id, [index + 1], '2026-11-30'),
    );
    // Monday's planned workout was A; after that absence, Tuesday's was A again.
    const absences = [absence('2026-11-30', 'A'), absence('2026-12-01', 'A')];
    const input = { routines, absences, today: '2026-12-02', until: '2026-12-14' };

    // Mon and Tue are lost; the week is A..F from Wed, F spills into Monday, and the week
    // after starts one day late (one workout was left over), then returns to its own days.
    expect(summary(plan(input))).toEqual([
      '2026-12-02 A',
      '2026-12-03 B',
      '2026-12-04 C',
      '2026-12-05 D',
      '2026-12-06 E',
      '2026-12-07 F',
      '2026-12-08 A',
      '2026-12-09 B',
      '2026-12-10 C',
      '2026-12-11 D',
      '2026-12-12 E',
      '2026-12-13 F',
      '2026-12-14 A',
    ]);
  });

  it('returns to the marked days on the first Monday with nothing left over', () => {
    const result = plan({
      routines: [fixed('A', [MON, WED, FRI], '2026-11-30')],
      absences: [absence('2026-11-30', 'A')],
      today: '2026-12-01',
      until: '2026-12-16',
    });

    // The first week is one day late (Tue, Thu, Sat); the delay then goes back to zero.
    expect(summary(result)).toEqual([
      '2026-12-01 A',
      '2026-12-03 A',
      '2026-12-05 A',
      '2026-12-07 A',
      '2026-12-09 A',
      '2026-12-11 A',
      '2026-12-14 A',
      '2026-12-16 A',
    ]);
  });

  it('keeps one pending occurrence per routine after weeks without training', () => {
    const routines = ['A', 'B', 'C', 'D', 'E', 'F'].map((id, index) =>
      fixed(id, [index + 1], '2026-11-30'),
    );
    // Four weeks without any fact, and the app was only opened today (a Monday).
    const result = plan({ routines, today: '2026-12-28', until: '2027-01-03' });

    expect(summary(result)).toEqual([
      '2026-12-28 A',
      '2026-12-29 B',
      '2026-12-30 C',
      '2026-12-31 D',
      '2027-01-01 E',
      '2027-01-02 F',
    ]);
    expect(result.missed).toEqual([]);
  });

  describe('after weeks without any workout', () => {
    const sixDays = ['A', 'B', 'C', 'D', 'E', 'F'].map((id, index) =>
      fixed(id, [index + 1], '2026-10-01'),
    );

    it('starts a Monday on its marked days: nothing is carried over', () => {
      // Five weeks without any fact; every day since 11-23 (a Monday) was missed.
      const result = plan({
        routines: sixDays,
        today: '2026-12-28',
        until: '2027-01-05',
        autoSince: '2026-11-23',
      });

      expect(summary(result)).toEqual([
        '2026-12-28 A',
        '2026-12-29 B',
        '2026-12-30 C',
        '2026-12-31 D',
        '2027-01-01 E',
        '2027-01-02 F',
        '2027-01-04 A',
        '2027-01-05 B',
      ]);
      expect(result.missed).toHaveLength(35);
    });

    it('delays only the current week when today is a Wednesday, like the spec example', () => {
      // 12-28 and 12-29 (Mon, Tue) are this week's automatic misses: the delay is 2. The week
      // before had no workout at all, so it leaves nothing behind. This week's F spills to
      // Monday, and the Monday after that, with nothing left over, is back on its own day.
      const result = plan({
        routines: sixDays,
        today: '2026-12-30',
        until: '2027-01-11',
        autoSince: '2026-11-25',
      });

      expect(summary(result)).toEqual([
        '2026-12-30 A',
        '2026-12-31 B',
        '2027-01-01 C',
        '2027-01-02 D',
        '2027-01-03 E',
        '2027-01-04 F',
        '2027-01-05 A',
        '2027-01-06 B',
        '2027-01-07 C',
        '2027-01-08 D',
        '2027-01-09 E',
        '2027-01-10 F',
        '2027-01-11 A',
      ]);
      expect(result.missed).toHaveLength(35);
    });
  });

  it('carries the leftovers of a week that had workouts', () => {
    const routines = ['A', 'B', 'C', 'D', 'E', 'F'].map((id, index) =>
      fixed(id, [index + 1], '2026-11-30'),
    );
    // The spec example, as facts: Mon and Tue missed, A..E done Wed to Sun.
    const result = plan({
      routines,
      absences: [absence('2026-11-30', 'A'), absence('2026-12-01', 'A')],
      done: [
        done('2026-12-02', 'A'),
        done('2026-12-03', 'B'),
        done('2026-12-04', 'C'),
        done('2026-12-05', 'D'),
        done('2026-12-06', 'E'),
      ],
      autoSince: '2026-11-30',
      today: '2026-12-07',
      until: '2026-12-14',
    });

    expect(summary(result)).toEqual([
      '2026-12-07 F',
      '2026-12-08 A',
      '2026-12-09 B',
      '2026-12-10 C',
      '2026-12-11 D',
      '2026-12-12 E',
      '2026-12-13 F',
      '2026-12-14 A',
    ]);
    expect(result.missed).toEqual([]);
  });

  it('carries at most one pending occurrence per routine into the next week', () => {
    // A on Mon and Tue, B on Sat. Week of 11-30: only B was trained (Sat); both occurrences of
    // A were left pending, and the week had a workout, so the oldest of A is carried alone.
    // 12-06 is dismissed so that the left-behind days add no delay. The new week has delay 1:
    // A (leftover, due 11-30) Mon, then A's own Monday occurrence (due Tue) and Tuesday one
    // (due Wed). Without the drop there would be a fourth A on Thursday. B, marked on Saturday,
    // also carries the delay of 1 and falls on Sunday.
    const result = plan({
      routines: [fixed('A', [MON, TUE], '2026-11-30'), fixed('B', [SAT], '2026-11-30')],
      done: [done('2026-12-05', 'B')],
      dismissed: ['2026-12-06'],
      autoSince: '2026-12-06',
      today: '2026-12-07',
      until: '2026-12-15',
    });

    expect(summary(result)).toEqual([
      '2026-12-07 A',
      '2026-12-08 A',
      '2026-12-09 A',
      '2026-12-13 B',
      '2026-12-14 A',
      '2026-12-15 A',
    ]);
  });

  describe('leftovers come first in the next week', () => {
    it('puts a Sunday occurrence carried with a big delay on Monday, before the week itself', () => {
      // A on Sunday, B on Monday. B was missed Monday to Friday (delay 5) and done on
      // Saturday, so A, born on Sunday, falls due on Friday of the next week: a leftover.
      // The new week has delay 1: the leftover takes Monday, B (due Tuesday) follows.
      const result = plan({
        routines: [fixed('A', [SUN], '2026-11-30'), fixed('B', [MON], '2026-11-30')],
        absences: ['2026-11-30', '2026-12-01', '2026-12-02', '2026-12-03', '2026-12-04'].map(
          (date) => absence(date, 'B'),
        ),
        done: [done('2026-12-05', 'B')],
        autoSince: '2026-11-30',
        today: '2026-12-07',
        until: '2026-12-09',
      });

      expect(summary(result)).toEqual(['2026-12-07 A', '2026-12-08 B']);
    });

    it('puts a Sunday occurrence of another routine on Monday, and A two days later', () => {
      // A on Tuesday, B on Sunday. A was missed Tuesday to Friday (delay 4) and done on
      // Saturday; B, born on Sunday, falls due on Thursday of the next week: a leftover.
      // Delay 1 next week: B on Monday, then A (born Tuesday, due Wednesday).
      const result = plan({
        routines: [fixed('A', [TUE], '2026-11-30'), fixed('B', [SUN], '2026-11-30')],
        absences: ['2026-12-01', '2026-12-02', '2026-12-03', '2026-12-04'].map((date) =>
          absence(date, 'A'),
        ),
        done: [done('2026-12-05', 'A')],
        autoSince: '2026-11-30',
        today: '2026-12-07',
        until: '2026-12-09',
      });

      expect(summary(result)).toEqual(['2026-12-07 B', '2026-12-09 A']);
    });

    it('serves several leftovers in the order they fell due, not in the order of the list', () => {
      // P on Friday, Q on Thursday, S on Wednesday (done). Thursday to Sunday went by with
      // nothing done and the missed days dismissed, so Q (due Thu) and P (due Fri) are both
      // left over, and both are due before Monday: they take Monday and Tuesday in the order
      // they fell due, Q then P, although P comes first in the list. The delay is 2, so the
      // week's own S (Wednesday) is due on Friday.
      const result = plan({
        routines: [
          fixed('P', [FRI], '2026-11-30'),
          fixed('Q', [THU], '2026-11-30'),
          fixed('S', [WED], '2026-11-30'),
        ],
        done: [done('2026-12-02', 'S')],
        dismissed: ['2026-12-03', '2026-12-04', '2026-12-05', '2026-12-06'],
        autoSince: '2026-11-30',
        today: '2026-12-07',
        until: '2026-12-11',
      });

      expect(summary(result)).toEqual(['2026-12-07 Q', '2026-12-08 P', '2026-12-11 S']);
    });
  });

  describe('leftovers that fall due after Monday', () => {
    it('keep the order in which they fell due, not the order of the list', () => {
      // P on Sunday, Q on Saturday, R on Monday. R was missed on Monday and Tuesday (delay 2)
      // and done on Wednesday. Q (born Saturday) falls due on Monday 12-07 and P (born Sunday)
      // on Tuesday 12-08: both are left over, and both are brought forward to Monday. They take
      // Monday and Tuesday as Q then P (the order they fell due), although P is first in the list.
      // The delay is 2, so R's own Monday occurrence is due on Wednesday.
      const result = plan({
        routines: [
          fixed('P', [SUN], '2026-11-30'),
          fixed('Q', [SAT], '2026-11-30'),
          fixed('R', [MON], '2026-11-30'),
        ],
        absences: [absence('2026-11-30', 'R'), absence('2026-12-01', 'R')],
        done: [done('2026-12-02', 'R')],
        autoSince: '2026-11-30',
        today: '2026-12-07',
        until: '2026-12-09',
      });

      expect(summary(result)).toEqual(['2026-12-07 Q', '2026-12-08 P', '2026-12-09 R']);
    });
  });

  it('keeps every marked day of a routine, shifted together by the delay', () => {
    // A on Mon, Wed and Fri; missed Monday and Tuesday: Wed, Fri and Sun, then back on track.
    const result = plan({
      routines: [fixed('A', [MON, WED, FRI], '2026-11-30')],
      absences: [absence('2026-11-30', 'A'), absence('2026-12-01', 'A')],
      today: '2026-12-02',
      until: '2026-12-11',
    });

    expect(summary(result)).toEqual([
      '2026-12-02 A',
      '2026-12-04 A',
      '2026-12-06 A',
      '2026-12-07 A',
      '2026-12-09 A',
      '2026-12-11 A',
    ]);
  });

  it('shifts two routines with two marked days each, and carries what spills over', () => {
    // A on Mon and Thu, B on Tue and Fri; absences on Mon, Tue and Wed, today Thursday.
    // Mon: A due Mon, absence: delay 1. Tue: B (Tue) is born due Wed; A (due Tue) is the day's
    // candidate and is missed: delay 2. Wed: A due Wed, missed: delay 3, so A is due Thu and
    // B (Tue's) Fri. Thu: A (Thu) is born due Sun; A (Mon's) is planned. Fri: B (Fri) is born
    // due Mon; B (Tue's) is planned. Sat: nothing is due. Sun: A (Thu's). B's Friday
    // occurrence is left over, and the week had workouts: next week has delay 1. Mon: the
    // leftover B. Tue: A (Mon's, due Tue). Wed: B (Tue's, due Wed). Thu: A (Thu) is born due
    // Fri, so Thu is empty. Fri: A. Sat: B (Fri's, due Sat). Nothing is left over: the week
    // after that is back on the marked days.
    const result = plan({
      routines: [fixed('A', [MON, THU], '2026-11-30'), fixed('B', [TUE, FRI], '2026-11-30')],
      absences: [
        absence('2026-11-30', 'A'),
        absence('2026-12-01', 'A'),
        absence('2026-12-02', 'A'),
      ],
      today: '2026-12-03',
      until: '2026-12-15',
    });

    expect(summary(result)).toEqual([
      '2026-12-03 A',
      '2026-12-04 B',
      '2026-12-06 A',
      '2026-12-07 B',
      '2026-12-08 A',
      '2026-12-09 B',
      '2026-12-11 A',
      '2026-12-12 B',
      '2026-12-14 A',
      '2026-12-15 B',
    ]);
  });

  it('does not add delay for an absence of a rest-based routine', () => {
    const result = plan({
      routines: [rest('R', 3, '2026-11-30'), fixed('A', [WED], '2026-11-30')],
      absences: [absence('2026-11-30', 'R')],
      today: '2026-12-01',
      until: '2026-12-05',
    });

    // R is planned again on Tuesday (the absence moves nothing but R itself), A keeps Wednesday,
    // and R rests 3 days after Tuesday.
    expect(summary(result)).toEqual(['2026-12-01 R', '2026-12-02 A', '2026-12-05 R']);
  });

  it('does not add delay for a missed day of a rest-based routine', () => {
    const result = plan({
      routines: [rest('R', 3, '2026-11-30'), fixed('A', [WED], '2026-11-30')],
      today: '2026-12-01',
      until: '2026-12-05',
      autoSince: '2026-11-30',
    });

    expect(result.missed).toEqual([{ date: '2026-11-30', routineId: 'R' }]);
    expect(summary(result)).toEqual(['2026-12-01 R', '2026-12-02 A', '2026-12-05 R']);
  });

  it('mixes fixed and rest-based routines by who is due for longer, then list order', () => {
    // Monday: A (due Mon) and R (due Mon) tie. Whoever is first in the list takes the day,
    // the other one takes the next.
    const tieAFirst = plan({
      routines: [fixed('A', [MON], '2026-11-30'), rest('R', 1, '2026-11-30')],
      today: '2026-11-30',
      until: '2026-12-03',
    });
    expect(summary(tieAFirst)).toEqual(['2026-11-30 A', '2026-12-01 R', '2026-12-03 R']);

    const tieRFirst = plan({
      routines: [rest('R', 1, '2026-11-30'), fixed('A', [MON], '2026-11-30')],
      today: '2026-11-30',
      until: '2026-12-03',
    });
    expect(summary(tieRFirst)).toEqual(['2026-11-30 R', '2026-12-01 A', '2026-12-02 R']);

    // R fell due on Tue 12-01 (done Fri 11-27 + 4 days), A falls due on Wed: R is first
    // whatever the order of the list, A is pending and goes next.
    const earlier = {
      done: [done('2026-11-27', 'R')],
      today: '2026-12-02',
      until: '2026-12-03',
    };
    const expectedEarlier = ['2026-12-02 R', '2026-12-03 A'];
    expect(
      summary(
        plan({
          ...earlier,
          routines: [fixed('A', [WED], '2026-11-30'), rest('R', 3, '2026-11-30')],
        }),
      ),
    ).toEqual(expectedEarlier);
    expect(
      summary(
        plan({
          ...earlier,
          routines: [rest('R', 3, '2026-11-30'), fixed('A', [WED], '2026-11-30')],
        }),
      ),
    ).toEqual(expectedEarlier);

    const dueForLonger = plan({
      routines: [rest('R', 3, '2026-11-30'), fixed('A', [WED], '2026-11-30')],
      done: [done('2026-11-28', 'R')],
      today: '2026-12-02',
      until: '2026-12-03',
    });
    // R falls due on Wed 12-02 (done Sat 11-28 + 4 days): a tie with A, R first in the list.
    expect(summary(dueForLonger)).toEqual(['2026-12-02 R', '2026-12-03 A']);
  });

  it('lets a fixed routine that is due for longer take the day of a rest-based one', () => {
    const result = plan({
      routines: [rest('R', 0, '2026-11-30'), fixed('A', [MON], '2026-11-30')],
      done: [done('2026-11-30', 'R')],
      today: '2026-12-02',
      until: '2026-12-03',
    });

    // A has been pending since Monday; R only fell due on Tuesday: A goes first.
    expect(summary(result)).toEqual(['2026-12-02 A', '2026-12-03 R']);
  });

  it('uses up the next occurrence of the week when a fixed routine is done early', () => {
    const result = plan({
      routines: [fixed('A', [THU], '2026-11-30')],
      done: [done('2026-12-01', 'A')],
      today: '2026-12-02',
      until: '2026-12-10',
    });

    // The Thursday of this week is used up; next week's Thursday is untouched.
    expect(summary(result)).toEqual(['2026-12-10 A']);
  });

  it('does not use up an occurrence of the next week', () => {
    const result = plan({
      routines: [fixed('A', [MON], '2026-11-30')],
      done: [done('2026-12-04', 'A')],
      today: '2026-12-05',
      until: '2026-12-08',
    });

    // Nothing is left in the week of 11-30 to use up (the Monday is already behind).
    expect(summary(result)).toEqual(['2026-12-07 A']);
  });

  it('takes off the pending occurrence when the routine is done late', () => {
    const result = plan({
      routines: [fixed('A', [MON], '2026-11-30'), fixed('B', [WED], '2026-11-30')],
      done: [done('2026-12-01', 'A')],
      today: '2026-12-02',
      until: '2026-12-07',
    });

    expect(summary(result)).toEqual(['2026-12-02 B', '2026-12-07 A']);
  });

  it('plans a fixed routine left behind for the next day without delaying the others', () => {
    const result = plan({
      routines: [
        fixed('A', [MON], '2026-11-30'),
        fixed('B', [WED], '2026-11-30'),
        rest('R', 3, '2026-11-30'),
      ],
      done: [done('2026-11-30', 'R')],
      today: '2026-11-30',
      until: '2026-12-03',
    });

    expect(summary(result)).toEqual(['2026-12-01 A', '2026-12-02 B']);
  });

  it('ignores marked days before the start date', () => {
    const result = plan({
      routines: [fixed('A', [MON, WED], '2026-12-02')],
      today: '2026-11-30',
      until: '2026-12-08',
    });

    expect(summary(result)).toEqual(['2026-12-02 A', '2026-12-07 A']);
  });

  it('handles a routine changed from rest days to fixed days', () => {
    // Done and missed while it was rest-based; now it is on Mon and Thu from 11-30.
    const result = plan({
      routines: [fixed('A', [MON, THU], '2026-11-30', 2)],
      done: [done('2026-11-12', 'A', 0), done('2026-11-26', 'A', 1)],
      absences: [absence('2026-11-27', 'A')],
      autoSince: '2026-11-09',
      today: '2026-11-30',
      until: '2026-12-07',
    });

    expect(result.planned).toEqual([
      { date: '2026-11-30', routineId: 'A', variationIndex: 0 },
      { date: '2026-12-03', routineId: 'A', variationIndex: 1 },
      { date: '2026-12-07', routineId: 'A', variationIndex: 0 },
    ]);
    expect(result.missed).toEqual([]);
  });

  it('gives a recorded absence of a routine that was not due no delay', () => {
    // The absence of the routine on a day with no pending occurrence moves nothing.
    const result = plan({
      routines: [fixed('A', [WED], '2026-11-30')],
      absences: [absence('2026-12-01', 'A')],
      today: '2026-12-02',
      until: '2026-12-02',
    });

    expect(summary(result)).toEqual(['2026-12-02 A']);
  });

  it('lists missed fixed days as absences and applies their delay to the following days', () => {
    const input = { routines: abc, autoSince: '2026-11-30', until: '2026-12-07' };

    const tuesday = plan({ ...input, today: '2026-12-01' });
    expect(tuesday.missed).toEqual([{ date: '2026-11-30', routineId: 'A' }]);
    expect(summary(tuesday)).toEqual([
      '2026-12-01 A',
      '2026-12-03 B',
      '2026-12-05 C',
      '2026-12-07 A',
    ]);

    // Missing Tuesday as well delays the week by a second day.
    const wednesday = plan({ ...input, today: '2026-12-02' });
    expect(wednesday.missed).toEqual([
      { date: '2026-11-30', routineId: 'A' },
      { date: '2026-12-01', routineId: 'A' },
    ]);
    expect(summary(wednesday)).toEqual([
      '2026-12-02 A',
      '2026-12-04 B',
      '2026-12-06 C',
      '2026-12-07 A',
    ]);
  });

  it('does not delay the week for a missed day that was dismissed', () => {
    const result = plan({
      routines: week,
      autoSince: '2026-11-30',
      dismissed: ['2026-11-30'],
      today: '2026-12-01',
      until: '2026-12-03',
    });

    expect(result.missed).toEqual([]);
    expect(summary(result)).toEqual(['2026-12-01 A', '2026-12-02 B']);
  });

  it('alternates variations of a fixed routine along the projection', () => {
    const result = plan({
      routines: [fixed('A', [MON, THU], '2026-11-30', 2)],
      done: [done('2026-11-26', 'A', 0)],
      today: '2026-11-30',
      until: '2026-12-07',
    });

    expect(result.planned.map((day) => day.variationIndex)).toEqual([1, 0, 1]);
  });

  it('ignores a fact of a fixed routine dated after today', () => {
    const result = plan({
      routines: [fixed('A', [MON, WED], '2026-11-30')],
      done: [done('2026-12-02', 'A')],
      absences: [absence('2026-12-01', 'A')],
      today: '2026-11-30',
      until: '2026-12-02',
    });

    expect(summary(result)).toEqual(['2026-11-30 A', '2026-12-02 A']);
  });
});
