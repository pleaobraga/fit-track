import { formatLoad } from '@/domain/load';
import {
  footNext,
  nextStep,
  roundOf,
  roundTitle,
  tagText,
  type RoundMember,
} from '@/domain/workouts/groupRounds';
import { setLabel } from '@/domain/workouts/progress';
import type { WorkoutExercise, WorkoutSet } from '@/domain/workouts/types';
import { formatSetTime } from '@/domain/measure';

import type { RoundRow } from './RoundSheet';

export type GroupOnScreen = {
  /** "Bi-set · 1 de 2". */
  tag: string;
  /** The second line of the foot when the set on the card is concluded; null with nothing to say. */
  footLine: string | null;
  /** Where the screen goes by itself once the set on the card is done; null: it stays. */
  nextPosition: number | null;
  /** "Bi-set · volta 2 de 4". */
  title: string;
  rows: RoundRow[];
  /** The position of each row's exercise in the workout. */
  positions: number[];
  key: number;
};

/** "Trab. 2 · 33,8 kg cada lado × 9": a set of the round, as done or as planned. */
function setLine(sets: WorkoutSet[], set: WorkoutSet): string {
  const index = sets.indexOf(set);
  const done = set.completedAt !== null;
  const load = done ? set.loadGrams : set.plannedLoadGrams;
  const pieces: string[] = [];
  if (load !== null)
    pieces.push(`${formatLoad(load)} kg${set.loadType === 'per_side' ? ' cada lado' : ''}`);
  if (set.measure === 'time') {
    const seconds = done ? set.seconds : set.plannedSeconds;
    if (seconds !== null) pieces.push(formatSetTime(seconds));
  } else {
    const reps = done ? set.reps : set.plannedReps;
    if (reps !== null) pieces.push(String(reps));
  }
  const numbers = pieces.join(' × ');
  const label = setLabel(sets, index);
  return numbers ? `${label} · ${numbers}` : label;
}

/**
 * The group of the exercise at `position` on the set screen (mockup 231), around the set on the
 * card; null outside a group.
 */
export function groupOnScreen(
  exercises: readonly WorkoutExercise[],
  position: number,
  currentSetId: string | null,
): GroupOnScreen | null {
  const group = exercises[position]?.group ?? null;
  if (group === null) return null;
  const positions = exercises.flatMap((exercise, index) =>
    exercise.group?.key === group.key ? [index] : [],
  );
  const memberExercises = positions.map((index) => exercises[index]!);
  const members: RoundMember[] = memberExercises.map((exercise) => ({
    name: exercise.exerciseName,
    skipped: exercise.skipped,
    sets: exercise.sets,
  }));
  const memberIndex = positions.indexOf(position);
  const step = currentSetId === null ? null : nextStep(members, currentSetId);
  const round = currentSetId === null ? null : roundOf(members, currentSetId);
  const rows: RoundRow[] = memberExercises.map((exercise, index) => {
    const work = exercise.sets.filter((set) => set.kind === 'work');
    const set = round
      ? work[round.round - 1]
      : (exercise.sets.find((item) => item.completedAt === null) ?? exercise.sets.at(-1));
    return {
      name: exercise.exerciseName,
      line: set ? setLine(exercise.sets, set) : null,
      state: index === memberIndex ? 'now' : set && set.completedAt !== null ? 'done' : 'todo',
    };
  });
  return {
    tag: tagText(group.kind, memberIndex, positions.length),
    footLine: currentSetId === null ? null : footNext(members, currentSetId),
    nextPosition: step && step.member !== memberIndex ? (positions[step.member] ?? null) : null,
    title: roundTitle(group.kind, round),
    rows,
    positions,
    key: group.key,
  };
}
