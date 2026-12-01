// A set that is only partly in view counts as hidden: the edge mark covers it anyway.
const TOLERANCE = 0.5;

/** The width of the strip at an end of a bar that scrolls, where the mark of that edge sits. */
export const MIN_GUTTER = 28;

type Measures = {
  viewportWidth: number;
  itemWidth: number;
  count: number;
};

export type BarLayout = {
  /** `MIN_GUTTER` when the row scrolls, 0 when every set fits. */
  gutter: number;
  /** The last offset of the row: the last set flush with the right edge. Never below 0. */
  maxOffset: number;
};

/**
 * How a row of sets sits in the bar. The row has no room of its own at the sides: at offset 0 its
 * first set touches the left edge. When every set fits it is plain, with no gutter and nothing to
 * scroll. Otherwise a strip of `MIN_GUTTER` at an end shows the edge of the set beyond it, with its
 * mark, wherever the row rests with sets hidden at that side.
 */
export function barLayout({ viewportWidth, itemWidth, count }: Measures): BarLayout {
  // Not measured yet, or every set fits.
  if (viewportWidth <= 0 || count * itemWidth <= viewportWidth) return { gutter: 0, maxOffset: 0 };
  return { gutter: MIN_GUTTER, maxOffset: count * itemWidth - viewportWidth };
}

/**
 * The scroll offsets the row rests at: 0, then each set from the second on starting just after the
 * left strip (so the edge of the one before shows under its mark), then the last offset, which
 * shows the last set whole against the right edge.
 */
export function restingOffsets(measures: Measures): number[] {
  const { gutter, maxOffset } = barLayout(measures);
  if (maxOffset <= 0) return [0];
  const offsets = [0];
  for (let set = 1; set * measures.itemWidth - gutter < maxOffset; set += 1) {
    offsets.push(set * measures.itemWidth - gutter);
  }
  offsets.push(maxOffset);
  return offsets;
}

/** The edges of the bar where a set is clear of the marks, in the coordinates of the row. */
function usefulEdges(offsetX: number, measures: Measures): { left: number; right: number } {
  const { gutter, maxOffset } = barLayout(measures);
  const atStart = offsetX <= TOLERANCE;
  const atEnd = offsetX >= maxOffset - TOLERANCE;
  return {
    left: atStart ? 0 : offsetX + gutter,
    right: offsetX + measures.viewportWidth - (atEnd ? 0 : gutter),
  };
}

/** How many sets are cut off or out of sight on each side of the scrolled bar. */
export function hiddenCounts({ offsetX, ...measures }: Measures & { offsetX: number }): {
  left: number;
  right: number;
} {
  const { itemWidth, count } = measures;
  const edges = usefulEdges(offsetX, measures);
  const left = Math.ceil((edges.left - TOLERANCE) / itemWidth);
  const fullyVisibleToTheRight = Math.floor((edges.right + TOLERANCE) / itemWidth);
  return {
    left: Math.min(count, Math.max(0, left)),
    right: Math.min(count, Math.max(0, count - fullyVisibleToTheRight)),
  };
}

/**
 * The resting place that puts the set at `index` whole between the clear edges of the bar and as
 * close to its middle as the resting places allow. When no place shows the set whole (a bar
 * narrower than a set), the one that gets it nearest the middle.
 */
export function offsetToCenter({ index, ...measures }: Measures & { index: number }): number {
  const { itemWidth, viewportWidth } = measures;
  const start = index * itemWidth;
  const end = start + itemWidth;
  const places = restingOffsets(measures);
  const whole = places.filter((offset) => {
    const edges = usefulEdges(offset, measures);
    return start >= edges.left - TOLERANCE && end <= edges.right + TOLERANCE;
  });
  const candidates = whole.length > 0 ? whole : places;
  const distance = (offset: number) =>
    Math.abs(start + itemWidth / 2 - (offset + viewportWidth / 2));
  return candidates.reduce((best, offset) => (distance(offset) < distance(best) ? offset : best));
}
