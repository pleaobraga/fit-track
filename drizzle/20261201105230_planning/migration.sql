CREATE TABLE `absences` (
	`id` text PRIMARY KEY,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL,
	`date` text NOT NULL,
	`routine_id` text NOT NULL,
	`automatic` integer NOT NULL,
	`dismissed_at` integer,
	CONSTRAINT `fk_absences_routine_id_routines_id_fk` FOREIGN KEY (`routine_id`) REFERENCES `routines`(`id`)
);
--> statement-breakpoint
ALTER TABLE `workouts` ADD `times_known` integer DEFAULT true NOT NULL;--> statement-breakpoint
CREATE UNIQUE INDEX `absences_date_unique` ON `absences` (`date`);--> statement-breakpoint
CREATE INDEX `absences_routine_id_idx` ON `absences` (`routine_id`);