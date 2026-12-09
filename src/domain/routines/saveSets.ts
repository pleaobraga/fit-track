import { formatLoad } from '@/domain/load';
import { convertLoad, workLoadGrams, type LoadType } from '@/domain/loadType';
import type { RoutineExerciseDraft, SetDraft } from '@/domain/routines/types';
import { describeSets } from '@/domain/routines/validate';
import { PARTS } from '@/domain/techniques/catalog';
import { changeWords, shapeChanged } from '@/domain/techniques/text';
import type { Technique } from '@/domain/techniques/types';
import { isDone, setLabel } from '@/domain/workouts/progress';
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
  /**
   * The first set whose technique changed, said (mockup 238): "Trab. 2 com rest-pause". Null when
   * the set count changed or no technique did: the button keeps its line.
   */
  detail: string | null;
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

const orNone = (technique: Technique | null | undefined): Technique | null => technique ?? null;

/**
 * A done set's technique as the routine plans it: each done part's load (in the exercise's type)
 * and repetitions become its planned pair, the extras' amounts their planned amounts; the ways and
 * the pause as they are. Nothing is left done.
 */
function asPlanned(technique: Technique | null, from: LoadType, to: LoadType): Technique | null {
  if (technique === null) return null;
  return {
    ...technique,
    parts: technique.parts && {
      ...technique.parts,
      items: technique.parts.items.map((part) => ({
        ...part,
        plannedLoadGrams:
          part.completedAt === null || part.loadGrams === null
            ? part.plannedLoadGrams
            : convertLoad(part.loadGrams, from, to),
        plannedReps: part.completedAt === null ? part.plannedReps : part.reps,
        loadGrams: null,
        reps: null,
        completedAt: null,
      })),
    },
    extras: technique.extras.map((extra) => ({
      ...extra,
      plannedAmount: extra.amount ?? extra.plannedAmount,
      amount: null,
    })),
  };
}

/** A set not done goes with its plan: its technique without anything done. */
function planOnly(technique: Technique | null): Technique | null {
  if (technique === null) return null;
  return {
    ...technique,
    parts: technique.parts && {
      ...technique.parts,
      items: technique.parts.items.map((part) => ({
        ...part,
        loadGrams: null,
        reps: null,
        completedAt: null,
      })),
    },
    extras: technique.extras.map((extra) => ({ ...extra, amount: null })),
  };
}

/** A plain set has no `technique` key, as before techniques. */
const withTechnique = (technique: Technique | null) => (technique ? { technique } : {});

/** The planned set the routine gets from a set of today. */
function nextSet(set: WorkoutSet, loadType: LoadType): SetDraft {
  return isDone(set)
    ? {
        kind: set.kind,
        loadGrams: todayLoad(set, loadType),
        reps: set.reps,
        seconds: set.seconds,
        ...withTechnique(asPlanned(orNone(set.technique), set.loadType, loadType)),
      }
    : {
        kind: set.kind,
        loadGrams: set.plannedLoadGrams,
        reps: set.plannedReps,
        seconds: set.plannedSeconds,
        ...withTechnique(planOnly(orNone(set.technique))),
      };
}

/** The done parts' loads in the exercise's type, by part; null for a part not done. */
function partLoads(set: WorkoutSet, loadType: LoadType): (number | null)[] {
  if (!isDone(set)) return [];
  return (set.technique?.parts?.items ?? []).map((part) =>
    part.completedAt === null || part.loadGrams === null
      ? null
      : convertLoad(part.loadGrams, set.loadType, loadType),
  );
}

/** "Trab. 2 com rest-pause", "Trab. 2 com 3 partes": the first set whose technique changed. */
function detailOf(planned: readonly SetDraft[], today: readonly WorkoutSet[]): string | null {
  for (let index = 0; index < today.length; index += 1) {
    const before = orNone(planned[index]?.technique);
    const after = orNone(today[index]?.technique);
    if (!shapeChanged(before, after)) continue;
    const label = setLabel([...today], index);
    const words = changeWords(before, after);
    if (words) return `${label} ${words}`;
    const count = after?.parts?.items.length ?? 0;
    return `${label} com ${count} ${count === 1 ? 'parte' : 'partes'}`;
  }
  return null;
}

/** "drop set em 8 partes", "com parciais": how one side of a changed set is said; null for none. */
function sideWords(
  before: Technique | null,
  after: Technique | null,
): { planned: string; next: string } | null {
  const a = before?.parts?.kind ?? null;
  const b = after?.parts?.kind ?? null;
  // A technique that came in, went out or was replaced is already in the names of the sheet.
  if (a !== b) return null;
  const countA = before?.parts?.items.length ?? 0;
  const countB = after?.parts?.items.length ?? 0;
  if (a !== null && countA !== countB) {
    const word = PARTS[a].word;
    return { planned: `${word} em ${countA} partes`, next: `${word} em ${countB} partes` };
  }
  const words = changeWords(before, after);
  if (words === null) return null;
  // "com parciais" today is "sem parciais" in the routine, and the other way round.
  const opposite = words.startsWith('com ')
    ? `sem ${words.slice(4)}`
    : words.startsWith('sem ')
      ? `com ${words.slice(4)}`
      : null;
  return opposite === null ? null : { planned: opposite, next: words };
}

/**
 * The lines of the save sheet when "Na ficha" and "Hoje" would read the same (mockup 250 · Tela 2):
 * the first set whose parts, extras or ways changed, "Trab. 1 · drop set em 8 partes" in the
 * routine and "Trab. 1 · drop set em 3 partes" today, with "e mais N séries" for the others; null
 * when no set changed that way.
 */
export function changedSetLines(
  planned: readonly SetDraft[],
  next: readonly SetDraft[],
): { planned: string; next: string } | null {
  const changed: { label: string; words: { planned: string; next: string } }[] = [];
  next.forEach((set, index) => {
    const words = sideWords(orNone(planned[index]?.technique), orNone(set.technique));
    if (words) changed.push({ label: setLabel([...next], index), words });
  });
  const first = changed[0];
  if (!first) return null;
  const more = changed.length - 1;
  const tail = more === 0 ? '' : ` e mais ${more} ${more === 1 ? 'série' : 'séries'}`;
  return {
    planned: `${first.label} · ${first.words.planned}${tail}`,
    next: `${first.label} · ${first.words.next}${tail}`,
  };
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
 * Techniques (mockup 238): a parts kind put, taken or changed, another number of parts, or an extra
 * or a way put or taken is 'sets'; another load of a done part is 'loads'; the repetitions of the
 * parts, the pause and the seconds of a way alone make no offer. A done set goes with its
 * technique as done, turned into a plan; one not done with its plan.
 */
export function setsOffer(
  entry: RoutineExerciseDraft,
  exercise: WorkoutExercise,
): SetsOffer | null {
  if (exercise.skipped || !exercise.sets.some(isDone)) return null;
  const loadType = exercise.defaultLoadType;
  const planned = entry.sets.map((set) => ({ ...set, seconds: set.seconds ?? null }));

  if (!sameKinds(planned, exercise.sets)) {
    const next = exercise.sets.map((set) => nextSet(set, loadType));
    return { kind: 'sets', planned, next, loadType, detail: null };
  }

  const detail = detailOf(planned, exercise.sets);
  if (detail !== null) {
    const next = exercise.sets.map((set) => nextSet(set, loadType));
    return { kind: 'sets', planned, next, loadType, detail };
  }

  const loadChanged = exercise.sets.some((set, index) => {
    const plannedLoad = planned[index]?.loadGrams ?? null;
    const load = isDone(set) ? todayLoad(set, loadType) : null;
    if (plannedLoad !== null && load !== null && load !== plannedLoad) return true;
    const plannedParts = planned[index]?.technique?.parts?.items ?? [];
    return partLoads(set, loadType).some((grams, part) => {
      const plannedPart = plannedParts[part]?.plannedLoadGrams ?? null;
      return grams !== null && plannedPart !== null && grams !== plannedPart;
    });
  });
  if (!loadChanged) return null;
  const next = planned.map((plannedSet, index): SetDraft => {
    const set = exercise.sets[index];
    if (set === undefined || !isDone(set)) return plannedSet;
    const load = todayLoad(set, loadType);
    const loads = partLoads(set, loadType);
    const technique = orNone(plannedSet.technique);
    const withLoad = { ...plannedSet, loadGrams: load ?? plannedSet.loadGrams };
    if (!technique?.parts) return withLoad;
    return {
      ...withLoad,
      technique: {
        ...technique,
        parts: {
          ...technique.parts,
          items: technique.parts.items.map((part, at) => ({
            ...part,
            plannedLoadGrams: loads[at] ?? part.plannedLoadGrams,
          })),
        },
      },
    };
  });
  return { kind: 'loads', planned, next, loadType, detail: null };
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
