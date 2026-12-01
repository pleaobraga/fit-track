import { formatLoad } from '@/domain/load';

type Values = { loadGrams: number | null; reps: number | null };

export type ValueDiff = {
  field: 'load' | 'reps';
  direction: 'up' | 'down';
  text: string; // "2,5 kg", "2 reps", "1 rep"
  spoken: string; // "2,5 kg a mais", "1 repetição a menos"
};

export type LastTimeLine = {
  lastText: string; // "última vez 65 kg × 10", or "última vez --" when there is no equivalent set
  diffs: ValueDiff[]; // load first, then reps; a value with no difference, or null on either side, is left out
  spoken: string;
};

const repsWord = (count: number, long: boolean): string =>
  long ? (count === 1 ? 'repetição' : 'repetições') : count === 1 ? 'rep' : 'reps';

function diffOf(
  field: ValueDiff['field'],
  today: number | null,
  before: number | null,
): ValueDiff | null {
  if (today === null || before === null || today === before) return null;
  const direction = today > before ? 'up' : 'down';
  const amount = Math.abs(today - before);
  const text =
    field === 'load' ? `${formatLoad(amount)} kg` : `${amount} ${repsWord(amount, false)}`;
  const spoken = field === 'load' ? text : `${amount} ${repsWord(amount, true)}`;
  return {
    field,
    direction,
    text,
    spoken: `${spoken} ${direction === 'up' ? 'a mais' : 'a menos'}`,
  };
}

/**
 * The "last time" line of the set card: what the equivalent set of the previous workout was, and
 * how the values now on the card differ from it. `last` is null when there is no such set.
 */
export function lastTimeLine(current: Values, last: Values | null): LastTimeLine {
  if (last === null || (last.loadGrams === null && last.reps === null)) {
    return { lastText: 'última vez --', diffs: [], spoken: 'sem registro da última vez' };
  }
  const diffs = [
    diffOf('load', current.loadGrams, last.loadGrams),
    diffOf('reps', current.reps, last.reps),
  ].filter((diff): diff is ValueDiff => diff !== null);

  const load = last.loadGrams === null ? '--' : `${formatLoad(last.loadGrams)} kg`;
  const reps = last.reps === null ? '--' : String(last.reps);
  const spokenLast = [
    last.loadGrams === null ? null : load,
    last.reps === null ? null : `${last.reps} ${repsWord(last.reps, true)}`,
  ]
    .filter((part) => part !== null)
    .join(', ');
  const spokenDiffs =
    diffs.length > 0 ? `; hoje ${diffs.map((diff) => diff.spoken).join(', ')}` : '';
  return {
    lastText: `última vez ${load} × ${reps}`,
    diffs,
    spoken: `última vez ${spokenLast}${spokenDiffs}`,
  };
}
