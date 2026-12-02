ALTER TABLE `exercises` ADD `load_type` text DEFAULT 'total' NOT NULL;--> statement-breakpoint
ALTER TABLE `workout_sets` ADD `load_type` text DEFAULT 'total' NOT NULL;