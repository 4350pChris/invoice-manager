CREATE TABLE `invoice_emails` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`invoiceId` integer NOT NULL,
	`recipient` text NOT NULL,
	`subject` text NOT NULL,
	`body` text NOT NULL,
	`createdAt` text NOT NULL,
	`status` text NOT NULL,
	`messageId` text,
	`errorCode` text,
	FOREIGN KEY (`invoiceId`) REFERENCES `invoices`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE UNIQUE INDEX `invoice_emails_active` ON `invoice_emails` (`invoiceId`) WHERE "invoice_emails"."status" IN ('pending', 'sent', 'unknown');