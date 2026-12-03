import { formatLoad } from '@/domain/load';
import { MAX_LOAD_GRAMS } from '@/domain/loadType';
import {
  formatSetTime,
  MAX_SET_SECONDS,
  MIN_SET_SECONDS,
  spokenSetTime,
  TIME_STEP_SECONDS,
} from '@/domain/measure';
import { colors } from '@/theme/tokens';

import { clockFromDigits, type PadMode } from './numberPadInput';

/** What the numbers of a set have in common, on the card and on the edit screen. */

const MIN_LOAD = 0;
const MIN_REPS = 1;
const MAX_REPS = 999;

export type Limits = { min: number; max: number; step: number };

/** The range of a field and how far a step button moves it (grams, reps or seconds). */
export function limitsOf(mode: PadMode, stepGrams: number): Limits {
  switch (mode) {
    case 'load':
      return { min: MIN_LOAD, max: MAX_LOAD_GRAMS, step: stepGrams };
    case 'reps':
      return { min: MIN_REPS, max: MAX_REPS, step: 1 };
    case 'seconds':
      return { min: MIN_SET_SECONDS, max: MAX_SET_SECONDS, step: TIME_STEP_SECONDS };
  }
}

type Words = { noun: string; title: string; unit: string; color: string };

export const WORDS: Record<PadMode, Words> = {
  load: { noun: 'carga', title: 'Carga', unit: 'kg', color: colors.text },
  reps: { noun: 'repetições', title: 'Repetições', unit: 'reps', color: colors.reps },
  seconds: { noun: 'tempo', title: 'Tempo', unit: 'min', color: colors.text },
};

/** The number as the card shows it: "–" for none, the clock for a time. */
export function shownOf(mode: PadMode, value: number | null): string {
  if (value === null) return '–';
  if (mode === 'seconds') return formatSetTime(value);
  return mode === 'load' ? formatLoad(value) : String(value);
}

/** The number typed on the pad as the edit screen shows it: a time is the clock its digits read. */
export function typedOf(mode: PadMode, text: string): string {
  return mode === 'seconds' ? clockFromDigits(text) : text;
}

/** The number as a screen reader says it. */
export function spokenOf(mode: PadMode, value: number | null): string {
  if (value === null) return 'sem valor';
  if (mode === 'load') return `${formatLoad(value)} kg`;
  return mode === 'seconds' ? spokenSetTime(value) : String(value);
}
