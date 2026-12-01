// A set that is only partly in view counts as hidden: the edge mark covers it anyway.
const TOLERANCE = 0.5;

type HiddenInput = {
  offsetX: number;
  viewportWidth: number;
  itemWidth: number;
  count: number;
};

/** How many sets are cut off or out of sight on each side of the scrolled bar. */
export function hiddenCounts({ offsetX, viewportWidth, itemWidth, count }: HiddenInput): {
  left: number;
  right: number;
} {
  const left = Math.ceil((offsetX - TOLERANCE) / itemWidth);
  const fullyVisibleToTheRight = Math.floor((offsetX + viewportWidth + TOLERANCE) / itemWidth);
  return {
    left: Math.min(count, Math.max(0, left)),
    right: Math.min(count, Math.max(0, count - fullyVisibleToTheRight)),
  };
}

/** The scroll offset that puts the set at `index` in the middle of the bar, kept inside the bar. */
export function offsetToCenter({
  index,
  viewportWidth,
  itemWidth,
  count,
}: {
  index: number;
  viewportWidth: number;
  itemWidth: number;
  count: number;
}): number {
  const centered = index * itemWidth + itemWidth / 2 - viewportWidth / 2;
  const maxOffset = Math.max(0, count * itemWidth - viewportWidth);
  return Math.min(maxOffset, Math.max(0, centered));
}
