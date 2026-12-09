import type { LoadType } from '@/domain/loadType';
import { workLoadGrams } from '@/domain/loadType';

import { PARTS } from './catalog';
import type { Part, Parts, PauseDefaults, Technique } from './types';

const isPartDone = (part: Part) => part.completedAt !== null;

/** The load and repetitions a planned set row keeps for its parts: the first load, the summed repetitions. */
export function plannedSummary(
  technique: Technique | null,
): { loadGrams: number | null; reps: number | null } | null {
  const items = technique?.parts?.items;
  if (!items || items.length === 0) return null;
  const planned = items.map((part) => part.plannedReps).filter((reps) => reps !== null);
  return {
    loadGrams: items[0]?.plannedLoadGrams ?? null,
    reps: planned.length === 0 ? null : planned.reduce((sum, reps) => sum + reps, 0),
  };
}

/**
 * What a done set row keeps for its parts: the load of the first part and the repetitions of the
 * done parts summed; `allDone` once no part is left to do.
 */
export function doneSummary(
  technique: Technique | null,
): { loadGrams: number | null; reps: number | null; allDone: boolean } | null {
  const items = technique?.parts?.items;
  if (!items || items.length === 0) return null;
  const done = items.filter(isPartDone);
  return {
    loadGrams: done[0]?.loadGrams ?? items[0]?.loadGrams ?? null,
    reps: done.length === 0 ? null : done.reduce((sum, part) => sum + (part.reps ?? 0), 0),
    allDone: done.length === items.length,
  };
}

/** The work of the done parts: each part's load (a side twice) × its repetitions. Extras never count. */
export function techniqueWork(items: readonly Part[], loadType: LoadType): number {
  let total = 0;
  for (const part of items) {
    if (!isPartDone(part) || part.loadGrams === null || part.reps === null) continue;
    total += workLoadGrams(part.loadGrams, loadType) * part.reps;
  }
  return total;
}

/** The heaviest load among the done parts; 0 when none has one. */
export function heaviestPartLoad(items: readonly Part[]): number {
  return items.reduce(
    (most, part) => (isPartDone(part) ? Math.max(most, part.loadGrams ?? 0) : most),
    0,
  );
}

/** The seconds of the short pause: the set's own, else its kind's default; 0 for a kind with no pause. */
export function pauseSecondsOf(parts: Parts, defaults: PauseDefaults): number {
  if (!PARTS[parts.kind].hasPause) return 0;
  if (parts.pauseSeconds !== null) return parts.pauseSeconds;
  const kind = parts.kind as keyof PauseDefaults;
  return defaults[kind];
}
