import { formatLoad } from '@/domain/load';
import type { LoadType } from '@/domain/loadType';
import { formatSetTime, type Measure } from '@/domain/measure';

import { valuesIn, type LastValues } from './prefill';

type Values = {
  measure: Measure;
  /** How `loadGrams` is written. Absent: 'total'. */
  loadType?: LoadType;
  loadGrams: number | null;
  reps: number | null;
  seconds: number | null;
};

export type ValueDiff = {
  field: 'load' | 'reps' | 'seconds';
  direction: 'up' | 'down';
  text: string; // "2,5 kg", "2 reps", "1 rep", "5 s"
  spoken: string; // "2,5 kg a mais", "1 repetição a menos", "5 segundos a mais"
};

export type LastTimeLine = {
  // "última vez 65 kg × 10", "última vez 50 s", "última vez 10 kg × 50 s", or "última vez --"
  // when there is no equivalent set
  lastText: string;
  diffs: ValueDiff[]; // load first, then reps or seconds; a value with no difference, or null on either side, is left out
  spoken: string;
};

const repsWord = (count: number, long: boolean): string =>
  long ? (count === 1 ? 'repetição' : 'repetições') : count === 1 ? 'rep' : 'reps';

const secondsWord = (count: number): string => (count === 1 ? 'segundo' : 'segundos');

function amountText(field: ValueDiff['field'], amount: number): { text: string; spoken: string } {
  if (field === 'load') {
    const text = `${formatLoad(amount)} kg`;
    return { text, spoken: text };
  }
  if (field === 'seconds') {
    return { text: formatSetTime(amount), spoken: `${amount} ${secondsWord(amount)}` };
  }
  return {
    text: `${amount} ${repsWord(amount, false)}`,
    spoken: `${amount} ${repsWord(amount, true)}`,
  };
}

function diffOf(
  field: ValueDiff['field'],
  today: number | null,
  before: number | null,
): ValueDiff | null {
  if (today === null || before === null || today === before) return null;
  const direction = today > before ? 'up' : 'down';
  const { text, spoken } = amountText(field, Math.abs(today - before));
  return {
    field,
    direction,
    text,
    spoken: `${spoken} ${direction === 'up' ? 'a mais' : 'a menos'}`,
  };
}

/** The last time written in the measure it was done in. */
function describeLast(last: LastValues): { text: string; spoken: string } | null {
  if (last.measure === 'time') {
    // A timed set with no load is the bodyweight case: only the time is written.
    const hasLoad = last.loadGrams !== null && last.loadGrams > 0;
    if (last.seconds === null && !hasLoad) return null;
    const time = last.seconds === null ? '--' : formatSetTime(last.seconds);
    const spokenTime =
      last.seconds === null
        ? 'sem tempo registrado'
        : `${last.seconds} ${secondsWord(last.seconds)}`;
    if (!hasLoad) return { text: time, spoken: spokenTime };
    const load = `${formatLoad(last.loadGrams ?? 0)} kg`;
    return { text: `${load} × ${time}`, spoken: `${load}, ${spokenTime}` };
  }
  if (last.loadGrams === null && last.reps === null) return null;
  const load = last.loadGrams === null ? '--' : `${formatLoad(last.loadGrams)} kg`;
  const reps = last.reps === null ? '--' : String(last.reps);
  const spoken = [
    last.loadGrams === null ? 'sem carga registrada' : load,
    last.reps === null ? 'sem repetições registradas' : `${last.reps} ${repsWord(last.reps, true)}`,
  ].join(', ');
  return { text: `${load} × ${reps}`, spoken };
}

/**
 * Where the last time of the line comes from: 'here' (the same place, or none for a workout without
 * place), with arrows; 'elsewhere' (another place, the first workout of the exercise here), a reference
 * without arrows. The text is "última vez …" either way.
 */
export type LastTimeLead = 'here' | 'elsewhere';

/**
 * The "last time" line of the set card: what the equivalent set of the previous workout was, and
 * how the values now on the card differ from it. `last` is null when there is no such set. It is
 * first written in the load type of `current`, so the line and the arrows compare like with like.
 * The load is always compared; reps only when both sets are by reps, seconds only when both are by time.
 */
export function lastTimeLine(
  current: Values,
  lastRecorded: LastValues | null,
  /** Absent: 'here', the line of today. */
  lead: LastTimeLead = 'here',
): LastTimeLine {
  const last = lastRecorded && valuesIn(lastRecorded, current.loadType ?? 'total');
  const described = last === null ? null : describeLast(last);
  if (last === null || described === null) {
    return { lastText: 'última vez --', diffs: [], spoken: 'sem registro da última vez' };
  }
  const sameMeasure = current.measure === last.measure;
  if (lead === 'elsewhere') {
    return {
      lastText: `última vez ${described.text}`,
      diffs: [],
      spoken: `última vez ${described.spoken}`,
    };
  }
  const diffs = [
    diffOf('load', current.loadGrams, last.loadGrams),
    sameMeasure && current.measure === 'reps' ? diffOf('reps', current.reps, last.reps) : null,
    sameMeasure && current.measure === 'time'
      ? diffOf('seconds', current.seconds, last.seconds)
      : null,
  ].filter((diff): diff is ValueDiff => diff !== null);

  const spokenDiffs =
    diffs.length > 0 ? `; hoje ${diffs.map((diff) => diff.spoken).join(', ')}` : '';
  return {
    lastText: `última vez ${described.text}`,
    diffs,
    spoken: `última vez ${described.spoken}${spokenDiffs}`,
  };
}
