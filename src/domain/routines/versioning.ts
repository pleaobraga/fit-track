import { formatClockTime } from '@/domain/duration';
import { describeRecurrence, draftVariationLabels } from '@/domain/routines/recurrence';
import type {
  RoutineDraft,
  RoutineExerciseDraft,
  SetDraft,
  VariationDraft,
} from '@/domain/routines/types';
import { countSets } from '@/domain/routines/validate';
import { serializeTechnique } from '@/domain/techniques/codec';

/** Summarizes, in pt-BR sentences, what changed between two versions of a routine. */
export function summarizeChanges(previous: RoutineDraft | null, next: RoutineDraft): string[] {
  if (previous === null) return [summarizeCreation(next)];
  return [
    ...summarizeName(previous, next),
    ...summarizeRest(previous, next),
    ...summarizeRecurrence(previous, next),
    ...summarizeVariations(previous, next),
  ];
}

function summarizeCreation(draft: RoutineDraft): string {
  const ids = new Set(draft.variations.flatMap((v) => v.exercises.map((e) => e.exerciseId)));
  return `Ficha criada com ${ids.size} ${ids.size === 1 ? 'exercício' : 'exercícios'}.`;
}

function summarizeName(previous: RoutineDraft, next: RoutineDraft): string[] {
  if (previous.name === next.name) return [];
  return [`Nome passou de "${previous.name}" para "${next.name}".`];
}

function summarizeRest(previous: RoutineDraft, next: RoutineDraft): string[] {
  if (previous.restSeconds === next.restSeconds) return [];
  if (next.restSeconds === null) return ['Descanso entre séries removido.'];
  if (previous.restSeconds === null) {
    return [`Descanso entre séries definido em ${formatClockTime(next.restSeconds)}.`];
  }
  return [
    `Descanso entre séries passou de ${formatClockTime(previous.restSeconds)} para ${formatClockTime(next.restSeconds)}.`,
  ];
}

function summarizeRecurrence(previous: RoutineDraft, next: RoutineDraft): string[] {
  const before = describeRecurrence(previous.recurrence);
  const after = describeRecurrence(next.recurrence);
  if (before === after) return [];
  return [`Repetição passou de "${before}" para "${after}".`];
}

function summarizeVariations(previous: RoutineDraft, next: RoutineDraft): string[] {
  const lines: string[] = [];
  const labelsBefore = draftVariationLabels(previous);
  const labelsAfter = draftVariationLabels(next);
  const total = Math.max(previous.variations.length, next.variations.length);
  for (let index = 0; index < total; index += 1) {
    const before = previous.variations[index];
    const after = next.variations[index];
    const labelBefore = labelsBefore[index] ?? '';
    const labelAfter = labelsAfter[index] ?? '';
    if (before === undefined && after !== undefined) {
      lines.push(`Variação ${labelAfter} criada.`);
    } else if (before !== undefined && after === undefined) {
      lines.push(`Variação ${labelBefore} removida.`);
    } else if (before !== undefined && after !== undefined) {
      if ((before.name ?? null) !== (after.name ?? null)) {
        lines.push(`Variação ${labelBefore} passou a se chamar ${labelAfter}.`);
      }
      lines.push(...summarizeVariation(labelAfter, before, after));
    }
  }
  return lines;
}

function summarizeVariation(
  label: string,
  before: VariationDraft,
  after: VariationDraft,
): string[] {
  const beforeIds = new Set(before.exercises.map((e) => e.exerciseId));
  const afterIds = new Set(after.exercises.map((e) => e.exerciseId));
  const removed = indexed(before.exercises).filter(
    ({ exercise }) => !afterIds.has(exercise.exerciseId),
  );
  const added = indexed(after.exercises).filter(
    ({ exercise }) => !beforeIds.has(exercise.exerciseId),
  );

  // A removed and an added exercise at the same position count as a swap.
  const swaps = removed.flatMap((out) => {
    const incoming = added.find((candidate) => candidate.index === out.index);
    return incoming === undefined ? [] : [{ out: out.exercise, incoming: incoming.exercise }];
  });
  const swappedOut = new Set(swaps.map((swap) => swap.out.exerciseId));
  const swappedIn = new Set(swaps.map((swap) => swap.incoming.exerciseId));

  const common = after.exercises.flatMap((exercise) => {
    const old = before.exercises.find((e) => e.exerciseId === exercise.exerciseId);
    return old === undefined ? [] : [{ old, current: exercise }];
  });

  return [
    ...added
      .filter(({ exercise }) => !swappedIn.has(exercise.exerciseId))
      .map(({ exercise }) => `${label}: entrou ${exercise.exerciseName}.`),
    ...removed
      .filter(({ exercise }) => !swappedOut.has(exercise.exerciseId))
      .map(({ exercise }) => `${label}: saiu ${exercise.exerciseName}.`),
    ...swaps.map(
      (swap) => `${label}: ${swap.incoming.exerciseName} no lugar de ${swap.out.exerciseName}.`,
    ),
    ...common.flatMap(({ old, current }) => setCountLine(label, 'work', old, current)),
    ...common.flatMap(({ old, current }) => setCountLine(label, 'warmup', old, current)),
    ...common
      .filter(({ old, current }) => predictionChanged(old.sets, current.sets))
      .map(({ current }) => `${label}: previsão de ${current.exerciseName} alterada.`),
    ...(orderChanged(before.exercises, after.exercises)
      ? [`${label}: ordem dos exercícios alterada.`]
      : []),
  ];
}

function indexed(
  exercises: RoutineExerciseDraft[],
): { index: number; exercise: RoutineExerciseDraft }[] {
  return exercises.map((exercise, index) => ({ index, exercise }));
}

function setCountLine(
  label: string,
  kind: SetDraft['kind'],
  old: RoutineExerciseDraft,
  current: RoutineExerciseDraft,
): string[] {
  const before = countSets(old.sets)[kind];
  const after = countSets(current.sets)[kind];
  if (before === after) return [];
  const what = kind === 'work' ? 'trabalho' : 'aquecimento';
  // The noun agrees with the new count: "de 0 para 1 série", "de 3 para 4 séries".
  const noun = after === 1 ? 'série' : 'séries';
  return [
    `${label}: ${current.exerciseName} passou de ${before} para ${after} ${noun} de ${what}.`,
  ];
}

function plannedValuesDiffer(a: SetDraft, b: SetDraft): boolean {
  return (
    a.loadGrams !== b.loadGrams ||
    a.reps !== b.reps ||
    (a.seconds ?? null) !== (b.seconds ?? null) ||
    serializeTechnique(a.technique) !== serializeTechnique(b.technique)
  );
}

/**
 * Compares planned load, reps and seconds of the sets both versions have, kind by kind. When both
 * have the same number of sets of each kind, a different order of the sets also counts.
 */
function predictionChanged(before: SetDraft[], after: SetDraft[]): boolean {
  const perKindChanged = (['warmup', 'work'] as const).some((kind) => {
    const old = before.filter((set) => set.kind === kind);
    const current = after.filter((set) => set.kind === kind);
    return old.some((set, i) => {
      const counterpart = current[i];
      return counterpart !== undefined && plannedValuesDiffer(set, counterpart);
    });
  });
  if (perKindChanged) return true;
  const oldCounts = countSets(before);
  const newCounts = countSets(after);
  if (oldCounts.warmup !== newCounts.warmup || oldCounts.work !== newCounts.work) return false;
  return before.some((set, i) => {
    const counterpart = after[i];
    return (
      counterpart !== undefined &&
      (set.kind !== counterpart.kind || plannedValuesDiffer(set, counterpart))
    );
  });
}

/** Compares the relative order of the exercises both versions have. */
function orderChanged(before: RoutineExerciseDraft[], after: RoutineExerciseDraft[]): boolean {
  const afterIds = new Set(after.map((e) => e.exerciseId));
  const beforeIds = new Set(before.map((e) => e.exerciseId));
  const oldOrder = before.map((e) => e.exerciseId).filter((id) => afterIds.has(id));
  const newOrder = after.map((e) => e.exerciseId).filter((id) => beforeIds.has(id));
  if (oldOrder.some((id, i) => id !== newOrder[i])) return true;
  // A group joined, separated or renamed is told as a new order of the exercises (proposal 7).
  return groupShape(before, afterIds) !== groupShape(after, beforeIds);
}

/** Which of the shared exercises sit together in a group, and its name, as one comparable text. */
function groupShape(exercises: RoutineExerciseDraft[], shared: Set<string>): string {
  const groups = new Map<number, string[]>();
  for (const exercise of exercises) {
    if (!exercise.group || !shared.has(exercise.exerciseId)) continue;
    const key = exercise.group.key;
    groups.set(key, [...(groups.get(key) ?? []), `${exercise.group.kind}:${exercise.exerciseId}`]);
  }
  return [...groups.values()]
    .map((members) => members.join(','))
    .sort()
    .join('|');
}
