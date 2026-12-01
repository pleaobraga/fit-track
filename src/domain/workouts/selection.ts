import { isDone, setOrdinal } from './progress';
import type { SetKind, WorkoutSet } from './types';

/**
 * What the set screen is on: a stored set, or a "tentative" set the user is about to do that
 * does not exist in the database yet (it is only stored once completed).
 */
export type Selection =
  { type: 'set'; setId: string } | { type: 'tentative'; kind: SetKind; index: number };

export type Slot = {
  key: string;
  kind: SetKind;
  ordinal: number;
  label: string;
  state: 'done' | 'pending';
  current: boolean;
  setId: string | null;
};

const KIND_LABEL: Record<SetKind, string> = { warmup: 'aquec.', work: 'trab.' };

function indexOfSet(sets: WorkoutSet[], setId: string): number {
  const index = sets.findIndex((set) => set.id === setId);
  if (index === -1) throw new Error(`Set not found in the workout: ${setId}`);
  return index;
}

/** Position of the current set in `sets`, or where the tentative set would be inserted. */
function selectionIndex(sets: WorkoutSet[], selection: Selection): number {
  return selection.type === 'set' ? indexOfSet(sets, selection.setId) : selection.index;
}

export function selectionKind(sets: WorkoutSet[], selection: Selection): SetKind {
  if (selection.type === 'tentative') return selection.kind;
  const set = sets[indexOfSet(sets, selection.setId)];
  if (!set) throw new Error(`Set not found in the workout: ${selection.setId}`);
  return set.kind;
}

/** The first set not done, or one more tentative set at the end when all are done. */
export function initialSelection(sets: WorkoutSet[], preferKind?: SetKind): Selection {
  const pending = sets.find((set) => !isDone(set));
  if (pending) return { type: 'set', setId: pending.id };
  const kind = preferKind ?? sets[sets.length - 1]?.kind ?? 'work';
  return { type: 'tentative', kind, index: sets.length };
}

export function selectSet(setId: string): Selection {
  return { type: 'set', setId };
}

export function selectNewAtEnd(sets: WorkoutSet[], kind: SetKind): Selection {
  return { type: 'tentative', kind, index: sets.length };
}

/**
 * Switches the kind of the set being done. It goes to the first pending set of that kind;
 * with none, to a tentative set of that kind at the current point. Planned sets keep their kind.
 */
export function selectKind(sets: WorkoutSet[], selection: Selection, kind: SetKind): Selection {
  if (selectionKind(sets, selection) === kind) return selection;
  const pending = sets.find((set) => set.kind === kind && !isDone(set));
  if (pending) return { type: 'set', setId: pending.id };
  return { type: 'tentative', kind, index: selectionIndex(sets, selection) };
}

/** The sets in order, with the tentative set (if any) inserted at its index. */
export function buildSlots(sets: WorkoutSet[], selection: Selection): Slot[] {
  const items: { key: string; kind: SetKind; done: boolean; setId: string | null }[] = sets.map(
    (set) => ({ key: set.id, kind: set.kind, done: isDone(set), setId: set.id }),
  );
  if (selection.type === 'tentative') {
    const at = Math.min(Math.max(selection.index, 0), items.length);
    items.splice(at, 0, { key: 'tentative', kind: selection.kind, done: false, setId: null });
  }
  return items.map((item, index) => {
    const ordinal = setOrdinal(items, index);
    return {
      key: item.key,
      kind: item.kind,
      ordinal,
      label: `${KIND_LABEL[item.kind]} ${ordinal}`,
      state: item.done ? 'done' : 'pending',
      current: selection.type === 'set' ? item.setId === selection.setId : item.setId === null,
      setId: item.setId,
    };
  });
}
