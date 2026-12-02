import { normalizeText } from '@/domain/text';

import { workDiff, type Diff } from './comparison';
import { roundedKilograms, setsWork, type WorkCandidate } from './work';

/** A done work set of a week, as `listWorkSetsBetween` reads it. */
export type WeekWorkSet = WorkCandidate & {
  workoutId: string;
  groupId: string;
  groupName: string;
  seconds: number | null;
};

export type GroupWork = {
  groupId: string;
  name: string;
  /** In gram-repetitions, by `setsWork`. */
  work: number;
  /** Done work sets of the group in the week, by reps and by time. */
  sets: number;
  /** `work` over the biggest work of the week; 0 when the biggest is 0. */
  fraction: number;
  /** Against the group's work the week before (0 if it had none); null when that week had no workout. */
  diff: Diff | null;
};

/** A group whose done work sets in the week were all by time: it has no work, only a count and a time. */
export type TimedGroup = { groupId: string; name: string; sets: number; seconds: number };

export type WeekVolume = {
  work: number;
  /** Workouts with at least one done work set in the week. */
  workoutCount: number;
  /** Done work sets, by reps and by time. */
  setCount: number;
  /** Biggest work first; a tie by the normalized name. */
  groups: GroupWork[];
  /** Longest time first; a tie by the normalized name. */
  timedGroups: TimedGroup[];
  /** Some done work set of the week is by time (a group of `groups` may have some too). */
  hasTimedSets: boolean;
  /** Against the week before; null when that week had no workout. */
  diff: Diff | null;
};

/** `workDiff` between the rounded kilograms, so the arrow never contradicts the two numbers shown. */
export function weekWorkDiff(current: number, previous: number): Diff {
  return workDiff((roundedKilograms(current) - roundedKilograms(previous)) * 1000);
}

/**
 * What follows the arrow in the work card: "que na semana anterior"; "igual à semana anterior" (no
 * arrow); "nenhum treino na semana anterior" (null). When the comparison stops at the same weekday
 * (`sameWeekday`): "em 7 dias"; "igual a 7 dias atrás"; "nenhum treino 7 dias atrás".
 */
export function previousWeekNote(diff: Diff | null, sameWeekday: boolean): string {
  if (sameWeekday) {
    if (diff === null) return 'nenhum treino 7 dias atrás';
    return diff.direction === 'same' ? 'igual a 7 dias atrás' : 'em 7 dias';
  }
  if (diff === null) return 'nenhum treino na semana anterior';
  return diff.direction === 'same' ? 'igual à semana anterior' : 'que na semana anterior';
}

/**
 * "1.150 kg a mais que na semana anterior"; "igual à semana anterior". When the comparison stops at
 * the same weekday (`sameWeekday`): "1.150 kg a mais em 7 dias"; "igual a 7 dias atrás".
 */
export function spokenAgainstPreviousWeek(diff: Diff, sameWeekday: boolean): string {
  if (diff.direction === 'same') {
    return sameWeekday ? 'igual a 7 dias atrás' : 'igual à semana anterior';
  }
  return `${diff.spoken} ${sameWeekday ? 'em 7 dias' : 'que na semana anterior'}`;
}

/** "1 série", "15 séries". */
export function setCountText(count: number): string {
  return `${count} ${count === 1 ? 'série' : 'séries'}`;
}

/** The sets that count: done work sets. The query already filters, the domain does not trust it. */
function countingSets(sets: readonly WeekWorkSet[]): WeekWorkSet[] {
  return sets.filter((set) => set.kind === 'work' && set.completedAt !== null);
}

type Bucket = { groupId: string; name: string; sets: WeekWorkSet[] };

/** The sets by group, in the order the groups first appear; the name is the first set's. */
function bucketsOf(sets: readonly WeekWorkSet[]): Bucket[] {
  const byGroup = new Map<string, Bucket>();
  for (const set of sets) {
    const bucket = byGroup.get(set.groupId);
    if (bucket === undefined) {
      byGroup.set(set.groupId, { groupId: set.groupId, name: set.groupName, sets: [set] });
    } else {
      bucket.sets.push(set);
    }
  }
  return [...byGroup.values()];
}

function byName(a: { name: string }, b: { name: string }): number {
  const left = normalizeText(a.name);
  const right = normalizeText(b.name);
  if (left < right) return -1;
  return left > right ? 1 : 0;
}

/**
 * The work of a week by muscle group, against the week before. Only done work sets count; warm-ups
 * and pending sets are left out of everything. A set by time has no work: a group with only those
 * goes to `timedGroups`, with a count and a time.
 */
export function weekVolume(
  current: readonly WeekWorkSet[],
  previous: readonly WeekWorkSet[],
): WeekVolume {
  const sets = countingSets(current);
  const previousSets = countingSets(previous);
  const hadWorkouts = previousSets.length > 0;

  const previousWork = new Map<string, number>();
  for (const bucket of bucketsOf(previousSets)) {
    previousWork.set(bucket.groupId, setsWork(bucket.sets));
  }

  const buckets = bucketsOf(sets);
  const rows = buckets
    .filter((bucket) => bucket.sets.some((set) => set.measure === 'reps'))
    .map((bucket) => ({
      groupId: bucket.groupId,
      name: bucket.name,
      work: setsWork(bucket.sets),
      sets: bucket.sets.length,
    }));
  const biggest = Math.max(0, ...rows.map((row) => row.work));
  const groups = rows
    .map((row): GroupWork => ({
      ...row,
      fraction: biggest === 0 ? 0 : row.work / biggest,
      diff: hadWorkouts ? weekWorkDiff(row.work, previousWork.get(row.groupId) ?? 0) : null,
    }))
    .sort((a, b) => b.work - a.work || byName(a, b));

  const timedGroups = buckets
    .filter((bucket) => bucket.sets.every((set) => set.measure === 'time'))
    .map((bucket): TimedGroup => ({
      groupId: bucket.groupId,
      name: bucket.name,
      sets: bucket.sets.length,
      seconds: bucket.sets.reduce((sum, set) => sum + (set.seconds ?? 0), 0),
    }))
    .sort((a, b) => b.seconds - a.seconds || byName(a, b));

  const work = setsWork(sets);
  return {
    work,
    workoutCount: new Set(sets.map((set) => set.workoutId)).size,
    setCount: sets.length,
    groups,
    timedGroups,
    hasTimedSets: sets.some((set) => set.measure === 'time'),
    diff: hadWorkouts ? weekWorkDiff(work, setsWork(previousSets)) : null,
  };
}
