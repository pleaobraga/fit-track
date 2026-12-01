import { and, eq, isNull } from 'drizzle-orm';

import { saveRoutine } from '@/db/repositories/routines';
import { exercises, muscleGroups } from '@/db/schema';
import { seedDatabase } from '@/db/seed';
import { createTestDb } from '@/db/testing/createTestDb';
import type { Db } from '@/db/types';
import type { RoutineDraft, RoutineExerciseDraft, SetDraft } from '@/domain/routines/types';

export const warmupSet: SetDraft = { kind: 'warmup', loadGrams: 20000, reps: 12 };
export const workSet: SetDraft = { kind: 'work', loadGrams: 80000, reps: 10 };

/** A fresh in-memory database with the seeded exercises. For tests only. */
export function seededDb(): Db {
  const db = createTestDb();
  seedDatabase(db);
  return db;
}

/**
 * An active exercise by name. Reads the tables directly, not through the exercise repository,
 * so it also works on a database that is not fully migrated yet.
 */
function findExercise(db: Db, name: string): { id: string; name: string; groupName: string } {
  const found = db
    .select({ id: exercises.id, name: exercises.name, groupName: muscleGroups.name })
    .from(exercises)
    .innerJoin(muscleGroups, eq(exercises.muscleGroupId, muscleGroups.id))
    .where(and(eq(exercises.name, name), isNull(exercises.archivedAt)))
    .get();
  if (!found) throw new Error(`Exercise not found: ${name}`);
  return found;
}

export function exerciseId(db: Db, name: string): string {
  return findExercise(db, name).id;
}

/** A seeded exercise as a routine exercise, by name; three sets unless `sets` says otherwise. */
export function exerciseDraft(
  db: Db,
  name: string,
  sets: SetDraft[] = [warmupSet, workSet, workSet],
): RoutineExerciseDraft {
  const found = findExercise(db, name);
  return { exerciseId: found.id, exerciseName: found.name, groupName: found.groupName, sets };
}

export const A1_EXERCISES = [
  'Leg press 45°',
  'Remada curvada com barra',
  'Puxada alta pela frente',
  'Rosca direta com barra',
];

/**
 * "Ficha A": A1 with four exercises (Quadríceps, Costas, Bíceps) and A2 with one, resting
 * 3 days between workouts ("a cada 4 dias"). `overrides` replace any field.
 */
export function routineDraft(db: Db, overrides: Partial<RoutineDraft> = {}): RoutineDraft {
  return {
    name: 'Ficha A',
    restSeconds: 60,
    recurrence: { type: 'rest_days', restDays: 3 },
    startDate: '2026-11-30',
    variations: [
      { exercises: A1_EXERCISES.map((name) => exerciseDraft(db, name)) },
      { exercises: [exerciseDraft(db, 'Agachamento livre')] },
    ],
    ...overrides,
  };
}

/** Saves `routineDraft(db, overrides)` and gives the new routine's id. */
export function saveTestRoutine(db: Db, overrides: Partial<RoutineDraft> = {}): string {
  return saveRoutine(db, { draft: routineDraft(db, overrides) }).id;
}
