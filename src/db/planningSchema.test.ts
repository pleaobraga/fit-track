import Database from 'better-sqlite3';
import { getTableName, sql } from 'drizzle-orm';
import { drizzle } from 'drizzle-orm/better-sqlite3';
import { migrate } from 'drizzle-orm/better-sqlite3/migrator';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

import { saveTestRoutine, seededDb } from '@/testing/routineFixtures';

import { migrateWithForeignKeysOff } from './migrate';
import { absences, workouts } from './schema';
import { seedDatabase } from './seed';
import type { Db } from './types';

const DRIZZLE_FOLDER = path.resolve(__dirname, '../../drizzle');
const OLD_MIGRATIONS = ['20261130185123_great_puff_adder', '20261201015513_workouts'];

type Absence = typeof absences.$inferInsert;

const now = new Date(2026, 11, 1, 9, 30).getTime();

function absenceValues(routineId: string, overrides: Partial<Absence> = {}): Absence {
  return {
    id: 'absence-1',
    createdAt: now,
    updatedAt: now,
    date: '2026-11-29',
    routineId,
    automatic: true,
    ...overrides,
  };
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

/** Inserts a finished workout with one exercise and one set, as the previous release stored it. */
function insertFinishedWorkoutWithoutTimesKnown(db: Db, routineId: string): void {
  const exerciseId = db.get<{ id: string }>(sql`SELECT id FROM exercises LIMIT 1`)?.id;
  db.run(sql`INSERT INTO workouts (
      id, created_at, updated_at, routine_id, routine_name, routine_version, variation_index,
      variation_label, variation_count, rest_seconds, estimated_seconds, status, date, started_at,
      ended_at, segment_started_at, elapsed_ms
    ) VALUES (
      'workout-1', ${now}, ${now}, ${routineId}, 'Ficha A', 1, 0, 'A1', 2, 60, 3600, 'completed',
      '2026-11-30', ${now}, ${now + 3_000_000}, ${now}, 3000000
    )`);
  db.run(sql`INSERT INTO workout_exercises (
      id, created_at, updated_at, workout_id, exercise_id, position
    ) VALUES ('workout-exercise-1', ${now}, ${now}, 'workout-1', ${exerciseId}, 0)`);
  db.run(sql`INSERT INTO workout_sets (
      id, created_at, updated_at, workout_exercise_id, kind, position, planned, load_grams, reps,
      completed_at
    ) VALUES ('set-1', ${now}, ${now}, 'workout-exercise-1', 'work', 0, 1, 80000, 10, ${now})`);
}

describe('absences table', () => {
  it('creates the absences table with one row per day', () => {
    const db = seededDb();
    expect(tableNames(db)).toContain(getTableName(absences));

    const routineId = saveTestRoutine(db);
    db.insert(absences).values(absenceValues(routineId)).run();

    expect(db.select().from(absences).get()).toEqual({
      ...absenceValues(routineId),
      dismissedAt: null,
    });
    const sameDay = absenceValues(routineId, { id: 'absence-2', automatic: false });
    expect(() => db.insert(absences).values(sameDay).run()).toThrow();
    expect(db.select().from(absences).all()).toHaveLength(1);

    db.insert(absences)
      .values(absenceValues(routineId, { id: 'absence-3', date: '2026-11-30', dismissedAt: now }))
      .run();
    expect(db.select().from(absences).all()).toHaveLength(2);
  });

  it('refuses an absence whose routine does not exist', () => {
    const db = seededDb();
    expect(() => db.insert(absences).values(absenceValues('missing-routine')).run()).toThrow();
    expect(db.select().from(absences).all()).toHaveLength(0);
  });
});

describe('workouts.timesKnown', () => {
  it('adds times_known as true to every workout that already existed', () => {
    const oldFolder = fs.mkdtempSync(path.join(os.tmpdir(), 'fit-track-delivery-2-'));
    try {
      for (const name of OLD_MIGRATIONS) {
        fs.cpSync(path.join(DRIZZLE_FOLDER, name), path.join(oldFolder, name), {
          recursive: true,
        });
      }
      const db = drizzle({ client: new Database(':memory:') });
      migrateWithForeignKeysOff(db, () => {
        migrate(db, { migrationsFolder: oldFolder });
      });
      expect(tableNames(db)).not.toContain(getTableName(absences));

      seedDatabase(db);
      const routineId = saveTestRoutine(db);
      insertFinishedWorkoutWithoutTimesKnown(db, routineId);
      const before = rowCounts(db);
      expect(before['workouts']).toBe(1);
      expect(before['workout_sets']).toBe(1);
      expect(db.all(sql`SELECT hash FROM __drizzle_migrations`)).toHaveLength(2);

      migrateWithForeignKeysOff(db, () => {
        migrate(db, { migrationsFolder: DRIZZLE_FOLDER });
      });

      expect(db.all(sql`SELECT hash FROM __drizzle_migrations`)).toHaveLength(3);
      expect(rowCounts(db)).toEqual({ ...before, absences: 0 });
      expect(db.all(sql`PRAGMA foreign_key_check`)).toEqual([]);
      const workout = db.select().from(workouts).get();
      expect(workout).toMatchObject({
        id: 'workout-1',
        status: 'completed',
        startedAt: now,
        endedAt: now + 3_000_000,
        timesKnown: true,
      });
    } finally {
      fs.rmSync(oldFolder, { recursive: true, force: true });
    }
  });

  it('defaults to true for a new workout and stores false when told so', () => {
    const db = seededDb();
    const routineId = saveTestRoutine(db);
    const base = {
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
      status: 'completed' as const,
      date: '2026-11-30',
      startedAt: now,
      segmentStartedAt: now,
    };
    db.insert(workouts)
      .values([
        { ...base, id: 'workout-default' },
        { ...base, id: 'workout-unknown-times', timesKnown: false },
      ])
      .run();

    const stored = Object.fromEntries(
      db
        .select()
        .from(workouts)
        .all()
        .map((row) => [row.id, row.timesKnown]),
    );
    expect(stored).toEqual({ 'workout-default': true, 'workout-unknown-times': false });
  });
});

describe('migration list', () => {
  it('lists three migrations in drizzle/migrations.js', () => {
    const text = fs.readFileSync(path.join(DRIZZLE_FOLDER, 'migrations.js'), 'utf8');
    expect(text.match(/^import .* from '.*\.sql';$/gm)).toHaveLength(3);
    for (const name of OLD_MIGRATIONS) {
      expect(text).toContain(`./${name}/migration.sql`);
    }
    expect(text).toMatch(/_planning\/migration\.sql/);
  });
});
