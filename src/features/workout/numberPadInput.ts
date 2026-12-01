import { parseLoad } from '@/domain/load';

export type PadKey = '0' | '1' | '2' | '3' | '4' | '5' | '6' | '7' | '8' | '9' | ',' | 'backspace';

export type PadMode = 'load' | 'reps';

const MAX_WHOLE_DIGITS = 3;
const REPS_PATTERN = /^[0-9]{1,3}$/;

function appendDigit(text: string, digit: string, mode: PadMode): string {
  const [whole = '', decimals] = text.split(',');
  if (mode === 'reps' || decimals === undefined) {
    if (whole.length >= MAX_WHOLE_DIGITS) return text;
    // "0" followed by a digit is that digit, not "05".
    return whole === '0' ? digit : whole + digit;
  }
  return decimals.length >= 1 ? text : `${text}${digit}`;
}

function appendComma(text: string, mode: PadMode): string {
  if (mode === 'reps' || text.includes(',')) return text;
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

/** The number typed on the pad: grams for a load, whole repetitions from 1 to 999; else null. */
export function parsePadValue(text: string, mode: PadMode): number | null {
  if (mode === 'load') return parseLoad(text);
  if (!REPS_PATTERN.test(text)) return null;
  const reps = Number(text);
  return reps >= 1 ? reps : null;
}
