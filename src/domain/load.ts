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
