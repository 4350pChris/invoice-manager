import { z } from 'zod'
import { addressSchema } from './address'
import { amountCentsSchema, vatRateBasisPointsSchema } from './domain'

export const billingSources = ['solidtime', 'pdf'] as const

const clientDetailsSchema = z.object({
  name: z.string().trim().nonempty(),
  address: addressSchema,
  billingSource: z.enum(billingSources),
  solidtimeClientId: z.uuid(),
  invoiceRecipientEmail: z.email(),
  hourlyRateCents: amountCentsSchema,
  vatRateBasisPoints: vatRateBasisPointsSchema
})

export const solidtimeBilledClientSchema = clientDetailsSchema.extend({
  billingSource: z.literal('solidtime')
})

export const pdfBilledClientSchema = clientDetailsSchema.pick({ name: true, address: true }).extend({
  billingSource: z.literal('pdf')
})

export const clientSchema = z.discriminatedUnion('billingSource', [
  solidtimeBilledClientSchema,
  pdfBilledClientSchema
])

export const clientRecordSchema = clientSchema.and(z.object({ id: z.int().positive() }))

export type Client = z.infer<typeof clientSchema>
export type ClientRecord = z.infer<typeof clientRecordSchema>
