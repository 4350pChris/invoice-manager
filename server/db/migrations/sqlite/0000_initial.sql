CREATE TABLE `business_settings` (
	`id` text PRIMARY KEY DEFAULT 'business' NOT NULL,
	`name` text NOT NULL,
	`address` text NOT NULL,
	`phone` text NOT NULL,
	`email` text NOT NULL,
	`taxNumber` text NOT NULL,
	`bankName` text NOT NULL,
	`iban` text NOT NULL,
	`bic` text NOT NULL,
	`issueLocation` text NOT NULL,
	`paymentTermDays` integer NOT NULL,
	CONSTRAINT "business_settings_singleton" CHECK("business_settings"."id" = 'business'),
	CONSTRAINT "business_settings_payment_term" CHECK("business_settings"."paymentTermDays" > 0)
);
--> statement-breakpoint
CREATE TABLE `clients` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`name` text NOT NULL,
	`address` text NOT NULL,
	`billingSource` text NOT NULL,
	`solidtimeClientId` text,
	`invoiceRecipientEmail` text,
	`hourlyRateCents` integer,
	`vatRateBasisPoints` integer,
	CONSTRAINT "clients_billing_source" CHECK((
    "clients"."billingSource" = 'solidtime'
    AND "clients"."solidtimeClientId" IS NOT NULL
    AND "clients"."invoiceRecipientEmail" IS NOT NULL
    AND "clients"."hourlyRateCents" IS NOT NULL
    AND "clients"."hourlyRateCents" >= 0
    AND "clients"."vatRateBasisPoints" IS NOT NULL
    AND "clients"."vatRateBasisPoints" BETWEEN 0 AND 10000
  ) OR (
    "clients"."billingSource" = 'pdf'
    AND "clients"."solidtimeClientId" IS NULL
    AND "clients"."invoiceRecipientEmail" IS NULL
    AND "clients"."hourlyRateCents" IS NULL
    AND "clients"."vatRateBasisPoints" IS NULL
  ))
);
--> statement-breakpoint
CREATE TABLE `documents` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`filename` text NOT NULL,
	`data` blob NOT NULL
);
--> statement-breakpoint
CREATE TABLE `expenses` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`documentId` integer,
	`invoiceNumber` text NOT NULL,
	`relatedInvoiceId` integer,
	`relatedInvoiceNumber` text,
	`issueDate` text NOT NULL,
	`year` integer NOT NULL,
	`month` integer NOT NULL,
	`feeBaseCents` integer NOT NULL,
	`feePercent` integer NOT NULL,
	`netAmountCents` integer NOT NULL,
	`vatAmountCents` integer NOT NULL,
	`grossAmountCents` integer NOT NULL,
	FOREIGN KEY (`documentId`) REFERENCES `documents`(`id`) ON UPDATE no action ON DELETE set null,
	FOREIGN KEY (`relatedInvoiceId`) REFERENCES `invoices`(`id`) ON UPDATE no action ON DELETE no action,
	CONSTRAINT "expenses_billing_period" CHECK("expenses"."year" BETWEEN 1000 AND 9998 AND "expenses"."month" BETWEEN 1 AND 12)
);
--> statement-breakpoint
CREATE UNIQUE INDEX `expenses_invoice_number` ON `expenses` (`invoiceNumber`);--> statement-breakpoint
CREATE TABLE `invoice_counters` (
	`year` integer PRIMARY KEY NOT NULL,
	`lastSequence` integer NOT NULL
);
--> statement-breakpoint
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
CREATE TABLE `invoice_rows` (
	`invoiceId` integer NOT NULL,
	`projectId` text NOT NULL,
	`projectName` text NOT NULL,
	`durationSeconds` integer NOT NULL,
	`durationMinutes` integer NOT NULL,
	`netAmountCents` integer NOT NULL,
	PRIMARY KEY(`invoiceId`, `projectId`),
	FOREIGN KEY (`invoiceId`) REFERENCES `invoices`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE TABLE `invoice_time_entries` (
	`invoiceId` integer NOT NULL,
	`projectId` text NOT NULL,
	`id` text NOT NULL,
	`start` text NOT NULL,
	`end` text NOT NULL,
	`durationSeconds` integer NOT NULL,
	`taskId` text,
	`taskName` text,
	`description` text,
	PRIMARY KEY(`invoiceId`, `id`),
	FOREIGN KEY (`invoiceId`,`projectId`) REFERENCES `invoice_rows`(`invoiceId`,`projectId`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE TABLE `invoices` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`source` text NOT NULL,
	`clientId` integer NOT NULL,
	`documentId` integer,
	`business` text NOT NULL,
	`client` text NOT NULL,
	`currency` text NOT NULL,
	`hourlyRateCents` integer,
	`vatRateBasisPoints` integer NOT NULL,
	`taxTreatmentText` text,
	`netAmountCents` integer NOT NULL,
	`vatAmountCents` integer NOT NULL,
	`grossAmountCents` integer NOT NULL,
	`year` integer NOT NULL,
	`month` integer NOT NULL,
	`status` text NOT NULL,
	`number` text,
	`issueDate` text,
	`paymentDueDate` text,
	`paymentDate` text,
	FOREIGN KEY (`clientId`) REFERENCES `clients`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`documentId`) REFERENCES `documents`(`id`) ON UPDATE no action ON DELETE set null,
	CONSTRAINT "invoices_source" CHECK("invoices"."source" IN ('solidtime', 'direct', 'junico') AND ("invoices"."source" = 'solidtime' OR "invoices"."status" != 'draft') AND ("invoices"."source" != 'solidtime' OR "invoices"."hourlyRateCents" IS NOT NULL)),
	CONSTRAINT "invoices_billing_period" CHECK("invoices"."year" BETWEEN 1000 AND 9998 AND "invoices"."month" BETWEEN 1 AND 12),
	CONSTRAINT "invoices_lifecycle" CHECK((
    "invoices"."status" = 'draft' AND "invoices"."number" IS NULL AND "invoices"."issueDate" IS NULL AND "invoices"."paymentDueDate" IS NULL AND "invoices"."paymentDate" IS NULL
  ) OR (
    "invoices"."status" IN ('finalized', 'sent', 'paid') AND "invoices"."number" IS NOT NULL AND "invoices"."issueDate" IS NOT NULL AND ("invoices"."source" != 'solidtime' OR "invoices"."paymentDueDate" IS NOT NULL)
    AND (("invoices"."status" = 'paid') OR ("invoices"."status" != 'paid' AND "invoices"."paymentDate" IS NULL))
  ))
);
--> statement-breakpoint
CREATE UNIQUE INDEX `invoices_number_unique` ON `invoices` (`number`);