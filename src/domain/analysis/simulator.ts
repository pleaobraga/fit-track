import { convertLoad, type LoadType } from '../loadType';
import { formatWorkNumber, roundedKilograms, setWork } from './work';

export type Combination = {
  sets: number;
  reps: number;
  loadGrams: number;
  /** How `loadGrams` is written. Absent: 'total'. */
  loadType?: LoadType;
};

export const MIN_COMBINATIONS = 2;
export const MAX_COMBINATIONS = 6;

/** What a new combination starts as: 1 set of 10 reps with 50 kg. */
export const DEFAULT_COMBINATION: Combination = { sets: 1, reps: 10, loadGrams: 50000 };

const FIRST_LETTER_CODE = 'A'.charCodeAt(0);
const LETTER_COUNT = 26;

/** "A", "B", …; "?" for an index that is not a position in the alphabet (never reached with six). */
export function combinationLetter(index: number): string {
  if (!Number.isInteger(index) || index < 0 || index >= LETTER_COUNT) return '?';
  return String.fromCharCode(FIRST_LETTER_CODE + index);
}

/** Sets × reps × load, in gram-reps. Zero for any number that is not finite or is negative. */
export function combinationWork(c: Combination): number {
  // A combination is a total load until it carries its own type.
  const work = c.sets * setWork(c.loadGrams, c.reps, c.loadType ?? 'total');
  return Number.isFinite(work) && work > 0 ? work : 0;
}

/** The work of a combination over the largest of the list (0 to 1); 0 when that is zero or the index is not in the list. */
export function barFraction(list: readonly Combination[], index: number): number {
  const combination = list[index];
  if (combination === undefined) return 0;
  const largest = Math.max(0, ...list.map(combinationWork));
  return largest === 0 ? 0 : combinationWork(combination) / largest;
}

/**
 * The bar of a card: its share of the whole kilograms shown, over the largest shown. The card, the
 * bar and the sentence tell one story, so two cards that both read "0 kg" never have bars of
 * different lengths.
 */
export function shownBarFraction(list: readonly Combination[], index: number): number {
  const shown = list.map((combination): Combination => ({
    sets: 1,
    reps: 1,
    loadGrams: roundedKilograms(combinationWork(combination)) * 1000,
  }));
  return barFraction(shown, index);
}

/**
 * Compares the combination with the most work against the one with the least (a tie goes to the
 * lowest letter). It works on the whole kilograms the screen shows, so that the difference is
 * the difference of the two printed numbers and the percentage is over the printed smallest one.
 */
export function describeDifference(list: readonly Combination[]): string | null {
  if (list.length < MIN_COMBINATIONS) return null;
  const kilograms = list.map((combination) => roundedKilograms(combinationWork(combination)));
  let largest = 0;
  let smallest = 0;
  kilograms.forEach((value, index) => {
    if (value > (kilograms[largest] ?? 0)) largest = index;
    if (value < (kilograms[smallest] ?? 0)) smallest = index;
  });
  const most = kilograms[largest] ?? 0;
  const least = kilograms[smallest] ?? 0;
  if (most === least) return 'As combinações geram o mesmo trabalho.';
  const amount = formatWorkNumber((most - least) * 1000);
  const sentence = `A combinação ${combinationLetter(largest)} gera ${amount} kg a mais de trabalho que a ${combinationLetter(smallest)}`;
  if (least === 0) return `${sentence}.`;
  return `${sentence}, ${Math.round(((most - least) * 100) / least)}% a mais.`;
}

/**
 * The number of work sets of the last session, with the rounded average of their reps and the
 * load of the heaviest one; null for no sets. The average keeps the work of the combination
 * close to the work of the workout, which the reps of a single set would not. Every load is first
 * written in `loadType`, the exercise's type now, and the combination takes that type.
 */
export function fromLastSession(
  sets: readonly { loadGrams: number; reps: number; loadType: LoadType }[],
  loadType: LoadType,
): Combination | null {
  if (sets.length === 0) return null;
  const totalReps = sets.reduce((sum, set) => sum + set.reps, 0);
  return {
    sets: sets.length,
    reps: Math.round(totalReps / sets.length),
    loadGrams: Math.max(...sets.map((set) => convertLoad(set.loadGrams, set.loadType, loadType))),
    loadType,
  };
}
