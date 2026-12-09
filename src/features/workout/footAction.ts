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
  /** `nextPendingPosition(exercises, position)`: null when no other exercise has a set to do. */
  nextTarget: number | null;
  /**
   * The set on the card has parts: the ordinal of the part on it, and whether concluding it
   * concludes the set. Absent or null for a plain set. `missing`: the number the part has nothing
   * to show for (no last time, no plan), which the foot asks for before it can conclude.
   */
  part?: {
    ordinal: number;
    last: boolean;
    missing?: 'load' | 'reps' | null;
    /** 0 repetitions on a part before the last: the ordinals of the parts it leaves out (mockup 243). */
    endsHere?: number[];
  } | null;
  /** A short pause runs between two parts: the foot skips it. */
  pausing?: boolean;
};

export type FootAction =
  | { type: 'pad' }
  | { type: 'conclude' }
  | { type: 'concludePart'; ordinal: number; last: boolean }
  | { type: 'endSet'; leftOut: number[] }
  | { type: 'typePart'; field: 'load' | 'reps' }
  | { type: 'skipPause' }
  | { type: 'saveCorrection' }
  | { type: 'startStopwatch' }
  | { type: 'stopStopwatch' }
  | { type: 'nextExercise'; position: number }
  | { type: 'finish' }
  | { type: 'back' };

/** The one thing the foot of the set screen offers: the next thing to do. The first rule that applies wins. */
export function footAction(input: FootInput): FootAction {
  if (input.padOpen) return { type: 'pad' };
  if (input.pausing) return { type: 'skipPause' };
  if (input.exerciseComplete) {
    if (input.nextTarget !== null) return { type: 'nextExercise', position: input.nextTarget };
    // "Encerrar treino" is the exercise complete, no next exercise with a set to do, and the
    // workout not ended: by then every exercise is done or skipped. An ended workout goes back.
    return input.ended ? { type: 'back' } : { type: 'finish' };
  }
  if (input.timedStep === 'running') return { type: 'stopStopwatch' };
  if (input.timedStep === 'start') return { type: 'startStopwatch' };
  if (input.mode === 'correct') return { type: 'saveCorrection' };
  // A part with no number to show asks for it instead of waiting greyed out (mockup 240 · Tela 2).
  if (input.part?.missing) return { type: 'typePart', field: input.part.missing };
  // 0 repetitions before the last part ends the set there (mockup 243 · Tela 3).
  if (input.part && !input.part.last && (input.part.endsHere?.length ?? 0) > 0)
    return { type: 'endSet', leftOut: input.part.endsHere ?? [] };
  if (input.part)
    return { type: 'concludePart', ordinal: input.part.ordinal, last: input.part.last };
  return { type: 'conclude' };
}
