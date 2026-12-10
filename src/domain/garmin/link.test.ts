import { pairs, waitingForWatch, type LinkActivity, type LinkWorkout } from './link';

const M = 60_000;
const T = 1_800_000_000_000;

const workout = (
  id: string,
  from: number,
  to: number,
  extra: Partial<LinkWorkout> = {},
): LinkWorkout => ({
  id,
  status: 'completed',
  timesKnown: true,
  startedAt: T + from * M,
  endedAt: T + to * M,
  ...extra,
});
const activity = (
  id: string,
  from: number,
  to: number,
  typeKey = 'strength_training',
): LinkActivity => ({
  id,
  typeKey,
  startedAt: T + from * M,
  endedAt: T + to * M,
});

describe('linking workouts and activities', () => {
  it('links a workout inside its activity', () => {
    expect(pairs([workout('w', 5, 60)], [activity('a', 0, 65)])).toEqual(new Map([['a', 'w']]));
  });

  it('links an activity started 5 minutes late', () => {
    expect(pairs([workout('w', 0, 60)], [activity('a', 5, 62)])).toEqual(new Map([['a', 'w']]));
  });

  it('does not link with no overlap, or an overlap under half of the shorter', () => {
    expect(pairs([workout('w', 0, 60)], [activity('a', 70, 130)])).toEqual(new Map([['a', null]]));
    expect(pairs([workout('w', 0, 60)], [activity('a', 40, 100)])).toEqual(new Map([['a', null]]));
  });

  it('gives one activity to the workout it overlaps most, and the other none', () => {
    const result = pairs([workout('w1', 0, 30), workout('w2', 35, 90)], [activity('a', 0, 90)]);
    expect(result).toEqual(new Map([['a', 'w2']]));
  });

  it('gives one workout one activity only', () => {
    const result = pairs([workout('w', 0, 60)], [activity('a1', 0, 25), activity('a2', 26, 60)]);
    expect(result).toEqual(
      new Map([
        ['a1', null],
        ['a2', 'w'],
      ]),
    );
  });

  it('leaves out a workout with unknown times, one in progress, and an activity of another type', () => {
    expect(
      pairs([workout('w', 0, 60, { timesKnown: false })], [activity('a', 0, 60)]).get('a'),
    ).toBeNull();
    expect(
      pairs(
        [workout('w', 0, 60, { status: 'in_progress', endedAt: null })],
        [activity('a', 0, 60)],
      ).get('a'),
    ).toBeNull();
    expect(pairs([workout('w', 0, 60)], [activity('a', 0, 60, 'walking')]).get('a')).toBeNull();
  });

  it('gives a freed activity to the other workout once the first is gone', () => {
    const activities = [activity('a', 0, 60)];
    expect(pairs([workout('w1', 0, 60), workout('w2', 10, 50)], activities).get('a')).toBe('w1');
    expect(pairs([workout('w2', 10, 50)], activities).get('a')).toBe('w2');
  });
});

describe('waiting for the watch', () => {
  it('waits for 24 hours after the end, then stops', () => {
    const w = workout('w', 0, 60);
    expect(waitingForWatch(w, false, T + 61 * M)).toBe(true);
    expect(waitingForWatch(w, false, T + 60 * M + 24 * 60 * M - 1)).toBe(true);
    expect(waitingForWatch(w, false, T + 60 * M + 24 * 60 * M)).toBe(false);
  });

  it('does not wait with an activity, unknown times or in progress', () => {
    expect(waitingForWatch(workout('w', 0, 60), true, T + 61 * M)).toBe(false);
    expect(waitingForWatch(workout('w', 0, 60, { timesKnown: false }), false, T + 61 * M)).toBe(
      false,
    );
    expect(
      waitingForWatch(workout('w', 0, 60, { status: 'in_progress', endedAt: null }), false, T),
    ).toBe(false);
  });
});
