import { sql } from 'drizzle-orm'
import { integer, sqliteTable, text, uniqueIndex } from 'drizzle-orm/sqlite-core'
import { invoices } from './invoices'

export const invoiceEmails = sqliteTable('invoice_emails', {
  id: integer().primaryKey({ autoIncrement: true }),
  invoiceId: integer().notNull().references(() => invoices.id),
  recipient: text().notNull(),
  subject: text().notNull(),
  body: text().notNull(),
  createdAt: text().notNull(),
  status: text({ enum: ['pending', 'sent', 'failed', 'unknown'] }).notNull(),
  messageId: text(),
  errorCode: text()
}, table => [
  uniqueIndex('invoice_emails_active').on(table.invoiceId).where(sql`${table.status} IN ('pending', 'sent', 'unknown')`)
])
