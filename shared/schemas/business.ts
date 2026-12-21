import { z } from 'zod'
import { addressSchema } from './address'

const requiredText = z.string().trim().nonempty()

export const businessSchema = z.object({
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

export type Business = z.infer<typeof businessSchema>
