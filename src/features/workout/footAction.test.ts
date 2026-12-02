import { footAction, type FootAction, type FootInput } from './footAction';

const base: FootInput = {
  padOpen: false,
  ended: false,
  exerciseComplete: false,
  timedStep: 'fields',
  mode: 'record',
  finishable: false,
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
      'the exercise is complete and the workout can be finished',
      { exerciseComplete: true, finishable: true, nextTarget: null },
      { type: 'finish' },
    ],
    [
      'the exercise is complete, nothing is next and the workout is not finishable',
      { exerciseComplete: true, nextTarget: null },
      { type: 'finish' },
    ],
    ['the last exercise with a set to do', { nextTarget: null }, { type: 'conclude' }],
    [
      'the workout is finishable and a tentative extra set is chosen',
      { finishable: true },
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
