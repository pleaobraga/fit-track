import { formatLoad } from '@/domain/load';
import { formatSetTime, type Measure } from '@/domain/measure';
import { formatWork, formatWorkNumber } from '@/domain/analysis/work';

import { positionChanges, type EvolutionPoint } from './evolution';
import { ordinal, usualPosition } from './position';

export type CompareMode = 'previous' | 'samePosition';
export type Diff = { direction: 'up' | 'down' | 'same'; text: string; spoken: string };
export type Value = { text: string; unit: string | null };
type Triple<T> = [T, T, T];

export type NumberRow = {
  workoutId: string;
  date: string;
  position: number;
  changedFrom: number | null;
  values: Triple<Value>;
  diffs: Triple<Diff> | null;
  note: string | null;
};

export const NUMBER_HEADERS: Record<Measure, Triple<string>> = {
  reps: ['maior carga', 'reps', 'trabalho'],
  time: ['maior tempo', 'carga', 'tempo total'],
};

export const SUMMARY_HEADERS: Record<Measure, Triple<string>> = {
  reps: ['carga média', 'reps médias', 'trabalho médio'],
  time: ['tempo médio', 'carga média', 'total médio'],
};

/** The three numbers of a workout, or the averages of several: load or time, its companion, the total. */
type Numbers = { maxValue: number; companion: number; total: number };

const SAME: Diff = { direction: 'same', text: '=', spoken: 'igual' };

function makeDiff(delta: number, text: string, spokenAmount: string): Diff {
  const up = delta > 0;
  return {
    direction: up ? 'up' : 'down',
    text,
    spoken: `${spokenAmount} a ${up ? 'mais' : 'menos'}`,
  };
}

function loadDiff(deltaGrams: number): Diff {
  const amount = Math.abs(deltaGrams);
  if (Math.round(amount / 100) === 0) return SAME;
  const text = `${formatLoad(amount)} kg`;
  return makeDiff(deltaGrams, text, text);
}

/** The decimal comma and a single digit, without a trailing ",0": "7,7", "6". */
function formatOneDecimal(value: number): string {
  const tenths = Math.round(value * 10);
  const whole = Math.floor(tenths / 10);
  const decimal = tenths % 10;
  return decimal === 0 ? String(whole) : `${whole},${decimal}`;
}

function repsDiff(delta: number): Diff {
  const amount = Math.abs(delta);
  const tenths = Math.round(amount * 10);
  if (tenths === 0) return SAME;
  const one = tenths === 10;
  const number = formatOneDecimal(amount);
  return makeDiff(
    delta,
    `${number} ${one ? 'rep' : 'reps'}`,
    `${number} ${one ? 'repetição' : 'repetições'}`,
  );
}

function workDiff(deltaWork: number): Diff {
  const amount = Math.abs(deltaWork);
  if (Math.round(amount / 1000) === 0) return SAME;
  const text = formatWork(amount);
  return makeDiff(deltaWork, text, text);
}

function spokenSeconds(seconds: number): string {
  const unit = (count: number, singular: string, plural: string) =>
    `${count} ${count === 1 ? singular : plural}`;
  const minutes = Math.floor(seconds / 60);
  const rest = seconds % 60;
  const parts = [];
  if (minutes > 0) parts.push(unit(minutes, 'minuto', 'minutos'));
  if (rest > 0) parts.push(unit(rest, 'segundo', 'segundos'));
  return parts.join(' e ');
}

function timeDiff(deltaSeconds: number): Diff {
  const seconds = Math.round(Math.abs(deltaSeconds));
  if (seconds === 0) return SAME;
  return makeDiff(deltaSeconds, formatSetTime(seconds), spokenSeconds(seconds));
}

/**
 * The differences of a workout (or an average) to its comparison. The work of a workout is
 * compared as shown, in whole kilograms, so what is printed never contradicts the triangle; an
 * average is compared before rounding and only rounded to be shown.
 */
function differences(
  current: Numbers,
  reference: Numbers,
  measure: Measure,
  asShown: boolean,
): Triple<Diff> {
  if (measure === 'time') {
    return [
      timeDiff(current.maxValue - reference.maxValue),
      loadDiff(current.companion - reference.companion),
      timeDiff(current.total - reference.total),
    ];
  }
  const work = asShown
    ? (Math.round(current.total / 1000) - Math.round(reference.total / 1000)) * 1000
    : current.total - reference.total;
  return [
    loadDiff(current.maxValue - reference.maxValue),
    repsDiff(current.companion - reference.companion),
    workDiff(work),
  ];
}

function valuesOf(numbers: Numbers, measure: Measure): Triple<Value> {
  if (measure === 'time') {
    return [
      { text: formatSetTime(Math.round(numbers.maxValue)), unit: null },
      { text: formatLoad(numbers.companion), unit: 'kg' },
      { text: formatSetTime(Math.round(numbers.total)), unit: null },
    ];
  }
  return [
    { text: formatLoad(numbers.maxValue), unit: 'kg' },
    { text: formatOneDecimal(numbers.companion), unit: null },
    { text: formatWorkNumber(numbers.total), unit: 'kg' },
  ];
}

const FIRST_OF_PERIOD = 'primeiro treino do período';
const FIRST_IN_POSITION = 'primeira vez nesta posição';

/** Newest first; `points` oldest first, already in the period. */
export function numberRows(
  points: readonly EvolutionPoint[],
  measure: Measure,
  mode: CompareMode,
): NumberRow[] {
  const changes = positionChanges(points);
  const rows = points.map((point, index): NumberRow => {
    const earlier = points.slice(0, index);
    const comparison =
      mode === 'previous'
        ? earlier[earlier.length - 1]
        : earlier.reverse().find((other) => other.position === point.position);
    let note: string | null = null;
    if (index === 0) note = FIRST_OF_PERIOD;
    else if (comparison === undefined) note = FIRST_IN_POSITION;
    return {
      workoutId: point.workoutId,
      date: point.date,
      position: point.position,
      changedFrom: changes[index] ?? null,
      values: valuesOf(point, measure),
      diffs: comparison === undefined ? null : differences(point, comparison, measure, true),
      note,
    };
  });
  return rows.reverse();
}

export type PositionCard = {
  position: number;
  title: string;
  countText: string;
  usual: boolean;
  values: Triple<Value>;
  diffs: Triple<Diff> | null;
};

function averageOf(points: readonly EvolutionPoint[]): Numbers {
  const count = Math.max(points.length, 1);
  const mean = (pick: (point: EvolutionPoint) => number) =>
    points.reduce((sum, point) => sum + pick(point), 0) / count;
  return {
    maxValue: mean((point) => point.maxValue),
    companion: mean((point) => point.companion),
    total: mean((point) => point.total),
  };
}

/** Null when the period has a single position. */
export function positionSummary(
  points: readonly EvolutionPoint[],
  measure: Measure,
): { cards: PositionCard[]; caption: string } | null {
  const usual = usualPosition(points.map((point) => point.position));
  if (usual === null) return null;
  const others = [...new Set(points.map((point) => point.position))]
    .filter((position) => position !== usual)
    .sort((a, b) => a - b);
  if (others.length === 0) return null;

  const averages = new Map<number, Numbers>();
  const counts = new Map<number, number>();
  for (const position of [usual, ...others]) {
    const inPosition = points.filter((point) => point.position === position);
    averages.set(position, averageOf(inPosition));
    counts.set(position, inPosition.length);
  }
  const usualAverage = averages.get(usual);
  if (usualAverage === undefined) return null;

  const cards = [usual, ...others].map((position): PositionCard => {
    const average = averages.get(position) ?? usualAverage;
    const count = counts.get(position) ?? 0;
    const isUsual = position === usual;
    return {
      position,
      title: `${ordinal(position)} do treino`,
      countText: `${count} ${count === 1 ? 'treino' : 'treinos'}`,
      usual: isUsual,
      values: valuesOf(average, measure),
      diffs: isUsual ? null : differences(average, usualAverage, measure, false),
    };
  });
  const [onlyOther] = others;
  const caption =
    others.length === 1 && onlyOther !== undefined
      ? `Diferenças do ${ordinal(onlyOther)} em relação ao ${ordinal(usual)}, a posição de sempre.`
      : `Diferenças em relação ao ${ordinal(usual)}, a posição de sempre.`;
  return { cards, caption };
}
