import { sql } from 'drizzle-orm';
import { check, index, integer, sqliteTable, text, uniqueIndex } from 'drizzle-orm/sqlite-core';

/** Columns shared by every entity table. Timestamps are milliseconds since the epoch. */
const entityColumns = {
  id: text('id').primaryKey(),
  createdAt: integer('created_at').notNull(),
  updatedAt: integer('updated_at').notNull(),
};

/** Columns shared by the bookkeeping tables, whose natural key is the primary key. */
const timestampColumns = {
  createdAt: integer('created_at').notNull(),
  updatedAt: integer('updated_at').notNull(),
};

export const muscleGroups = sqliteTable(
  'muscle_groups',
  {
    ...entityColumns,
    name: text('name').notNull(),
    nameNormalized: text('name_normalized').notNull(),
    isBuiltin: integer('is_builtin', { mode: 'boolean' }).notNull().default(false),
    sortOrder: integer('sort_order').notNull().default(0),
  },
  (table) => [uniqueIndex('muscle_groups_name_normalized_unique').on(table.nameNormalized)],
);

export const exercises = sqliteTable(
  'exercises',
  {
    ...entityColumns,
    name: text('name').notNull(),
    nameNormalized: text('name_normalized').notNull(),
    // Foreign keys here and below deliberately have no `ON DELETE CASCADE`: with it, a migration
    // that rebuilds a parent table would silently delete the children instead of failing.
    muscleGroupId: text('muscle_group_id')
      .notNull()
      .references(() => muscleGroups.id),
    /** Null while the exercise is active. */
    archivedAt: integer('archived_at'),
    /** Null for exercises created by the user. */
    seedKey: text('seed_key'),
  },
  (table) => [
    index('exercises_muscle_group_id_idx').on(table.muscleGroupId),
    uniqueIndex('exercises_seed_key_unique').on(table.seedKey),
  ],
);

export const routines = sqliteTable(
  'routines',
  {
    ...entityColumns,
    name: text('name').notNull(),
    /** Null when the routine has no rest time of its own. */
    restSeconds: integer('rest_seconds'),
    recurrenceType: text('recurrence_type', { enum: ['rest_days', 'weekdays'] }).notNull(),
    restDays: integer('rest_days'),
    /** JSON array of ISO weekday numbers, 1 (Monday) to 7 (Sunday). */
    weekdays: text('weekdays'),
    /** Calendar date as yyyy-mm-dd. */
    startDate: text('start_date').notNull(),
    sortOrder: integer('sort_order').notNull().default(0),
    archivedAt: integer('archived_at'),
    currentVersion: integer('current_version').notNull().default(1),
  },
  (table) => [
    check(
      'routines_recurrence_type_check',
      sql`${table.recurrenceType} in ('rest_days', 'weekdays')`,
    ),
  ],
);

export const routineVariations = sqliteTable(
  'routine_variations',
  {
    ...entityColumns,
    routineId: text('routine_id')
      .notNull()
      .references(() => routines.id),
    position: integer('position').notNull(),
  },
  (table) => [index('routine_variations_routine_id_idx').on(table.routineId)],
);

export const routineExercises = sqliteTable(
  'routine_exercises',
  {
    ...entityColumns,
    variationId: text('variation_id')
      .notNull()
      .references(() => routineVariations.id),
    exerciseId: text('exercise_id')
      .notNull()
      .references(() => exercises.id),
    position: integer('position').notNull(),
  },
  (table) => [
    index('routine_exercises_variation_id_idx').on(table.variationId),
    index('routine_exercises_exercise_id_idx').on(table.exerciseId),
  ],
);

export const plannedSets = sqliteTable(
  'planned_sets',
  {
    ...entityColumns,
    routineExerciseId: text('routine_exercise_id')
      .notNull()
      .references(() => routineExercises.id),
    kind: text('kind', { enum: ['warmup', 'work'] }).notNull(),
    position: integer('position').notNull(),
    /** Load in grams; null when not planned. */
    loadGrams: integer('load_grams'),
    reps: integer('reps'),
  },
  (table) => [
    index('planned_sets_routine_exercise_id_idx').on(table.routineExerciseId),
    check('planned_sets_kind_check', sql`${table.kind} in ('warmup', 'work')`),
  ],
);

export const routineVersions = sqliteTable(
  'routine_versions',
  {
    ...entityColumns,
    routineId: text('routine_id')
      .notNull()
      .references(() => routines.id),
    version: integer('version').notNull(),
    /** JSON snapshot of the routine at this version. */
    snapshot: text('snapshot').notNull(),
    /** JSON array of sentences describing what changed. */
    summary: text('summary').notNull(),
  },
  (table) => [
    uniqueIndex('routine_versions_routine_id_version_unique').on(table.routineId, table.version),
  ],
);

/** One row per setting key; the value is stored as text. */
export const settings = sqliteTable('settings', {
  key: text('key').primaryKey(),
  value: text('value').notNull(),
  ...timestampColumns,
});

export const errorLog = sqliteTable('error_log', {
  ...entityColumns,
  occurredAt: integer('occurred_at').notNull(),
  screen: text('screen'),
  action: text('action'),
  message: text('message').notNull(),
  stack: text('stack'),
  appVersion: text('app_version'),
});

/** Seed keys already applied, so the initial data is never recreated. */
export const appliedSeeds = sqliteTable('applied_seeds', {
  seedKey: text('seed_key').primaryKey(),
  ...timestampColumns,
});
