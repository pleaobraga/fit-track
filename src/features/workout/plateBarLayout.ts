// A set that is only partly in view counts as hidden: the edge mark covers it anyway.
const TOLERANCE = 0.5;

/** The least room kept free at each side of a bar that scrolls, for the mark that says what is hidden. */
export const MIN_GUTTER = 28;

type Measures = {
  viewportWidth: number;
  itemWidth: number;
  count: number;
};

export type BarLayout = {
  /** Room at each end of the scrolling row: the faded strip of the next set, where its mark sits. */
  gutter: number;
  /** Sets that are whole in view at a time. */
  whole: number;
  /** How many sets the row can be scrolled by: it only rests with a set's edge at the gutter. */
  maxStep: number;
};

/**
 * How a row of sets sits in the bar. When every set fits it is plain: no gutter, no scrolling.
 * Otherwise the row shows as many whole sets as fit between two gutters of at least `MIN_GUTTER`,
 * centred, with the leftover split evenly into the two gutters; each gutter shows the edge of the
 * set beyond it. The row scrolls by whole sets, so its left edge is always on a set's boundary.
 */
export function barLayout({ viewportWidth, itemWidth, count }: Measures): BarLayout {
  // Not measured yet, or every set fits.
  if (viewportWidth <= 0 || count * itemWidth <= viewportWidth)
    return { gutter: 0, whole: count, maxStep: 0 };
  const fit = Math.floor((viewportWidth - 2 * MIN_GUTTER) / itemWidth);
  const whole = Math.max(1, Math.min(count - 1, fit));
  return {
    gutter: Math.max(0, (viewportWidth - whole * itemWidth) / 2),
    whole,
    maxStep: count - whole,
  };
}

/** The scroll offsets the row rests at: one per set, each a multiple of the set's width. */
export function restingOffsets(measures: Measures): number[] {
  const { maxStep } = barLayout(measures);
  return Array.from({ length: maxStep + 1 }, (_, step) => step * measures.itemWidth);
}

/** How many sets are cut off or out of sight on each side of the scrolled bar. */
export function hiddenCounts({ offsetX, ...measures }: Measures & { offsetX: number }): {
  left: number;
  right: number;
} {
  const { viewportWidth, itemWidth, count } = measures;
  const { gutter } = barLayout(measures);
  const left = Math.ceil((offsetX - gutter - TOLERANCE) / itemWidth);
  const fullyVisibleToTheRight = Math.floor(
    (offsetX + viewportWidth - gutter + TOLERANCE) / itemWidth,
  );
  return {
    left: Math.min(count, Math.max(0, left)),
    right: Math.min(count, Math.max(0, count - fullyVisibleToTheRight)),
  };
}

/**
 * The scroll offset that puts the set at `index` as close to the middle of the bar as the row's
 * resting places allow. It is a multiple of the set's width, and the set is whole in view.
 */
export function offsetToCenter({ index, ...measures }: Measures & { index: number }): number {
  const { whole, maxStep } = barLayout(measures);
  const step = Math.round(index - (whole - 1) / 2);
  return Math.min(maxStep, Math.max(0, step)) * measures.itemWidth;
}
