CREATE TABLE `place_planned_sets` (
	`id` text PRIMARY KEY,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL,
	`place_routine_exercise_id` text NOT NULL,
	`kind` text NOT NULL,
	`position` integer NOT NULL,
	`load_grams` integer,
	`reps` integer,
	`seconds` integer,
	CONSTRAINT `fk_place_planned_sets_place_routine_exercise_id_place_routine_exercises_id_fk` FOREIGN KEY (`place_routine_exercise_id`) REFERENCES `place_routine_exercises`(`id`),
	CONSTRAINT "place_planned_sets_kind_check" CHECK("kind" in ('warmup', 'work'))
);
--> statement-breakpoint
CREATE TABLE `place_routine_exercises` (
	`id` text PRIMARY KEY,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL,
	`place_routine_id` text NOT NULL,
	`exercise_id` text NOT NULL,
	`position` integer NOT NULL,
	CONSTRAINT `fk_place_routine_exercises_place_routine_id_place_routines_id_fk` FOREIGN KEY (`place_routine_id`) REFERENCES `place_routines`(`id`),
	CONSTRAINT `fk_place_routine_exercises_exercise_id_exercises_id_fk` FOREIGN KEY (`exercise_id`) REFERENCES `exercises`(`id`)
);
--> statement-breakpoint
CREATE TABLE `place_routines` (
	`id` text PRIMARY KEY,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL,
	`place_id` text NOT NULL,
	`routine_id` text NOT NULL,
	`variation_position` integer NOT NULL,
	CONSTRAINT `fk_place_routines_place_id_places_id_fk` FOREIGN KEY (`place_id`) REFERENCES `places`(`id`),
	CONSTRAINT `fk_place_routines_routine_id_routines_id_fk` FOREIGN KEY (`routine_id`) REFERENCES `routines`(`id`)
);
--> statement-breakpoint
CREATE INDEX `place_planned_sets_place_routine_exercise_id_idx` ON `place_planned_sets` (`place_routine_exercise_id`);--> statement-breakpoint
CREATE INDEX `place_routine_exercises_place_routine_id_idx` ON `place_routine_exercises` (`place_routine_id`);--> statement-breakpoint
CREATE INDEX `place_routine_exercises_exercise_id_idx` ON `place_routine_exercises` (`exercise_id`);--> statement-breakpoint
CREATE UNIQUE INDEX `place_routines_place_routine_variation_unique` ON `place_routines` (`place_id`,`routine_id`,`variation_position`);--> statement-breakpoint
CREATE INDEX `place_routines_routine_id_idx` ON `place_routines` (`routine_id`);