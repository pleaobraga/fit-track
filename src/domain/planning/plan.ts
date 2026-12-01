import { addDays, isoWeekday, mondayOf } from './calendar';
import type { DoneFact, PlanInput, PlanResult, PlanRoutine, PlannedDay } from './types';

/** How far back from today the simulation starts, at most. */
const MAX_LOOKBACK_DAYS = 56;

/**
 * What the simulation knows about a routine: its latest workout, real or assumed, and, for a
 * routine on fixed weekdays, the effective date of its one pending occurrence (the marked day
 * plus the weekly delay), or null when none is pending.
 */
type RoutineState = {
  lastDoneDate: string | null;
  lastVariation: number | null;
  pendingDue: string | null;
};

/**
 * What the simulation carries from one day to the next beyond each routine's own state.
 * `delay` is the weekly delay: the days that absences pushed the fixed-weekday routines in the
 * current week. `usedUp` holds the occurrences ("routineId date") that a workout done ahead of
 * time already took, so they are never born.
 */
type Simulation = {
  routines: PlanRoutine[];
  states: Map<string, RoutineState>;
  delay: number;
  usedUp: Set<string>;
};

/** The marked days of a routine on fixed weekdays, or null for any other routine. */
function markedWeekdays(routine: PlanRoutine): number[] | null {
  return routine.recurrence.type === 'weekdays' ? routine.recurrence.weekdays : null;
}

/**
 * The day a routine falls due, or null when it does not right now: a routine resting a number of
 * days falls due after its last workout, one on fixed weekdays when its pending occurrence does.
 */
function dueDate(routine: PlanRoutine, state: RoutineState): string | null {
  if (routine.recurrence.type === 'weekdays') return state.pendingDue;
  if (state.lastDoneDate === null) return routine.startDate;
  return addDays(state.lastDoneDate, routine.recurrence.restDays + 1);
}

/**
 * Start of a week (Monday): the delay is the number of occurrences left over from the week
 * before, and zero when nothing was left.
 */
function startWeek(sim: Simulation): void {
  let leftOver = 0;
  for (const state of sim.states.values()) {
    if (state.pendingDue !== null) leftOver += 1;
  }
  sim.delay = leftOver;
}

/**
 * Occurrences are born on their marked day, from the routine's start date, due on the day plus
 * the weekly delay. A routine has at most one pending occurrence: a new one replaces the old.
 */
function bornOn(sim: Simulation, day: string): void {
  const weekday = isoWeekday(day);
  for (const routine of sim.routines) {
    const state = sim.states.get(routine.id);
    if (!state || !markedWeekdays(routine)?.includes(weekday)) continue;
    if (routine.startDate > day || sim.usedUp.has(`${routine.id} ${day}`)) continue;
    state.pendingDue = addDays(day, sim.delay);
  }
}

/** True when `routineId` is a fixed-weekday routine with a pending occurrence. */
function hasPendingOccurrence(sim: Simulation, routineId: string): boolean {
  return (sim.states.get(routineId)?.pendingDue ?? null) !== null;
}

/** One more day of weekly delay: every pending occurrence falls due a day later. */
function delayWeek(sim: Simulation): void {
  sim.delay += 1;
  for (const state of sim.states.values()) {
    if (state.pendingDue !== null) state.pendingDue = addDays(state.pendingDue, 1);
  }
}

/**
 * A workout of a fixed-weekday routine on `day` takes off its pending occurrence. With none
 * pending, it uses up the next marked day of the same week, if there is one.
 */
function takeOccurrence(sim: Simulation, routine: PlanRoutine, state: RoutineState, day: string) {
  if (state.pendingDue !== null) {
    state.pendingDue = null;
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
  let bestDue = '';
  for (const routine of routines) {
    if (routine.startDate > day) continue;
    const state = states.get(routine.id);
    const due = state ? dueDate(routine, state) : null;
    if (due === null || due > day) continue;
    if (best === null || due < bestDue) {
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
      { lastDoneDate: null, lastVariation: null, pendingDue: null },
    ]),
  );
  const sim: Simulation = { routines, states, delay: 0, usedUp: new Set() };
  const routinesById = new Map(routines.map((routine) => [routine.id, routine]));
  const applyDone = (fact: DoneFact) => {
    const routine = routinesById.get(fact.routineId);
    const state = states.get(fact.routineId);
    if (routine && state) {
      state.lastDoneDate = fact.date;
      state.lastVariation = fact.variationIndex;
      if (markedWeekdays(routine)) takeOccurrence(sim, routine, state, fact.date);
    }
  };

  // Workouts before the first simulated day still set when each routine falls due and which
  // variation comes next. They come from weeks that are not simulated, so no occurrence is
  // affected. `Array.sort` is stable, so workouts of the same day keep their given order.
  input.done
    .filter((fact) => fact.date < startDay)
    .sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0))
    .forEach((fact) => {
      const state = states.get(fact.routineId);
      if (state) {
        state.lastDoneDate = fact.date;
        state.lastVariation = fact.variationIndex;
      }
    });

  const doneByDate = groupByDate(input.done.filter((fact) => fact.date >= startDay));
  const absencesByDate = groupByDate(input.absences);
  const dismissedDates = new Set(input.dismissed);

  for (let day = startDay; day <= lastDay; day = addDays(day, 1)) {
    if (isoWeekday(day) === 1) startWeek(sim);
    bornOn(sim, day);

    const doneToday = doneByDate.get(day) ?? [];
    const absencesToday = absencesByDate.get(day) ?? [];
    const hasRecord = doneToday.length > 0 || absencesToday.length > 0;
    // The candidate is picked before the day's facts: a delay from today applies tomorrow.
    const candidate = pickCandidate(routines, states, day);

    if (day < today || (day === today && hasRecord)) {
      // Only the facts count.
      if (day < today && candidate && !hasRecord && day >= autoSince && !dismissedDates.has(day)) {
        missed.push({ date: day, routineId: candidate.id });
        if (markedWeekdays(candidate)) delayWeek(sim);
      } else if (
        doneToday.length === 0 &&
        absencesToday.some((fact) => hasPendingOccurrence(sim, fact.routineId))
      ) {
        // A day lost in the week of fixed-weekday routines, however many absences it holds.
        delayWeek(sim);
      }
      doneToday.forEach(applyDone);
    } else if (candidate) {
      // Today or later: the candidate is planned, and the simulation assumes it gets done.
      const state = states.get(candidate.id);
      if (state) {
        const variationIndex = nextVariation(candidate, state);
        planned.push({ date: day, routineId: candidate.id, variationIndex });
        applyDone({ date: day, routineId: candidate.id, variationIndex });
      }
    }
  }

  return { planned, missed };
}
