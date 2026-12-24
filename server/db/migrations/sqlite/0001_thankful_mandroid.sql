CREATE TABLE `bank_connections` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`aspspName` text NOT NULL,
	`aspspCountry` text(2) NOT NULL,
	`state` text NOT NULL,
	`status` text NOT NULL,
	`sessionId` text,
	`accounts` text DEFAULT '[]' NOT NULL,
	`accessValidUntil` text,
	`lastError` text,
	`createdAt` text NOT NULL
);
--> statement-breakpoint
CREATE TABLE `ignored_bank_transactions` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`externalId` text NOT NULL,
	`createdAt` text NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `ignored_bank_transactions_externalId_unique` ON `ignored_bank_transactions` (`externalId`);