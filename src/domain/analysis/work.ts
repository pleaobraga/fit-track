import { workLoadGrams, type LoadType } from '@/domain/loadType';
import type { Measure } from '@/domain/measure';
import { SHORT_LABEL_PATTERN } from '@/domain/routines/recurrence';
import { techniqueWork } from '@/domain/techniques/summary';
import type { Technique } from '@/domain/techniques/types';
import { hasCustomVariationName, type TitleSource } from '@/domain/workouts/titles';
import type { SetKind } from '@/domain/workouts/types';

/** The sentence every screen uses to say timed sets are not part of the work. */
export const TIMED_SETS_NOTE = 'Séries por tempo não entram no trabalho (carga × repetições).';

/** Work is kept in gram-reps (load in grams × reps) and only rounded when shown. */
export type WorkCandidate = {
  kind: SetKind;
  measure: Measure;
  loadGrams: number | null;
  reps: number | null;
  completedAt: number | null;
  /** How `loadGrams` was written: a side counts twice in the work. */
  loadType: LoadType;
  /** With parts, the work is the sum of the done parts' (their own load × repetitions). */
  technique?: Technique | null;
};

/**
 * The work of one set: the load the work counts (a side twice) × repetitions. A load of 0 gives 0.
 */
export function setWork(loadGrams: number, reps: number, loadType: LoadType): number {
  return workLoadGrams(loadGrams, loadType) * reps;
}

/** The work of one set as recorded, whatever its kind: its parts' when it has them. */
export function candidateWork(
  set: Omit<WorkCandidate, 'kind' | 'measure' | 'completedAt'>,
): number {
  const parts = set.technique?.parts;
  if (parts) return techniqueWork(parts.items, set.loadType);
  if (set.loadGrams === null || set.reps === null) return 0;
  return setWork(set.loadGrams, set.reps, set.loadType);
}

/** Done work sets measured by reps; warm-up, pending and timed sets give 0. */
export function setsWork(sets: readonly WorkCandidate[]): number {
  let total = 0;
  for (const set of sets) {
    if (set.kind !== 'work' || set.measure !== 'reps' || set.completedAt === null) continue;
    total += candidateWork(set);
  }
  return total;
}

export function roundedKilograms(work: number): number {
  return Math.round(work / 1000);
}

/** Whole kilograms with a dot every three digits, without the unit: "1.840" (axis labels). */
export function formatWorkNumber(work: number): string {
  return String(roundedKilograms(work)).replace(/\B(?=(\d{3})+(?!\d))/g, '.');
}

/** Whole kilograms with the unit: "1.840 kg". */
export function formatWork(work: number): string {
  return `${formatWorkNumber(work)} kg`;
}

/**
 * How the work of a workout compares with the previous one of the same variation. The rounded
 * kilograms are compared, so what is shown never contradicts the verdict. The automatic label of
 * a "Ficha X" with several variations is named ("na A1 anterior"); any other case says "vez".
 *
 * With `previous` null and `firstWhere` given (the variation was done before, only elsewhere), the
 * first time is "neste local" ('place': the workout has a place) or "sem local" ('none'). Absent or
 * null: today's sentences, the plain ones of the first time (the variation was never done).
 */
export function compareWorkText(
  current: number,
  previous: number | null,
  source: TitleSource,
  firstWhere?: 'place' | 'none' | null,
): string {
  const { lead, rest } = compareWork(current, previous, source, firstWhere);
  return lead === null ? rest : `${lead.text} ${rest}`;
}

/**
 * The comparison of `compareWorkText` in two parts: `lead`, the amount with "a mais" / "a menos"
 * and the way it went, drawn in green or red (mockup 180), or null when nothing went up or down;
 * and `rest`, the remaining words.
 */
export type WorkComparison = {
  lead: { text: string; direction: 'up' | 'down' } | null;
  rest: string;
};

export function compareWork(
  current: number,
  previous: number | null,
  source: TitleSource,
  firstWhere?: 'place' | 'none' | null,
): WorkComparison {
  const mentionsLabel =
    !hasCustomVariationName(source) &&
    SHORT_LABEL_PATTERN.test(source.routineName.trim()) &&
    source.variationCount > 1;
  if (previous === null)
    return { lead: null, rest: firstTimeText(source, mentionsLabel, firstWhere) };
  const difference = roundedKilograms(current) - roundedKilograms(previous);
  const before = mentionsLabel ? `${source.variationLabel} anterior` : 'vez anterior';
  if (difference === 0) return { lead: null, rest: `igual à ${before}` };
  const amount = formatWorkNumber(Math.abs(difference) * 1000);
  const up = difference > 0;
  return {
    lead: { text: `${amount} kg a ${up ? 'mais' : 'menos'}`, direction: up ? 'up' : 'down' },
    rest: `que na ${before}`,
  };
}

function firstTimeText(
  source: TitleSource,
  mentionsLabel: boolean,
  firstWhere?: 'place' | 'none' | null,
): string {
  if (firstWhere)
    return firstWhere === 'place' ? 'primeira vez neste local' : 'primeira vez sem local';
  if (mentionsLabel) return `primeira vez da ${source.variationLabel}`;
  return source.variationCount > 1 ? 'primeira vez desta variação' : 'primeira vez desta ficha';
}
