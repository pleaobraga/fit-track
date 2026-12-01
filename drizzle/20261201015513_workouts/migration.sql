CREATE TABLE `workout_exercises` (
	`id` text PRIMARY KEY,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL,
	`workout_id` text NOT NULL,
	`exercise_id` text NOT NULL,
	`original_exercise_id` text,
	`position` integer NOT NULL,
	`skipped` integer DEFAULT false NOT NULL,
	CONSTRAINT `fk_workout_exercises_workout_id_workouts_id_fk` FOREIGN KEY (`workout_id`) REFERENCES `workouts`(`id`),
	CONSTRAINT `fk_workout_exercises_exercise_id_exercises_id_fk` FOREIGN KEY (`exercise_id`) REFERENCES `exercises`(`id`),
	CONSTRAINT `fk_workout_exercises_original_exercise_id_exercises_id_fk` FOREIGN KEY (`original_exercise_id`) REFERENCES `exercises`(`id`)
);
--> statement-breakpoint
CREATE TABLE `workout_sets` (
	`id` text PRIMARY KEY,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL,
	`workout_exercise_id` text NOT NULL,
	`kind` text NOT NULL,
	`position` integer NOT NULL,
	`planned` integer NOT NULL,
	`planned_load_grams` integer,
	`planned_reps` integer,
	`load_grams` integer,
	`reps` integer,
	`completed_at` integer,
	CONSTRAINT `fk_workout_sets_workout_exercise_id_workout_exercises_id_fk` FOREIGN KEY (`workout_exercise_id`) REFERENCES `workout_exercises`(`id`),
	CONSTRAINT "workout_sets_kind_check" CHECK("kind" in ('warmup', 'work'))
);
--> statement-breakpoint
CREATE TABLE `workouts` (
	`id` text PRIMARY KEY,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL,
	`routine_id` text NOT NULL,
	`routine_name` text NOT NULL,
	`routine_version` integer NOT NULL,
	`variation_index` integer NOT NULL,
	`variation_label` text NOT NULL,
	`variation_count` integer NOT NULL,
	`rest_seconds` integer NOT NULL,
	`estimated_seconds` integer NOT NULL,
	`status` text NOT NULL,
	`date` text NOT NULL,
	`started_at` integer NOT NULL,
	`ended_at` integer,
	`paused_at` integer,
	`segment_started_at` integer NOT NULL,
	`elapsed_ms` integer DEFAULT 0 NOT NULL,
	`last_set_at` integer,
	`elapsed_at_last_set_ms` integer DEFAULT 0 NOT NULL,
	`current_position` integer DEFAULT 0 NOT NULL,
	CONSTRAINT `fk_workouts_routine_id_routines_id_fk` FOREIGN KEY (`routine_id`) REFERENCES `routines`(`id`),
	CONSTRAINT "workouts_status_check" CHECK("status" in ('in_progress', 'completed', 'incomplete'))
);
--> statement-breakpoint
CREATE INDEX `workout_exercises_workout_id_idx` ON `workout_exercises` (`workout_id`);--> statement-breakpoint
CREATE INDEX `workout_exercises_exercise_id_idx` ON `workout_exercises` (`exercise_id`);--> statement-breakpoint
CREATE INDEX `workout_sets_workout_exercise_id_idx` ON `workout_sets` (`workout_exercise_id`);--> statement-breakpoint
CREATE INDEX `workouts_routine_id_idx` ON `workouts` (`routine_id`);--> statement-breakpoint
CREATE INDEX `workouts_status_idx` ON `workouts` (`status`);--> statement-breakpoint
CREATE INDEX `workouts_date_idx` ON `workouts` (`date`);