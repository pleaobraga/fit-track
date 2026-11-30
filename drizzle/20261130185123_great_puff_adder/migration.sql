CREATE TABLE `applied_seeds` (
	`seed_key` text PRIMARY KEY,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL
);
--> statement-breakpoint
CREATE TABLE `error_log` (
	`id` text PRIMARY KEY,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL,
	`occurred_at` integer NOT NULL,
	`screen` text,
	`action` text,
	`message` text NOT NULL,
	`stack` text,
	`app_version` text
);
--> statement-breakpoint
CREATE TABLE `exercises` (
	`id` text PRIMARY KEY,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL,
	`name` text NOT NULL,
	`name_normalized` text NOT NULL,
	`muscle_group_id` text NOT NULL,
	`archived_at` integer,
	`seed_key` text,
	CONSTRAINT `fk_exercises_muscle_group_id_muscle_groups_id_fk` FOREIGN KEY (`muscle_group_id`) REFERENCES `muscle_groups`(`id`)
);
--> statement-breakpoint
CREATE TABLE `muscle_groups` (
	`id` text PRIMARY KEY,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL,
	`name` text NOT NULL,
	`name_normalized` text NOT NULL,
	`is_builtin` integer DEFAULT false NOT NULL,
	`sort_order` integer DEFAULT 0 NOT NULL
);
--> statement-breakpoint
CREATE TABLE `planned_sets` (
	`id` text PRIMARY KEY,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL,
	`routine_exercise_id` text NOT NULL,
	`kind` text NOT NULL,
	`position` integer NOT NULL,
	`load_grams` integer,
	`reps` integer,
	CONSTRAINT `fk_planned_sets_routine_exercise_id_routine_exercises_id_fk` FOREIGN KEY (`routine_exercise_id`) REFERENCES `routine_exercises`(`id`),
	CONSTRAINT "planned_sets_kind_check" CHECK("kind" in ('warmup', 'work'))
);
--> statement-breakpoint
CREATE TABLE `routine_exercises` (
	`id` text PRIMARY KEY,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL,
	`variation_id` text NOT NULL,
	`exercise_id` text NOT NULL,
	`position` integer NOT NULL,
	CONSTRAINT `fk_routine_exercises_variation_id_routine_variations_id_fk` FOREIGN KEY (`variation_id`) REFERENCES `routine_variations`(`id`),
	CONSTRAINT `fk_routine_exercises_exercise_id_exercises_id_fk` FOREIGN KEY (`exercise_id`) REFERENCES `exercises`(`id`)
);
--> statement-breakpoint
CREATE TABLE `routine_variations` (
	`id` text PRIMARY KEY,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL,
	`routine_id` text NOT NULL,
	`position` integer NOT NULL,
	CONSTRAINT `fk_routine_variations_routine_id_routines_id_fk` FOREIGN KEY (`routine_id`) REFERENCES `routines`(`id`)
);
--> statement-breakpoint
CREATE TABLE `routine_versions` (
	`id` text PRIMARY KEY,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL,
	`routine_id` text NOT NULL,
	`version` integer NOT NULL,
	`snapshot` text NOT NULL,
	`summary` text NOT NULL,
	CONSTRAINT `fk_routine_versions_routine_id_routines_id_fk` FOREIGN KEY (`routine_id`) REFERENCES `routines`(`id`)
);
--> statement-breakpoint
CREATE TABLE `routines` (
	`id` text PRIMARY KEY,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL,
	`name` text NOT NULL,
	`rest_seconds` integer,
	`recurrence_type` text NOT NULL,
	`rest_days` integer,
	`weekdays` text,
	`start_date` text NOT NULL,
	`sort_order` integer DEFAULT 0 NOT NULL,
	`archived_at` integer,
	`current_version` integer DEFAULT 1 NOT NULL,
	CONSTRAINT "routines_recurrence_type_check" CHECK("recurrence_type" in ('rest_days', 'weekdays'))
);
--> statement-breakpoint
CREATE TABLE `settings` (
	`key` text PRIMARY KEY,
	`value` text NOT NULL,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL
);
--> statement-breakpoint
CREATE INDEX `exercises_muscle_group_id_idx` ON `exercises` (`muscle_group_id`);--> statement-breakpoint
CREATE UNIQUE INDEX `exercises_seed_key_unique` ON `exercises` (`seed_key`);--> statement-breakpoint
CREATE UNIQUE INDEX `muscle_groups_name_normalized_unique` ON `muscle_groups` (`name_normalized`);--> statement-breakpoint
CREATE INDEX `planned_sets_routine_exercise_id_idx` ON `planned_sets` (`routine_exercise_id`);--> statement-breakpoint
CREATE INDEX `routine_exercises_variation_id_idx` ON `routine_exercises` (`variation_id`);--> statement-breakpoint
CREATE INDEX `routine_exercises_exercise_id_idx` ON `routine_exercises` (`exercise_id`);--> statement-breakpoint
CREATE INDEX `routine_variations_routine_id_idx` ON `routine_variations` (`routine_id`);--> statement-breakpoint
CREATE UNIQUE INDEX `routine_versions_routine_id_version_unique` ON `routine_versions` (`routine_id`,`version`);