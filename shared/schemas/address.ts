import { z } from 'zod'

const requiredText = z.string().trim().nonempty()

export const addressSchema = z.object({
  street: requiredText,
  postalCode: requiredText,
  city: requiredText,
  country: requiredText
})

export type Address = z.infer<typeof addressSchema>
