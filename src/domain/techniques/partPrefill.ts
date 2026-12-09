import { convertLoad, type LoadType } from '@/domain/loadType';

import { PARTS } from './catalog';
import type { Technique } from './types';

/** The equivalent set last time, with its parts: what the same part did then. */
export type LastParts = { technique: Technique | null; loadType: LoadType } | null;

/**
 * What the card shows for a part still to do (proposal 4, one level down from the app's rule "last
 * time, else the plan"). In a same-load technique a part already done today gives its load to the
 * next (proposal 3). Otherwise the load and the repetitions are, each on its own: the same part of
 * the equivalent set last time when that set had the same technique; else the planned part; and in
 * a same-load technique the first part's load last.
 */
export function partPrefill(
  technique: Technique,
  index: number,
  last: LastParts,
  cardLoadType: LoadType,
): { loadGrams: number | null; reps: number | null } {
  const parts = technique.parts;
  const part = parts?.items[index];
  if (!parts || !part) return { loadGrams: null, reps: null };
  const sameLoad = PARTS[parts.kind].sameLoad;

  const lastPart =
    last?.technique?.parts?.kind === parts.kind
      ? (last.technique.parts.items[index] ?? null)
      : null;
  const lastDone = lastPart && lastPart.completedAt !== null ? lastPart : null;
  const lastLoad =
    lastDone?.loadGrams == null || !last
      ? null
      : convertLoad(lastDone.loadGrams, last.loadType, cardLoadType);

  const doneToday = parts.items.filter((item, i) => i < index && item.completedAt !== null);
  const todayLoad = sameLoad ? (doneToday[doneToday.length - 1]?.loadGrams ?? null) : null;
  const first = parts.items[0];
  const firstLoad = first ? (first.loadGrams ?? first.plannedLoadGrams) : null;

  return {
    loadGrams: todayLoad ?? lastLoad ?? part.plannedLoadGrams ?? (sameLoad ? firstLoad : null),
    reps: lastDone?.reps ?? part.plannedReps,
  };
}
