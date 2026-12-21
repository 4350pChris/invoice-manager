import { sql } from 'drizzle-orm'
import { check, integer, sqliteTable, text } from 'drizzle-orm/sqlite-core'
import { z } from 'zod'
import { addressSchema, type Address } from './address'
import { defineFields } from '../db/fields'

const requiredText = z.string().trim().nonempty()

const businessFields = defineFields({
  name: [text().notNull(), requiredText],
  address: [text({ mode: 'json' }).$type<Address>().notNull(), addressSchema],
  phone: [text().notNull(), requiredText],
  email: [text().notNull(), z.email()],
  taxNumber: [text().notNull(), requiredText],
  bankName: [text().notNull(), requiredText],
  iban: [text().notNull(), requiredText],
  bic: [text().notNull(), requiredText],
  issueLocation: [text().notNull(), requiredText],
  paymentTermDays: [integer().notNull(), z.int().positive()]
})

export const businessSchema = businessFields.schema

export const business = sqliteTable('business_settings', {
  id: text().primaryKey().default('business'),
  ...businessFields.columns
}, table => [
  check('business_settings_singleton', sql`${table.id} = 'business'`),
  check('business_settings_payment_term', sql`${table.paymentTermDays} > 0`)
])

export const businessDocumentSchema = businessSchema.extend({
  _id: z.string()
})

export type Business = z.infer<typeof businessSchema>
export type BusinessDocument = z.infer<typeof businessDocumentSchema>
