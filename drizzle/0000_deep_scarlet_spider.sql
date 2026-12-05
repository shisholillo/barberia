CREATE TABLE `cards` (
	`code` text PRIMARY KEY NOT NULL,
	`identity` text NOT NULL,
	`ref` text,
	`created` integer NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `cards_identity_unique` ON `cards` (`identity`);--> statement-breakpoint
CREATE TABLE `events` (
	`id` text PRIMARY KEY NOT NULL,
	`code` text NOT NULL,
	`kind` text NOT NULL,
	`amount` integer NOT NULL,
	`at` integer NOT NULL
);
--> statement-breakpoint
CREATE TABLE `subscriptions` (
	`endpoint` text PRIMARY KEY NOT NULL,
	`code` text NOT NULL,
	`sent` text DEFAULT '' NOT NULL
);
