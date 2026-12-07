const LOAD_PATTERN = /^([0-9]{1,3})(?:[.,]([0-9]))?$/;

/**
 * Parses a load typed in kilograms ("62,5" or "62.5") into grams.
 * Accepts 0 to 999,9 kg with at most one decimal digit; anything else is null.
 */
export function parseLoad(input: string): number | null {
  const match = LOAD_PATTERN.exec(input.trim());
  if (!match) return null;
  const kilograms = Number(match[1]);
  const tenths = Number(match[2] ?? '0');
  return kilograms * 1000 + tenths * 100;
}

/** Formats grams as kilograms with a decimal comma and no trailing ",0". */
export function formatLoad(grams: number): string {
  const tenths = Math.round(grams / 100);
  const kilograms = Math.floor(tenths / 10);
  const decimal = tenths % 10;
  return decimal === 0 ? String(kilograms) : `${kilograms},${decimal}`;
}

const LOAD_STEP_PATTERN = /^([0-9]{1,3})(?:[.,]([0-9]{1,2}))?$/;

/**
 * Parses the load step typed in "Outro valor" ("1,25") into grams. Only the step takes two decimal
 * digits (user, 07/12/2026); every load stays a multiple of 100 g (see `roundLoad`).
 */
export function parseLoadStep(input: string): number | null {
  const match = LOAD_STEP_PATTERN.exec(input.trim());
  if (!match) return null;
  const hundredths = Number((match[2] ?? '0').padEnd(2, '0'));
  return Number(match[1]) * 1000 + hundredths * 10;
}

/** Formats a load step with up to two decimals and no trailing zeros ("1,25", "2,5", "2"). */
export function formatLoadStep(grams: number): string {
  const hundredths = Math.round(grams / 10);
  const kilograms = Math.floor(hundredths / 100);
  const decimals = String(hundredths % 100)
    .padStart(2, '0')
    .replace(/0+$/, '');
  return decimals === '' ? String(kilograms) : `${kilograms},${decimals}`;
}

/** A load brought to the 100 g every load of the app keeps, a half going up (21,25 kg → 21,3 kg). */
export function roundLoad(grams: number): number {
  return Math.round(grams / 100) * 100;
}
