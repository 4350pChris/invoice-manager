import { z } from 'zod'
import { integer, sqliteTable, text } from 'drizzle-orm/sqlite-core'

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
  lastError: text(),
  createdAt: text().notNull()
})

// Transactions are matched in memory and never stored; this list only
// remembers the opaque references the user dismissed. No financial data.
export const ignoredBankTransactions = sqliteTable('ignored_bank_transactions', {
  id: integer().primaryKey({ autoIncrement: true }),
  // Enable Banking entry_reference prefixed with the account uid.
  externalId: text().notNull().unique(),
  createdAt: text().notNull()
})

export type BankConnectionAccount = z.infer<typeof bankConnectionAccountSchema>
