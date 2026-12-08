import { formatLoad } from '@/domain/load';
import { convertLoad, workLoadGrams, type LoadType } from '@/domain/loadType';
import type { RoutineExerciseDraft, SetDraft } from '@/domain/routines/types';
import { describeSets } from '@/domain/routines/validate';
import { isDone } from '@/domain/workouts/progress';
import type { WorkoutExercise, WorkoutSet } from '@/domain/workouts/types';

/** What today changed against the routine: the sets themselves, or only their loads. */
export type SetsOfferKind = 'sets' | 'loads';

export type SetsOffer = {
  kind: SetsOfferKind;
  /** The routine's planned sets of the exercise, as the workout started from them. */
  planned: SetDraft[];
  /** The planned sets the routine gets on "Salvar". */
  next: SetDraft[];
  /** The exercise's load type: how the loads of `planned` and `next` are written. */
  loadType: LoadType;
};

/** The words of the button, the sheet and the notice (mockups 214, 215 and 216). */
export const SAVE_SETS_TEXT = {
  button: { sets: 'Atualizar as séries da ficha', loads: 'Atualizar as cargas da ficha' },
  title: { sets: 'Atualizar as séries da ficha?', loads: 'Atualizar as cargas da ficha?' },
  saved: { sets: 'Séries atualizadas na ficha', loads: 'Cargas atualizadas na ficha' },
  sentence: {
    sets: 'Os próximos treinos começam com estas séries, cargas e repetições. Uma série ainda não feita entra com o previsto.',
    loads:
      'Os próximos treinos começam com estas cargas. As repetições previstas continuam as da ficha.',
  },
} as const;

/** A done set's load in the exercise's load type; null when it has none. */
function todayLoad(set: WorkoutSet, loadType: LoadType): number | null {
  return set.loadGrams === null ? null : convertLoad(set.loadGrams, set.loadType, loadType);
}

function sameKinds(planned: readonly SetDraft[], today: readonly WorkoutSet[]): boolean {
  return (
    planned.length === today.length &&
    planned.every((set, index) => set.kind === today[index]?.kind)
  );
}

/**
 * What saving today's sets would change in the routine (user, 08/12/2026), or null when nothing:
 * - 'sets': the kinds of the sets, in order, differ from the planned ones. The routine gets today's
 *   sets: a done one with its load, reps and time; one not done with its planned values.
 * - 'loads': same sets, and a done set has another load than a planned load that is not empty. The
 *   routine keeps its sets, reps and times and gets today's loads in the done sets.
 * Reps or times alone never make an offer ("se alterar repetições isso não deve aparecer"). A
 * skipped exercise, or one with no set done, has none.
 */
export function setsOffer(
  entry: RoutineExerciseDraft,
  exercise: WorkoutExercise,
): SetsOffer | null {
  if (exercise.skipped || !exercise.sets.some(isDone)) return null;
  const loadType = exercise.defaultLoadType;
  const planned = entry.sets.map((set) => ({ ...set, seconds: set.seconds ?? null }));

  if (!sameKinds(planned, exercise.sets)) {
    const next = exercise.sets.map((set): SetDraft =>
      isDone(set)
        ? {
            kind: set.kind,
            loadGrams: todayLoad(set, loadType),
            reps: set.reps,
            seconds: set.seconds,
          }
        : {
            kind: set.kind,
            loadGrams: set.plannedLoadGrams,
            reps: set.plannedReps,
            seconds: set.plannedSeconds,
          },
    );
    return { kind: 'sets', planned, next, loadType };
  }

  const loadChanged = exercise.sets.some((set, index) => {
    const plannedLoad = planned[index]?.loadGrams ?? null;
    const load = isDone(set) ? todayLoad(set, loadType) : null;
    return plannedLoad !== null && load !== null && load !== plannedLoad;
  });
  if (!loadChanged) return null;
  const next = planned.map((plannedSet, index): SetDraft => {
    const set = exercise.sets[index];
    const load = set !== undefined && isDone(set) ? todayLoad(set, loadType) : null;
    return load === null ? plannedSet : { ...plannedSet, loadGrams: load };
  });
  return { kind: 'loads', planned, next, loadType };
}

/** The heaviest load of the work sets (of all of them when there is none), in total grams. */
function heaviest(
  sets: readonly { kind: SetDraft['kind']; loadGrams: number | null }[],
  loadType: LoadType,
): number | null {
  const pool = sets.some((set) => set.kind === 'work')
    ? sets.filter((set) => set.kind === 'work')
    : sets;
  const loads = pool.map((set) => set.loadGrams).filter((grams): grams is number => grams !== null);
  return loads.length === 0 ? null : workLoadGrams(Math.max(...loads), loadType);
}

/** The second line of the button, as data: the heaviest loads, or the sets before and after. */
export type OfferLine =
  | { kind: 'loads'; planned: number | null; today: number | null }
  | { kind: 'sets'; planned: string; next: string };

export function offerLine(offer: SetsOffer): OfferLine {
  if (offer.kind === 'sets') {
    return { kind: 'sets', planned: describeSets(offer.planned), next: describeSets(offer.next) };
  }
  // Today's heaviest load is among the done sets: the others keep their planned load in `next`.
  const changedIndexes = offer.next
    .map((set, index) => (set.loadGrams !== offer.planned[index]?.loadGrams ? index : -1))
    .filter((index) => index >= 0);
  const todaySets = offer.next.filter(
    (set, index) => changedIndexes.includes(index) || set.kind === 'work',
  );
  return {
    kind: 'loads',
    planned: heaviest(offer.planned, offer.loadType),
    today: heaviest(todaySets, offer.loadType),
  };
}

function kg(grams: number): string {
  return `${formatLoad(grams)} kg`;
}

/** "na ficha 60 kg · hoje 67,6 kg" (mockup 216 · Tela 3). */
export function loadsLine(line: { planned: number | null; today: number | null }): string {
  const parts: string[] = [];
  if (line.planned !== null) parts.push(`na ficha ${kg(line.planned)}`);
  if (line.today !== null) parts.push(`hoje ${kg(line.today)}`);
  return parts.join(' · ');
}

/** The second line of the notice after saving: what the routine has now. */
export function savedLine(offer: SetsOffer): string {
  const line = offerLine(offer);
  if (line.kind === 'sets') return `agora ${line.next}`;
  return line.today === null ? '' : `agora ${kg(line.today)}`;
}
