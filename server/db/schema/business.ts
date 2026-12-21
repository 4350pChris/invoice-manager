import { sql } from 'drizzle-orm'
import { check, integer, sqliteTable, text } from 'drizzle-orm/sqlite-core'
import type { Address } from '#shared/schemas/address'

export const business = sqliteTable('business_settings', {
  id: text().primaryKey().default('business'),
  name: text().notNull(),
  address: text({ mode: 'json' }).$type<Address>().notNull(),
  phone: text().notNull(),
  email: text().notNull(),
  taxNumber: text().notNull(),
  bankName: text().notNull(),
  iban: text().notNull(),
  bic: text().notNull(),
  issueLocation: text().notNull(),
  paymentTermDays: integer().notNull()
}, table => [
  check('business_settings_singleton', sql`${table.id} = 'business'`),
  check('business_settings_payment_term', sql`${table.paymentTermDays} > 0`)
])
