import type { ExerciseGroup } from '@/domain/routines/groups';

import { isKnownGroup } from './catalog';
import { orNull, parseTechnique, serializeTechnique } from './codec';
import { plannedSummary } from './summary';
import type { Technique } from './types';

/**
 * The columns a planned set row is written with. A set with parts keeps its own load and
 * repetitions as their summary (first load, summed repetitions), so every reader that does not
 * know techniques still sees sensible numbers.
 */
export function plannedSetColumns(set: {
  loadGrams: number | null;
  reps: number | null;
  technique?: Technique | null;
}): { loadGrams: number | null; reps: number | null; technique: string | null } {
  const technique = orNull(set.technique);
  const summary = plannedSummary(technique);
  return {
    loadGrams: summary ? summary.loadGrams : set.loadGrams,
    reps: summary ? summary.reps : set.reps,
    technique: serializeTechnique(technique),
  };
}

/** `{ technique }` when the column holds one, else nothing: drafts with no technique stay as they were. */
export function techniqueField(text: string | null): { technique?: Technique } {
  const technique = parseTechnique(text);
  return technique ? { technique } : {};
}

export function readGroup(key: number | null, kind: string | null): ExerciseGroup | null {
  return key !== null && isKnownGroup(kind) ? { key, kind } : null;
}

/** `{ group }` when the row is in a group, else nothing. */
export function groupField(key: number | null, kind: string | null): { group?: ExerciseGroup } {
  const group = readGroup(key, kind);
  return group ? { group } : {};
}

export function groupColumns(group: ExerciseGroup | null | undefined): {
  groupKey: number | null;
  groupKind: string | null;
} {
  return group
    ? { groupKey: group.key, groupKind: group.kind }
    : { groupKey: null, groupKind: null };
}

type DraftSet = {
  kind: 'warmup' | 'work';
  loadGrams: number | null;
  reps: number | null;
  technique?: Technique | null;
};

/**
 * A planned set as it is stored: a warm-up or a set of a timed exercise has no technique (decided:
 * techniques only on work sets by repetitions); an empty technique is no technique; a set with
 * parts carries their summary as its own load and repetitions.
 */
export function fitSetTechnique<T extends DraftSet>(set: T, measure: 'reps' | 'time'): T {
  const technique = set.kind === 'work' && measure === 'reps' ? orNull(set.technique) : null;
  const { technique: _dropped, ...rest } = set;
  if (technique === null) return rest as T;
  const summary = plannedSummary(technique);
  return {
    ...rest,
    technique,
    ...(summary ? { loadGrams: summary.loadGrams, reps: summary.reps } : {}),
  } as T;
}
