import { relations, sql } from 'drizzle-orm'
import { check, foreignKey, integer, primaryKey, sqliteTable, text } from 'drizzle-orm/sqlite-core'
import { invoiceSources, invoiceStatuses, type Invoice } from '#shared/schemas/invoices'
import { clients } from './clients'
import { documents } from './documents'

export const invoiceCounters = sqliteTable('invoice_counters', {
  year: integer().primaryKey(),
  lastSequence: integer().notNull()
})

export const invoices = sqliteTable('invoices', {
  id: integer().primaryKey({ autoIncrement: true }),
  source: text({ enum: invoiceSources }).notNull(),
  clientId: integer().notNull().references(() => clients.id),
  documentId: integer().references(() => documents.id, { onDelete: 'set null' }),
  business: text({ mode: 'json' }).$type<Invoice['business']>().notNull(),
  client: text({ mode: 'json' }).$type<Invoice['client']>().notNull(),
  currency: text({ enum: ['EUR'] }).notNull(),
  hourlyRateCents: integer(),
  vatRateBasisPoints: integer().notNull(),
  netAmountCents: integer().notNull(),
  vatAmountCents: integer().notNull(),
  grossAmountCents: integer().notNull(),
  year: integer().notNull(),
  month: integer().notNull(),
  status: text({ enum: invoiceStatuses }).notNull(),
  number: text().unique(),
  issueDate: text(),
  paymentDueDate: text(),
  paymentDate: text()
}, table => [
  check('invoices_source', sql`${table.source} IN ('solidtime', 'direct', 'junico') AND (${table.source} = 'solidtime' OR ${table.status} != 'draft') AND (${table.source} != 'solidtime' OR ${table.hourlyRateCents} IS NOT NULL)`),
  check('invoices_billing_period', sql`${table.year} BETWEEN 1000 AND 9998 AND ${table.month} BETWEEN 1 AND 12`),
  check('invoices_lifecycle', sql`(
    ${table.status} = 'draft' AND ${table.number} IS NULL AND ${table.issueDate} IS NULL AND ${table.paymentDueDate} IS NULL AND ${table.paymentDate} IS NULL
  ) OR (
    ${table.status} IN ('finalized', 'sent', 'paid', 'cancelled') AND ${table.number} IS NOT NULL AND ${table.issueDate} IS NOT NULL AND (${table.source} != 'solidtime' OR ${table.paymentDueDate} IS NOT NULL)
    AND ((${table.status} = 'paid' AND ${table.paymentDate} IS NOT NULL) OR (${table.status} != 'paid' AND ${table.paymentDate} IS NULL))
  )`)
])

export const invoiceRows = sqliteTable('invoice_rows', {
  invoiceId: integer().notNull().references(() => invoices.id, { onDelete: 'cascade' }),
  projectId: text().notNull(),
  projectName: text().notNull(),
  durationSeconds: integer().notNull(),
  durationMinutes: integer().notNull(),
  description: text().notNull(),
  netAmountCents: integer().notNull()
}, table => [primaryKey({ columns: [table.invoiceId, table.projectId] })])

export const invoiceTimeEntries = sqliteTable('invoice_time_entries', {
  invoiceId: integer().notNull(),
  projectId: text().notNull(),
  id: text().notNull(),
  start: text().notNull(),
  end: text().notNull(),
  durationSeconds: integer().notNull(),
  taskId: text(),
  taskName: text(),
  description: text()
}, table => [
  primaryKey({ columns: [table.invoiceId, table.id] }),
  foreignKey({
    columns: [table.invoiceId, table.projectId],
    foreignColumns: [invoiceRows.invoiceId, invoiceRows.projectId]
  }).onDelete('cascade')
])

export const invoiceRelations = relations(invoices, ({ many }) => ({
  rows: many(invoiceRows)
}))

export const invoiceRowRelations = relations(invoiceRows, ({ one, many }) => ({
  invoice: one(invoices, {
    fields: [invoiceRows.invoiceId],
    references: [invoices.id]
  }),
  timeEntries: many(invoiceTimeEntries)
}))

export const invoiceTimeEntryRelations = relations(invoiceTimeEntries, ({ one }) => ({
  row: one(invoiceRows, {
    fields: [invoiceTimeEntries.invoiceId, invoiceTimeEntries.projectId],
    references: [invoiceRows.invoiceId, invoiceRows.projectId]
  })
}))
