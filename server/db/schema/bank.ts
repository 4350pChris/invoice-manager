import { z } from 'zod'
import { sql } from 'drizzle-orm'
import { check, integer, sqliteTable, text } from 'drizzle-orm/sqlite-core'
import { invoices } from './invoices'

export const bankConnectionStatuses = ['pending', 'authorized', 'expired', 'revoked', 'failed'] as const

export const bankConnectionAccountSchema = z.object({
  uid: z.string().nullable(),
  iban: z.string().nullable(),
  name: z.string().nullable(),
  currency: z.string()
})

export const bankConnections = sqliteTable('bank_connections', {
  id: integer().primaryKey({ autoIncrement: true }),
  aspspName: text().notNull(),
  aspspCountry: text({ length: 2 }).notNull(),
  // State parameter round-tripped through the consent redirect; it binds the
  // callback to the authorization that was started.
  state: text().notNull(),
  status: text({ enum: bankConnectionStatuses }).notNull(),
  // Enable Banking session data; present once the callback exchanged the code.
  sessionId: text(),
  accounts: text({ mode: 'json' }).$type<BankConnectionAccount[]>().notNull().default([]),
  accessValidUntil: text(),
  lastSyncedAt: text(),
  lastError: text(),
  createdAt: text().notNull()
})

export const bankTransactionStates = ['unmatched', 'applied', 'ignored'] as const

// Only incoming credits are stored; matching only needs those.
export const bankTransactions = sqliteTable('bank_transactions', {
  id: integer().primaryKey({ autoIncrement: true }),
  // Enable Banking entry_reference: stable for one account across sessions.
  externalId: text().notNull().unique(),
  bookingDate: text().notNull(),
  amountCents: integer().notNull(),
  currency: text().notNull(),
  debtorName: text(),
  debtorIban: text(),
  description: text(),
  state: text({ enum: bankTransactionStates }).notNull(),
  matchedInvoiceId: integer().references(() => invoices.id, { onDelete: 'set null' }),
  appliedAt: text(),
  fetchedAt: text().notNull()
// The applied⇔matched-invoice invariant is enforced by the apply flow in
// server code, not by a CHECK: deleting an applied invoice sets
// matchedInvoiceId to null without any UPDATE, which a CHECK cannot follow.
}, table => [
  check('bank_transactions_credit', sql`${table.amountCents} > 0`)
])

export type BankConnectionAccount = z.infer<typeof bankConnectionAccountSchema>
