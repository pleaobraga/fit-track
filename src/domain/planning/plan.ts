import { addDays, isoWeekday, mondayOf } from './calendar';
import type { DoneFact, PlanInput, PlanResult, PlanRoutine, PlannedDay } from './types';

/** How far back from today the simulation starts, at most. */
const MAX_LOOKBACK_DAYS = 56;

/**
 * What the simulation knows about a routine: its latest workout, real or assumed, and, for a
 * routine on fixed weekdays, its pending occurrences, one per marked day not yet trained.
 */
type RoutineState = {
  lastDoneDate: string | null;
  lastVariation: number | null;
  pending: Occurrence[];
};

/**
 * A pending occurrence: `due` is the effective date (marked day plus the weekly delay), and
 * `origin` is when it first fell due, which only breaks ties between occurrences due the same
 * day (a leftover brought forward to Monday keeps its place in line).
 */
type Occurrence = { due: string; origin: string };

/** When a routine falls due, and since when (the same, unless it is a leftover brought forward). */
type Due = Occurrence;

function isOlder(a: Due, b: Due | null): boolean {
  if (b === null) return true;
  return a.due !== b.due ? a.due < b.due : a.origin < b.origin;
}

/**
 * What the simulation carries from one day to the next beyond each routine's own state.
 * `delay` is the weekly delay: the days that absences pushed the fixed-weekday routines in the
 * current week. `usedUp` holds the occurrences ("routineId date") that a workout done ahead of
 * time already took, so they are never born. `weekHadWorkout` tells whether any workout, real
 * or assumed, happened since the week began.
 */
type Simulation = {
  routines: PlanRoutine[];
  states: Map<string, RoutineState>;
  delay: number;
  usedUp: Set<string>;
  weekHadWorkout: boolean;
};

/** The marked days of a routine on fixed weekdays, or null for any other routine. */
function markedWeekdays(routine: PlanRoutine): number[] | null {
  return routine.recurrence.type === 'weekdays' ? routine.recurrence.weekdays : null;
}

/** The oldest of the pending occurrences, or null when there is none. */
function oldest(pending: Occurrence[]): Occurrence | null {
  return pending.reduce<Occurrence | null>(
    (best, item) => (isOlder(item, best) ? item : best),
    null,
  );
}

/**
 * When a routine falls due, or null when it does not right now: a routine resting a number of
 * days falls due after its last workout, one on fixed weekdays when its oldest occurrence does.
 */
function dueDate(routine: PlanRoutine, state: RoutineState): Due | null {
  if (routine.recurrence.type === 'weekdays') return oldest(state.pending);
  const due =
    state.lastDoneDate === null
      ? routine.startDate
      : addDays(state.lastDoneDate, routine.recurrence.restDays + 1);
  return { due, origin: due };
}

/**
 * Start of `monday`. What the week before left pending is carried over, at most one occurrence
 * per routine (the oldest), and the weekly delay is the number carried. Every leftover is due
 * by Monday at the latest, so the leftovers take the first days of the week, in the order they
 * fell due; the week's own occurrences follow. A week without any workout carries nothing: the
 * new week starts on the marked days.
 */
function startWeek(sim: Simulation, monday: string): void {
  let carried = 0;
  for (const state of sim.states.values()) {
    const keep = sim.weekHadWorkout ? oldest(state.pending) : null;
    state.pending =
      keep === null ? [] : [{ due: keep.due < monday ? keep.due : monday, origin: keep.origin }];
    if (keep !== null) carried += 1;
  }
  sim.delay = carried;
  sim.weekHadWorkout = false;
}

/**
 * Every marked day, from the routine's start date, makes its own occurrence, due on the day
 * plus the weekly delay. A new occurrence never takes the place of a pending one.
 */
function bornOn(sim: Simulation, day: string): void {
  const weekday = isoWeekday(day);
  for (const routine of sim.routines) {
    const state = sim.states.get(routine.id);
    if (!state || !markedWeekdays(routine)?.includes(weekday)) continue;
    if (routine.startDate > day || sim.usedUp.has(`${routine.id} ${day}`)) continue;
    const due = addDays(day, sim.delay);
    state.pending.push({ due, origin: due });
  }
}

/** One more day of weekly delay: every pending occurrence falls due a day later. */
function delayWeek(sim: Simulation): void {
  sim.delay += 1;
  for (const state of sim.states.values()) {
    state.pending = state.pending.map((item) => ({
      due: addDays(item.due, 1),
      origin: addDays(item.origin, 1),
    }));
  }
}

/**
 * A workout of a fixed-weekday routine on `day` takes off its oldest pending occurrence. With
 * none pending, it uses up the next marked day of the same week, if there is one.
 */
function takeOccurrence(
  sim: Simulation,
  routine: PlanRoutine,
  state: RoutineState,
  day: string,
): void {
  const first = oldest(state.pending);
  if (first) {
    state.pending.splice(state.pending.indexOf(first), 1);
    return;
  }
  const marked = markedWeekdays(routine) ?? [];
  const sunday = addDays(mondayOf(day), 6);
  for (let next = addDays(day, 1); next <= sunday; next = addDays(next, 1)) {
    if (marked.includes(isoWeekday(next)) && next >= routine.startDate) {
      sim.usedUp.add(`${routine.id} ${next}`);
      return;
    }
  }
}

/** The routine that enters `day`: the one due for longest, the first in the list on a tie. */
function pickCandidate(
  routines: PlanRoutine[],
  states: Map<string, RoutineState>,
  day: string,
): PlanRoutine | null {
  let best: PlanRoutine | null = null;
  let bestDue: Due | null = null;
  for (const routine of routines) {
    if (routine.startDate > day) continue;
    const state = states.get(routine.id);
    const due = state ? dueDate(routine, state) : null;
    if (due === null || due.due > day) continue;
    if (isOlder(due, bestDue)) {
      best = routine;
      bestDue = due;
    }
  }
  return best;
}

/** The variation after the last one done; the first when it was never done or the last one was reached. */
function nextVariation(routine: PlanRoutine, state: RoutineState): number {
  if (state.lastVariation === null) return 0;
  return (state.lastVariation + 1) % Math.max(1, routine.variationCount);
}

function groupByDate<T extends { date: string }>(facts: T[]): Map<string, T[]> {
  const byDate = new Map<string, T[]>();
  for (const fact of facts) {
    const group = byDate.get(fact.date);
    if (group) group.push(fact);
    else byDate.set(fact.date, [fact]);
  }
  return byDate;
}

/**
 * Works out which routine is planned on each day from today to `until`, and which past days
 * were planned but left without a record. Nothing here is stored: it is recomputed from the
 * facts (workouts and absences) every time.
 */
export function buildPlan(input: PlanInput): PlanResult {
  const { routines, today, autoSince } = input;
  const planned: PlannedDay[] = [];
  const missed: PlanResult['missed'] = [];
  if (routines.length === 0) return { planned, missed };

  const earliest = autoSince < today ? autoSince : today;
  const floor = addDays(today, -MAX_LOOKBACK_DAYS);
  const startDay = mondayOf(earliest < floor ? floor : earliest);
  const lastDay = input.until < today ? today : input.until;

  const states = new Map<string, RoutineState>(
    routines.map((routine) => [
      routine.id,
      { lastDoneDate: null, lastVariation: null, pending: [] },
    ]),
  );
  const sim: Simulation = { routines, states, delay: 0, usedUp: new Set(), weekHadWorkout: false };
  const routinesById = new Map(routines.map((routine) => [routine.id, routine]));
  const rememberWorkout = (fact: DoneFact): RoutineState | undefined => {
    const state = states.get(fact.routineId);
    if (state) {
      state.lastDoneDate = fact.date;
      state.lastVariation = fact.variationIndex;
    }
    return state;
  };
  const applyDone = (fact: DoneFact) => {
    const routine = routinesById.get(fact.routineId);
    const state = rememberWorkout(fact);
    if (routine && state && markedWeekdays(routine)) takeOccurrence(sim, routine, state, fact.date);
  };

  // Workouts before the first simulated day still set when each routine falls due and which
  // variation comes next. They come from weeks that are not simulated, so no occurrence is
  // affected. `Array.sort` is stable, so workouts of the same day keep their given order.
  input.done
    .filter((fact) => fact.date < startDay)
    .sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0))
    .forEach(rememberWorkout);

  const doneByDate = groupByDate(input.done.filter((fact) => fact.date >= startDay));
  const absencesByDate = groupByDate(input.absences);
  const dismissedDates = new Set(input.dismissed);

  for (let day = startDay; day <= lastDay; day = addDays(day, 1)) {
    if (isoWeekday(day) === 1) startWeek(sim, day);
    bornOn(sim, day);

    const doneToday = doneByDate.get(day) ?? [];
    const absencesToday = absencesByDate.get(day) ?? [];
    const hasRecord = doneToday.length > 0 || absencesToday.length > 0;
    // The candidate is picked before the day's facts: a delay from today applies tomorrow.
    const candidate = pickCandidate(routines, states, day);

    if (day < today || (day === today && hasRecord)) {
      // Only the facts count.
      // A day is lost when it was missed (listed in `missed`) or holds an absence and no
      // workout. When the day's candidate is a fixed-weekday routine, the week is delayed.
      let lost = absencesToday.length > 0 && doneToday.length === 0;
      if (day < today && candidate && !hasRecord && day >= autoSince && !dismissedDates.has(day)) {
        missed.push({ date: day, routineId: candidate.id });
        lost = true;
      }
      if (lost && candidate && markedWeekdays(candidate)) delayWeek(sim);
      if (doneToday.length > 0) sim.weekHadWorkout = true;
      doneToday.forEach(applyDone);
    } else if (candidate) {
      // Today or later: the candidate is planned, and the simulation assumes it gets done.
      const state = states.get(candidate.id);
      if (state) {
        const variationIndex = nextVariation(candidate, state);
        planned.push({ date: day, routineId: candidate.id, variationIndex });
        sim.weekHadWorkout = true;
        applyDone({ date: day, routineId: candidate.id, variationIndex });
      }
    }
  }

  return { planned, missed };
}
