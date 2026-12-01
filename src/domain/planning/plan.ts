import { addDays, mondayOf } from './calendar';
import type { DoneFact, PlanInput, PlanResult, PlanRoutine, PlannedDay } from './types';

/** How far back from today the simulation starts, at most. */
const MAX_LOOKBACK_DAYS = 56;

/** What the simulation knows about a routine: its latest workout, real or assumed. */
type RoutineState = { lastDoneDate: string | null; lastVariation: number | null };

/**
 * The day a routine falls due, or null when it never does on its own.
 * Routines on fixed weekdays are not handled yet: they have no due date here.
 */
function dueDate(routine: PlanRoutine, state: RoutineState): string | null {
  if (routine.recurrence.type !== 'rest_days') return null;
  if (state.lastDoneDate === null) return routine.startDate;
  return addDays(state.lastDoneDate, routine.recurrence.restDays + 1);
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
    routines.map((routine) => [routine.id, { lastDoneDate: null, lastVariation: null }]),
  );
  const applyDone = (fact: DoneFact) => {
    const state = states.get(fact.routineId);
    if (state) {
      state.lastDoneDate = fact.date;
      state.lastVariation = fact.variationIndex;
    }
  };

  // Workouts before the first simulated day still set when each routine falls due. `Array.sort`
  // is stable, so workouts of the same day keep their given order.
  input.done
    .filter((fact) => fact.date < startDay)
    .sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0))
    .forEach(applyDone);

  const doneByDate = groupByDate(input.done.filter((fact) => fact.date >= startDay));
  const absenceDates = new Set(input.absences.map((absence) => absence.date));
  const dismissedDates = new Set(input.dismissed);

  for (let day = startDay; day <= lastDay; day = addDays(day, 1)) {
    const doneToday = doneByDate.get(day) ?? [];
    const hasRecord = doneToday.length > 0 || absenceDates.has(day);
    const candidate = pickCandidate(routines, states, day);

    if (day < today || (day === today && hasRecord)) {
      // Only the facts count.
      if (day < today && candidate && !hasRecord && day >= autoSince && !dismissedDates.has(day)) {
        missed.push({ date: day, routineId: candidate.id });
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
