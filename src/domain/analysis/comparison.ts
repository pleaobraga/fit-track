import { formatLoad } from '@/domain/load';
import { formatSetTime, spokenSetTime, type Measure } from '@/domain/measure';
import { formatWork, formatWorkNumber } from '@/domain/analysis/work';

import { positionChanges, type EvolutionPoint } from './evolution';
import { ordinal, usualPosition } from './position';

export type CompareMode = 'previous' | 'samePosition';
export type Diff = { direction: 'up' | 'down' | 'same'; text: string; spoken: string };
export type Value = {
  text: string;
  unit: string | null;
  /** What a screen reader says in place of "text unit" ("1 min 10 s" for the time "1:10"). Absent: text and unit. */
  spoken?: string;
};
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

export type ColumnIndex = 0 | 1 | 2;

/**
 * The columns the numbers view shows: all three, except for an exercise by time when no work set
 * of any workout in `points` (the period) had a load: then the "carga" column (1) is left out.
 */
export function visibleColumns(
  points: readonly EvolutionPoint[],
  measure: Measure,
): readonly ColumnIndex[] {
  const hadLoad = points.some((point) => point.workSets.some((set) => set.loadGrams > 0));
  return measure === 'time' && !hadLoad ? [0, 2] : [0, 1, 2];
}

/** The entries of a triple at those columns, in order. */
export function pickColumns<T>(triple: readonly [T, T, T], columns: readonly ColumnIndex[]): T[] {
  return columns.map((column) => triple[column]);
}

/** The three numbers of a workout, or the averages of several: load or time, its companion, the total. */
type Numbers = { maxValue: number; companion: number; total: number };

function same(): Diff {
  return { direction: 'same', text: '=', spoken: 'igual' };
}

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
  if (Math.round(amount / 100) === 0) return same();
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
  if (tenths === 0) return same();
  const one = tenths === 10;
  const number = formatOneDecimal(amount);
  return makeDiff(
    delta,
    `${number} ${one ? 'rep' : 'reps'}`,
    `${number} ${one ? 'repetição' : 'repetições'}`,
  );
}

export function workDiff(deltaWork: number): Diff {
  const amount = Math.abs(deltaWork);
  if (Math.round(amount / 1000) === 0) return same();
  const text = formatWork(amount);
  return makeDiff(deltaWork, text, text);
}

/** "1 minuto e 10 segundos": a time of a set the way a screen reader should say it. */
export function spokenSeconds(seconds: number): string {
  const unit = (count: number, singular: string, plural: string) =>
    `${count} ${count === 1 ? singular : plural}`;
  const minutes = Math.floor(seconds / 60);
  const rest = seconds % 60;
  const parts = [];
  if (minutes > 0) parts.push(unit(minutes, 'minuto', 'minutos'));
  if (rest > 0) parts.push(unit(rest, 'segundo', 'segundos'));
  return parts.length === 0 ? unit(0, 'segundo', 'segundos') : parts.join(' e ');
}

function timeDiff(deltaSeconds: number): Diff {
  const seconds = Math.round(Math.abs(deltaSeconds));
  if (seconds === 0) return same();
  return makeDiff(deltaSeconds, formatSetTime(seconds), spokenSeconds(seconds));
}

/** The numbers rounded the way the screens show them: load to 0,1 kg, reps to 0,1, work to the kg, time to the second. */
function asShown(numbers: Numbers, measure: Measure): Numbers {
  if (measure === 'time') {
    return {
      maxValue: Math.round(numbers.maxValue),
      companion: Math.round(numbers.companion / 100) * 100,
      total: Math.round(numbers.total),
    };
  }
  return {
    maxValue: Math.round(numbers.maxValue / 100) * 100,
    companion: Math.round(numbers.companion * 10) / 10,
    total: Math.round(numbers.total / 1000) * 1000,
  };
}

/**
 * The differences of a workout (or an average) to its comparison, taken between the numbers as
 * shown, so what is printed is what a person gets subtracting the two numbers on screen.
 */
function differences(current: Numbers, reference: Numbers, measure: Measure): Triple<Diff> {
  const now = asShown(current, measure);
  const before = asShown(reference, measure);
  if (measure === 'time') {
    return [
      timeDiff(now.maxValue - before.maxValue),
      loadDiff(now.companion - before.companion),
      timeDiff(now.total - before.total),
    ];
  }
  return [
    loadDiff(now.maxValue - before.maxValue),
    repsDiff(now.companion - before.companion),
    workDiff(now.total - before.total),
  ];
}

function timeValue(seconds: number): Value {
  const whole = Math.round(seconds);
  return { text: formatSetTime(whole), unit: null, spoken: spokenSetTime(whole) };
}

function valuesOf(numbers: Numbers, measure: Measure): Triple<Value> {
  if (measure === 'time') {
    return [
      timeValue(numbers.maxValue),
      { text: formatLoad(numbers.companion), unit: 'kg' },
      timeValue(numbers.total),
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
      diffs: comparison === undefined ? null : differences(point, comparison, measure),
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
      diffs: isUsual ? null : differences(average, usualAverage, measure),
    };
  });
  const [onlyOther] = others;
  const caption =
    others.length === 1 && onlyOther !== undefined
      ? `Diferenças do ${ordinal(onlyOther)} em relação ao ${ordinal(usual)}, a posição de sempre.`
      : `Diferenças em relação ao ${ordinal(usual)}, a posição de sempre.`;
  return { cards, caption };
}
