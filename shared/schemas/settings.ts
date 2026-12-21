import { z } from 'zod'

const requiredText = z.string().trim().nonempty()

const addressSchema = z.object({
  street: requiredText,
  postalCode: requiredText,
  city: requiredText,
  country: requiredText
})

export const businessSettingsSchema = z.object({
  name: requiredText,
  address: addressSchema,
  phone: requiredText,
  email: z.email(),
  taxNumber: requiredText,
  bankName: requiredText,
  iban: requiredText,
  bic: requiredText,
  issueLocation: requiredText,
  paymentTermDays: z.int().positive()
})

const clientDetailsSchema = z.object({
  name: requiredText,
  address: addressSchema
})

export const solidtimeBilledClientSchema = clientDetailsSchema.extend({
  billingSource: z.literal('solidtime'),
  solidtimeClientId: z.uuid(),
  invoiceRecipientEmail: z.email(),
  hourlyRateCents: z.int().nonnegative(),
  vatRateBasisPoints: z.int().min(0).max(10000)
})

export const pdfBilledClientSchema = clientDetailsSchema.extend({
  billingSource: z.literal('pdf')
})

export const clientSchema = z.discriminatedUnion('billingSource', [
  solidtimeBilledClientSchema,
  pdfBilledClientSchema
])

export const businessSettingsDocumentSchema = businessSettingsSchema.extend({
  _id: z.string()
})

export const clientDocumentSchema = z.discriminatedUnion('billingSource', [
  solidtimeBilledClientSchema.extend({ _id: z.string() }),
  pdfBilledClientSchema.extend({ _id: z.string() })
])

export type Address = z.infer<typeof addressSchema>
export type BusinessSettings = z.infer<typeof businessSettingsSchema>
export type Client = z.infer<typeof clientSchema>
export type BusinessSettingsDocument = z.infer<typeof businessSettingsDocumentSchema>
export type ClientDocument = z.infer<typeof clientDocumentSchema>
