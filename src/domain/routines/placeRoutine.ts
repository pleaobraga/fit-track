import { convertLoad } from '@/domain/loadType';
import { normalizeGroups, type ExerciseGroup } from '@/domain/routines/groups';
import type { GroupKind } from '@/domain/techniques/types';
import type { RoutineExerciseDraft, SetDraft } from '@/domain/routines/types';
import { serializeTechnique } from '@/domain/techniques/codec';
import { GROUPS } from '@/domain/techniques/catalog';
import { isDone } from '@/domain/workouts/progress';
import type { WorkoutExercise } from '@/domain/workouts/types';

/**
 * One exercise of a list as the comparison needs it. Without `sets`, the sets are not compared.
 * `originalExerciseId`: in a workout, the exercise "Trocar exercício" replaced with this one.
 */
export type ListItem = {
  exerciseId: string;
  exerciseName: string;
  sets?: readonly SetDraft[];
  originalExerciseId?: string | null;
  /** Its group of exercises; compared only when `listChanges` is asked for the groups. */
  group?: ExerciseGroup | null;
};

/** A group of exercises that is only in one of the two lists: its name and its members' names. */
export type GroupLine = { kind: GroupKind; names: string[] };

/** What changed from a base list to the current one. Names, never ids, so the screens can say them. */
export type ListChanges = {
  /**
   * With `recordedSwaps`, the swaps the workout recorded ("Trocar exercício"); without, the removed
   * and added exercises paired in order (a place's own list, which records no swap).
   */
  swapped: { from: string; to: string }[];
  /** Removed exercises left after the pairing, in the order of the base. */
  removed: string[];
  /** Added exercises left after the pairing, in the order of the current list. */
  added: string[];
  /** The exercises in both lists are in another order. */
  reordered: boolean;
  /** Exercises in both lists, both with `sets`, whose planned sets differ. */
  setsChanged: number;
  /** With `groups`: the groups only in the current list (joined today); absent when none. */
  joined?: GroupLine[];
  /** With `groups`: the groups of the base gone from the current list (separated); absent when none. */
  separated?: GroupLine[];
};

/** The groups of a list, each as its members' ids (sorted, to compare) and its line. */
function groupsIn(items: readonly ListItem[]): { ids: string; line: GroupLine }[] {
  const byKey = new Map<number, { kind: GroupKind; members: ListItem[] }>();
  for (const item of items) {
    if (!item.group) continue;
    const entry = byKey.get(item.group.key) ?? { kind: item.group.kind, members: [] };
    entry.members.push(item);
    byKey.set(item.group.key, entry);
  }
  return [...byKey.values()]
    .filter((entry) => entry.members.length >= 2)
    .map((entry) => ({
      ids: entry.members
        .map((member) => member.exerciseId)
        .sort()
        .join('|'),
      line: { kind: entry.kind, names: entry.members.map((member) => member.exerciseName) },
    }));
}

/**
 * The groups joined and separated from `base` to `current` (mockup 238 · Tela 5): a group is the
 * same when it has the same exercises, whatever its name.
 */
function groupChanges(
  base: readonly ListItem[],
  current: readonly ListItem[],
): Pick<ListChanges, 'joined' | 'separated'> {
  const before = groupsIn(base);
  const after = groupsIn(current);
  const joined = after.filter((group) => !before.some((other) => other.ids === group.ids));
  const separated = before.filter((group) => !after.some((other) => other.ids === group.ids));
  return {
    ...(joined.length > 0 ? { joined: joined.map((group) => group.line) } : {}),
    ...(separated.length > 0 ? { separated: separated.map((group) => group.line) } : {}),
  };
}

/**
 * For each exercise of `base`, in order, the index in `current` of its pair: the first exercise
 * there with the same id still without one (the same exercise twice counts as two); null when none.
 */
export function pairsOf(
  base: readonly { exerciseId: string }[],
  current: readonly { exerciseId: string }[],
): (number | null)[] {
  const taken = new Set<number>();
  return base.map((exercise) => {
    const found = current.findIndex(
      (other, index) => !taken.has(index) && other.exerciseId === exercise.exerciseId,
    );
    if (found < 0) return null;
    taken.add(found);
    return found;
  });
}

function setKey(sets: readonly SetDraft[]): string {
  return JSON.stringify(
    sets.map((set) => [
      set.kind,
      set.loadGrams,
      set.reps,
      set.seconds ?? null,
      serializeTechnique(set.technique),
    ]),
  );
}

const groupKey = (exercise: RoutineExerciseDraft) =>
  exercise.group ? `${exercise.group.key}:${exercise.group.kind}` : null;

/**
 * The removed and added exercises as swaps, removals and additions. Recorded: a swap is an added
 * exercise whose `originalExerciseId` is a removed one (each removed one used once), the rest are
 * removals and additions (the user, 08/12/2026: a removal and an addition are not a swap). Not
 * recorded: paired in order.
 */
function splitChanges(
  removed: readonly ListItem[],
  added: readonly ListItem[],
  recordedSwaps: boolean,
): Pick<ListChanges, 'swapped' | 'removed' | 'added'> {
  if (!recordedSwaps) {
    const count = Math.min(removed.length, added.length);
    return {
      swapped: removed
        .slice(0, count)
        .map((from, index) => ({ from: from.exerciseName, to: added[index]?.exerciseName ?? '' })),
      removed: removed.slice(count).map((item) => item.exerciseName),
      added: added.slice(count).map((item) => item.exerciseName),
    };
  }
  const used = new Set<number>();
  const swapped: { from: string; to: string }[] = [];
  const addedOnly: string[] = [];
  for (const item of added) {
    const from = removed.findIndex(
      (candidate, index) =>
        !used.has(index) &&
        item.originalExerciseId != null &&
        candidate.exerciseId === item.originalExerciseId,
    );
    if (from < 0) {
      addedOnly.push(item.exerciseName);
      continue;
    }
    used.add(from);
    swapped.push({ from: removed[from]?.exerciseName ?? '', to: item.exerciseName });
  }
  return {
    swapped,
    removed: removed.filter((_, index) => !used.has(index)).map((item) => item.exerciseName),
    added: addedOnly,
  };
}

export function listChanges(
  base: readonly ListItem[],
  current: readonly ListItem[],
  options: { recordedSwaps?: boolean; groups?: boolean } = {},
): ListChanges {
  const pairs = pairsOf(base, current);
  const paired = new Set(pairs.filter((index): index is number => index !== null));
  const split = splitChanges(
    base.filter((_, index) => pairs[index] === null),
    current.filter((_, index) => !paired.has(index)),
    options.recordedSwaps === true,
  );

  const positions = pairs.filter((index): index is number => index !== null);
  const reordered = positions.some(
    (position, index) => index > 0 && position < (positions[index - 1] ?? 0),
  );

  let setsChanged = 0;
  pairs.forEach((pair, index) => {
    if (pair === null) return;
    const before = base[index]?.sets;
    const after = current[pair]?.sets;
    if (before !== undefined && after !== undefined && setKey(before) !== setKey(after)) {
      setsChanged += 1;
    }
  });

  const groups = options.groups === true ? groupChanges(base, current) : {};
  return { ...split, reordered, setsChanged, ...groups };
}

/** An exercise swapped, removed, added or moved: what makes the end of a workout offer to save. */
export function hasListChange(changes: ListChanges): boolean {
  return (
    changes.swapped.length > 0 ||
    changes.removed.length > 0 ||
    changes.added.length > 0 ||
    changes.reordered ||
    (changes.joined?.length ?? 0) > 0 ||
    (changes.separated?.length ?? 0) > 0
  );
}

/** Any change, the planned sets too: what makes a place's list different from the routine's. */
export function hasAnyChange(changes: ListChanges): boolean {
  return hasListChange(changes) || changes.setsChanged > 0;
}

function exerciseNoun(count: number): string {
  return count === 1 ? '1 exercício' : `${count} exercícios`;
}

/** "a", "a e b", "a, b e c". */
function joinParts(parts: readonly string[]): string {
  if (parts.length <= 1) return parts.join('');
  return `${parts.slice(0, -1).join(', ')} e ${parts[parts.length - 1] ?? ''}`;
}

/** The sentence of the offer: "Neste treino você trocou 1 exercício e tirou 1." */
export function changesSentence(changes: ListChanges): string {
  const counts: [string, number][] = [
    ['trocou', changes.swapped.length],
    ['tirou', changes.removed.length],
    ['acrescentou', changes.added.length],
  ];
  const parts = counts
    .filter(([, count]) => count > 0)
    .map(([verb, count], index) => `${verb} ${index === 0 ? exerciseNoun(count) : count}`);
  const members = (lines: readonly GroupLine[] | undefined) =>
    (lines ?? []).reduce((sum, line) => sum + line.names.length, 0);
  for (const [verb, count] of [
    ['juntou', members(changes.joined)],
    ['separou', members(changes.separated)],
  ] as const) {
    if (count > 0) parts.push(`${verb} ${parts.length === 0 ? exerciseNoun(count) : count}`);
  }
  if (changes.reordered) {
    parts.push(parts.length === 0 ? 'mudou a ordem dos exercícios' : 'mudou a ordem');
  }
  return `Neste treino você ${joinParts(parts)}.`;
}

/** A group's name inside a sentence: "série gigante", "bi-set". */
const groupWord = (kind: GroupKind) => GROUPS[kind].name.toLowerCase();
/** The group names that are feminine words in Portuguese. */
const feminine = (kind: GroupKind) =>
  kind === 'giant_set' || kind === 'pre_exhaustion' || kind === 'post_exhaustion';

/** The notice of a place's own list: the bold lead and the rest of the sentence. */
export function placeNotice(changes: ListChanges): { lead: string; rest: string } {
  if (!hasAnyChange(changes)) {
    return { lead: 'Ficha própria', rest: ' neste local, igual à ficha padrão por enquanto.' };
  }
  const counts: [string, string, number][] = [
    ['trocado', 'trocados', changes.swapped.length],
    ['tirado', 'tirados', changes.removed.length],
    ['acrescentado', 'acrescentados', changes.added.length],
  ];
  const parts = counts
    .filter(([, , count]) => count > 0)
    .map(([one, many, count], index) => {
      const word = count === 1 ? one : many;
      return index === 0 ? `${exerciseNoun(count)} ${word}` : `${count} ${word}`;
    });
  // What was done with the groups (mockup 249 · Tela 4): "série gigante separada", "bi-set a mais".
  const separated = changes.separated ?? [];
  const joined = changes.joined ?? [];
  if (separated.length === 1)
    parts.push(
      `${groupWord(separated[0]!.kind)} ${feminine(separated[0]!.kind) ? 'separada' : 'separado'}`,
    );
  else if (separated.length > 1) parts.push(`${separated.length} grupos separados`);
  if (joined.length === 1) parts.push(`${groupWord(joined[0]!.kind)} a mais`);
  else if (joined.length > 1) parts.push(`${joined.length} grupos a mais`);
  if (changes.reordered) parts.push('ordem mudada');
  if (changes.setsChanged > 0) parts.push(`séries mudadas em ${exerciseNoun(changes.setsChanged)}`);
  return { lead: 'Diferente do padrão', rest: ` neste local: ${parts.join(', ')}.` };
}

/** One line of the offer (mockups 207 and 208): a swap, a removal, an addition or the new order. */
export type ChangeRow =
  | { kind: 'swap'; from: string; to: string }
  | { kind: 'removed'; name: string }
  | { kind: 'added'; name: string }
  | { kind: 'joined'; group: GroupLine }
  | { kind: 'separated'; group: GroupLine }
  | { kind: 'order' };

/**
 * The rows of the offer, with no titles: swaps, then removals, then additions, then the groups
 * joined and separated today, then the order.
 */
export function changeRows(changes: ListChanges): ChangeRow[] {
  return [
    ...changes.swapped.map(({ from, to }): ChangeRow => ({ kind: 'swap', from, to })),
    ...changes.removed.map((name): ChangeRow => ({ kind: 'removed', name })),
    ...changes.added.map((name): ChangeRow => ({ kind: 'added', name })),
    ...(changes.joined ?? []).map((group): ChangeRow => ({ kind: 'joined', group })),
    ...(changes.separated ?? []).map((group): ChangeRow => ({ kind: 'separated', group })),
    ...(changes.reordered ? [{ kind: 'order' } as const] : []),
  ];
}

/** Same exercises in the same order with the same planned sets (kind, load, reps, seconds). */
export function sameExerciseList(
  a: readonly RoutineExerciseDraft[],
  b: readonly RoutineExerciseDraft[],
): boolean {
  return (
    a.length === b.length &&
    a.every((exercise, index) => {
      const other = b[index];
      return (
        other !== undefined &&
        other.exerciseId === exercise.exerciseId &&
        setKey(other.sets) === setKey(exercise.sets) &&
        groupKey(other) === groupKey(exercise)
      );
    })
  );
}

function plannedFromWorkout(exercise: WorkoutExercise): SetDraft[] {
  const doneSets = exercise.sets.filter(isDone);
  if (doneSets.length > 0) {
    return doneSets.map((set) => ({
      kind: set.kind,
      loadGrams:
        set.loadGrams === null
          ? null
          : convertLoad(set.loadGrams, set.loadType, exercise.defaultLoadType),
      reps: set.reps,
      seconds: set.seconds,
    }));
  }
  return exercise.sets.map((set) => ({
    kind: set.kind,
    loadGrams: set.plannedLoadGrams,
    reps: set.plannedReps,
    seconds: set.plannedSeconds,
  }));
}

/**
 * The list "Salvar" keeps for the place at the end of a workout: the workout's exercises in their
 * order (skipped ones too); one already in `base` keeps its entry there, planned sets included; a
 * new one gets its done sets as planned sets, written in the exercise's load type, or, with none
 * done, its sets with their planned values. Each takes its group of the workout (none, when it had
 * none today), the group rules kept.
 */
export function listAfterWorkout(
  base: readonly RoutineExerciseDraft[],
  workout: readonly WorkoutExercise[],
): RoutineExerciseDraft[] {
  const pairs = pairsOf(base, workout);
  const fromBase = new Map<number, RoutineExerciseDraft>();
  pairs.forEach((pair, index) => {
    const entry = base[index];
    if (pair !== null && entry !== undefined) fromBase.set(pair, entry);
  });
  const list = workout.map((exercise, index): RoutineExerciseDraft => {
    const { group: _old, ...entry } = fromBase.get(index) ?? {
      exerciseId: exercise.exerciseId,
      exerciseName: exercise.exerciseName,
      groupName: exercise.groupName,
      measure: exercise.defaultMeasure,
      loadType: exercise.defaultLoadType,
      sets: plannedFromWorkout(exercise),
    };
    return exercise.group ? { ...entry, group: exercise.group } : entry;
  });
  return normalizeGroups(list);
}

/**
 * Where the stored variations go when a routine is saved: `origins[i]` is the stored position the
 * variation now at `i` came from (null: new, as a duplicate). `moves` leaves out the ones that stay.
 */
export function variationMoves(
  origins: readonly (number | null)[],
  storedCount: number,
): { moves: { from: number; to: number }[]; dropped: number[] } {
  const moves: { from: number; to: number }[] = [];
  origins.forEach((from, to) => {
    if (from !== null && from !== to) moves.push({ from, to });
  });
  const kept = new Set(origins.filter((from): from is number => from !== null));
  const dropped = Array.from({ length: storedCount }, (_, index) => index).filter(
    (index) => !kept.has(index),
  );
  return { moves, dropped };
}
