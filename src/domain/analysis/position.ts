import type { SetKind } from '@/domain/workouts/types';

/** `firstDoneAt` is null for an exercise that was not done: see `exerciseStartedAt`. */
export type PositionInput = { key: string; listPosition: number; firstDoneAt: number | null };

/**
 * 1-based order the exercises were done in; items with no `firstDoneAt` get none. The order is that
 * time, a tie goes to the list order. A workout launched for a past day has no real times, so the
 * list order holds.
 */
export function exercisePositions(
  items: readonly PositionInput[],
  pastEntry: boolean,
): Map<string, number> {
  const done = items.filter((item) => item.firstDoneAt !== null);
  done.sort((a, b) => {
    if (!pastEntry && a.firstDoneAt !== b.firstDoneAt) {
      return (a.firstDoneAt ?? 0) - (b.firstDoneAt ?? 0);
    }
    return a.listPosition - b.listPosition;
  });
  return new Map(done.map((item, index) => [item.key, index + 1]));
}

/** The smallest completion time of the done sets; null when none is done. */
export function firstDoneAt(sets: readonly { completedAt: number | null }[]): number | null {
  let first: number | null = null;
  for (const set of sets) {
    if (set.completedAt !== null && (first === null || set.completedAt < first)) {
      first = set.completedAt;
    }
  }
  return first;
}

/**
 * When the exercise was started, to order it among the others: the time of its first done set,
 * warm-up included, but only once a work set is done. An exercise with only warm-up sets done was
 * not done, so it gets null: no position, and it does not push the others.
 */
export function exerciseStartedAt(
  sets: readonly { kind: SetKind; completedAt: number | null }[],
): number | null {
  const hasDoneWork = sets.some((set) => set.kind === 'work' && set.completedAt !== null);
  return hasDoneWork ? firstDoneAt(sets) : null;
}

/** "1º" */
export function ordinal(position: number): string {
  return `${position}º`;
}

/** "mudou de 3º para 1º" */
export function positionChangeText(from: number, to: number): string {
  return `mudou de ${ordinal(from)} para ${ordinal(to)}`;
}

/** The most frequent position; a tie goes to the one of the most recent item. Input oldest first. */
export function usualPosition(positions: readonly number[]): number | null {
  const counts = new Map<number, number>();
  for (const position of positions) counts.set(position, (counts.get(position) ?? 0) + 1);
  let best: number | null = null;
  let bestCount = 0;
  for (let index = positions.length - 1; index >= 0; index -= 1) {
    const position = positions[index];
    if (position === undefined) continue;
    const count = counts.get(position) ?? 0;
    if (count > bestCount) {
      best = position;
      bestCount = count;
    }
  }
  return best;
}

/** "fora do 1º, a posição de sempre" */
export function outsideLegend(usual: number): string {
  return `fora do ${ordinal(usual)}, a posição de sempre`;
}
