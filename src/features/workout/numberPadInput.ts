import { parseLoad } from '@/domain/load';
import { MAX_SET_SECONDS, MIN_SET_SECONDS } from '@/domain/measure';

export type PadKey = '0' | '1' | '2' | '3' | '4' | '5' | '6' | '7' | '8' | '9' | ',' | 'backspace';

/** What the pad types: a load, whole repetitions, or whole seconds of a timed set. */
export type PadMode = 'load' | 'reps' | 'seconds';

const MAX_WHOLE_DIGITS = 3;
const MAX_SECONDS_DIGITS = 4;
const REPS_PATTERN = /^[0-9]{1,3}$/;
const SECONDS_PATTERN = /^[0-9]{1,4}$/;

function appendDigit(text: string, digit: string, mode: PadMode): string {
  const [whole = '', decimals] = text.split(',');
  if (mode !== 'load' || decimals === undefined) {
    const maxDigits = mode === 'seconds' ? MAX_SECONDS_DIGITS : MAX_WHOLE_DIGITS;
    if (whole.length >= maxDigits) return text;
    // "0" followed by a digit is that digit, not "05".
    return whole === '0' ? digit : whole + digit;
  }
  return decimals.length >= 1 ? text : `${text}${digit}`;
}

function appendComma(text: string, mode: PadMode): string {
  if (mode !== 'load' || text.includes(',')) return text;
  return text === '' ? '0,' : `${text},`;
}

/**
 * The text after a key of the number pad. With `fresh` the first key starts the number over
 * instead of continuing the old one; a key the number cannot take leaves the text as it was.
 */
export function pressKey(text: string, key: PadKey, mode: PadMode, fresh: boolean): string {
  if (key === 'backspace') return text.slice(0, -1);
  const base = fresh ? '' : text;
  const next = key === ',' ? appendComma(base, mode) : appendDigit(base, key, mode);
  // A key that changes nothing on a fresh pad must not wipe the old number.
  return next === base && fresh ? text : next;
}

/**
 * The number typed on the pad: grams for a load, whole repetitions from 1 to 999, whole seconds
 * from 1 to 5999; else null.
 */
export function parsePadValue(text: string, mode: PadMode): number | null {
  if (mode === 'load') return parseLoad(text);
  if (mode === 'seconds') {
    if (!SECONDS_PATTERN.test(text)) return null;
    const seconds = Number(text);
    return seconds >= MIN_SET_SECONDS && seconds <= MAX_SET_SECONDS ? seconds : null;
  }
  if (!REPS_PATTERN.test(text)) return null;
  const reps = Number(text);
  return reps >= 1 ? reps : null;
}
