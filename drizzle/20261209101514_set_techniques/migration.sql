ALTER TABLE `place_planned_sets` ADD `technique` text;--> statement-breakpoint
ALTER TABLE `place_routine_exercises` ADD `group_key` integer;--> statement-breakpoint
ALTER TABLE `place_routine_exercises` ADD `group_kind` text;--> statement-breakpoint
ALTER TABLE `planned_sets` ADD `technique` text;--> statement-breakpoint
ALTER TABLE `routine_exercises` ADD `group_key` integer;--> statement-breakpoint
ALTER TABLE `routine_exercises` ADD `group_kind` text;--> statement-breakpoint
ALTER TABLE `workout_exercises` ADD `group_key` integer;--> statement-breakpoint
ALTER TABLE `workout_exercises` ADD `group_kind` text;--> statement-breakpoint
ALTER TABLE `workout_sets` ADD `technique` text;