import Database from 'better-sqlite3';
import { getTableName, sql } from 'drizzle-orm';
import { drizzle } from 'drizzle-orm/better-sqlite3';
import { migrate } from 'drizzle-orm/better-sqlite3/migrator';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

import { exerciseId, saveTestRoutine, seededDb } from '@/testing/routineFixtures';

import { migrateWithForeignKeysOff } from './migrate';
import { workoutExercises, workouts, workoutSets } from './schema';
import { seedDatabase } from './seed';
import type { Db } from './types';

const DRIZZLE_FOLDER = path.resolve(__dirname, '../../drizzle');
const FIRST_MIGRATION = '20261130185123_great_puff_adder';

type Workout = typeof workouts.$inferInsert;
type WorkoutSet = typeof workoutSets.$inferInsert;

const now = new Date(2026, 10, 30, 18, 42).getTime();

function workoutValues(routineId: string, overrides: Partial<Workout> = {}): Workout {
  return {
    id: 'workout-1',
    createdAt: now,
    updatedAt: now,
    routineId,
    routineName: 'Ficha A',
    routineVersion: 1,
    variationIndex: 0,
    variationLabel: 'A1',
    variationCount: 2,
    restSeconds: 60,
    estimatedSeconds: 3600,
    status: 'in_progress',
    date: '2026-11-30',
    startedAt: now,
    segmentStartedAt: now,
    ...overrides,
  };
}

function setValues(overrides: Partial<WorkoutSet> = {}): WorkoutSet {
  return {
    id: 'set-1',
    createdAt: now,
    updatedAt: now,
    workoutExerciseId: 'workout-exercise-1',
    kind: 'work',
    position: 0,
    planned: true,
    ...overrides,
  };
}

/** Saves a routine and inserts a workout of it with one exercise. */
function startWorkout(db: Db): string {
  const routineId = saveTestRoutine(db);
  db.insert(workouts).values(workoutValues(routineId)).run();
  db.insert(workoutExercises)
    .values({
      id: 'workout-exercise-1',
      createdAt: now,
      updatedAt: now,
      workoutId: 'workout-1',
      exerciseId: exerciseId(db, 'Leg press 45°'),
      position: 0,
    })
    .run();
  return routineId;
}

function tableNames(db: Db): string[] {
  return db
    .all<{ name: string }>(sql`SELECT name FROM sqlite_master WHERE type = 'table'`)
    .map((row) => row.name);
}

function rowCounts(db: Db): Record<string, number> {
  const counts: Record<string, number> = {};
  for (const name of tableNames(db)) {
    if (name.startsWith('sqlite_') || name === '__drizzle_migrations') continue;
    counts[name] =
      db.get<{ total: number }>(sql.raw(`SELECT count(*) AS total FROM "${name}"`))?.total ?? -1;
  }
  return counts;
}

describe('workout tables', () => {
  it('creates the three workout tables on a fresh database', () => {
    const db = seededDb();
    expect(tableNames(db)).toEqual(
      expect.arrayContaining([
        getTableName(workouts),
        getTableName(workoutExercises),
        getTableName(workoutSets),
      ]),
    );

    const routineId = startWorkout(db);
    db.insert(workoutSets)
      .values(
        setValues({
          plannedLoadGrams: 80000,
          plannedReps: 10,
          loadGrams: 82500,
          reps: 9,
          completedAt: now + 1000,
        }),
      )
      .run();

    const workout = db.select().from(workouts).get();
    expect(workout).toEqual({
      ...workoutValues(routineId),
      endedAt: null,
      pausedAt: null,
      elapsedMs: 0,
      lastSetAt: null,
      elapsedAtLastSetMs: 0,
      currentPosition: 0,
      timesKnown: true,
    });
    expect(db.select().from(workoutExercises).get()).toMatchObject({
      workoutId: 'workout-1',
      originalExerciseId: null,
      skipped: false,
    });
    expect(db.select().from(workoutSets).get()).toEqual({
      ...setValues(),
      plannedLoadGrams: 80000,
      plannedReps: 10,
      loadGrams: 82500,
      reps: 9,
      completedAt: now + 1000,
    });
  });

  it('refuses a workout whose routine does not exist', () => {
    const db = seededDb();
    expect(() => db.insert(workouts).values(workoutValues('missing-routine')).run()).toThrow();
    expect(db.select().from(workouts).all()).toHaveLength(0);
  });

  it('refuses a set kind other than warmup or work', () => {
    const db = seededDb();
    startWorkout(db);
    const invalid = setValues({ kind: 'cooldown' as WorkoutSet['kind'] });
    expect(() => db.insert(workoutSets).values(invalid).run()).toThrow();
    expect(db.select().from(workoutSets).all()).toHaveLength(0);
  });

  it('refuses a status other than in_progress, completed or incomplete', () => {
    const db = seededDb();
    const routineId = saveTestRoutine(db);
    const invalid = workoutValues(routineId, { status: 'abandoned' as Workout['status'] });
    expect(() => db.insert(workouts).values(invalid).run()).toThrow();

    for (const [index, status] of (['in_progress', 'completed', 'incomplete'] as const).entries()) {
      db.insert(workouts)
        .values(workoutValues(routineId, { id: `workout-${index}`, status }))
        .run();
    }
    expect(db.select().from(workouts).all()).toHaveLength(3);
  });

  it('adds the tables to a delivery 1 database without touching its rows', () => {
    const oldFolder = fs.mkdtempSync(path.join(os.tmpdir(), 'fit-track-delivery-1-'));
    try {
      fs.cpSync(path.join(DRIZZLE_FOLDER, FIRST_MIGRATION), path.join(oldFolder, FIRST_MIGRATION), {
        recursive: true,
      });
      const db = drizzle({ client: new Database(':memory:') });
      migrateWithForeignKeysOff(db, () => {
        migrate(db, { migrationsFolder: oldFolder });
      });
      expect(tableNames(db)).not.toContain(getTableName(workouts));

      seedDatabase(db);
      saveTestRoutine(db);
      const before = rowCounts(db);
      expect(db.all(sql`SELECT hash FROM __drizzle_migrations`)).toHaveLength(1);
      expect(before['routine_variations']).toBe(2);
      expect(before['exercises']).toBeGreaterThan(0);

      migrateWithForeignKeysOff(db, () => {
        migrate(db, { migrationsFolder: DRIZZLE_FOLDER });
      });

      const migrationFolders = fs
        .readdirSync(DRIZZLE_FOLDER, { withFileTypes: true })
        .filter((entry) => entry.isDirectory());
      expect(db.all(sql`SELECT hash FROM __drizzle_migrations`)).toHaveLength(
        migrationFolders.length,
      );
      const after = rowCounts(db);
      expect(after).toMatchObject(before);
      expect(db.all(sql`PRAGMA foreign_key_check`)).toEqual([]);
      for (const table of [workouts, workoutExercises, workoutSets]) {
        expect(after[getTableName(table)]).toBe(0);
      }
    } finally {
      fs.rmSync(oldFolder, { recursive: true, force: true });
    }
  });

  it('lists the first two migrations in drizzle/migrations.js', () => {
    const text = fs.readFileSync(path.join(DRIZZLE_FOLDER, 'migrations.js'), 'utf8');
    expect(text).toContain(`./${FIRST_MIGRATION}/migration.sql`);
    expect(text).toMatch(/_workouts\/migration\.sql/);
  });
});
