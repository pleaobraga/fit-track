import { formatLoad } from '@/domain/load';
import { workLoadGrams } from '@/domain/loadType';
import { formatSetTime } from '@/domain/measure';
import { changeWords } from '@/domain/techniques/text';
import type { PartsKind, Technique } from '@/domain/techniques/types';
import type { Workout, WorkoutExercise, WorkoutSet } from '@/domain/workouts/types';

import { workDiff, type Diff } from './comparison';
import { roundedKilograms, setsWork } from './work';

/**
 * One piece of the reason of a change; the first one says what changed most and is drawn stronger.
 * `technique`: the piece says a technique that came in, went out or changed (mockup 236).
 */
export type ReasonPart = { text: string; strong: boolean; technique?: boolean };

export type ExerciseChange = {
  exerciseId: string;
  name: string;
  groupName: string;
  /** Work in gram-reps; null when the exercise has only timed sets on both sides. */
  before: number | null;
  after: number | null;
  /** Null for an exercise by time: the screen draws "–". */
  diff: Diff | null;
  /** At most two parts, the strong one first. */
  reason: ReasonPart[];
  /** The row for a screen reader: name, difference and reason. */
  spoken: string;
};

export type GroupChange = {
  groupName: string;
  /** Work in gram-reps. */
  before: number;
  after: number;
  /** None of its exercises has work by reps on either side: the header says it is by time. */
  timedOnly: boolean;
  diff: Diff;
  exercises: ExerciseChange[];
};

export type WorkoutChanges = { previousDate: string; total: Diff; groups: GroupChange[] };

/** What one side of the comparison did of an exercise: its done work sets, summed up. */
type Side = {
  done: boolean;
  repsSets: number;
  work: number;
  /** The heaviest done work set by reps, as a total (a side counts twice). */
  load: number;
  reps: number;
  seconds: number;
  timedSets: number;
  /** The parts technique of its done work sets (the first one met); extras and ways stay out. */
  partsKind: PartsKind | null;
};

const isDoneWork = (set: WorkoutSet) => set.kind === 'work' && set.completedAt !== null;

function sideOf(rows: readonly WorkoutExercise[]): Side {
  const sets = rows.flatMap((row) => row.sets).filter(isDoneWork);
  const byReps = sets.filter((set) => set.measure === 'reps' && set.reps !== null);
  const byTime = sets.filter((set) => set.measure === 'time' && set.seconds !== null);
  return {
    done: sets.length > 0,
    repsSets: byReps.length,
    work: setsWork(byReps),
    // A set in parts weighs its heaviest part; its repetitions are already the sum of its parts.
    load: byReps.reduce((most, set) => {
      const parts = set.technique?.parts?.items.filter((part) => part.completedAt !== null) ?? [];
      const grams = parts.length
        ? Math.max(...parts.map((part) => part.loadGrams ?? 0))
        : (set.loadGrams ?? 0);
      return Math.max(most, workLoadGrams(grams, set.loadType));
    }, 0),
    reps: byReps.reduce((sum, set) => sum + (set.reps ?? 0), 0),
    seconds: byTime.reduce((sum, set) => sum + (set.seconds ?? 0), 0),
    timedSets: byTime.length,
    partsKind: sets.find((set) => set.technique?.parts)?.technique?.parts?.kind ?? null,
  };
}

/** "com rest-pause", "sem drop set", "drop set no lugar de rest-pause"; null when it stayed. */
function techniqueWords(before: Side, after: Side): string | null {
  const as = (kind: PartsKind | null): Technique | null =>
    kind === null ? null : { parts: { kind, pauseSeconds: null, items: [] }, extras: [], ways: [] };
  return changeWords(as(before.partsKind), as(after.partsKind));
}

/** The difference of the kilograms as they are shown, so a row never contradicts its numbers. */
function shownDiff(before: number, after: number): Diff {
  return workDiff((roundedKilograms(after) - roundedKilograms(before)) * 1000);
}

const strong = (text: string): ReasonPart => ({ text, strong: true });
const weak = (text: string): ReasonPart => ({ text, strong: false });
const technique = (text: string): ReasonPart => ({ text, strong: false, technique: true });

function reasonOf(before: Side, after: Side, groupHasWork: boolean): ReasonPart[] {
  if (!before.done) return [strong('novo desta vez')];
  if (!after.done) return [strong('não feito desta vez')];
  if (before.repsSets === 0 && after.repsSets === 0) {
    const time = strong(`tempo ${formatSetTime(before.seconds)} → ${formatSetTime(after.seconds)}`);
    return groupHasWork ? [time, weak('fora do trabalho')] : [time];
  }
  const loadChanged = Math.round(before.load / 100) !== Math.round(after.load / 100);
  const loadText = `carga ${formatLoad(before.load)} → ${formatLoad(after.load)} kg`;
  // A technique that came in, went out or changed takes the place of the weak part (mockup 236).
  const words = techniqueWords(before, after);
  if (before.repsSets !== after.repsSets) {
    const sets = strong(
      `${before.repsSets} → ${after.repsSets} ${after.repsSets === 1 ? 'série' : 'séries'}`,
    );
    if (words) return [sets, technique(words)];
    return loadChanged ? [sets, weak(loadText)] : [sets];
  }
  const repsChanged = before.reps !== after.reps;
  // The unit agrees with the number beside it: "3 → 1 série", "2 → 1 rep".
  const repsText = `${before.reps} → ${after.reps} ${after.reps === 1 ? 'rep' : 'reps'}`;
  if (loadChanged) {
    return [
      strong(loadText),
      words ? technique(words) : weak(repsChanged ? repsText : 'reps iguais'),
    ];
  }
  if (repsChanged) return [strong(repsText), words ? technique(words) : weak('carga igual')];
  return words ? [weak('carga e reps iguais'), technique(words)] : [weak('carga e reps iguais')];
}

function spokenOf(name: string, diff: Diff | null, reason: readonly ReasonPart[]): string {
  const amount = diff === null ? 'por tempo' : diff.spoken;
  return [name, amount, ...reason.map((part) => part.text.replaceAll('→', 'para'))].join(', ');
}

/** How much a change weighs in the order: the size of the shown difference; equal and timed last. */
function weight(diff: Diff | null): number {
  if (diff === null) return -2;
  if (diff.direction === 'same') return -1;
  return Number(diff.text.replace(/\D/g, ''));
}

function byWeight<T>(items: readonly T[], diffOf: (item: T) => Diff | null): T[] {
  return items
    .map((item, index) => ({ item, index, weight: weight(diffOf(item)) }))
    .sort((a, b) => b.weight - a.weight || a.index - b.index)
    .map((entry) => entry.item);
}

/**
 * What changed from the previous workout to this one (mockup 195): the difference of the work by
 * muscle group and by exercise, each exercise with its reason. Only done work sets count (the
 * warm-up stays out, as in the work); an exercise is matched by its exercise, and one without a done
 * work set on a side was not done there. The group is the one the exercise is in now, as the
 * workout carries it. The differences compare the kilograms as they are shown.
 */
export function workoutChanges(current: Workout, previous: Workout): WorkoutChanges {
  const ids: string[] = [];
  const rows = new Map<string, { before: WorkoutExercise[]; after: WorkoutExercise[] }>();
  const add = (exercise: WorkoutExercise, side: 'before' | 'after') => {
    let entry = rows.get(exercise.exerciseId);
    if (entry === undefined) {
      entry = { before: [], after: [] };
      rows.set(exercise.exerciseId, entry);
      ids.push(exercise.exerciseId);
    }
    entry[side].push(exercise);
  };
  current.exercises.forEach((exercise) => add(exercise, 'after'));
  previous.exercises.forEach((exercise) => add(exercise, 'before'));

  type Draft = { id: string; first: WorkoutExercise; before: Side; after: Side };
  const drafts: Draft[] = [];
  for (const id of ids) {
    const entry = rows.get(id);
    const first = entry?.after[0] ?? entry?.before[0];
    if (entry === undefined || first === undefined) continue;
    const before = sideOf(entry.before);
    const after = sideOf(entry.after);
    if (!before.done && !after.done) continue;
    drafts.push({ id, first, before, after });
  }

  const groupNames: string[] = [];
  const draftsByGroup = new Map<string, Draft[]>();
  for (const draft of drafts) {
    const name = draft.first.groupName;
    if (!draftsByGroup.has(name)) groupNames.push(name);
    draftsByGroup.set(name, [...(draftsByGroup.get(name) ?? []), draft]);
  }

  const groups: GroupChange[] = groupNames.map((groupName) => {
    const members = draftsByGroup.get(groupName) ?? [];
    const timedOnly = members.every((d) => d.before.repsSets === 0 && d.after.repsSets === 0);
    const exercises = members.map((draft): ExerciseChange => {
      const timed = draft.before.repsSets === 0 && draft.after.repsSets === 0;
      const diff = timed ? null : shownDiff(draft.before.work, draft.after.work);
      const reason = reasonOf(draft.before, draft.after, !timedOnly);
      const name = draft.first.exerciseName;
      return {
        exerciseId: draft.id,
        name,
        groupName,
        before: timed ? null : draft.before.work,
        after: timed ? null : draft.after.work,
        diff,
        reason,
        spoken: spokenOf(name, diff, reason),
      };
    });
    const before = members.reduce((sum, draft) => sum + draft.before.work, 0);
    const after = members.reduce((sum, draft) => sum + draft.after.work, 0);
    return {
      groupName,
      before,
      after,
      timedOnly,
      diff: shownDiff(before, after),
      exercises: byWeight(exercises, (item) => item.diff),
    };
  });

  const totalBefore = drafts.reduce((sum, draft) => sum + draft.before.work, 0);
  const totalAfter = drafts.reduce((sum, draft) => sum + draft.after.work, 0);
  return {
    previousDate: previous.date,
    total: shownDiff(totalBefore, totalAfter),
    groups: byWeight(groups, (group) => (group.timedOnly ? null : group.diff)),
  };
}
