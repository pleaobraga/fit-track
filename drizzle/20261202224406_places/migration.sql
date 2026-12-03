CREATE TABLE `machine_settings` (
	`id` text PRIMARY KEY,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL,
	`exercise_id` text NOT NULL,
	`place_id` text,
	`settings` text NOT NULL,
	CONSTRAINT `fk_machine_settings_exercise_id_exercises_id_fk` FOREIGN KEY (`exercise_id`) REFERENCES `exercises`(`id`),
	CONSTRAINT `fk_machine_settings_place_id_places_id_fk` FOREIGN KEY (`place_id`) REFERENCES `places`(`id`)
);
--> statement-breakpoint
CREATE TABLE `places` (
	`id` text PRIMARY KEY,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL,
	`name` text NOT NULL,
	`name_normalized` text NOT NULL
);
--> statement-breakpoint
ALTER TABLE `workouts` ADD `place_id` text REFERENCES places(id);--> statement-breakpoint
CREATE UNIQUE INDEX `machine_settings_exercise_id_place_id_unique` ON `machine_settings` (`exercise_id`,`place_id`);--> statement-breakpoint
CREATE INDEX `machine_settings_place_id_idx` ON `machine_settings` (`place_id`);--> statement-breakpoint
CREATE UNIQUE INDEX `places_name_normalized_unique` ON `places` (`name_normalized`);--> statement-breakpoint
CREATE INDEX `workouts_place_id_idx` ON `workouts` (`place_id`);