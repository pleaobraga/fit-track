import type { GroupKind } from '@/domain/techniques/types';

/** Where an exercise is in a group of exercises: the group's number in its list, and its name. */
export type ExerciseGroup = { key: number; kind: GroupKind };

type Grouped = { group?: ExerciseGroup | null };

/** One run of a list: a lone exercise (key null) or the members of a group, next to each other. */
export type GroupRun = { key: number | null; start: number; count: number };

const keyOf = (entry: Grouped) => entry.group?.key ?? null;

/**
 * The rules every list of exercises keeps (mockup 230): the members of a group are next to each
 * other, in the place of the first; a group left with one member dissolves; groups are numbered
 * 1, 2, … in the order of the list.
 */
export function normalizeGroups<T extends Grouped>(items: readonly T[]): T[] {
  if (!items.some((entry) => keyOf(entry) !== null)) return [...items];
  const counts = new Map<number, number>();
  for (const entry of items) {
    const key = keyOf(entry);
    if (key !== null) counts.set(key, (counts.get(key) ?? 0) + 1);
  }
  const placed = new Set<number>();
  const ordered: T[] = [];
  for (const entry of items) {
    const key = keyOf(entry);
    if (key === null || (counts.get(key) ?? 0) < 2) {
      ordered.push(key === null ? entry : { ...entry, group: null });
      continue;
    }
    if (placed.has(key)) continue;
    placed.add(key);
    for (const member of items) if (keyOf(member) === key) ordered.push(member);
  }
  const renumber = new Map<number, number>();
  return ordered.map((entry) => {
    const key = keyOf(entry);
    if (key === null || !entry.group) return entry;
    if (!renumber.has(key)) renumber.set(key, renumber.size + 1);
    return { ...entry, group: { ...entry.group, key: renumber.get(key)! } };
  });
}

/** A key no group of the list uses. */
function freeKey(items: readonly Grouped[]): number {
  return items.reduce((most, entry) => Math.max(most, keyOf(entry) ?? 0), 0) + 1;
}

/** Joins the exercises at `indexes` (two or more) into a new group of `kind`. */
export function joinExercises<T extends Grouped>(
  items: readonly T[],
  indexes: readonly number[],
  kind: GroupKind,
): T[] {
  const chosen = new Set(indexes.filter((index) => index >= 0 && index < items.length));
  if (chosen.size < 2) return items as T[];
  const key = freeKey(items);
  return normalizeGroups(
    items.map((entry, index) => (chosen.has(index) ? { ...entry, group: { key, kind } } : entry)),
  );
}

/** "Separar os exercícios": every member stays where it is, outside a group. */
export function separateGroup<T extends Grouped>(items: readonly T[], key: number): T[] {
  return normalizeGroups(
    items.map((entry) => (keyOf(entry) === key ? { ...entry, group: null } : entry)),
  );
}

export function setGroupKind<T extends Grouped>(
  items: readonly T[],
  key: number,
  kind: GroupKind,
): T[] {
  return items.map((entry) =>
    keyOf(entry) === key && entry.group ? { ...entry, group: { ...entry.group, kind } } : entry,
  );
}

/** "Mudar os exercícios do grupo": the group becomes the exercises at `indexes`. */
export function setGroupMembers<T extends Grouped>(
  items: readonly T[],
  key: number,
  indexes: readonly number[],
): T[] {
  const kind = items.find((entry) => keyOf(entry) === key)?.group?.kind;
  if (!kind) return items as T[];
  const chosen = new Set(indexes);
  return normalizeGroups(
    items.map((entry, index) => {
      if (chosen.has(index)) return { ...entry, group: { key, kind } };
      return keyOf(entry) === key ? { ...entry, group: null } : entry;
    }),
  );
}

/** The runs of a list, for drawing the frames and dragging a group as one row. */
export function groupsOf(items: readonly Grouped[]): GroupRun[] {
  const runs: GroupRun[] = [];
  items.forEach((entry, index) => {
    const key = keyOf(entry);
    const last = runs[runs.length - 1];
    if (key !== null && last && last.key === key) last.count += 1;
    else runs.push({ key, start: index, count: 1 });
  });
  return runs;
}

/** Moves the whole group `key` so it starts at `toIndex` of the list (counted before the move). */
export function moveGroup<T extends Grouped>(
  items: readonly T[],
  key: number,
  toIndex: number,
): T[] {
  const members = items.filter((entry) => keyOf(entry) === key);
  if (members.length === 0) return items as T[];
  const before = items.slice(0, toIndex).filter((entry) => keyOf(entry) !== key);
  const after = items.slice(toIndex).filter((entry) => keyOf(entry) !== key);
  return [...before, ...members, ...after];
}
