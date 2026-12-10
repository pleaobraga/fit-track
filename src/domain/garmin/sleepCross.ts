import { workoutShortTitle, type TitleSource } from '@/domain/workouts/titles';

/** The score from which a night counts as good. */
export const GOOD_NIGHT = 80;
/** Workouts needed on each side before a comparison is said. */
export const CROSS_MINIMUM = 3;
/** Under this difference, in per cent, there is "sem diferença clara". */
export const CLEAR_DIFFERENCE = 3;

export type CrossWorkout = TitleSource & {
  routineId: string;
  /** The day of the workout: its night is the one that ends that day. */
  date: string;
  /** Ordered by this when two pairs tie. */
  startedAt: number;
  work: number;
  /** The score of that night; null with no night or no score. */
  nightScore: number | null;
};

export type SleepCross = {
  title: string;
  /** Rounded per cent of the good-night average over the weak-night one, minus 100. */
  percent: number;
  good: number;
  weak: number;
};

function average(values: number[]): number {
  return values.reduce((sum, value) => sum + value, 0) / values.length;
}

/**
 * The routine and variation whose work after a good night most clearly compares with its work
 * after a weak one: of the pairs with at least 3 workouts on each side, the one with most
 * workouts, a tie going to the most recent. Null when no pair has enough.
 */
export function sleepCross(workouts: CrossWorkout[]): SleepCross | null {
  const pairs = new Map<string, CrossWorkout[]>();
  for (const workout of workouts) {
    if (workout.nightScore === null) continue;
    const key = `${workout.routineId}:${workout.variationIndex}`;
    pairs.set(key, [...(pairs.get(key) ?? []), workout]);
  }
  let best: { list: CrossWorkout[]; latest: number } | null = null;
  for (const list of pairs.values()) {
    const good = list.filter((w) => (w.nightScore ?? 0) >= GOOD_NIGHT).length;
    if (good < CROSS_MINIMUM || list.length - good < CROSS_MINIMUM) continue;
    const latest = Math.max(...list.map((w) => w.startedAt));
    if (
      best === null ||
      list.length > best.list.length ||
      (list.length === best.list.length && latest > best.latest)
    ) {
      best = { list, latest };
    }
  }
  if (best === null) return null;
  const good = best.list.filter((w) => (w.nightScore ?? 0) >= GOOD_NIGHT);
  const weak = best.list.filter((w) => (w.nightScore ?? 0) < GOOD_NIGHT);
  const weakAverage = average(weak.map((w) => w.work));
  const percent =
    weakAverage === 0 ? 0 : Math.round((average(good.map((w) => w.work)) / weakAverage - 1) * 100);
  const latest = best.list.reduce((a, b) => (b.startedAt > a.startedAt ? b : a));
  return { title: workoutShortTitle(latest), percent, good: good.length, weak: weak.length };
}

/** "Na Ficha B" or "Na ficha Peito e costas". */
function onRoutine(title: string): string {
  return /^ficha\b/i.test(title) ? `Na ${title}` : `Na ficha ${title}`;
}

/** The sentence in parts, so the middle can be drawn in bold. */
export function sleepCrossText(cross: SleepCross): {
  before: string;
  strong: string;
  after: string;
} {
  const before = `${onRoutine(cross.title)}, depois de noite com nota ${GOOD_NIGHT} ou mais, `;
  const after = ` (${cross.good} treinos contra ${cross.weak}).`;
  if (Math.abs(cross.percent) < CLEAR_DIFFERENCE) {
    return { before: `${before}o trabalho foi `, strong: 'sem diferença clara', after };
  }
  return {
    before: `${before}você fez `,
    strong: `${Math.abs(cross.percent)}% ${cross.percent > 0 ? 'mais' : 'menos'} trabalho`,
    after,
  };
}

export const NOT_ENOUGH_TO_CROSS =
  'Ainda não dá para comparar sono e treino: são precisos 3 treinos da mesma ficha de cada lado (noite boa e noite fraca).';
export const NO_SLEEP_TONIGHT = 'Sem sono registrado esta noite. O relógio estava no pulso?';
