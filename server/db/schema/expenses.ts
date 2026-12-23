import { relations, sql } from 'drizzle-orm'
import { check, integer, sqliteTable, text, uniqueIndex } from 'drizzle-orm/sqlite-core'
import { documents } from './documents'
import { invoices } from './invoices'

export const expenses = sqliteTable('expenses', {
  id: integer().primaryKey({ autoIncrement: true }),
  documentId: integer().references(() => documents.id, { onDelete: 'set null' }),
  invoiceNumber: text().notNull(),
  relatedInvoiceId: integer().references(() => invoices.id),
  relatedInvoiceNumber: text(),
  issueDate: text().notNull(),
  year: integer().notNull(),
  month: integer().notNull(),
  feeBaseCents: integer().notNull(),
  feePercent: integer().notNull(),
  netAmountCents: integer().notNull(),
  vatAmountCents: integer().notNull(),
  grossAmountCents: integer().notNull()
}, table => [
  uniqueIndex('expenses_invoice_number').on(table.invoiceNumber),
  check('expenses_billing_period', sql`${table.year} BETWEEN 1000 AND 9998 AND ${table.month} BETWEEN 1 AND 12`)
])

export const expenseRelations = relations(expenses, ({ one }) => ({
  document: one(documents, { fields: [expenses.documentId], references: [documents.id] }),
  relatedInvoice: one(invoices, { fields: [expenses.relatedInvoiceId], references: [invoices.id] })
}))
