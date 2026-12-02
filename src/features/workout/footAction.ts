/** The step of a set measured by time: before the time is marked, the stopwatch running, or the fields. */
export type TimedStep = 'start' | 'running' | 'fields';

export type FootInput = {
  padOpen: boolean;
  /** An ended workout opened to be corrected. */
  ended: boolean;
  /** Every set of the exercise is done and no set was chosen: the card says "Séries deste exercício feitas". */
  exerciseComplete: boolean;
  timedStep: TimedStep;
  mode: 'record' | 'correct';
  /** `!ended && isWorkoutComplete(exercises)`: what offered "Encerrar treino" in 1.0.0. */
  finishable: boolean;
  /** `nextPendingPosition(exercises, position)`. */
  nextTarget: number | null;
};

export type FootAction =
  | { type: 'pad' }
  | { type: 'conclude' }
  | { type: 'saveCorrection' }
  | { type: 'startStopwatch' }
  | { type: 'stopStopwatch' }
  | { type: 'nextExercise'; position: number }
  | { type: 'finish' }
  | { type: 'back' };

/** The one thing the foot of the set screen offers: the next thing to do. The first rule that applies wins. */
export function footAction(input: FootInput): FootAction {
  if (input.padOpen) return { type: 'pad' };
  if (input.exerciseComplete) {
    if (input.nextTarget !== null) return { type: 'nextExercise', position: input.nextTarget };
    // An ended workout has no "Encerrar treino"; a running one with no exercise left to do is complete.
    return input.ended ? { type: 'back' } : { type: 'finish' };
  }
  if (input.timedStep === 'running') return { type: 'stopStopwatch' };
  if (input.timedStep === 'start') return { type: 'startStopwatch' };
  if (input.mode === 'correct') return { type: 'saveCorrection' };
  return { type: 'conclude' };
}
