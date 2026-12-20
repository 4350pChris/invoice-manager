import { z } from 'zod'

const requiredText = z.string().trim().min(1)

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

export const clientSettingsSchema = z.object({
  name: requiredText,
  address: addressSchema,
  invoiceRecipientEmail: z.email(),
  hourlyRateCents: z.int().nonnegative(),
  vatRateBasisPoints: z.int().min(0).max(10000)
})

export const businessSettingsDocumentSchema = businessSettingsSchema.extend({
  _id: z.string()
})

export const clientSettingsDocumentSchema = clientSettingsSchema.extend({
  _id: z.string()
})

export type Address = z.infer<typeof addressSchema>
export type BusinessSettings = z.infer<typeof businessSettingsSchema>
export type ClientSettings = z.infer<typeof clientSettingsSchema>
export type BusinessSettingsDocument = z.infer<typeof businessSettingsDocumentSchema>
export type ClientSettingsDocument = z.infer<typeof clientSettingsDocumentSchema>
