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
	`id` text PRIMARY KEY NOT NULL,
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
