import { z } from 'zod'
import {
  amountCentsSchema,
  billingMonthSchema,
  billingYearSchema,
  feePercentSchema
} from './domain'

// Values map to Anlage EÜR expense lines (see specs/tax-reports.md).
export const expenseCategories = [
  'platform_fee',
  'software',
  'telecom',
  'travel',
  'office',
  'equipment',
  'other'
] as const

export const expenseCategorySchema = z.enum(expenseCategories)

export const expenseRecordSchema = z.object({
  id: z.number(),
  documentId: z.number().nullable(),
  invoiceNumber: z.string(),
  relatedInvoiceId: z.number().nullable(),
  relatedInvoiceNumber: z.string().nullable(),
  issueDate: z.iso.date(),
  year: billingYearSchema,
  month: billingMonthSchema,
  category: expenseCategorySchema.default('platform_fee'),
  feeBaseCents: amountCentsSchema,
  feePercent: feePercentSchema,
  netAmountCents: amountCentsSchema,
  vatAmountCents: amountCentsSchema,
  grossAmountCents: amountCentsSchema
})

export type ExpenseRecord = z.infer<typeof expenseRecordSchema>
