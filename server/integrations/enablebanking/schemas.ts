import { z } from 'zod'

// The schemas only cover the fields this integration consumes; Enable Banking
// may return additional fields that are ignored.

const aspspSchema = z.object({
  name: z.string(),
  country: z.string().length(2)
})

export const aspspDataSchema = aspspSchema.extend({
  logo: z.string().optional(),
  psu_types: z.array(z.enum(['personal', 'business'])).optional(),
  maximum_consent_validity: z.number().int().optional()
})

export const aspspsResponseSchema = z.object({
  aspsps: z.array(aspspDataSchema)
})

export const startAuthorizationResponseSchema = z.object({
  url: z.string(),
  authorization_id: z.string()
})

const accountIdentificationSchema = z.object({
  iban: z.string().optional()
})

export const accountResourceSchema = z.object({
  uid: z.string().uuid().nullable().optional(),
  account_id: accountIdentificationSchema.optional(),
  name: z.string().nullable().optional(),
  currency: z.string(),
  cash_account_type: z.string().nullable().optional()
})

export const authorizeSessionResponseSchema = z.object({
  session_id: z.string(),
  accounts: z.array(accountResourceSchema),
  access: z.object({
    valid_until: z.string().optional()
  }).optional()
})

export const sessionStatusSchema = z.enum([
  'AUTHORIZED',
  'CANCELLED',
  'CLOSED',
  'EXPIRED',
  'INVALID',
  'PENDING_AUTHORIZATION',
  'RETURNED_FROM_BANK',
  'REVOKED'
])

export const getSessionResponseSchema = z.object({
  status: sessionStatusSchema,
  access: z.object({
    valid_until: z.string().optional()
  }).optional()
})

export const transactionSchema = z.object({
  entry_reference: z.string().nullable().optional(),
  transaction_amount: z.object({
    currency: z.string(),
    amount: z.string()
  }),
  credit_debit_indicator: z.enum(['CRDT', 'DBIT']),
  status: z.enum(['BOOK', 'CNCL', 'HOLD', 'OTHR', 'PDNG', 'RJCT', 'SCHD']),
  booking_date: z.string().nullable().optional(),
  debtor: z.object({ name: z.string().nullable().optional() }).nullable().optional(),
  debtor_account: accountIdentificationSchema.nullable().optional(),
  remittance_information: z.array(z.string()).nullable().optional()
})

export const transactionsResponseSchema = z.object({
  transactions: z.array(transactionSchema),
  continuation_key: z.string().nullable().optional()
})

export const successResponseSchema = z.object({
  message: z.string().optional()
})

export type AspspData = z.infer<typeof aspspDataSchema>
export type EnableBankingTransaction = z.infer<typeof transactionSchema>
