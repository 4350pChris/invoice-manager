import { sql } from 'drizzle-orm'
import { check, integer, sqliteTable, text } from 'drizzle-orm/sqlite-core'
import type { Address } from '#shared/schemas/address'
import { billingSources } from '#shared/schemas/clients'

export const clients = sqliteTable('clients', {
  id: text().primaryKey().$defaultFn(() => crypto.randomUUID()),
  name: text().notNull(),
  address: text({ mode: 'json' }).$type<Address>().notNull(),
  billingSource: text({ enum: billingSources }).notNull(),
  solidtimeClientId: text(),
  invoiceRecipientEmail: text(),
  hourlyRateCents: integer(),
  vatRateBasisPoints: integer()
}, table => [
  check('clients_billing_source', sql`(
    ${table.billingSource} = 'solidtime'
    AND ${table.solidtimeClientId} IS NOT NULL
    AND ${table.invoiceRecipientEmail} IS NOT NULL
    AND ${table.hourlyRateCents} IS NOT NULL
    AND ${table.hourlyRateCents} >= 0
    AND ${table.vatRateBasisPoints} IS NOT NULL
    AND ${table.vatRateBasisPoints} BETWEEN 0 AND 10000
  ) OR (
    ${table.billingSource} = 'pdf'
    AND ${table.solidtimeClientId} IS NULL
    AND ${table.invoiceRecipientEmail} IS NULL
    AND ${table.hourlyRateCents} IS NULL
    AND ${table.vatRateBasisPoints} IS NULL
  )`)
])
