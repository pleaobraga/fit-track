/** One set's span of columns in a loads table: the x of its first column and their width. */
export type SetSpan = { start: number; width: number };

/**
 * The left of a set's head (its dumbbell and name) inside its own columns, so it sits in the middle
 * of the part of the set in view (mockup 246 · Tela 2). The head never leaves its columns; before
 * the viewport is measured, or with nothing in view, it sits in the middle of the columns.
 */
export function headLeft(m: {
  start: number;
  width: number;
  headWidth: number;
  offset: number;
  viewport: number;
  /** The faded edge under a "‹ N" mark on the left, left out of the view (default none). */
  insetLeft?: number;
  /** The same under an "N ›" mark on the right. */
  insetRight?: number;
}): number {
  const room = Math.max(0, m.width - m.headWidth);
  const end = m.start + m.width;
  let from = Math.max(m.start, m.offset + (m.insetLeft ?? 0));
  let to = Math.min(end, m.offset + m.viewport - (m.insetRight ?? 0));
  // All of the set in view is under a mark: centre it in what shows, faded or not.
  if (to <= from) {
    from = Math.max(m.start, m.offset);
    to = Math.min(end, m.offset + m.viewport);
  }
  const centre = m.viewport > 0 && to > from ? (from + to) / 2 - m.start : m.width / 2;
  return Math.min(room, Math.max(0, centre - m.headWidth / 2));
}

/**
 * How many sets have their head out of view on each side (mockup 246 · Tela 2): a set with less
 * than `minVisible` (the dumbbell's width) in view counts on the side where most of it lies, never
 * on both; nothing counts before the viewport is measured.
 */
export function hiddenHeads(
  offset: number,
  viewport: number,
  sets: readonly SetSpan[],
  minVisible: number,
): { left: number; right: number } {
  let left = 0;
  let right = 0;
  if (viewport <= 0) return { left, right };
  for (const set of sets) {
    const seen = Math.min(set.start + set.width, offset + viewport) - Math.max(set.start, offset);
    if (seen >= minVisible) continue;
    if (set.start + set.width / 2 < offset + viewport / 2) left += 1;
    else right += 1;
  }
  return { left, right };
}
