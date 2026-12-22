DROP INDEX `invoice_emails_active`;
--> statement-breakpoint
UPDATE `invoice_emails` SET `status` = 'failed' WHERE `status` IN ('pending', 'unknown');
