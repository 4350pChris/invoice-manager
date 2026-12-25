import { z } from 'zod'
import { billingYearSchema } from './domain'

const quarterSchema = z.union([z.literal(1), z.literal(2), z.literal(3), z.literal(4)])

export const ustvaQuerySchema = z.object({
  year: z.coerce.number().pipe(billingYearSchema),
  quarter: z.coerce.number().pipe(quarterSchema)
})

const kzLineSchema = z.object({
  vatRateBasisPoints: z.int().min(0).max(10000),
  baseKz: z.string().nullable(),
  baseEuros: z.int(),
  taxKz: z.string().nullable(),
  taxEuros: z.int()
})

export const ustvaReportSchema = z.object({
  year: billingYearSchema,
  quarter: quarterSchema,
  periodCode: z.enum(['41', '42', '43', '44']),
  basis: z.literal('soll'),
  lines: z.array(kzLineSchema),
  inputVatEuros: z.int(),
  balanceEuros: z.int(),
  excluded: z.object({
    zeroRateInvoiceCount: z.int().nonnegative(),
    zeroRateNetEuros: z.int()
  }),
  warnings: z.array(z.string())
})

export type UstvaQuery = z.infer<typeof ustvaQuerySchema>
export type UstvaReport = z.infer<typeof ustvaReportSchema>

export const eurQuerySchema = z.object({
  year: z.coerce.number().pipe(billingYearSchema)
})

const eurKzRowSchema = z.object({
  kz: z.string(),
  label: z.string(),
  euros: z.int()
})

export const eurReportSchema = z.object({
  year: billingYearSchema,
  basis: z.literal('cash'),
  income: z.array(eurKzRowSchema),
  incomeSumEuros: z.int(),
  expenses: z.array(eurKzRowSchema),
  expenseSumEuros: z.int(),
  profitEuros: z.int(),
  warnings: z.array(z.string()),
  manualNotes: z.array(z.string())
})

export type EurQuery = z.infer<typeof eurQuerySchema>
export type EurKzRow = z.infer<typeof eurKzRowSchema>
export type EurReport = z.infer<typeof eurReportSchema>
