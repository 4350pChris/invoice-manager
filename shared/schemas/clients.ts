import { z } from 'zod'
import { addressSchema } from './address'

export const billingSources = ['solidtime', 'pdf'] as const

const clientDetailsSchema = z.object({
  name: z.string().trim().nonempty(),
  address: addressSchema,
  billingSource: z.enum(billingSources),
  solidtimeClientId: z.uuid(),
  invoiceRecipientEmail: z.email(),
  hourlyRateCents: z.int().nonnegative(),
  vatRateBasisPoints: z.int().min(0).max(10000)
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
