import { integer, sqliteTable, text } from 'drizzle-orm/sqlite-core'
import { invoices } from './invoices'

export const invoiceEmails = sqliteTable('invoice_emails', {
  id: integer().primaryKey({ autoIncrement: true }),
  invoiceId: integer().notNull().references(() => invoices.id),
  recipient: text().notNull(),
  subject: text().notNull(),
  body: text().notNull(),
  createdAt: text().notNull(),
  status: text({ enum: ['sent', 'failed'] }).notNull(),
  messageId: text(),
  errorCode: text()
})
