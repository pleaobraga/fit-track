import type { Recurrence } from '../routines/types';

/** An active routine, as the planner sees it. The list is in the order the routines are shown. */
export type PlanRoutine = {
  id: string;
  recurrence: Recurrence;
  startDate: string;
  variationCount: number;
};

/** A workout that exists, ended or in progress. */
export type DoneFact = { date: string; routineId: string; variationIndex: number };

/** A day on which the planned workout was not done. */
export type AbsenceFact = { date: string; routineId: string };

export type PlannedDay = { date: string; routineId: string; variationIndex: number };

export type PlanInput = {
  routines: PlanRoutine[];
  /** Every workout, ended or in progress, on any date. */
  done: DoneFact[];
  /** Absences that were not dismissed. */
  absences: AbsenceFact[];
  /** Days whose absence was undone. */
  dismissed: string[];
  today: string;
  /** Last day to project, today or later. */
  until: string;
  /** First day on which a missed day becomes an automatic absence. */
  autoSince: string;
};

export type PlanResult = {
  /** At most one per day, from today to `until`, in date order. */
  planned: PlannedDay[];
  /** Past days that were planned and have no record: the absences to create. */
  missed: AbsenceFact[];
};
