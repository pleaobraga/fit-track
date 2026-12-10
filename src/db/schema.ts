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
    /** What a set of this exercise records: repetitions, or seconds (a plank). */
    measure: text('measure', { enum: ['reps', 'time'] })
      .notNull()
      .default('reps'),
    /** How a load of this exercise is written from now on: the sum ('total') or one side ('per_side'). */
    loadType: text('load_type', { enum: ['total', 'per_side'] })
      .notNull()
      .default('total'),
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
    /** Name the user gave the variation; null means no name, so the automatic label is shown. */
    name: text('name'),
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
    /** The number of its group of exercises inside the list; null outside a group (migration 9). */
    groupKey: integer('group_key'),
    /** The name of that group: bi_set, superset, tri_set and so on (migration 9). */
    groupKind: text('group_kind'),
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
    /** Planned seconds of a timed set; null for a repetitions one. */
    seconds: integer('seconds'),
    /** The set's technique (parts, extras, ways) as JSON; null for a plain set (migration 9). */
    technique: text('technique'),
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

/** A gym the user trains in: only a name. */
export const places = sqliteTable(
  'places',
  {
    ...entityColumns,
    name: text('name').notNull(),
    nameNormalized: text('name_normalized').notNull(),
  },
  (table) => [uniqueIndex('places_name_normalized_unique').on(table.nameNormalized)],
);

/** One performed (or in-progress) workout. Routine data is copied in, so history survives edits. */
export const workouts = sqliteTable(
  'workouts',
  {
    ...entityColumns,
    routineId: text('routine_id')
      .notNull()
      .references(() => routines.id),
    routineName: text('routine_name').notNull(),
    routineVersion: integer('routine_version').notNull(),
    /** Zero-based index of the routine variation being done. */
    variationIndex: integer('variation_index').notNull(),
    variationLabel: text('variation_label').notNull(),
    variationCount: integer('variation_count').notNull(),
    /** The routine's rest time, or the default from the settings, when the workout started. */
    restSeconds: integer('rest_seconds').notNull(),
    estimatedSeconds: integer('estimated_seconds').notNull(),
    status: text('status', { enum: ['in_progress', 'completed', 'incomplete'] }).notNull(),
    /** Local calendar day the workout started, as yyyy-mm-dd. */
    date: text('date').notNull(),
    startedAt: integer('started_at').notNull(),
    /** Null while in progress. */
    endedAt: integer('ended_at'),
    /** Null when the workout is not paused. */
    pausedAt: integer('paused_at'),
    /** When the running segment of the clock started. */
    segmentStartedAt: integer('segment_started_at').notNull(),
    /** Time accumulated in the finished segments, in milliseconds. */
    elapsedMs: integer('elapsed_ms').notNull().default(0),
    lastSetAt: integer('last_set_at'),
    elapsedAtLastSetMs: integer('elapsed_at_last_set_ms').notNull().default(0),
    currentPosition: integer('current_position').notNull().default(0),
    /** False only for a workout logged afterwards, on a past day, without its times. */
    timesKnown: integer('times_known', { mode: 'boolean' }).notNull().default(true),
    /** Where the workout was done; null for "sem local" (every workout from before this column, too). */
    placeId: text('place_id').references(() => places.id),
  },
  (table) => [
    index('workouts_routine_id_idx').on(table.routineId),
    index('workouts_status_idx').on(table.status),
    index('workouts_date_idx').on(table.date),
    index('workouts_place_id_idx').on(table.placeId),
    check(
      'workouts_status_check',
      sql`${table.status} in ('in_progress', 'completed', 'incomplete')`,
    ),
  ],
);

export const workoutExercises = sqliteTable(
  'workout_exercises',
  {
    ...entityColumns,
    workoutId: text('workout_id')
      .notNull()
      .references(() => workouts.id),
    exerciseId: text('exercise_id')
      .notNull()
      .references(() => exercises.id),
    /** The exercise that was replaced by `exerciseId`; null when it was not swapped. */
    originalExerciseId: text('original_exercise_id').references(() => exercises.id),
    position: integer('position').notNull(),
    skipped: integer('skipped', { mode: 'boolean' }).notNull().default(false),
    /** The number of its group of exercises inside the list; null outside a group (migration 9). */
    groupKey: integer('group_key'),
    /** The name of that group: bi_set, superset, tri_set and so on (migration 9). */
    groupKind: text('group_kind'),
  },
  (table) => [
    index('workout_exercises_workout_id_idx').on(table.workoutId),
    index('workout_exercises_exercise_id_idx').on(table.exerciseId),
  ],
);

export const workoutSets = sqliteTable(
  'workout_sets',
  {
    ...entityColumns,
    workoutExerciseId: text('workout_exercise_id')
      .notNull()
      .references(() => workoutExercises.id),
    kind: text('kind', { enum: ['warmup', 'work'] }).notNull(),
    position: integer('position').notNull(),
    /** True when the set came from the routine at the start of the workout. */
    planned: integer('planned', { mode: 'boolean' }).notNull(),
    /** What this set records; copied from the exercise (or chosen) when the set is created. */
    measure: text('measure', { enum: ['reps', 'time'] })
      .notNull()
      .default('reps'),
    /**
     * How `loadGrams` of this row is written: the way a done set was recorded. A set still to do gets the
     * exercise's type of the day the row was made, and nobody reads it until the set is done: `plannedLoadGrams`
     * has no type of its own, it is read in the exercise's type of the moment.
     */
    loadType: text('load_type', { enum: ['total', 'per_side'] })
      .notNull()
      .default('total'),
    plannedLoadGrams: integer('planned_load_grams'),
    plannedReps: integer('planned_reps'),
    plannedSeconds: integer('planned_seconds'),
    loadGrams: integer('load_grams'),
    reps: integer('reps'),
    seconds: integer('seconds'),
    /** Null until the set is done: a done set is one that has `completedAt`. */
    completedAt: integer('completed_at'),
    /** The set's technique (parts, extras, ways) as JSON; null for a plain set (migration 9). */
    technique: text('technique'),
  },
  (table) => [
    index('workout_sets_workout_exercise_id_idx').on(table.workoutExerciseId),
    check('workout_sets_kind_check', sql`${table.kind} in ('warmup', 'work')`),
  ],
);

/** A day the planned routine was not done: one row per day, a fact kept for the calendar. */
export const absences = sqliteTable(
  'absences',
  {
    ...entityColumns,
    /** Local calendar day as yyyy-mm-dd. */
    date: text('date').notNull(),
    /** The routine that was planned for the day. */
    routineId: text('routine_id')
      .notNull()
      .references(() => routines.id),
    /** True when the app recorded it by itself; false when the user marked it. */
    automatic: integer('automatic', { mode: 'boolean' }).notNull(),
    /** Null while the absence stands; set when the user undid it. */
    dismissedAt: integer('dismissed_at'),
  },
  (table) => [
    uniqueIndex('absences_date_unique').on(table.date),
    index('absences_routine_id_idx').on(table.routineId),
  ],
);

/**
 * The whole list of adjustments of the machine of an exercise at a place, or the exercise's default
 * when `placeId` is null: one row per list. A place with no row never saved anything (it shows the
 * default); a place whose list is empty was left empty on purpose (it shows nothing).
 */
export const machineSettings = sqliteTable(
  'machine_settings',
  {
    ...entityColumns,
    exerciseId: text('exercise_id')
      .notNull()
      .references(() => exercises.id),
    /** Null: the default of the exercise, the base of every place that has no list of its own. */
    placeId: text('place_id').references(() => places.id),
    /** JSON array of { name, value }, in order: '[{"name":"Altura do banco","value":"4"}]'; '[]' at a place left empty. */
    settings: text('settings').notNull(),
  },
  (table) => [
    // One list per exercise and place. SQLite lets NULLs repeat, so the one default per exercise is
    // kept by the repository (it replaces the row in a transaction).
    uniqueIndex('machine_settings_exercise_id_place_id_unique').on(table.exerciseId, table.placeId),
    index('machine_settings_place_id_idx').on(table.placeId),
  ],
);

/**
 * A place's own list of exercises for one variation of a routine, once the list was changed for that
 * place. Without a row the place follows the routine's variation.
 */
export const placeRoutines = sqliteTable(
  'place_routines',
  {
    ...entityColumns,
    placeId: text('place_id')
      .notNull()
      .references(() => places.id),
    routineId: text('routine_id')
      .notNull()
      .references(() => routines.id),
    /** Zero-based position of the routine variation this list stands for at the place. */
    variationPosition: integer('variation_position').notNull(),
  },
  (table) => [
    uniqueIndex('place_routines_place_routine_variation_unique').on(
      table.placeId,
      table.routineId,
      table.variationPosition,
    ),
    index('place_routines_routine_id_idx').on(table.routineId),
  ],
);

/** One exercise of a place's own list, like routine_exercises. */
export const placeRoutineExercises = sqliteTable(
  'place_routine_exercises',
  {
    ...entityColumns,
    placeRoutineId: text('place_routine_id')
      .notNull()
      .references(() => placeRoutines.id),
    exerciseId: text('exercise_id')
      .notNull()
      .references(() => exercises.id),
    position: integer('position').notNull(),
    /** The number of its group of exercises inside the list; null outside a group (migration 9). */
    groupKey: integer('group_key'),
    /** The name of that group: bi_set, superset, tri_set and so on (migration 9). */
    groupKind: text('group_kind'),
  },
  (table) => [
    index('place_routine_exercises_place_routine_id_idx').on(table.placeRoutineId),
    index('place_routine_exercises_exercise_id_idx').on(table.exerciseId),
  ],
);

/** One planned set of an exercise of a place's own list, like planned_sets. */
export const placePlannedSets = sqliteTable(
  'place_planned_sets',
  {
    ...entityColumns,
    placeRoutineExerciseId: text('place_routine_exercise_id')
      .notNull()
      .references(() => placeRoutineExercises.id),
    kind: text('kind', { enum: ['warmup', 'work'] }).notNull(),
    position: integer('position').notNull(),
    /** Load in grams, in the exercise's load type, as in planned_sets; null when not planned. */
    loadGrams: integer('load_grams'),
    reps: integer('reps'),
    /** Planned seconds of a timed set; null for a repetitions one. */
    seconds: integer('seconds'),
    /** The set's technique (parts, extras, ways) as JSON; null for a plain set (migration 9). */
    technique: text('technique'),
  },
  (table) => [
    index('place_planned_sets_place_routine_exercise_id_idx').on(table.placeRoutineExerciseId),
    check('place_planned_sets_kind_check', sql`${table.kind} in ('warmup', 'work')`),
  ],
);

/*
 * The watch data (Garmin), migration 10. Only new tables: a phone with no key keeps them empty
 * and every other table is untouched. Times are epoch milliseconds, days local yyyy-mm-dd, and
 * every number Garmin may leave out is nullable.
 */

/** One activity of the watch. Its id is Garmin's activity id. */
export const garminActivities = sqliteTable(
  'garmin_activities',
  {
    ...entityColumns,
    typeKey: text('type_key'),
    startedAt: integer('started_at').notNull(),
    endedAt: integer('ended_at').notNull(),
    durationSeconds: integer('duration_seconds'),
    calories: integer('calories'),
    bmrCalories: integer('bmr_calories'),
    averageHr: integer('average_hr'),
    maxHr: integer('max_hr'),
    zone1Seconds: integer('zone1_seconds'),
    zone2Seconds: integer('zone2_seconds'),
    zone3Seconds: integer('zone3_seconds'),
    zone4Seconds: integer('zone4_seconds'),
    zone5Seconds: integer('zone5_seconds'),
    /** Training effects times 10, as integers (3.4 is 34). */
    aerobicEffect10: integer('aerobic_effect_10'),
    anaerobicEffect10: integer('anaerobic_effect_10'),
    trainingLoad: integer('training_load'),
    bodyBatteryChange: integer('body_battery_change'),
    /** From the workout file; null when the file has no such field. */
    recoveryMinutes: integer('recovery_minutes'),
    /**
     * The app workout this activity was done in, worked out by time. No `ON DELETE` action (see
     * `exercises`): deleting a workout clears it in `deleteWorkout`.
     */
    workoutId: text('workout_id').references(() => workouts.id),
    /** Whether the workout file was read: pending, done, or none (no heart rate in it). */
    fileState: text('file_state', { enum: ['pending', 'done', 'none'] })
      .notNull()
      .default('pending'),
    /** When the first heart-rate sample was taken. */
    hrStartedAt: integer('hr_started_at'),
    /** One sample a second, two hexadecimal digits each, `00` for none. */
    hrSamples: text('hr_samples'),
    /** The start and end of each set marked on the watch, in order, as JSON `[[start, end], …]`. */
    setMarks: text('set_marks'),
  },
  (table) => [
    index('garmin_activities_started_at_idx').on(table.startedAt),
    uniqueIndex('garmin_activities_workout_id_unique').on(table.workoutId),
    check(
      'garmin_activities_file_state_check',
      sql`${table.fileState} in ('pending', 'done', 'none')`,
    ),
  ],
);

/** One day of the watch: calories, heart rate, Body Battery and the HRV of the night before. */
export const garminDays = sqliteTable('garmin_days', {
  date: text('date').primaryKey(),
  ...timestampColumns,
  caloriesTotal: integer('calories_total'),
  caloriesActive: integer('calories_active'),
  caloriesResting: integer('calories_resting'),
  steps: integer('steps'),
  restingHr: integer('resting_hr'),
  minHr: integer('min_hr'),
  maxHr: integer('max_hr'),
  bodyBatteryHigh: integer('body_battery_high'),
  bodyBatteryLow: integer('body_battery_low'),
  bodyBatteryLatest: integer('body_battery_latest'),
  bodyBatteryCharged: integer('body_battery_charged'),
  bodyBatteryDrained: integer('body_battery_drained'),
  /** The time of the day's last Body Battery reading. */
  lastReadingAt: integer('last_reading_at'),
  hrvLastNight: integer('hrv_last_night'),
  hrvWeeklyAvg: integer('hrv_weekly_avg'),
  hrvBalancedLow: integer('hrv_balanced_low'),
  hrvBalancedUpper: integer('hrv_balanced_upper'),
  hrvStatus: text('hrv_status'),
});

/** One night of sleep, kept under the day it ends. */
export const garminNights = sqliteTable(
  'garmin_nights',
  {
    date: text('date').primaryKey(),
    ...timestampColumns,
    startedAt: integer('started_at'),
    endedAt: integer('ended_at'),
    sleepSeconds: integer('sleep_seconds'),
    deepSeconds: integer('deep_seconds'),
    lightSeconds: integer('light_seconds'),
    remSeconds: integer('rem_seconds'),
    awakeSeconds: integer('awake_seconds'),
    score: integer('score'),
    scoreKey: text('score_key'),
    /** Garmin's ideal share of each stage, in per cent. */
    deepIdealLow: integer('deep_ideal_low'),
    deepIdealHigh: integer('deep_ideal_high'),
    lightIdealLow: integer('light_ideal_low'),
    lightIdealHigh: integer('light_ideal_high'),
    remIdealLow: integer('rem_ideal_low'),
    remIdealHigh: integer('rem_ideal_high'),
    avgHr: integer('avg_hr'),
    awakeCount: integer('awake_count'),
    respirationAvg: integer('respiration_avg'),
    respirationLow: integer('respiration_low'),
    respirationHigh: integer('respiration_high'),
    sleepNeedMinutes: integer('sleep_need_minutes'),
    bodyBatteryStart: integer('body_battery_start'),
    bodyBatteryEnd: integer('body_battery_end'),
    hrStartedAt: integer('hr_started_at'),
    /** One sample every 2 minutes, two hexadecimal digits each, `00` for none. */
    hrSamples: text('hr_samples'),
    hrState: text('hr_state', { enum: ['pending', 'done', 'none'] })
      .notNull()
      .default('pending'),
  },
  (table) => [
    check('garmin_nights_hr_state_check', sql`${table.hrState} in ('pending', 'done', 'none')`),
  ],
);
