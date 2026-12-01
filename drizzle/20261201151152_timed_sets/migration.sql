ALTER TABLE `exercises` ADD `measure` text DEFAULT 'reps' NOT NULL;--> statement-breakpoint
ALTER TABLE `planned_sets` ADD `seconds` integer;--> statement-breakpoint
ALTER TABLE `workout_sets` ADD `measure` text DEFAULT 'reps' NOT NULL;--> statement-breakpoint
ALTER TABLE `workout_sets` ADD `planned_seconds` integer;--> statement-breakpoint
ALTER TABLE `workout_sets` ADD `seconds` integer;