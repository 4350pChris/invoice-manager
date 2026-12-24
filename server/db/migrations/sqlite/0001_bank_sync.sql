CREATE TABLE `bank_connections` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`aspspName` text NOT NULL,
	`aspspCountry` text(2) NOT NULL,
	`state` text NOT NULL,
	`status` text NOT NULL,
	`sessionId` text,
	`accounts` text DEFAULT '[]' NOT NULL,
	`accessValidUntil` text,
	`lastSyncedAt` text,
	`lastError` text,
	`createdAt` text NOT NULL
);
--> statement-breakpoint
CREATE TABLE `bank_transactions` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`externalId` text NOT NULL,
	`bookingDate` text NOT NULL,
	`amountCents` integer NOT NULL,
	`currency` text NOT NULL,
	`debtorName` text,
	`debtorIban` text,
	`description` text,
	`state` text NOT NULL,
	`matchedInvoiceId` integer,
	`appliedAt` text,
	`fetchedAt` text NOT NULL,
	FOREIGN KEY (`matchedInvoiceId`) REFERENCES `invoices`(`id`) ON UPDATE no action ON DELETE set null,
	CONSTRAINT "bank_transactions_credit" CHECK("bank_transactions"."amountCents" > 0)
);
--> statement-breakpoint
CREATE UNIQUE INDEX `bank_transactions_externalId_unique` ON `bank_transactions` (`externalId`);