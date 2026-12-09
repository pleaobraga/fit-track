/** The width of the strip at an end of the parts strip where its mark sits, as in the dumbbell bar. */
export const STRIP_GUTTER = 28;
// A chip only partly in view counts as hidden: the mark covers it anyway.
const TOLERANCE = 0.5;

export type StripItem = { x: number; width: number };

type Measures = {
  /** How far the strip is scrolled. */
  offsetX: number;
  viewportWidth: number;
  /** Every chip of the row, the "+" included as in the dumbbell bar, where the row laid them out. */
  items: readonly StripItem[];
  /** The width of the whole row. */
  contentWidth: number;
};

/** The last offset of the row; 0 when it fits. */
export function stripMaxOffset({ viewportWidth, contentWidth }: Measures): number {
  return Math.max(0, contentWidth - viewportWidth);
}

/** The edges where a chip is clear of the marks, in the coordinates of the row. */
function clearEdges(measures: Measures): { left: number; right: number } {
  const max = stripMaxOffset(measures);
  const atStart = measures.offsetX <= TOLERANCE;
  const atEnd = measures.offsetX >= max - TOLERANCE;
  return {
    left: measures.offsetX + (atStart ? 0 : STRIP_GUTTER),
    right: measures.offsetX + measures.viewportWidth - (atEnd ? 0 : STRIP_GUTTER),
  };
}

/**
 * How many chips are cut off or out of sight on each side (mockup 241 · Tela 2): the "‹ N" and
 * "N ›" of the dumbbell bar. Nothing is hidden while the strip is not measured or everything fits.
 */
export function stripHidden(measures: Measures): { left: number; right: number } {
  if (measures.viewportWidth <= 0 || stripMaxOffset(measures) <= 0) return { left: 0, right: 0 };
  const edges = clearEdges(measures);
  return {
    left: measures.items.filter((item) => item.x < edges.left - TOLERANCE).length,
    right: measures.items.filter((item) => item.x + item.width > edges.right + TOLERANCE).length,
  };
}

/** The offset that shows the chip at `index` whole, as near the middle as the row allows. */
export function stripOffsetFor(measures: Measures, index: number): number {
  const item = measures.items[index];
  if (!item) return measures.offsetX;
  const centred = item.x + item.width / 2 - measures.viewportWidth / 2;
  return Math.min(stripMaxOffset(measures), Math.max(0, centred));
}

/**
 * Where a tap on a mark takes the row: the nearest hidden chip on that side comes whole into view,
 * clear of the mark (the end of the row on the right, so the "+" shows too).
 */
export function stripStep(measures: Measures, side: 'left' | 'right'): number {
  const edges = clearEdges(measures);
  const max = stripMaxOffset(measures);
  if (side === 'left') {
    const hidden = measures.items.filter((item) => item.x < edges.left - TOLERANCE);
    const target = hidden[hidden.length - 1];
    return target ? Math.max(0, target.x - STRIP_GUTTER) : 0;
  }
  const target = measures.items.find((item) => item.x + item.width > edges.right + TOLERANCE);
  if (!target) return max;
  const next = target.x + target.width + STRIP_GUTTER - measures.viewportWidth;
  return Math.min(max, Math.max(0, next));
}
