import { sql } from 'drizzle-orm'
import { check, integer, sqliteTable, text } from 'drizzle-orm/sqlite-core'
import { z } from 'zod'
import { addressSchema, type Address } from './address'
import { defineFields } from '../db/fields'

const billingSources = ['solidtime', 'pdf'] as const

const clientFields = defineFields({
  name: [text().notNull(), z.string().trim().nonempty()],
  address: [text({ mode: 'json' }).$type<Address>().notNull(), addressSchema],
  billingSource: [text({ enum: billingSources }).notNull(), z.enum(billingSources)],
  solidtimeClientId: [text(), z.uuid()],
  invoiceRecipientEmail: [text(), z.email()],
  hourlyRateCents: [integer(), z.int().nonnegative()],
  vatRateBasisPoints: [integer(), z.int().min(0).max(10000)]
})

export const clients = sqliteTable('clients', {
  id: text().primaryKey().$defaultFn(() => crypto.randomUUID()),
  ...clientFields.columns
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

export const solidtimeBilledClientSchema = clientFields.schema.extend({
  billingSource: z.literal('solidtime')
})

export const pdfBilledClientSchema = clientFields.schema.pick({ name: true, address: true }).extend({
  billingSource: z.literal('pdf')
})

export const clientSchema = z.discriminatedUnion('billingSource', [
  solidtimeBilledClientSchema,
  pdfBilledClientSchema
])

export const clientDocumentSchema = z.discriminatedUnion('billingSource', [
  solidtimeBilledClientSchema.extend({ _id: z.string() }),
  pdfBilledClientSchema.extend({ _id: z.string() })
])

export type Client = z.infer<typeof clientSchema>
export type ClientDocument = z.infer<typeof clientDocumentSchema>
