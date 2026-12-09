/** The longest name typed for an exercise, a routine and a muscle group (mockup 222 · option A). */
export const EXERCISE_NAME_MAX = 60;
export const ROUTINE_NAME_MAX = 40;
export const GROUP_NAME_MAX = 24;

/**
 * The `maxLength` of a name field: the limit, or the length of what is in the field when that is
 * already longer. Android applies a field's length to text set from code too, so a stored name
 * past the limit would be cut by opening it; this way it stays whole and can only get shorter.
 */
export function fieldMaxLength(limit: number, value: string): number {
  return Math.max(limit, value.length);
}

type Visible = {
  /** The top and bottom of the field, in the content of the scroll view. */
  top: number;
  bottom: number;
  /** The height of the part of the scroll view that can be seen (above the keyboard). */
  viewportHeight: number;
  /** How far the scroll view is scrolled now. */
  scrollY: number;
  /** Room kept between the field and the edge. */
  margin: number;
};

/** Where to scroll so that the field is in view: where it is, when it already is. */
export function scrollYToShow({ top, bottom, viewportHeight, scrollY, margin }: Visible): number {
  if (bottom + margin > scrollY + viewportHeight) {
    return Math.max(0, bottom + margin - viewportHeight);
  }
  if (top - margin < scrollY) return Math.max(0, top - margin);
  return scrollY;
}
