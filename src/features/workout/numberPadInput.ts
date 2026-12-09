import { parseLoad, parseLoadStep } from '@/domain/load';
import { MAX_SET_SECONDS, MIN_SET_SECONDS } from '@/domain/measure';

export type PadKey = '0' | '1' | '2' | '3' | '4' | '5' | '6' | '7' | '8' | '9' | ',' | 'backspace';

/**
 * What the pad types: a load, whole repetitions, the time of a timed set, or the seconds of an
 * isometric hold. A time is typed like a microwave clock: the digits are minutes and two-digit
 * seconds, filled from the right. A hold is whole seconds as written ("120", mockup 253).
 */
export type PadMode = 'load' | 'reps' | 'seconds' | 'hold';

const MAX_WHOLE_DIGITS = 3;
const MAX_SECONDS_DIGITS = 4;
const REPS_PATTERN = /^[0-9]{1,3}$/;
const SECONDS_PATTERN = /^[0-9]{1,4}$/;

function appendDigit(text: string, digit: string, mode: PadMode, decimalDigits: number): string {
  const [whole = '', decimals] = text.split(',');
  if (mode !== 'load' || decimals === undefined) {
    const maxDigits = mode === 'seconds' || mode === 'hold' ? MAX_SECONDS_DIGITS : MAX_WHOLE_DIGITS;
    if (whole.length >= maxDigits) return text;
    // "0" followed by a digit is that digit, not "05".
    return whole === '0' ? digit : whole + digit;
  }
  return decimals.length >= decimalDigits ? text : `${text}${digit}`;
}

function appendComma(text: string, mode: PadMode): string {
  if (mode !== 'load' || text.includes(',')) return text;
  return text === '' ? '0,' : `${text},`;
}

/**
 * The text after a key of the number pad. With `fresh` the first key starts the number over
 * instead of continuing the old one; a key the number cannot take leaves the text as it was.
 * A load takes one decimal digit; the load step of the settings takes `decimalDigits` 2.
 */
export function pressKey(
  text: string,
  key: PadKey,
  mode: PadMode,
  fresh: boolean,
  decimalDigits = 1,
): string {
  if (key === 'backspace') return text.slice(0, -1);
  const base = fresh ? '' : text;
  const next = key === ',' ? appendComma(base, mode) : appendDigit(base, key, mode, decimalDigits);
  // A key that changes nothing on a fresh pad must not wipe the old number.
  return next === base && fresh ? text : next;
}

/**
 * The seconds of the digits typed on a time field, read as minutes and two-digit seconds ("102"
 * is 1:02, "190" is 1:90 and counts 150 s), capped at 99:59; null when under 1 s, empty, or not
 * up to four digits.
 */
export function secondsFromDigits(digits: string): number | null {
  if (!SECONDS_PATTERN.test(digits)) return null;
  const typed = Number(digits);
  const seconds = Math.floor(typed / 100) * 60 + (typed % 100);
  return seconds >= MIN_SET_SECONDS ? Math.min(seconds, MAX_SET_SECONDS) : null;
}

/**
 * The digits typed so far on a time field as the clock OK would store ("102" is "1:02", "175" is
 * "2:15", past 99:59 is "99:59"); "" for none.
 */
export function clockFromDigits(digits: string): string {
  if (digits === '') return '';
  const typed = Number(digits);
  const seconds = Math.min(Math.floor(typed / 100) * 60 + (typed % 100), MAX_SET_SECONDS);
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
}

/** The digits that type a time of seconds on the pad: 62 s is "102". */
export function digitsFromSeconds(seconds: number): string {
  return String(Math.floor(seconds / 60) * 100 + (seconds % 60));
}

/**
 * The number typed on the pad: grams for a load, whole repetitions from `minReps` (1, or 0 for a
 * part after the first, mockup 243) to 999, seconds (from the digits, see `secondsFromDigits`) for
 * a time; else null.
 */
export function parsePadValue(
  text: string,
  mode: PadMode,
  decimalDigits = 1,
  minReps = 1,
): number | null {
  if (mode === 'load') return decimalDigits === 2 ? parseLoadStep(text) : parseLoad(text);
  if (mode === 'seconds') return secondsFromDigits(text);
  if (mode === 'hold') {
    if (!SECONDS_PATTERN.test(text)) return null;
    const seconds = Number(text);
    return seconds >= MIN_SET_SECONDS && seconds <= MAX_SET_SECONDS ? seconds : null;
  }
  if (!REPS_PATTERN.test(text)) return null;
  const reps = Number(text);
  return reps >= minReps ? reps : null;
}
