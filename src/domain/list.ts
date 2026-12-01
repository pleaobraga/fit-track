/** The list after the item at `from` is dragged to `to`; out of range: an unchanged copy. */
export function moveItem<T>(items: T[], from: number, to: number): T[] {
  const copy = [...items];
  if (!Number.isInteger(from) || !Number.isInteger(to)) return copy;
  if (from < 0 || from >= items.length || to < 0 || to >= items.length) return copy;
  copy.splice(to, 0, ...copy.splice(from, 1));
  return copy;
}
