import { footAction, type FootAction, type FootInput } from './footAction';

const base: FootInput = {
  padOpen: false,
  ended: false,
  exerciseComplete: false,
  timedStep: 'fields',
  mode: 'record',
  nextTarget: 2,
};

describe('footAction', () => {
  it.each<[string, Partial<FootInput>, FootAction]>([
    [
      'the pad is open, whatever else',
      { padOpen: true, exerciseComplete: true, timedStep: 'running', mode: 'correct' },
      { type: 'pad' },
    ],
    ['a set to do by reps', {}, { type: 'conclude' }],
    ['the time is not marked yet', { timedStep: 'start' }, { type: 'startStopwatch' }],
    ['the stopwatch is running', { timedStep: 'running' }, { type: 'stopStopwatch' }],
    ['a timed set with its time marked', { timedStep: 'fields' }, { type: 'conclude' }],
    ['a set being corrected', { mode: 'correct' }, { type: 'saveCorrection' }],
    [
      'a set switched to time while correcting',
      { mode: 'correct', timedStep: 'start' },
      { type: 'startStopwatch' },
    ],
    ['the exercise is complete', { exerciseComplete: true }, { type: 'nextExercise', position: 2 }],
    [
      'the exercise is complete and the next one is earlier in the list',
      { exerciseComplete: true, nextTarget: 0 },
      { type: 'nextExercise', position: 0 },
    ],
    [
      'the exercise is complete, nothing is next and the workout is running',
      { exerciseComplete: true, nextTarget: null },
      { type: 'finish' },
    ],
    [
      'the last exercise with a set to do, or a tentative extra set chosen',
      { nextTarget: null },
      { type: 'conclude' },
    ],
    [
      'an ended workout, the exercise is complete',
      { ended: true, exerciseComplete: true, nextTarget: 3 },
      { type: 'nextExercise', position: 3 },
    ],
    [
      'an ended workout, the exercise is complete and nothing is next',
      { ended: true, exerciseComplete: true, nextTarget: null },
      { type: 'back' },
    ],
    ['an ended workout with a set left pending', { ended: true }, { type: 'conclude' }],
  ])('%s', (_name, input, expected) => {
    expect(footAction({ ...base, ...input })).toEqual(expected);
  });
});

describe('footAction with parts', () => {
  const base = {
    padOpen: false,
    ended: false,
    exerciseComplete: false,
    timedStep: 'fields' as const,
    mode: 'record' as const,
    nextTarget: null,
  };

  it('concludes a part in the middle, and the last one concludes the set', () => {
    expect(footAction({ ...base, part: { ordinal: 2, last: false } })).toEqual({
      type: 'concludePart',
      ordinal: 2,
      last: false,
    });
    expect(footAction({ ...base, part: { ordinal: 3, last: true } })).toEqual({
      type: 'concludePart',
      ordinal: 3,
      last: true,
    });
  });

  it('asks for the number a part has nothing to show for, the load first (mockup 240)', () => {
    const part = (missing: 'load' | 'reps' | null) => ({ ordinal: 2, last: false, missing });
    expect(footAction({ ...base, part: part('reps') })).toEqual({
      type: 'typePart',
      field: 'reps',
    });
    expect(footAction({ ...base, part: part('load') })).toEqual({
      type: 'typePart',
      field: 'load',
    });
    expect(footAction({ ...base, part: part(null) })).toMatchObject({ type: 'concludePart' });
    expect(footAction({ ...base, pausing: true, part: part('reps') })).toEqual({
      type: 'skipPause',
    });
  });

  it('ends the set when a part before the last has 0 repetitions (mockup 243)', () => {
    expect(footAction({ ...base, part: { ordinal: 3, last: false, endsHere: [4] } })).toEqual({
      type: 'endSet',
      leftOut: [4],
    });
    // The last part concludes the set as always, 0 or not.
    expect(footAction({ ...base, part: { ordinal: 3, last: true, endsHere: [] } })).toEqual({
      type: 'concludePart',
      ordinal: 3,
      last: true,
    });
    // A part with no number asks for it first.
    expect(
      footAction({ ...base, part: { ordinal: 2, last: false, missing: 'load', endsHere: [3] } }),
    ).toEqual({ type: 'typePart', field: 'load' });
  });

  it('saves a correction of a done part', () => {
    expect(footAction({ ...base, mode: 'correct', part: { ordinal: 1, last: false } })).toEqual({
      type: 'saveCorrection',
    });
  });
});

describe('footAction during a short pause', () => {
  it('skips the pause', () => {
    expect(
      footAction({
        padOpen: false,
        ended: false,
        exerciseComplete: false,
        timedStep: 'fields',
        mode: 'record',
        nextTarget: null,
        part: { ordinal: 2, last: false },
        pausing: true,
      }),
    ).toEqual({ type: 'skipPause' });
  });
});
