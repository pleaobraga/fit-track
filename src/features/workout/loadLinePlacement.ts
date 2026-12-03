type Placement = {
  /** Where the number ends: the right edge of its column, the start of the unit column. */
  numberEnd: number;
  numberWidth: number;
  /** The width of the line under the number: the selector and, per side, the sum. */
  lineWidth: number;
  /** Where the unit text ("kg") ends. */
  unitEnd: number;
};

/**
 * Where the line under the load number starts (mockup 58): centred under the number, but never past
 * the end of "kg". A narrow number puts the line's right edge on the end of "kg"; a wide number
 * leaves it centred. All values are x from the left edge of the value box, and the line never
 * starts left of it.
 */
export function loadLineLeft({ numberEnd, numberWidth, lineWidth, unitEnd }: Placement): number {
  const centred = numberEnd - numberWidth / 2 - lineWidth / 2;
  return Math.max(0, Math.min(centred, unitEnd - lineWidth));
}
