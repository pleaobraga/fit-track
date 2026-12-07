/**
 * Routines by their next planned day, the closest first (validation point A7): "Outras fichas" on
 * the Treinos tab and the "Trocar ficha" sheet (point 5). Two routines of the same day keep the
 * order they came in, and one with no known day goes last.
 */
export function byNextDate<T extends { routineId: string }>(
  options: readonly T[],
  nextDates: Record<string, string>,
): T[] {
  // A `yyyy-mm-dd` date sorts as text; the sort is stable, so ties stay as they came.
  const dateOf = (option: T) => nextDates[option.routineId] ?? '9999-12-31';
  return [...options].sort((one, other) => dateOf(one).localeCompare(dateOf(other)));
}
